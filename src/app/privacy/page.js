import BackLink from '@/components/BackLink'
import { rich } from '@/i18n/rich'
import { getT } from '@/i18n/server'
import { linkClass } from '@/components/AuthShell'

export async function generateMetadata() {
  const t = await getT()
  return { title: `${t('privacy.title')} · Oakland Hub` }
}

function Section({ id, title, children }) {
  return (
    <section id={id} className="py-6 flex flex-col gap-3 scroll-mt-4">
      <h2 className="font-display font-bold text-xl text-ink tracking-[-0.01em]">{title}</h2>
      {children}
    </section>
  )
}

function List({ children }) {
  return <ul className="list-disc pl-5 flex flex-col gap-1.5">{children}</ul>
}

function Email() {
  return <a href="mailto:hello@theoaklandhub.org" className={linkClass}>hello@theoaklandhub.org</a>
}

export default async function PrivacyPage() {
  const t = await getT()
  return (
    <main className="min-h-screen bg-canvas text-ink font-body">
      <div className="max-w-[640px] mx-auto px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] text-base leading-relaxed">
        <BackLink />
        <h1 className="font-display font-extrabold text-3xl tracking-[-0.02em] leading-tight mt-2">{t('privacy.title')}</h1>
        <p className="text-sm text-muted mt-1">{t('privacy.updated')}</p>

        <div className="mt-2 divide-y divide-line">
          <Section title={t('privacy.short.title')}>
            <p>{t('privacy.short.text')}</p>
          </Section>

          <Section title={t('privacy.collect.title')}>
            <List>
              <li>{t('privacy.collect.1')}</li>
              <li>{t('privacy.collect.2')}</li>
              <li>{t('privacy.collect.3')}</li>
            </List>
            <p>{t('privacy.collect.text')}</p>
          </Section>

          <Section title={t('privacy.anonymous.title')}>
            <p>{t('privacy.anonymous.text')}</p>
          </Section>

          <Section title={t('privacy.safety.title')}>
            <p>{t('privacy.safety.text')}</p>
          </Section>

          {/* Only services active right now. When a news outlet (src/content/news-sources.json)
              or Ticketmaster (TICKETMASTER_API_KEY) is turned on, add a line for it here,
              in en.json and es.json, and update "Last updated". */}
          <Section title={t('privacy.services.title')}>
            <List>
              <li>{t('privacy.services.1')}</li>
              <li>{t('privacy.services.2')}</li>
              <li>{t('privacy.services.analytics')}</li>
              <li>{t('privacy.services.3')}</li>
              <li>{t('privacy.services.4')}</li>
              <li>{t('privacy.services.5')}</li>
            </List>
            <p>{t('privacy.services.text')}</p>
          </Section>

          <Section title={t('privacy.legal.title')}>
            <p>{t('privacy.legal.text')}</p>
          </Section>

          {/* Linked from notifications ("See rules"): the closest thing to house rules for now */}
          <Section id="moderation" title={t('privacy.moderation.title')}>
            <p>{t('privacy.moderation.text')}</p>
          </Section>

          <Section title={t('privacy.notifications.title')}>
            <p>{t('privacy.notifications.text')}</p>
            <List>
              <li>{t('privacy.notifications.1')}</li>
              <li>{t('privacy.notifications.2')}</li>
              <li>{t('privacy.notifications.3')}</li>
              <li>{t('privacy.notifications.4')}</li>
            </List>
          </Section>

          <Section title={t('privacy.deleting.title')}>
            <p>{rich(t('privacy.deleting.text'), { email: <Email /> })}</p>
          </Section>

          <Section title={t('privacy.who.title')}>
            <p>{t('privacy.who.text')}</p>
          </Section>

          <Section title={t('privacy.changes.title')}>
            <p>{t('privacy.changes.text')}</p>
          </Section>

          <Section title={t('privacy.contact.title')}>
            <p>{rich(t('privacy.contact.text'), { email: <Email /> })}</p>
          </Section>
        </div>

        <p className="border-t border-line text-sm text-muted text-center pt-6">
          {t('common.madeIn')}
        </p>
      </div>
    </main>
  )
}
