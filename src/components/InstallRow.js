'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useState, useSyncExternalStore } from 'react'

const QUERY = '(display-mode: standalone)'

function subscribe(onChange) {
  const media = window.matchMedia(QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

// Hidden when the app is already running from the home screen.
export default function InstallRow() {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const standalone = useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false)

  if (standalone) return null

  return (
    <div className="mt-8 bg-surface border border-line rounded-xl">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls="install-steps"
        className="w-full min-h-11 px-4 py-3 flex items-center justify-between gap-4 text-left text-base text-ink"
      >
        {t('install.row')}
        <span className="text-muted" aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      <div id="install-steps" hidden={!open} className="px-4 pb-3 text-sm text-muted">
        <p>{t('install.stepsIos')}</p>
        <p className="mt-1">{t('install.stepsAndroid')}</p>
      </div>
    </div>
  )
}
