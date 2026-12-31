import type { Metadata } from 'next'
import ForeignWorkPermitClient from '@/components/pages/ForeignWorkPermitClient'
import { redirect } from 'next/navigation'
import { workPermitWindow } from '@/lib/workpermit/deadline'

// Evaluated per request, so the page closes itself at the deadline instead of
// at the next deploy.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'ต่ออายุใบอนุญาตทำงานแรงงานต่างด้าว ถึง 13 ก.พ. 2572 — ตรวจสุขภาพที่ W Medical | รู้ก่อนดี(รู้งี้)',
  description: 'มติ ครม. 29 ธ.ค. 2569 แรงงานเมียนมา ลาว เวียดนาม ใบอนุญาตหมดอายุ 13 ก.พ. หรือ 31 มี.ค. 2570 ต่ออายุได้ถึง 13 ก.พ. 2572 ตรวจสุขภาพที่ W Medical Hospital จ.สมุทรสาคร สอบถามราคา โทร 081-902-3540',
  keywords: 'ต่อใบอนุญาตทำงาน 2570, ต่อ work permit แรงงานต่างด้าว, eworkpermit, ตรวจสุขภาพแรงงานต่างด้าว สมุทรสาคร, มติ ครม. 29 ธันวาคม 2569, ใบอนุญาตทำงานหมดอายุ 13 กุมภาพันธ์ 2570, ใบอนุญาตทำงานหมดอายุ 31 มีนาคม 2570',
  alternates: { canonical: 'https://roogondee.com/foreign/workpermit' },
  openGraph: {
    title: 'ต่ออายุใบอนุญาตทำงานแรงงานต่างด้าว ถึง 13 ก.พ. 2572 — ตรวจสุขภาพที่ W Medical',
    description: 'ใบอนุญาตหมดอายุ 13 ก.พ. หรือ 31 มี.ค. 2570 ยื่นก่อนวันหมดอายุ — ตรวจสุขภาพครบ 9 ขั้นตอนในวันเดียว สอบถามราคา โทร 081-902-3540',
    url: 'https://roogondee.com/foreign/workpermit',
  },
}

export default function ForeignWorkPermitPage() {
  // Once the round is over, copy for a filing that can no longer be made
  // misleads visitors. A temporary redirect (307) keeps the URL free for the
  // next renewal round.
  const renewal = workPermitWindow()
  if (!renewal) redirect('/foreign')
  return <ForeignWorkPermitClient renewal={renewal} />
}
