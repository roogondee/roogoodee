import type { Metadata } from 'next'
import ForeignWorkPermitClient from '@/components/pages/ForeignWorkPermitClient'
import { daysUntilWorkPermitDeadline } from '@/lib/workpermit/deadline'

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
  return <ForeignWorkPermitClient daysLeft={daysUntilWorkPermitDeadline()} />
}
