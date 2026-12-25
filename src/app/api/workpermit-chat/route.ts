import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { supabaseAdmin } from '@/lib/supabase'
import { anthropic, CHATBOT_MODEL, CHAT_OUTPUT_CONFIG } from '@/lib/chatbot/anthropic'
import { WORKPERMIT_TOOLS, executeWorkPermitTool } from '@/lib/workpermit/tools'
import { workPermitSystemPrompt } from '@/lib/workpermit/prompt'
import { triage } from '@/lib/advice/triage'
import { checkAdviceRateLimit, clientIpFrom } from '@/lib/advice/rate-limit'
import type { ToolExecutionContext, LeadAttribution } from '@/lib/agent/tools'
import { isValidLocale, LOCALE_COOKIE, type LocaleCode } from '@/lib/i18n/config'
import { workPermitReply, localizeSafetyReply } from '@/lib/workpermit/replies'
import { notifyAnonymousChatCrisis } from '@/lib/line-notify'

// POST /api/workpermit-chat — Work Permit renewal Q&A bot behind the
// /foreign/workpermit Google Ads landing page. See src/lib/workpermit/prompt.ts
// for the FACTS block and hard guardrails this route must not weaken.
//
// Same session/message-trust shape as /api/advice: the client echoes back the
// sessionId we returned, and only the LATEST user turn from the client body is
// trusted — everything before that is loaded from chat_sessions server-side.
//
// Deliberately reuses the /advice safety layer (triage()) even though this bot
// is not medical — the audience is health-adjacent and a self-harm disclosure
// or physical emergency typed into any of our chat boxes must get the same
// deterministic 1669/1323 reply, never an LLM-generated one.

const MAX_TOOL_ITERATIONS = 4
const MAX_TOKENS = 2000
const MAX_SESSION_TURNS = 40

type ClientMessage = { role: 'user' | 'assistant'; content: string }

interface WorkPermitChatRequest {
  messages?: ClientMessage[]
  sessionId?: string | null
  attribution?: LeadAttribution
  // The page's active locale. The model infers language from what the visitor
  // types, but every reply that bypasses the model — rate limit, session limit,
  // errors, the deterministic safety block — had no way to know and answered in
  // Thai regardless.
  locale?: string | null
}

function extractDisplayText(blocks: Anthropic.ContentBlock[]): string {
  return blocks
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map(b => b.text)
    .join('\n')
    .trim()
}

function getConversationSnippet(messages: Anthropic.MessageParam[]): string {
  const texts: string[] = []
  for (let i = messages.length - 1; i >= 0 && texts.length < 3; i--) {
    const m = messages[i]
    if (m.role !== 'user') continue
    const content = m.content
    if (typeof content === 'string') {
      texts.unshift(content)
    } else if (Array.isArray(content)) {
      for (const block of content) {
        if (block.type === 'text') texts.unshift(block.text)
      }
    }
  }
  return texts.join(' | ').slice(0, 300)
}

function cleanAttrValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim().slice(0, 120) : null
}

// Locale for the paths that answer before (or instead of) reading the body.
// The middleware already resolved it for the page; the same cookie is the
// cheapest way to get it here without re-running negotiation.
function localeFromRequest(req: NextRequest): LocaleCode | null {
  const cookie = req.cookies.get(LOCALE_COOKIE)?.value
  return isValidLocale(cookie) ? cookie : null
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = clientIpFrom(req)
    const rl = checkAdviceRateLimit(clientIp)
    if (!rl.allowed) {
      // Read before the body is parsed so a rate-limited request still answers
      // in the right language.
      const rlLocale = localeFromRequest(req)
      return NextResponse.json(
        { error: workPermitReply('rateLimit', rlLocale) },
        { status: 429, headers: rl.retryAfterSec ? { 'Retry-After': String(rl.retryAfterSec) } : undefined }
      )
    }

    const body = (await req.json()) as WorkPermitChatRequest
    const locale: LocaleCode | null = isValidLocale(body.locale) ? body.locale : null
    const clientMessages = Array.isArray(body.messages) ? body.messages : []
    if (clientMessages.length === 0) {
      return NextResponse.json({ error: 'messages required' }, { status: 400 })
    }

    let sessionId = typeof body.sessionId === 'string' ? body.sessionId : null
    let messages: Anthropic.MessageParam[] = []
    let atSessionLimit = false

    if (sessionId) {
      const { data } = await supabaseAdmin
        .from('chat_sessions')
        .select('messages,turn_count')
        .eq('id', sessionId)
        .single()
      if (data && Array.isArray(data.messages)) {
        messages = data.messages as Anthropic.MessageParam[]
        atSessionLimit = data.turn_count >= MAX_SESSION_TURNS
      } else {
        sessionId = null
      }
    }

    const latestUser = clientMessages[clientMessages.length - 1]
    if (!latestUser || latestUser.role !== 'user' || !latestUser.content.trim()) {
      return NextResponse.json({ error: 'latest message must be non-empty user' }, { status: 400 })
    }
    const latestUserText = latestUser.content.slice(0, 2000)
    messages.push({ role: 'user', content: latestUserText })

    // ─── Safety layer — runs BEFORE the model, every turn. Never skip this. ───
    const result = triage(latestUserText)

    // The turn cap is applied only after triage: a visitor at the cap who then
    // describes an emergency still gets the fixed 1669/1323 reply, not "this
    // conversation is full".
    if (atSessionLimit && !result.hardcodedReply) {
      return NextResponse.json(
        { error: 'session_limit', text: workPermitReply('sessionLimit', locale) },
        { status: 200 }
      )
    }

    let finalText: string
    let leadCaptured = false
    let leadId: string | null = null

    if (result.hardcodedReply) {
      // Emergency / crisis: deterministic reply only, model is never called.
      // localizeSafetyReply only PREPENDS a translated call-1669 line — the
      // vetted Thai block underneath is passed through untouched.
      finalText = localizeSafetyReply(result.hardcodedReply, locale)
      messages.push({ role: 'assistant', content: finalText })
    } else {
      const attribution = {
        utm_source: cleanAttrValue(body.attribution?.utm_source),
        utm_medium: cleanAttrValue(body.attribution?.utm_medium),
        utm_campaign: cleanAttrValue(body.attribution?.utm_campaign),
        gclid: cleanAttrValue(body.attribution?.gclid),
      }

      const ctx: ToolExecutionContext = {
        sessionId: sessionId || 'pending',
        conversationSnippet: getConversationSnippet(messages),
        leadSource: 'workpermit-chat',
        notifyLine: true,
        attribution,
      }

      finalText = ''
      for (let iter = 0; iter < MAX_TOOL_ITERATIONS; iter++) {
        const response = await anthropic.messages.create({
          model: CHATBOT_MODEL,
          max_tokens: MAX_TOKENS,
          output_config: CHAT_OUTPUT_CONFIG,
          system: workPermitSystemPrompt(),
          tools: WORKPERMIT_TOOLS,
          messages,
        })

        if (response.stop_reason !== 'tool_use') {
          // A reply cut off at max_tokens can end in a tool_use block that
          // never gets a tool_result. Stored like that, every later request
          // in the session is rejected by the API, so only the text is kept.
          finalText = extractDisplayText(response.content)
          const kept = response.content.filter(b => b.type !== 'tool_use')
          messages.push({
            role: 'assistant',
            content: kept.length === response.content.length
              ? response.content
              : [{ type: 'text', text: finalText || '…' }],
          })
          break
        }

        messages.push({ role: 'assistant', content: response.content })

        const toolUses = response.content.filter(
          (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use'
        )
        const toolResultBlocks: Anthropic.ToolResultBlockParam[] = []
        for (const use of toolUses) {
          const toolResult = await executeWorkPermitTool(use.name, use.input, ctx)
          if (toolResult.leadCreated) {
            leadCaptured = true
            leadId = toolResult.leadCreated.leadId
          }
          toolResultBlocks.push({
            type: 'tool_result',
            tool_use_id: use.id,
            content: JSON.stringify(toolResult.output),
          })
        }
        messages.push({ role: 'user', content: toolResultBlocks })
      }

      if (!finalText) {
        finalText = workPermitReply('processingError', locale)
      }
    }

    const turnCount = messages.filter(m => m.role === 'user').length
    if (sessionId) {
      const update: Record<string, unknown> = {
        messages,
        turn_count: turnCount,
        service_hint: 'workpermit',
        updated_at: new Date().toISOString(),
      }
      if (leadId) update.lead_id = leadId
      await supabaseAdmin.from('chat_sessions').update(update).eq('id', sessionId)
    } else {
      const { data } = await supabaseAdmin
        .from('chat_sessions')
        .insert({
          messages,
          turn_count: turnCount,
          service_hint: 'workpermit',
          lead_id: leadId,
        })
        .select('id')
        .single()
      sessionId = data?.id ?? null
    }

    // After the session is saved, so the notice can link to it.
    if (result.flag) {
      await notifyAnonymousChatCrisis({ surface: 'แชตต่ออายุใบอนุญาตทำงาน', flag: result.flag, sessionId })
    }

    return NextResponse.json({
      text: finalText,
      sessionId,
      leadCaptured,
      triage: result.level,
    })
  } catch (err) {
    console.error('Work permit chat error:', err)
    return NextResponse.json(
      { error: workPermitReply('serverError', localeFromRequest(req)) },
      { status: 500 }
    )
  }
}
