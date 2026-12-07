'use client'
import Link from 'next/link'
import { useTranslation } from '@/lib/i18n/context'
import { hospitalLink } from '@/lib/contact'
import { track } from '@/lib/analytics/track'

export default function FooterMinimal() {
  const { t } = useTranslation()

  return (
    <footer className="bg-dark py-8 px-6 md:px-20 text-white/40 text-xs flex flex-col md:flex-row justify-between gap-2">
      <span>{t.common.copyright}</span>
      <div className="flex gap-4">
        <Link href="/privacy" className="hover:text-white transition-colors">{t.common.privacyPolicy}</Link>
        <Link href="/terms" className="hover:text-white transition-colors">{t.common.termsOfService}</Link>
        <Link href="/" className="hover:text-white transition-colors">{t.common.home}</Link>
        <a href={hospitalLink('footer_minimal')} target="_blank" rel="noopener" className="hover:text-white transition-colors"
          onClick={() => track('hospital_site_click', { placement: 'footer_minimal' })}>
          2uhospital.com
        </a>
      </div>
    </footer>
  )
}
