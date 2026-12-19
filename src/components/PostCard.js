'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import AuthorName from './AuthorName'
import Avatar from './Avatar'
import PostActions from './PostActions'
import RelativeTime from './RelativeTime'
import { categoryDisplay } from '@/lib/categories'

export function postAuthor(post, t) {
  return post.is_anonymous ? t('post.anonymous') : post.author_name || t('common.resident')
}

export function repliesLabel(count, t) {
  const n = Number(count) || 0
  if (n === 0) return t('post.noReplies')
  return t('post.replies', { count: n })
}

export function CategoryTag({ category }) {
  const { t } = useLanguage()
  const cat = categoryDisplay(category)
  return (
    <span className="flex items-center gap-2 text-sm font-medium text-ink">
      <span className={`w-2 h-2 rounded-full ${cat.dot}`} aria-hidden="true" />
      {t(cat.labelKey)}
    </span>
  )
}

// Top row of a post: avatar, name with zip and time under it, category on the right
export function PostByline({ post, avatarSize }) {
  const { t } = useLanguage()
  const name = postAuthor(post, t)
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <Avatar name={name} anonymous={post.is_anonymous} size={avatarSize} />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink leading-tight"><AuthorName item={post} name={name} /></p>
          <p className="text-sm text-muted leading-tight mt-0.5">
            {post.zip_code || 'Oakland'} · <RelativeTime datetime={post.created_at} className="whitespace-nowrap" />
          </p>
        </div>
      </div>
      <div className="flex-shrink-0 pt-0.5">
        <CategoryTag category={post.category} />
      </div>
    </div>
  )
}

// One post in the feed. Tapping the text or the replies label opens Post detail.
export default function PostCard({ post, replyCount, onOpen, actionProps }) {
  const { t } = useLanguage()
  return (
    <article className="bg-surface border border-line rounded-xl p-4">

      <PostByline post={post} avatarSize={30} />

      {/* post text: opens detail */}
      <button onClick={onOpen} className="block w-full text-left text-base text-ink mt-3">
        {post.content}
      </button>

      <div className="mt-1">
        <PostActions post={post} {...actionProps}>
          <button onClick={onOpen} className="min-h-11 text-sm text-muted hover:text-ink">
            {repliesLabel(replyCount, t)}
          </button>
        </PostActions>
      </div>
    </article>
  )
}
