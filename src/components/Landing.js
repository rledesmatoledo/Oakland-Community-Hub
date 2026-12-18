'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import Link from 'next/link'
import { rich } from '@/i18n/rich'
import LanguageToggle from './LanguageToggle'
import OakLogo from './OakLogo'
import { linkClass } from './AuthShell'

// "/" for visitors who aren't signed in. Signed-in people go straight to the Feed.
export default function Landing() {
  const { t } = useLanguage()
  return (
    <main className="min-h-screen flex flex-col bg-canvas text-ink font-body px-4 pt-[env(safe-area-inset-top)] pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div className="flex justify-end text-sm">
        <LanguageToggle compact />
      </div>

      <div className="flex-1 flex flex-col justify-center items-center text-center py-8">
        <div className="flex items-center gap-2">
          <OakLogo size={40} />
          <span className="font-display font-bold text-2xl tracking-[-0.01em]">Oakland Hub</span>
        </div>
        <h1 className="font-display font-extrabold text-4xl tracking-[-0.02em] leading-tight mt-8">
          {t('landing.headline')}
        </h1>
        <p className="text-lg text-muted mt-3">{t('landing.subhead')}</p>

        <Link
          href="/signup"
          className="mt-8 w-full h-14 flex items-center justify-center rounded-[10px] bg-accent text-ink text-lg font-semibold"
        >
          {t('landing.join')}
        </Link>
        <p className="text-base text-muted mt-3">
          {rich(t('landing.haveAccount'), {
            link: <Link href="/login" className={`${linkClass} inline-flex items-center min-h-11`}>{t('landing.signIn')}</Link>,
          })}
        </p>
        <Link href="/rights-card" className="text-sm font-medium text-danger underline underline-offset-2 inline-flex items-center min-h-11">
          {t('landing.rightsCard')}
        </Link>

        <p className="text-sm text-muted mt-6">
          {t('landing.trust')}{' · '}
          <Link href="/privacy" className={`${linkClass} inline-flex items-center min-h-11`}>{t('landing.privacy')}</Link>
        </p>
      </div>

      <p className="text-sm text-muted text-center">{t('common.madeIn')}</p>
    </main>
  )
}
