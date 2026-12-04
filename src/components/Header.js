'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { Wordmark } from './OakLogo'

export default function Header({ zipCode, loading, onCompose }) {
  const { t } = useLanguage()
  return (
    <header className="bg-canvas border-b border-line px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-4">
      <Wordmark />

      <div className="flex items-end justify-between gap-4 mt-4">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-ink tracking-[-0.02em] leading-tight">
            {/* blank (but same height) until the profile loads */}
            {loading ? '\u00a0' : zipCode || 'Oakland'}
          </h1>
          <p className="text-sm text-muted">{t('header.verified')}</p>
        </div>
        <button
          onClick={onCompose}
          className="min-h-11 px-5 rounded-[10px] bg-accent text-ink font-semibold text-base flex-shrink-0"
        >
          {t('header.post')}
        </button>
      </div>
    </header>
  )
}
