import { supabaseAdmin } from '@/lib/supabase'
import { anthropic, CHATBOT_MODEL, CHAT_OUTPUT_CONFIG, responseText } from '@/lib/chatbot/anthropic'
import { sendToContact } from '@/lib/messaging/push'
import type { CrmContact, NurtureSequence, SequenceStep, SequenceTrigger } from './types'
import type { Service } from '@/types'

const DAY = 24 * 60 * 60 * 1000

function runAtForStep(step: SequenceStep | undefined): string {
  const offset = step?.day_offset ?? 0
  return new Date(Date.now() + offset * DAY).toISOString()
}

// Enroll a contact into the best active sequence matching a trigger: a
// pillar-specific sequence wins over a generic (service-null) one. Idempotent:
// the unique (contact_id, sequence_id) index prevents duplicate enrollments.
export async function enrollByTrigger(
  contact: CrmContact,
  trigger: SequenceTrigger,
  service?: Service | null
): Promise<void> {
  const { data: seqs } = await supabaseAdmin
    .from('nurture_sequences')
    .select('*')
    .eq('trigger', trigger)
    .eq('active', true)

  const seq = ((seqs as NurtureSequence[] | null) ?? [])
    .filter((s) => !service || !s.service || s.service === service)
    .sort((a, b) => (a.service ? 0 : 1) - (b.service ? 0 : 1))[0]
  if (!seq) return

  await supabaseAdmin
    .from('nurture_enrollments')
    .upsert(
      {
        contact_id: contact.id,
        sequence_id: seq.id,
        current_step: 0,
        status: 'active',
        next_run_at: runAtForStep(seq.steps?.[0]),
      },
      { onConflict: 'contact_id,sequence_id', ignoreDuplicates: true }
    )
}

// Stop all active enrollments for a contact (reply / booking / opt-out).
export async function stopEnrollments(contactId: string): Promise<void> {
  await supabaseAdmin
    .from('nurture_enrollments')
    .update({ status: 'stopped' })
    .eq('contact_id', contactId)
    .eq('status', 'active')
}

// The callers the comment above promises. Until these existed nothing ever
// called stopEnrollments, so a customer who had replied, booked or blocked
// the OA kept receiving the AI follow-ups.
export async function stopEnrollmentsForLineUsers(lineUserIds: string[]): Promise<void> {
  const ids = Array.from(new Set(lineUserIds.filter(Boolean)))
  if (ids.length === 0) return
  const { data } = await supabaseAdmin.from('crm_contacts').select('id').in('line_user_id', ids)
  for (const c of data ?? []) await stopEnrollments(c.id as string)
}

export async function stopEnrollmentsForLead(leadId: string): Promise<void> {
  const { data } = await supabaseAdmin.from('leads').select('contact_id').eq('id', leadId).maybeSingle()
  if (data?.contact_id) await stopEnrollments(data.contact_id as string)
}

const SYSTEM = `คุณเป็นแอดมินเพจสุขภาพ "รู้ก่อนดี (รู้งี้)" คุยกับลูกค้าทางแชตแบบเป็นกันเอง สั้น กระชับ ไม่ขายตรงเกินไป
เขียนข้อความติดตามภาษาไทย 1-3 ประโยค ไม่ใช้คำการันตี (เช่น 100%, หายขาด) ไม่ตัดสินรูปร่าง ลงท้ายชวนคุยต่อได้แบบไม่กดดัน
ส่งคืนเฉพาะข้อความที่จะส่งให้ลูกค้า ไม่ต้องมีคำอธิบายอื่น`

async function renderMessage(step: SequenceStep, contact: CrmContact): Promise<string> {
  try {
    const msg = await anthropic.messages.create({
      model: CHATBOT_MODEL,
      max_tokens: 1000,
      output_config: CHAT_OUTPUT_CONFIG,
      system: SYSTEM,
      messages: [{
        role: 'user',
        content: `บริบทลูกค้า: ${contact.name || 'ลูกค้า'}\nเป้าหมายข้อความนี้: ${step.prompt}\nเขียนข้อความติดตามที่จะส่งทางแชต`,
      }],
    })
    const text = responseText(msg.content).trim()
    if (text) return text
  } catch (e) {
    console.error('renderMessage failed, using raw prompt:', (e as Error).message)
  }
  return step.prompt
}

interface DueRow {
  id: string
  contact_id: string
  sequence_id: string
  current_step: number
}

// Advances every due enrollment by one step. Returns counts for the cron log.
export async function runDueEnrollments(limit = 30): Promise<{ sent: number; failed: number; completed: number }> {
  const nowIso = new Date().toISOString()
  const { data: due } = await supabaseAdmin
    .from('nurture_enrollments')
    .select('id, contact_id, sequence_id, current_step')
    .eq('status', 'active')
    .lte('next_run_at', nowIso)
    // Oldest first. Without an order, the same rows could fill the batch on
    // every run and starve everyone behind them.
    .order('next_run_at', { ascending: true })
    .limit(limit)

  let sent = 0, failed = 0, completed = 0

  for (const row of (due ?? []) as DueRow[]) {
    const { data: contact } = await supabaseAdmin
      .from('crm_contacts').select('*').eq('id', row.contact_id).maybeSingle()
    const { data: seq } = await supabaseAdmin
      .from('nurture_sequences').select('*').eq('id', row.sequence_id).maybeSingle()
    if (!contact || !seq) continue

    const steps = (seq.steps ?? []) as SequenceStep[]
    const step = steps[row.current_step]
    if (!step) {
      await supabaseAdmin.from('nurture_enrollments').update({ status: 'completed' }).eq('id', row.id)
      completed++
      continue
    }

    const text = await renderMessage(step, contact as CrmContact)
    const result = await sendToContact(contact as CrmContact, text)
    if (!result.success) {
      // Try again tomorrow rather than on the next run: a contact who blocked
      // the OA fails forever, and left "due" it both paid for a fresh AI
      // draft every run and held one of the batch's slots.
      await supabaseAdmin.from('nurture_enrollments')
        .update({ next_run_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() })
        .eq('id', row.id)
      failed++
      continue
    }
    sent++

    const nextIndex = row.current_step + 1
    if (nextIndex >= steps.length) {
      await supabaseAdmin.from('nurture_enrollments')
        .update({ status: 'completed', last_sent_at: nowIso }).eq('id', row.id)
      completed++
    } else {
      await supabaseAdmin.from('nurture_enrollments').update({
        current_step: nextIndex,
        last_sent_at: nowIso,
        next_run_at: runAtForStep(steps[nextIndex]),
      }).eq('id', row.id)
    }
  }

  return { sent, failed, completed }
}
