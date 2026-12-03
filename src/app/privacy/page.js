import BackLink from '@/components/BackLink'
import { linkClass } from '@/components/AuthShell'

export const metadata = {
  title: 'Privacy · Oakland Hub',
}

function Section({ title, children }) {
  return (
    <section className="py-6 flex flex-col gap-3">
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

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-canvas text-ink font-body">
      <div className="max-w-[640px] mx-auto px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] text-base leading-relaxed">
        <BackLink />
        <h1 className="font-display font-extrabold text-3xl tracking-[-0.02em] leading-tight mt-2">Privacy</h1>
        <p className="text-sm text-muted mt-1">Last updated December 2026 · Beta</p>

        <div className="mt-2 divide-y divide-line">
          <Section title="The short version">
            <p>
              Oakland Hub is a small, independent neighborhood board for Oakland. We collect as
              little as we can, we don&apos;t sell your data, and we don&apos;t run ads or tracking.
            </p>
          </Section>

          <Section title="What we collect">
            <List>
              <li>Your email and password. Your password is stored in scrambled form, so we can&apos;t see it.</li>
              <li>Your username and Oakland zip code.</li>
              <li>What you post: posts, comments, upvotes, and reports.</li>
            </List>
            <p>
              We don&apos;t ask for your real name, address, phone number, location, or immigration
              status.
            </p>
          </Section>

          <Section title="Anonymous posts">
            <p>
              When you post anonymously, other users can&apos;t see who wrote it. Our database still
              links the post to your account so we can handle abuse reports and delete your posts if
              you delete your account.
            </p>
          </Section>

          <Section title="Safety data">
            <p>
              The Safety tab shows public Oakland Police Department data from the City of
              Oakland&apos;s open data portal. We show it at the block level only, never exact
              addresses.
            </p>
          </Section>

          <Section title="Services we use">
            <List>
              <li>Supabase stores accounts and posts.</li>
              <li>Vercel hosts the site.</li>
              <li>Cloudflare Turnstile checks that sign-ups aren&apos;t bots.</li>
              <li>Resend sends account emails, like confirmations and password resets.</li>
              <li>
                Ticketmaster and the City of Oakland&apos;s meeting calendar provide event listings.
                We don&apos;t send them your information; tapping an event opens their site.
              </li>
            </List>
            <p>
              These services may log basic technical info like IP addresses to keep things running
              and secure.
            </p>
          </Section>

          <Section title="Legal requests">
            <p>
              Other than the services listed above, we don&apos;t share your information with
              anyone unless the law requires it. Because we collect so little, there is little we
              could share.
            </p>
          </Section>

          <Section title="Deleting your account">
            <p>
              Email <Email /> from the email on your account and ask us to delete it. We&apos;ll
              delete your account, posts, comments, upvotes, and reports within 30 days.
            </p>
          </Section>

          <Section title="Who can use Oakland Hub">
            <p>You must be at least 18 years old.</p>
          </Section>

          <Section title="Changes to this page">
            <p>
              If we change how Oakland Hub handles your information, we&apos;ll update this page and
              the &quot;Last updated&quot; date. For big changes, we&apos;ll also post a notice in
              the app.
            </p>
          </Section>

          <Section title="Contact">
            <p>Questions? Email <Email />.</p>
          </Section>
        </div>

        <p className="border-t border-line text-sm text-muted text-center pt-6">
          Made in Oakland · Not affiliated with the City of Oakland
        </p>
      </div>
    </main>
  )
}
