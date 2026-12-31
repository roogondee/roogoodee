import { anthropic, CHATBOT_MODEL, CHAT_OUTPUT_CONFIG, responseText } from './anthropic'
import { CHATBOT_SYSTEM_PROMPT } from './system-prompt'
import { triage } from '@/lib/advice/triage'
import { notifyAnonymousChatCrisis } from '@/lib/line-notify'

// LINE replyToken expires after 1 minute; cap AI latency well under that
// so a slow/hung upstream still leaves room for a canned fallback reply.
const AI_TIMEOUT_MS = 12_000

const FALLBACK_REPLY = [
  'ขอบคุณที่ทักมา รู้ก่อนดี(รู้งี้) 💚',
  '',
  'ตอนนี้ระบบ AI ตอบช้ากว่าปกติ',
  'ลองทำแบบประเมินสุขภาพฟรี (2 นาที) ที่',
  'https://roogondee.com/quiz',
  '',
  'รับ voucher ตรวจฟรีมูลค่า 500฿ ทันที',
].join('\n')

export async function generateReply(userText: string): Promise<string> {
  // Same deterministic gate as /advice, before the model: a physical
  // emergency gets the fixed 1669 reply and a self-harm, overdose or violence
  // disclosure the fixed 1323/1300 reply. Without it these messages went
  // straight to the model on LINE, Messenger and Instagram.
  const safety = triage(userText)
  if (safety.hardcodedReply) {
    if (safety.flag) {
      await notifyAnonymousChatCrisis({
        surface: 'แชตบอต (LINE / Facebook / Instagram)',
        flag: safety.flag,
        contactable: true,
      })
    }
    return safety.hardcodedReply
  }

  try {
    const aiPromise = anthropic.messages.create({
      model: CHATBOT_MODEL,
      max_tokens: 1500,
      output_config: CHAT_OUTPUT_CONFIG,
      system: CHATBOT_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userText }],
    })
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('AI timeout')), AI_TIMEOUT_MS),
    )
    const msg = await Promise.race([aiPromise, timeoutPromise])
    const text = responseText(msg.content)
    return text || FALLBACK_REPLY
  } catch (err) {
    console.error('generateReply failed:', err)
    return FALLBACK_REPLY
  }
}
