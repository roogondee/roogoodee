'use client'
import { useState, useRef, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useTranslation } from '@/lib/i18n/context'
import { isWorkPermitWindowOpen } from '@/lib/workpermit/deadline'

interface Message {
  role: 'user' | 'assistant'
  content: string
}

export default function ChatWidget() {
  const { t } = useTranslation()
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [leadCaptured, setLeadCaptured] = useState(false)
  const [showQuickReplies, setShowQuickReplies] = useState(true)
  const bottomRef = useRef<HTMLDivElement>(null)
  const [initialized, setInitialized] = useState(false)
  const sessionIdRef = useRef<string | null>(null)

  useEffect(() => {
    if (!initialized) {
      setMessages([{ role: 'assistant', content: t.chat.initialMessage }])
      if (typeof window !== 'undefined') {
        sessionIdRef.current = window.sessionStorage.getItem('roogondee_chat_session')
      }
      setInitialized(true)
    }
  }, [t, initialized])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isOpen])

  // The first four keep their hand-written chat copy; the newer verticals
  // derive theirs from t.nav, which carries all eight in every locale. The
  // sent text includes the service name so the bot's detectService() picks
  // the vertical up on the first message.
  const QUICK_REPLIES = [
    { label: t.chat.quickStd, text: t.chat.quickStdText },
    { label: t.chat.quickGlp1, text: t.chat.quickGlp1Text },
    { label: t.chat.quickCkd, text: t.chat.quickCkdText },
    { label: t.chat.quickForeign, text: t.chat.quickForeignText },
    ...[t.nav.mens, t.nav.women, t.nav.mind, t.nav.dna].map(label => ({
      label,
      text: `${t.common.consultFree} ${label}`,
    })),
  ]

  const send = async (text: string = input.trim()) => {
    if (!text || loading) return
    setInput('')
    setShowQuickReplies(false)

    const newMessages: Message[] = [...messages, { role: 'user', content: text }]
    setMessages(newMessages)
    setLoading(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages,
          sessionId: sessionIdRef.current,
          path: typeof window !== 'undefined' ? window.location.pathname : undefined,
        }),
      })
      const data = await res.json()
      setMessages(prev => [...prev, { role: 'assistant', content: data.text || t.chat.errorMessage }])
      if (data.leadCaptured) setLeadCaptured(true)
      if (data.sessionId && typeof window !== 'undefined') {
        sessionIdRef.current = data.sessionId
        window.sessionStorage.setItem('roogondee_chat_session', data.sessionId)
      }
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: t.chat.errorRetry }])
    } finally {
      setLoading(false)
    }
  }

  // Hide on quiz pages so the floating button can't overlap the form's
  // "ถัดไป" / "รับ Voucher" CTA on mobile.
  if (pathname?.startsWith('/quiz/')) return null

  // Hide on /advice — that page already has an inline chat (AdviceChat) with
  // its own safety triage; a second floating chat entry point there would be
  // redundant and could bypass the red-flag screening that page is built around.
  if (pathname?.startsWith('/advice')) return null

  // Hide on /foreign/mou — that page has its own inline MOU assistant, whose
  // answers on price, documents and certificate validity are fixed copy rather
  // than model output. A second, floating chat there would offer an LLM route
  // to the same questions and could improvise those numbers.
  if (pathname?.startsWith('/foreign/mou')) return null

  // Hide on /foreign/workpermit — its inline WorkPermitChat answers from a
  // fixed FACTS block (dates, fees, documents); a floating LLM chat beside it
  // would be a second route to the same questions that could improvise them.
  if (pathname?.startsWith('/foreign/workpermit')) return null

  // Hide on /dmglp — the W Medical diabetes-programme landing must carry no
  // drug brand names, strengths or drug prices (spec hard boundary), and its
  // only CTA is LINE with a ref code. A floating LLM chat there is a second
  // route that could improvise exactly those things.
  if (pathname?.startsWith('/dmglp')) return null

  // Hide on /clinic and /medical-certificate — paid-search landings whose
  // mobile sticky bar (call / LINE, plus directions on /clinic) sits exactly
  // where the floating button and its "ปรึกษาฟรี" pill would cover it, and
  // whose LINE buttons carry the visitor's ref code (MC-/CL-) that the
  // widget's plain LINE link would drop. Neither page may say "free" either.
  if (pathname?.startsWith('/clinic') || pathname?.startsWith('/medical-certificate')) return null

  // Hide on the homepage while it opens with the inline work-permit chat
  // (HomeWorkPermitHero, while a renewal round is open) — same reasoning as /advice: one
  // chat per page, and that one routes other-service questions itself.
  if (pathname === '/' && isWorkPermitWindowOpen()) return null

  return (
    <>
      <button
        onClick={() => setIsOpen(o => !o)}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 bg-forest text-white rounded-full shadow-lg flex items-center justify-center text-2xl hover:bg-sage transition-all hover:scale-110"
        aria-label={t.chat.openChat}
      >
        {isOpen ? '✕' : '💬'}
      </button>

      {!isOpen && (
        <span className="fixed bottom-[72px] right-5 z-50 w-4 h-4 bg-red-500 rounded-full border-2 border-white flex items-center justify-center text-[9px] text-white font-bold">!</span>
      )}

      {isOpen && (
        <div className="fixed bottom-24 right-6 z-50 w-80 md:w-96 h-[520px] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-mint/20">
          <div className="bg-gradient-to-r from-forest to-sage px-4 py-3 flex items-center gap-3 flex-shrink-0">
            <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center text-sm">🌿</div>
            <div>
              <p className="text-white font-semibold text-sm leading-none">{t.chat.brandName}</p>
              <p className="text-white/70 text-xs">{t.chat.brandDesc}</p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <div className="w-2 h-2 bg-leaf rounded-full animate-pulse"></div>
              <span className="text-white/60 text-xs">{t.chat.online}</span>
            </div>
          </div>

          {leadCaptured && (
            <div className="bg-mint/10 border-b border-mint/20 px-4 py-2 text-xs text-forest text-center flex-shrink-0">
              {t.chat.leadCaptured}
              <a href="https://line.me/ti/p/@roogondee" target="_blank" rel="noopener noreferrer" className="block font-bold mt-0.5 text-sage">💬 LINE @roogondee</a>
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-forest text-white rounded-br-sm'
                    : 'bg-gray-50 text-gray-800 border border-mint/20 rounded-bl-sm'
                }`}>
                  {m.content}
                </div>
              </div>
            ))}

            {showQuickReplies && messages.length === 1 && (
              <div className="space-y-2">
                {QUICK_REPLIES.map(qr => (
                  <button
                    key={qr.label}
                    onClick={() => send(qr.text)}
                    className="w-full text-left px-3 py-2 bg-white border border-mint/25 rounded-xl text-xs text-forest font-medium hover:bg-mint/5 hover:border-mint/50 transition-all"
                  >
                    {qr.label}
                  </button>
                ))}
              </div>
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="bg-gray-50 border border-mint/20 px-4 py-2 rounded-2xl rounded-bl-sm text-sm text-muted">
                  <span className="animate-pulse">{t.chat.typing}</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <p className="text-center text-[10px] text-gray-400 px-3 pb-1 flex-shrink-0">{t.chat.disclaimer}</p>

          <div className="border-t border-gray-100 p-3 flex gap-2 flex-shrink-0">
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && send()}
              placeholder={t.chat.inputPlaceholder}
              className="flex-1 text-sm px-3 py-2 border border-gray-200 rounded-xl outline-none focus:border-mint transition-colors"
              disabled={loading}
            />
            <button
              onClick={() => send()}
              disabled={loading || !input.trim()}
              className="bg-forest text-white px-3 py-2 rounded-xl text-sm font-semibold disabled:opacity-50 hover:bg-sage transition-colors"
            >
              {t.chat.send}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
