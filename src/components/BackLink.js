'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

// Goes to the previous page; falls back to the home page if there isn't one.
export default function BackLink() {
  const { t } = useLanguage()
  const router = useRouter()

  function handleClick(e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    if (window.history.length > 1) {
      e.preventDefault()
      router.back()
    }
  }

  return (
    <Link href="/" onClick={handleClick} className="inline-flex items-center min-h-11 text-base font-medium text-brand">
      ‹ {t('common.back')}
    </Link>
  )
}
