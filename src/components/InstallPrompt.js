'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useSyncExternalStore } from 'react'
import { rich } from '@/i18n/rich'
import {
  getInstallPromptMode,
  runInstallPrompt,
  snoozeInstallPrompt,
  subscribeInstallPrompt,
} from '@/lib/installPrompt'

function ShareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="inline-block align-text-bottom text-brand" aria-hidden="true">
      <path d="M12 15V3M8 7l4-4 4 4M8 11H6a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-2" />
    </svg>
  )
}

// Install card at the top of the feed. When it shows is decided in lib/installPrompt.js.
export default function InstallPrompt() {
  const { t } = useLanguage()
  const mode = useSyncExternalStore(subscribeInstallPrompt, getInstallPromptMode, () => null)
  if (!mode) return null

  return (
    <section aria-label={t('install.title')} className="mb-4 bg-surface border border-line rounded-xl pl-4 pr-1 pt-1 pb-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display font-bold text-lg text-ink tracking-[-0.01em]">{t('install.title')}</h2>
        <button
          onClick={snoozeInstallPrompt}
          aria-label={t('install.dismiss')}
          className="w-11 h-11 flex items-center justify-center flex-shrink-0 text-muted"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>

      <p className="pr-3 text-base text-ink">
        {mode === 'ios'
          ? rich(t('install.ios'), { icon: <ShareIcon /> })
          : t('install.android')}
      </p>

      <div className="mt-2 flex items-center gap-4">
        {mode === 'install' && (
          <button
            onClick={runInstallPrompt}
            className="min-h-11 px-5 rounded-[10px] bg-accent text-ink text-base font-semibold"
          >
            {t('install.button')}
          </button>
        )}
        <button onClick={snoozeInstallPrompt} className="min-h-11 min-w-11 text-base font-medium text-brand">
          {t('install.notNow')}
        </button>
      </div>
    </section>
  )
}
