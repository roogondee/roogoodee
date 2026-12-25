import type { Metadata } from 'next'
import ForeignWorkPermitClient from '@/components/pages/ForeignWorkPermitClient'
import { redirect } from 'next/navigation'
import { daysUntilWorkPermitDeadline, isWorkPermitWindowOpen } from '@/lib/workpermit/deadline'

// Evaluated per request, so the page closes itself at the deadline instead of
// at the next deploy.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'ต่ออายุใบอนุญาตทำงานแรงงานต่างด้าว 2569 — ตรวจสุขภาพที่ W Medical | รู้ก่อนดี(รู้งี้)',
  description: 'แรงงานลาว เมียนมา เวียดนามที่ได้รับอนุญาตให้ทำงานถึง 11 ธ.ค. 2569 ยื่นต่ออายุผ่าน eworkpermit.doe.go.th ตรวจสุขภาพที่ W Medical Hospital จ.สมุทรสาคร ลำดับที่ 64 ตามบัญชีแนบท้ายประกาศกรมการจัดหางาน ฉบับที่ 17 สอบถามราคา โทร 081-902-3540',
  keywords: 'ต่อใบอนุญาตทำงาน 2569, ต่อ work permit แรงงานต่างด้าว, eworkpermit, ตรวจสุขภาพแรงงานต่างด้าว สมุทรสาคร, ต่ออายุ 11 ธันวาคม 2569',
  alternates: { canonical: 'https://roogondee.com/foreign/workpermit' },
  openGraph: {
    title: 'ต่ออายุใบอนุญาตทำงานแรงงานต่างด้าว 2569 — ตรวจสุขภาพที่ W Medical',
    description: 'ยื่นต่ออายุได้ถึง 11 ธ.ค. 2569 ผ่าน eworkpermit.doe.go.th — ตรวจสุขภาพครบ 9 ขั้นตอนในวันเดียว สอบถามราคา โทร 081-902-3540',
    url: 'https://roogondee.com/foreign/workpermit',
  },
}

export default function ForeignWorkPermitPage() {
  // The 2569 renewal window is over: a countdown reading "0 วัน" and a lead
  // form for a filing that can no longer be made mislead visitors. A temporary
  // redirect (307) keeps the URL free for the next renewal round.
  if (!isWorkPermitWindowOpen()) redirect('/foreign')
  return <ForeignWorkPermitClient daysLeft={daysUntilWorkPermitDeadline()} />
}
