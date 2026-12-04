'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import AuthorName from './AuthorName'
import PostActions from './PostActions'
import { formatDate } from '@/i18n'
import { categoryDisplay } from '@/lib/categories'

export function postAuthor(post, t) {
  return post.is_anonymous
    ? `${t('post.anonymous')} · ${post.zip_code || 'Oakland'}`
    : post.author_name || t('common.resident')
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

// One post in the feed. Tapping the text or the replies label opens Post detail.
export default function PostCard({ post, replyCount, onOpen, actionProps }) {
  const { lang, t } = useLanguage()
  return (
    <article className="bg-surface border border-line rounded-xl p-4">

      {/* category + date */}
      <div className="flex items-center justify-between gap-3">
        <CategoryTag category={post.category} />
        <span className="text-sm text-muted">
          {formatDate(lang, post.created_at)}
        </span>
      </div>

      {/* post text: opens detail */}
      <button onClick={onOpen} className="block w-full text-left text-base text-ink mt-2">
        {post.content}
      </button>

      {/* author */}
      <p className="text-sm text-muted mt-2"><AuthorName item={post} name={postAuthor(post, t)} /></p>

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
