'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import BackLink from '@/components/BackLink'
import { NotificationGroup } from '@/components/NotificationList'

export default function NotificationsPage() {
  const { t } = useLanguage()
  const router = useRouter()
  const supabase = createClient()
  const [user, setUser] = useState(null)
  const [items, setItems] = useState(null)   // null while loading
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let ignore = false
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (ignore) return
      if (!user) router.push('/login')
      else setUser(user)
    })
    return () => { ignore = true }
  }, [supabase, router])

  // my_notifications() also deletes old rows, so it's a normal (POST) rpc call.
  // Then everything is marked read, which clears the bell; this screen keeps
  // showing what was unread, from the read_at values just loaded.
  useEffect(() => {
    if (!user) return
    let ignore = false
    supabase.rpc('my_notifications').then(({ data, error }) => {
      if (ignore) return
      if (error) {
        console.log(error)
        setFailed(true)
        return
      }
      setItems(data ?? [])
      if (data?.some(n => !n.read_at)) {
        supabase.rpc('mark_notifications_read').then(({ error }) => {
          if (error) console.log(error)
        })
      }
    })
    return () => { ignore = true }
  }, [supabase, user])

  const fresh = items?.filter(n => !n.read_at) ?? []
  const earlier = items?.filter(n => n.read_at) ?? []

  return (
    <main className="min-h-screen bg-canvas text-ink font-body">
      <div className="px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <BackLink />
        <h1 className="font-display font-extrabold text-3xl tracking-[-0.02em] leading-tight mt-2">
          {t('notifications.title')}
        </h1>

        {!items ? (
          <p role={failed ? 'alert' : 'status'} className="text-base text-muted text-center mt-8">
            {t(failed ? 'notifications.error' : 'notifications.loading')}
          </p>
        ) : items.length === 0 ? (
          <p className="text-base text-muted text-center mt-8">{t('notifications.empty')}</p>
        ) : (
          <>
            {fresh.length > 0 && <NotificationGroup title={t('notifications.new')} items={fresh} unread />}
            {earlier.length > 0 && <NotificationGroup title={t('notifications.earlier')} items={earlier} unread={false} />}
          </>
        )}

        {items && (
          <p className="text-sm text-muted text-center mt-8">{t('notifications.footer')}</p>
        )}
      </div>
    </main>
  )
}
