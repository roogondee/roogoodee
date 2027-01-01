'use client'

import { useRef } from 'react'
import { track } from '@/lib/analytics/track'

type Props = {
  src: string
  poster?: string | null
  slug: string
}

/**
 * The vertical 1-minute summary clip made daily by scripts/daily_video.py
 * (posts.short_video_url). Sits above the article body, sized like a phone
 * screen so a 9:16 clip never fills a desktop page. Engagement only — the
 * play event is not an Ads conversion.
 */
export default function ArticleShortVideo({ src, poster, slug }: Props) {
  const fired = useRef(false)
  return (
    <section className="mb-8 rounded-2xl border border-mint/20 bg-white p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
      <video
        src={src}
        poster={poster || undefined}
        controls
        playsInline
        preload="none"
        className="w-[220px] sm:w-[200px] aspect-[9/16] rounded-xl bg-forest object-cover flex-shrink-0"
        onPlay={() => {
          if (fired.current) return
          fired.current = true
          // no service param: std/mind/dna never go into event params (CLAUDE.md 2026-11-28)
          track('article_video_play', { slug })
        }}
      />
      <div className="text-center sm:text-left">
        <p className="text-xs font-semibold uppercase tracking-wide text-mint">คลิปสรุป 1 นาที</p>
        <p className="mt-1 font-display text-xl text-forest">ไม่มีเวลาอ่าน? ดูสรุปสั้น ๆ ก่อน</p>
        <p className="mt-2 text-sm text-muted leading-relaxed">
          เปิดเสียงเพื่อฟังคำบรรยาย หรือดูซับไตเติลบนจอ รายละเอียดทั้งหมดอยู่ในบทความด้านล่าง
        </p>
        <p className="mt-2 text-xs text-muted/70">ข้อมูลสุขภาพทั่วไป ไม่ใช่การวินิจฉัย · เสียงบรรยายสังเคราะห์</p>
      </div>
    </section>
  )
}
