'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
// Shown to the author on their own post or comment with 3 or more reports
export default function HiddenNote() {
  const { t } = useLanguage()
  return (
    <p className="text-sm text-muted mt-2">
      {t('post.hidden')}
    </p>
  )
}
