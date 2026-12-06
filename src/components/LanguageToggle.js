'use client'
import { LANGUAGES } from '@/i18n'
import { useLanguage } from '@/i18n/LanguageProvider'

// "English / Español", or "EN / ES" when compact
export default function LanguageToggle({ compact = false }) {
  const { lang, setLang, t } = useLanguage()
  return (
    <div role="group" aria-label={t('common.language')} className="flex items-center flex-shrink-0">
      {LANGUAGES.map(({ code, label }, i) => (
        <span key={code} className="flex items-center">
          {i > 0 && <span className="text-muted" aria-hidden="true">/</span>}
          <button
            type="button"
            lang={code}
            aria-label={compact ? label : undefined}
            aria-pressed={lang === code}
            onClick={() => lang !== code && setLang(code)}
            className={`min-h-11 px-2 text-base ${lang === code ? 'text-brand font-semibold' : 'text-muted'}`}
          >
            {compact ? code.toUpperCase() : label}
          </button>
        </span>
      ))}
    </div>
  )
}
