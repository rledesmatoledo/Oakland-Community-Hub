'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { usePostActions } from '@/lib/usePostActions'
import PostCard from '@/components/PostCard'

export default function YourPostsPage() {
  const { t } = useLanguage()
  const router = useRouter()
  const supabase = createClient()
  const [user, setUser] = useState(null)
  const [posts, setPosts] = useState(null)   // null while loading
  const [failed, setFailed] = useState(false)
  const [reloads, setReloads] = useState(0)

  useEffect(() => {
    let ignore = false
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (ignore) return
      if (!user) router.push('/login')
      else setUser(user)
    })
    return () => { ignore = true }
  }, [supabase, router])

  useEffect(() => {
    if (!user) return
    let ignore = false
    supabase
      .from('feed_posts')
      .select('*')
      .eq('is_mine', true)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (ignore) return
        if (error) console.log(error)
        // After an error, keep any list already showing
        setFailed(Boolean(error))
        if (data) setPosts(data)
      })
    return () => { ignore = true }
  }, [supabase, user, reloads])

  const reload = useCallback(() => setReloads(n => n + 1), [])
  const { actionPropsFor } = usePostActions({ supabase, user, onPostsChanged: reload })

  return (
    <main className="min-h-screen bg-canvas text-ink font-body">
      <div className="px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <Link href="/?tab=me" className="inline-flex items-center min-h-11 text-base font-medium text-brand">
          ‹ {t('nav.me')}
        </Link>
        <h1 className="font-display font-extrabold text-3xl tracking-[-0.02em] leading-tight mt-2 mb-4">
          {t('yourPosts.title')}
        </h1>

        {!posts ? (
          <p className="text-base text-muted text-center mt-8">
            {t(failed ? 'yourPosts.error' : 'yourPosts.loading')}
          </p>
        ) : posts.length === 0 ? (
          <div className="text-center mt-8">
            <p className="text-base text-muted">{t('yourPosts.empty')}</p>
            <Link href="/" className="inline-flex items-center min-h-11 text-base font-medium text-brand">
              {t('yourPosts.goToFeed')}
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {posts.map(post => (
              <PostCard
                key={post.id}
                post={post}
                replyCount={post.comment_count}
                onOpen={() => router.push(`/?post=${post.id}`)}
                actionProps={actionPropsFor(post)}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  )
}
