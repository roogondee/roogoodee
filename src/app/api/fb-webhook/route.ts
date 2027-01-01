import { NextRequest, NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'crypto'
import { generateReply } from '@/lib/chatbot/reply'
import { detectService } from '@/lib/chatbot/service-detect'
import { captureBotLead } from '@/lib/chatbot/lead'
import { supabaseAdmin } from '@/lib/supabase'

export const maxDuration = 60

const FB_PAGE_ACCESS_TOKEN = process.env.FB_PAGE_ACCESS_TOKEN || ''
const FB_VERIFY_TOKEN = process.env.FB_VERIFY_TOKEN || ''
const FB_APP_SECRET = process.env.FB_APP_SECRET || ''

function verifySignature(rawBody: string, signatureHeader: string | null): boolean {
  // No secret means nothing can be verified, so nothing is accepted. This
  // used to return true, which let anyone post forged events (each one a
  // paid model call, a lead row and a sales-group notice).
  if (!FB_APP_SECRET) {
    console.error('fb-webhook: FB_APP_SECRET is not set — rejecting the event')
    return false
  }
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) return false
  const expected = createHmac('sha256', FB_APP_SECRET).update(rawBody).digest('hex')
  const received = signatureHeader.slice('sha256='.length)
  if (expected.length !== received.length) return false
  return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(received, 'hex'))
}

async function sendFBMessage(recipientId: string, text: string) {
  const res = await fetch(`https://graph.facebook.com/v19.0/me/messages?access_token=${FB_PAGE_ACCESS_TOKEN}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recipient: { id: recipientId },
      message: { text },
    }),
  })
  if (!res.ok) {
    const err = await res.text()
    console.error('FB send error:', res.status, err)
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const mode = searchParams.get('hub.mode')
  const token = searchParams.get('hub.verify_token')
  const challenge = searchParams.get('hub.challenge')

  if (mode === 'subscribe' && FB_VERIFY_TOKEN && token === FB_VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 })
  }
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text()
    if (!verifySignature(rawBody, req.headers.get('x-hub-signature-256'))) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }
    const body = JSON.parse(rawBody)

    if (body.object !== 'page') {
      return NextResponse.json({ ok: false }, { status: 404 })
    }

    for (const entry of body.entry || []) {
      for (const event of entry.messaging || []) {
        if (!event.message?.text) continue
        // Skip echoes of messages the Page itself sent.
        if (event.message.is_echo) continue

        const senderId = event.sender?.id
        const text = event.message.text
        if (!senderId) continue

        // Idempotency, as in ig-webhook: Meta retries deliveries that do not
        // answer 200 quickly, and each retry was a second AI reply and lead.
        const mid: string | undefined = event.message.mid
        if (mid) {
          const { error: claimErr } = await supabaseAdmin
            .from('processed_webhook_events')
            .insert({ event_id: mid, source: 'facebook' })
          if (claimErr) {
            if ((claimErr as { code?: string }).code === '23505') continue
            console.error('FB webhook dedup insert error:', claimErr)
          }
        }
        const service = detectService(text)
        const aiReply = await generateReply(text)

        await captureBotLead({ platform: 'facebook-bot', userId: senderId, service, rawText: text })

        if (aiReply) {
          await sendFBMessage(senderId, aiReply)
        }
      }
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('FB webhook error:', err)
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
