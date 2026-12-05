'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useState, useEffect, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import BottomNav from '@/components/BottomNav'
import Header from '@/components/Header'
import AroundOakland from '@/components/AroundOakland'
import FeedFilters from '@/components/FeedFilters'
import HelpTab from '@/components/HelpTab'
import ComposeView from '@/components/ComposeView'
import InstallPrompt from '@/components/InstallPrompt'
import PostCard from '@/components/PostCard'
import PostDetail from '@/components/PostDetail'
import SafetyTab from '@/components/SafetyTab'
import MeTab from '@/components/MeTab'
import { FEED_FILTERS } from '@/lib/categories'
import { usePostActions } from '@/lib/usePostActions'
import { isRateLimited } from '@/lib/rateLimit'
import { isBlocked } from '@/lib/blocked'

const REFRESH_THROTTLE_MS = 10_000   // focus / visibility refetches
const REFRESH_INTERVAL_MS = 60_000   // while the page is visible
const EVENTS_REFRESH_MS = 60 * 60_000
const NEWS_REFRESH_MS = 30 * 60_000
const PULL_DISTANCE_PX = 70

function feedPostsQuery(supabase) {
  return supabase
    .from('feed_posts')
    .select('*')
    .order('created_at', { ascending: false })
}

export default function HomePage() {
  const { t } = useLanguage()
  const [activeTab, setActiveTab] = useState('feed')
  const [user, setUser] = useState(null)
  const router = useRouter()
  const supabase = createClient()
  const [posts, setPosts] = useState([])
  const [postsLoaded, setPostsLoaded] = useState(false)
  const [content, setContent] = useState('')
  const [category, setCategory] = useState('general')
  const [isAnonymous, setIsAnonymous] = useState(true)
  const [composeOpen, setComposeOpen] = useState(false)
  const [posting, setPosting] = useState(false)
  const [postError, setPostError] = useState(false)
  const [openPostId, setOpenPostId] = useState(null)   // post shown in Post detail
  const [fromYourPosts, setFromYourPosts] = useState(false)   // open post came from /me/posts
  const [commentText, setCommentText] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [comments, setComments] = useState({})
  const [commentAnonymous, setCommentAnonymous] = useState(true)
  const [sendingReply, setSendingReply] = useState(false)
  const [replyError, setReplyError] = useState(false)
  const [profile, setProfile] = useState(null)
  const [profileLoaded, setProfileLoaded] = useState(false)
  const [feedFilter, setFeedFilter] = useState('all')
  const feedScrollY = useRef(null)   // where the feed was scrolled before opening Compose/detail

  const [refreshing, setRefreshing] = useState(false)   // pull-to-refresh in progress
  const [reloads, setReloads] = useState(0)   // bumped after posting, upvoting or deleting
  const ignoreLoads = useRef(false)    // true after unmount, so late responses are dropped
  const [events, setEvents] = useState([])   // "Around Oakland" strip
  const lastEventsLoadAt = useRef(0)
  const [news, setNews] = useState({ headlines: [], loadedAt: 0 })
  const lastNewsLoadAt = useRef(0)
  const lastLoadAt = useRef(0)
  const loadCount = useRef(0)
  const newestApplied = useRef(0)

  const loadFeed = useCallback(async () => {
    const loadNumber = ++loadCount.current
    lastLoadAt.current = Date.now()
    const { data, error } = await feedPostsQuery(supabase)
    if (ignoreLoads.current) return
    if (error || !data) {
      // Keep showing the old list
      console.log(error)
      return
    }
    // A slow, older response must not replace a newer list
    if (loadNumber < newestApplied.current) return
    newestApplied.current = loadNumber
    setPosts(data)
    setPostsLoaded(true)
    // Close Post detail if its post is gone
    setOpenPostId(id => (id && !data.some(p => p.id === id) ? null : id))
  }, [supabase])

  const getComments = useCallback(async postId => {
    const { data, error } = await supabase
      .from('feed_comments')
      .select('*')
      .eq('post_id', postId)
      .order('created_at', { ascending: true })
    if (error) console.log(error)
    setComments(prev => ({ ...prev, [postId]: data || [] }))
  }, [supabase])

  // The feed works the same without events, so errors just keep the old ones
  const loadEvents = useCallback(async () => {
    lastEventsLoadAt.current = Date.now()
    try {
      const res = await fetch('/api/events')
      if (!res.ok) return
      const data = await res.json()
      if (!ignoreLoads.current) setEvents(data.events)
    } catch (error) {
      console.log(error)
    }
  }, [])

  // Same as events: the feed works without headlines, so errors keep the old ones
  const loadNews = useCallback(async () => {
    lastNewsLoadAt.current = Date.now()
    try {
      const res = await fetch('/api/news')
      if (!res.ok) return
      const data = await res.json()
      if (!ignoreLoads.current) setNews({ headlines: data.headlines, loadedAt: Date.now() })
    } catch (error) {
      console.log(error)
    }
  }, [])

  useEffect(() => {
    // Set to true on unmount so late responses are dropped
    let ignore = false
    ignoreLoads.current = false

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (ignore) return
      if (!user) {
        router.push('/login')
        return
      }
      setUser(user)

      // Coming back from Your posts: /?tab=me, or /?post=<id> to open one
      const params = new URLSearchParams(window.location.search)
      const linkedPost = params.get('post')
      if (params.get('tab') === 'me') setActiveTab('me')
      if (linkedPost) {
        setOpenPostId(linkedPost)
        setFromYourPosts(true)
        getComments(linkedPost)
      }
      if (window.location.search) window.history.replaceState(null, '', '/')

      // Only load the feed once we know someone is signed in
      loadFeed()
      loadEvents()
      loadNews()

      supabase
        .from('profiles')
        .select('username, zip_code')
        .eq('id', user.id)
        .maybeSingle()
        .then(({ data, error }) => {
          if (ignore) return
          if (error) console.log(error)
          setProfile(data)
          setProfileLoaded(true)
        })
    })

    return () => {
      ignore = true
      ignoreLoads.current = true
    }
  }, [supabase, router, loadFeed, loadEvents, loadNews, getComments])

  // Reload after one of our own changes
  useEffect(() => {
    if (reloads > 0) loadFeed()
  }, [reloads, loadFeed])

  function requestReload() {
    setReloads(n => n + 1)
  }

  // Keep the feed fresh: when the app comes back, and every minute while visible
  useEffect(() => {
    if (!user) return
    let timer = null

    function refetchIfDue() {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - lastEventsLoadAt.current >= EVENTS_REFRESH_MS) loadEvents()
      if (Date.now() - lastNewsLoadAt.current >= NEWS_REFRESH_MS) loadNews()
      if (Date.now() - lastLoadAt.current < REFRESH_THROTTLE_MS) return
      loadFeed()
    }
    function stopTimer() {
      clearInterval(timer)
      timer = null
    }
    function startTimer() {
      stopTimer()
      timer = setInterval(refetchIfDue, REFRESH_INTERVAL_MS)
    }
    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        refetchIfDue()
        startTimer()
      } else {
        stopTimer()
      }
    }

    if (document.visibilityState === 'visible') startTimer()
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('focus', refetchIfDue)
    return () => {
      stopTimer()
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('focus', refetchIfDue)
    }
  }, [user, loadFeed, loadEvents, loadNews])

  // The post shown in Post detail (gone if it was deleted)
  const openPost = openPostId ? posts.find(p => p.id === openPostId) : null
  const fullView = composeOpen ? 'compose' : openPost ? 'detail' : null

  // Pull-to-refresh. Touch events only, and passive, so scrolling is never blocked.
  const canPull = Boolean(user) && activeTab === 'feed' && !fullView
  useEffect(() => {
    if (!canPull) return
    let start = null
    let pulling = false   // a pull refresh is already running

    function handleStart(e) {
      const atTop = window.scrollY <= 0
      start = atTop && !pulling && e.touches.length === 1
        ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
        : null
    }
    async function handleMove(e) {
      if (!start) return
      const dx = e.touches[0].clientX - start.x
      const dy = e.touches[0].clientY - start.y
      // Second finger, scrolling the list, or a sideways swipe: not a pull
      if (e.touches.length > 1 || window.scrollY > 0 || dy < -10 || Math.abs(dx) > Math.max(dy, 10)) {
        start = null
        return
      }
      if (dy <= PULL_DISTANCE_PX) return
      start = null
      pulling = true
      setRefreshing(true)
      try {
        await loadFeed()
      } finally {
        pulling = false
        if (!ignoreLoads.current) setRefreshing(false)
      }
    }
    function handleEnd() {
      start = null
    }

    // Stop Android's own pull-to-refresh from reloading the whole page
    const root = document.documentElement
    const oldOverscroll = root.style.overscrollBehaviorY
    root.style.overscrollBehaviorY = 'contain'

    const passive = { passive: true }
    window.addEventListener('touchstart', handleStart, passive)
    window.addEventListener('touchmove', handleMove, passive)
    window.addEventListener('touchend', handleEnd, passive)
    window.addEventListener('touchcancel', handleEnd, passive)
    return () => {
      root.style.overscrollBehaviorY = oldOverscroll
      window.removeEventListener('touchstart', handleStart, passive)
      window.removeEventListener('touchmove', handleMove, passive)
      window.removeEventListener('touchend', handleEnd, passive)
      window.removeEventListener('touchcancel', handleEnd, passive)
    }
  }, [canPull, loadFeed])

  // Back on the feed: return to where it was scrolled
  useEffect(() => {
    if (fullView || feedScrollY.current == null) return
    window.scrollTo(0, feedScrollY.current)
    feedScrollY.current = null
  }, [fullView])

  function leaveFeed() {
    if (activeTab === 'feed' && !fullView) feedScrollY.current = window.scrollY
    window.scrollTo(0, 0)
  }

  function openCompose() {
    leaveFeed()
    setActiveTab('feed')
    setOpenPostId(null)
    setPostError(false)
    setComposeOpen(true)
  }

  function openPostDetail(postId) {
    leaveFeed()
    setOpenPostId(postId)
    setFromYourPosts(false)
    setReplyTo(null)
    setCommentText('')
    setReplyError(false)
    getComments(postId)
  }

  async function createPost() {
    if (!content.trim() || posting) return
    setPosting(true)
    setPostError(false)
    const { error } = await supabase.from('posts').insert({
      user_id: user?.id,
      content,
      category,
      is_anonymous: isAnonymous,
    })
    setPosting(false)
    if (error) {
      // Keep the draft so nothing is lost
      console.log(error)
      setPostError(isRateLimited(error) ? 'rate_limit' : isBlocked(error) ? 'blocked' : true)
      return
    }
    setContent('')
    setIsAnonymous(true)
    setComposeOpen(false)
    requestReload()
  }

  async function addComment(postId, parentId = null) {
    if (!commentText.trim() || sendingReply) return
    setSendingReply(true)
    setReplyError(false)
    const { error } = await supabase.from('comments').insert({
      user_id: user?.id,
      post_id: postId,
      content: commentText,
      is_anonymous: commentAnonymous,
      parent_id: parentId,
    })
    setSendingReply(false)
    if (error) {
      // Keep the text so nothing is lost
      console.log(error)
      setReplyError(isRateLimited(error) ? 'rate_limit' : isBlocked(error) ? 'blocked' : true)
      return
    }
    setCommentText('')
    setCommentAnonymous(true)
    setReplyTo(null)
    getComments(postId)
  }

  const { actionPropsFor, reportPropsFor, deleteProps } = usePostActions({
    supabase,
    user,
    onPostsChanged: requestReload,
    onPostDeleted: id => setOpenPostId(openId => (openId === id ? null : openId)),
    onCommentsChanged: getComments,
  })

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  const activeFilter = FEED_FILTERS.find(f => f.key === feedFilter)
  const visiblePosts = activeFilter.category
    ? posts.filter(p => p.category === activeFilter.category)
    : posts

  if (fullView === 'compose') {
    return (
      <div className="min-h-screen">
        <ComposeView
          content={content}
          onContentChange={setContent}
          category={category}
          onCategoryChange={setCategory}
          isAnonymous={isAnonymous}
          onAnonymousChange={setIsAnonymous}
          onPost={createPost}
          onCancel={() => setComposeOpen(false)}
          posting={posting}
          postError={postError}
        />
      </div>
    )
  }

  if (fullView === 'detail') {
    return (
      <div className="min-h-screen">
        <PostDetail
          post={openPost}
          backLabel={t(fromYourPosts ? 'yourPosts.title' : 'nav.feed')}
          // replace, so the phone's back button doesn't reopen this screen
          onBack={() => (fromYourPosts ? router.replace('/me/posts') : setOpenPostId(null))}
          actionProps={actionPropsFor(openPost)}
          comments={comments[openPost.id]}
          replyTo={replyTo}
          onReplyTo={commentId => {
            setReplyTo(commentId)   // null cancels; typed text is kept either way
            setReplyError(false)
          }}
          commentText={commentText}
          onCommentTextChange={setCommentText}
          commentAnonymous={commentAnonymous}
          onCommentAnonymousChange={setCommentAnonymous}
          onAddComment={parentId => addComment(openPost.id, parentId)}
          sendingReply={sendingReply}
          replyError={replyError}
          deleteProps={deleteProps}
          reportPropsFor={reportPropsFor}
        />
      </div>
    )
  }

  return (
    <div className="min-h-screen">

      <Header zipCode={profile?.zip_code} loading={!profileLoaded} onCompose={openCompose} />

      <div className="p-4 pb-[calc(5rem+env(safe-area-inset-bottom))]">
        {activeTab === 'feed' && (
          <div>
            {refreshing && (
              <p role="status" className="text-sm text-muted text-center pb-3">{t('feed.refreshing')}</p>
            )}
            {user && <InstallPrompt />}
            <AroundOakland events={events} news={news} />
            <FeedFilters activeFilter={feedFilter} onFilterChange={setFeedFilter} />

            {posts.length === 0 ? (
              <p className="text-base text-muted text-center mt-8">{t('feed.empty')}</p>
            ) : visiblePosts.length === 0 ? (
              <p className="text-base text-muted text-center mt-8">
                {t('feed.emptyFilter', { filter: t(activeFilter.labelKey) })}
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {visiblePosts.map(post => (
                  <PostCard
                    key={post.id}
                    post={post}
                    // Loaded comments are fresher than the count from the last feed fetch
                    replyCount={comments[post.id]?.length ?? post.comment_count}
                    onOpen={() => openPostDetail(post.id)}
                    actionProps={actionPropsFor(post)}
                  />
                ))}
                <p className="text-sm text-muted text-center py-6">
                  {t('feed.end')}
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'safety' && <SafetyTab />}
        {activeTab === 'help' && <HelpTab />}
        {activeTab === 'me' && (
          <MeTab
            profile={profile}
            loading={!profileLoaded}
            postCount={postsLoaded ? posts.filter(p => p.is_mine).length : null}
            onLogout={handleLogout}
          />
        )}
      </div>

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />

    </div>
  )
}
