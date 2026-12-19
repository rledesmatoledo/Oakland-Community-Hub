'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { Fragment, useState, useEffect, useRef, useCallback } from 'react'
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
import PrivacyNotice from '@/components/PrivacyNotice'
import SafetyTab from '@/components/SafetyTab'
import MeTab from '@/components/MeTab'
import { FEED_FILTERS } from '@/lib/categories'
import { usePostActions } from '@/lib/usePostActions'
import { isRateLimited } from '@/lib/rateLimit'
import { isBlocked } from '@/lib/blocked'
import { monthKey, monthLabel } from '@/lib/timeAgo'
import { useNow } from '@/lib/useNow'
import { loadNeedsReviewCount } from '@/lib/mod'
import { useUnreadNotifications } from '@/lib/useUnreadNotifications'
import Landing from '@/components/Landing'
import OakLogo from '@/components/OakLogo'

const REFRESH_THROTTLE_MS = 10_000   // focus / visibility refetches
const REFRESH_INTERVAL_MS = 60_000   // while the page is visible
const EVENTS_REFRESH_MS = 60 * 60_000
const NEWS_REFRESH_MS = 30 * 60_000
const PULL_DISTANCE_PX = 70
const PAGE_SIZE = 25

// Post detail opened from another page: its back button goes there
const BACK_LABELS = { mod: 'mod.title', yourPosts: 'yourPosts.title', notifications: 'notifications.title' }
const BACK_ROUTES = { mod: '/mod', yourPosts: '/me/posts', notifications: '/notifications' }

// One page of the feed, newest first: the first page, or the posts older than
// `before`. Asks for one extra row, which says whether there's another page.
function feedPageQuery(supabase, filterKey, before = null) {
  const category = FEED_FILTERS.find(f => f.key === filterKey)?.category
  let query = supabase.from('feed_posts').select('*')
  if (category) query = query.eq('category', category)
  if (before) query = query.lt('created_at', before)
  return query.order('created_at', { ascending: false }).range(0, PAGE_SIZE)
}

// Shows a month heading before this post: it starts a new month, and that month isn't the current one
function startsOldMonth(posts, i, currentMonth) {
  const month = monthKey(posts[i].created_at)
  return month !== currentMonth && (i === 0 || month !== monthKey(posts[i - 1].created_at))
}

export default function HomePage() {
  const { lang, t } = useLanguage()
  const now = useNow()
  const [activeTab, setActiveTab] = useState('feed')
  const [user, setUser] = useState(null)
  const [signedOut, setSignedOut] = useState(false)   // show the landing page
  const router = useRouter()
  const supabase = createClient()
  // Loaded pages for the current filter; hasMore when there are older posts to load
  const [feed, setFeed] = useState({ posts: [], hasMore: false })
  const posts = feed.posts
  const [postsLoaded, setPostsLoaded] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState(false)
  const [extraPost, setExtraPost] = useState(null)   // a post fetched on its own, e.g. linked from Your posts
  const [myPostCount, setMyPostCount] = useState(null)
  const [content, setContent] = useState('')
  const [category, setCategory] = useState('general')
  const [isAnonymous, setIsAnonymous] = useState(true)
  const [composeOpen, setComposeOpen] = useState(false)
  const [posting, setPosting] = useState(false)
  const [postError, setPostError] = useState(false)
  const [openPostId, setOpenPostId] = useState(null)   // post shown in Post detail
  const [openedFrom, setOpenedFrom] = useState(null)   // 'yourPosts', 'mod' or 'notifications' when the open post came from a link
  const [modCount, setModCount] = useState(null)   // items needing review; null unless an admin
  const [commentText, setCommentText] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [comments, setComments] = useState({})
  const [commentAnonymous, setCommentAnonymous] = useState(true)
  const [sendingReply, setSendingReply] = useState(false)
  const [replyError, setReplyError] = useState(false)
  const [profile, setProfile] = useState(null)
  const [profileLoaded, setProfileLoaded] = useState(false)
  const [savingNotifyReplies, setSavingNotifyReplies] = useState(false)
  const [notifyRepliesError, setNotifyRepliesError] = useState(false)
  const unreadCount = useUnreadNotifications(supabase, Boolean(user))
  const [feedFilter, setFeedFilter] = useState('all')
  const filterRef = useRef('all')   // the filter loads are for, so answers for an old filter are dropped
  const feedScrollY = useRef(null)   // where the feed was scrolled before opening Compose/detail

  const [refreshing, setRefreshing] = useState(false)   // pull-to-refresh in progress
  const [reloads, setReloads] = useState(0)   // bumped after posting, upvoting or deleting
  const ignoreLoads = useRef(false)    // true after unmount, so late responses are dropped
  const [events, setEvents] = useState(null)   // "Around Oakland" strip; null until the first response
  const lastEventsLoadAt = useRef(0)
  const [news, setNews] = useState({ headlines: [], loadedAt: 0 })
  const lastNewsLoadAt = useRef(0)
  const lastLoadAt = useRef(0)
  const loadCount = useRef(0)
  const newestApplied = useRef(0)

  // Loads the first page and merges it in: new posts appear at the top and
  // deleted ones go, while older pages already loaded stay.
  const loadFeed = useCallback(async () => {
    const loadNumber = ++loadCount.current
    const filter = filterRef.current
    lastLoadAt.current = Date.now()
    const { data, error } = await feedPageQuery(supabase, filter)
    if (ignoreLoads.current || filter !== filterRef.current) return
    if (error || !data) {
      // Keep showing the old list
      console.log(error)
      return
    }
    // A slow, older response must not replace a newer list
    if (loadNumber < newestApplied.current) return
    newestApplied.current = loadNumber
    const page = data.slice(0, PAGE_SIZE)
    const morePages = data.length > PAGE_SIZE
    setFeed(prev => {
      if (!morePages) return { posts: page, hasMore: false }
      const oldest = Date.parse(page[page.length - 1].created_at)
      const older = prev.posts.filter(p => Date.parse(p.created_at) < oldest)
      return { posts: [...page, ...older], hasMore: older.length > 0 ? prev.hasMore : true }
    })
    setPostsLoaded(true)
  }, [supabase])

  // The next page, after the oldest post shown
  async function loadMore() {
    const last = posts[posts.length - 1]
    if (loadingMore || !last) return
    const filter = filterRef.current
    setLoadingMore(true)
    setLoadMoreError(false)
    const { data, error } = await feedPageQuery(supabase, filter, last.created_at)
    if (ignoreLoads.current) return
    setLoadingMore(false)
    if (filter !== filterRef.current) return
    if (error || !data) {
      console.log(error)
      setLoadMoreError(true)
      return
    }
    setFeed(prev => {
      // The list was replaced meanwhile: drop this page; the button is still there
      if (prev.posts[prev.posts.length - 1]?.id !== last.id) return prev
      const ids = new Set(prev.posts.map(p => p.id))
      const page = data.slice(0, PAGE_SIZE).filter(p => !ids.has(p.id))
      return { posts: [...prev.posts, ...page], hasMore: data.length > PAGE_SIZE }
    })
  }

  // Back to the first page, e.g. after switching the category filter
  function changeFilter(key) {
    if (key === filterRef.current) return
    filterRef.current = key
    setFeedFilter(key)
    setFeed({ posts: [], hasMore: false })
    setPostsLoaded(false)
    setLoadMoreError(false)
    loadFeed()
  }

  // Refreshes one post wherever it's shown (after an upvote, or opened from a link).
  // Not found means it was deleted or hidden.
  const loadPost = useCallback(async id => {
    const { data, error } = await supabase.from('feed_posts').select('*').eq('id', id).maybeSingle()
    if (ignoreLoads.current) return
    if (error) {
      console.log(error)
      return
    }
    setFeed(prev => ({
      ...prev,
      posts: data ? prev.posts.map(p => (p.id === id ? data : p)) : prev.posts.filter(p => p.id !== id),
    }))
    if (data) {
      setExtraPost(data)
    } else {
      setExtraPost(prev => (prev?.id === id ? null : prev))
      setOpenPostId(open => (open === id ? null : open))
    }
  }, [supabase])

  // For the Me tab; the feed only has the pages loaded so far
  const loadMyPostCount = useCallback(async () => {
    const { count, error } = await supabase
      .from('feed_posts')
      .select('id', { count: 'exact', head: true })
      .eq('is_mine', true)
    if (ignoreLoads.current) return
    if (error) console.log(error)
    else setMyPostCount(count)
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
  // (or, on the first load, end the skeleton with an empty list)
  const loadEvents = useCallback(async () => {
    lastEventsLoadAt.current = Date.now()
    try {
      const res = await fetch('/api/events')
      if (!res.ok) throw new Error(`Events API returned ${res.status}`)
      const data = await res.json()
      if (!ignoreLoads.current) setEvents(data.events)
    } catch (error) {
      console.log(error)
      if (!ignoreLoads.current) setEvents(prev => prev ?? [])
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
        setSignedOut(true)
        return
      }
      setUser(user)

      // Coming back from Your posts: /?tab=me, or /?post=<id> to open one
      // (&from=mod or &from=notifications when opened from those pages).
      // Closing the rights card opened from Help: /?tab=help
      const params = new URLSearchParams(window.location.search)
      const linkedPost = params.get('post')
      if (params.get('tab') === 'me') setActiveTab('me')
      if (params.get('tab') === 'help') setActiveTab('help')
      if (linkedPost) {
        setOpenPostId(linkedPost)
        const from = params.get('from')
        setOpenedFrom(from === 'mod' || from === 'notifications' ? from : 'yourPosts')
        getComments(linkedPost)
        loadPost(linkedPost)   // it may be older than the first page
      }
      if (window.location.search) window.history.replaceState(null, '', '/')

      // Only load the feed once we know someone is signed in
      loadFeed()
      loadMyPostCount()
      loadEvents()

      // Moderators only: everyone else gets false and sees nothing
      supabase.rpc('is_admin').then(async ({ data }) => {
        if (ignore || data !== true) return
        try {
          const count = await loadNeedsReviewCount(supabase)
          if (!ignore) setModCount(count)
        } catch (error) {
          console.log(error)
          if (!ignore) setModCount(0)
        }
      })
      loadNews()

      supabase
        .from('profiles')
        .select('username, zip_code, created_at, notify_replies')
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
  }, [supabase, loadFeed, loadMyPostCount, loadPost, loadEvents, loadNews, getComments])

  // Reload after one of our own changes
  useEffect(() => {
    if (reloads > 0) loadFeed()
  }, [reloads, loadFeed])

  function requestReload() {
    setReloads(n => n + 1)
    loadMyPostCount()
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
  const openPost = !openPostId
    ? null
    : posts.find(p => p.id === openPostId) || (extraPost?.id === openPostId ? extraPost : null)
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
    setOpenedFrom(null)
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
    onPostChanged: loadPost,
    onPostDeleted: id => {
      // It may be on a page the reload doesn't fetch again
      setFeed(prev => ({ ...prev, posts: prev.posts.filter(p => p.id !== id) }))
      setOpenPostId(openId => (openId === id ? null : openId))
    },
    onCommentsChanged: getComments,
  })

  // Me tab switch. Shows the new value right away; puts it back if saving fails.
  async function changeNotifyReplies(value) {
    if (savingNotifyReplies) return
    setSavingNotifyReplies(true)
    setNotifyRepliesError(false)
    setProfile(prev => ({ ...prev, notify_replies: value }))
    // RLS turns an update it doesn't allow into "0 rows", not an error, so check the count
    const { error, count } = await supabase
      .from('profiles')
      .update({ notify_replies: value }, { count: 'exact' })
      .eq('id', user.id)
    if (ignoreLoads.current) return
    setSavingNotifyReplies(false)
    if (error || count === 0) {
      if (error) console.log(error)
      setProfile(prev => ({ ...prev, notify_replies: !value }))
      setNotifyRepliesError(true)
    }
  }

  // This device only; other signed-in devices stay signed in
  async function handleLogout() {
    await supabase.auth.signOut({ scope: 'local' })
    router.push('/login')
  }

  const activeFilter = FEED_FILTERS.find(f => f.key === feedFilter)
  const currentMonth = monthKey(now)

  if (signedOut) return <Landing />

  // Sign-in check still running: the oak on the canvas, nothing else
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <OakLogo size={56} />
      </div>
    )
  }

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
          backLabel={t(BACK_LABELS[openedFrom] ?? 'nav.feed')}
          // replace, so the phone's back button doesn't reopen this screen
          onBack={() => (openedFrom ? router.replace(BACK_ROUTES[openedFrom]) : setOpenPostId(null))}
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

      <Header zipCode={profile?.zip_code} loading={!profileLoaded} onCompose={openCompose} unreadCount={unreadCount} />

      <div className="p-4 pb-[calc(5rem+env(safe-area-inset-bottom))]">
        {activeTab === 'feed' && (
          <div>
            {refreshing && (
              <p role="status" className="text-sm text-muted text-center pb-3">{t('feed.refreshing')}</p>
            )}
            {user && <PrivacyNotice />}
            {user && <InstallPrompt />}
            <AroundOakland events={events} news={news} />
            <FeedFilters activeFilter={feedFilter} onFilterChange={changeFilter} />

            {!postsLoaded ? null : posts.length === 0 ? (
              <p className="text-base text-muted text-center mt-8">
                {activeFilter.category
                  ? t('feed.emptyFilter', { filter: t(activeFilter.labelKey) })
                  : t('feed.empty')}
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {posts.map((post, i) => (
                  <Fragment key={post.id}>
                    {startsOldMonth(posts, i, currentMonth) && (
                      <h2 className="flex items-center gap-3 pt-3 text-sm font-semibold text-muted">
                        {monthLabel(post.created_at, lang)}
                        <span className="flex-1 border-t border-line" aria-hidden="true" />
                      </h2>
                    )}
                    <PostCard
                      post={post}
                      // Loaded comments are fresher than the count from the last feed fetch
                      replyCount={comments[post.id]?.length ?? post.comment_count}
                      onOpen={() => openPostDetail(post.id)}
                      actionProps={actionPropsFor(post)}
                    />
                  </Fragment>
                ))}
                {feed.hasMore ? (
                  <div className="flex flex-col items-center gap-2 py-4">
                    {loadMoreError && (
                      <p role="alert" className="text-sm text-danger text-center">{t('feed.loadMoreError')}</p>
                    )}
                    <button
                      onClick={loadMore}
                      disabled={loadingMore}
                      className="min-h-11 w-full rounded-[10px] border border-line bg-surface text-base font-medium text-brand hover:bg-canvas active:bg-line-soft disabled:text-muted"
                    >
                      {t(loadingMore ? 'feed.loadingMore' : 'feed.loadMore')}
                    </button>
                  </div>
                ) : (
                  <p className="text-sm text-muted text-center py-6">
                    {t('feed.end')}
                  </p>
                )}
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
            postCount={myPostCount}
            modCount={modCount}
            onNotifyRepliesChange={changeNotifyReplies}
            notifyRepliesSaving={savingNotifyReplies}
            notifyRepliesError={notifyRepliesError}
            onLogout={handleLogout}
          />
        )}
      </div>

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />

    </div>
  )
}
