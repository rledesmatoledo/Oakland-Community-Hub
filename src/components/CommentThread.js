'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import AuthorName from './AuthorName'
import Avatar from './Avatar'
import HiddenNote from './HiddenNote'
import MoreMenu from './MoreMenu'
import ReportPicker from './ReportPicker'
import RelativeTime from './RelativeTime'
import { topLevelId } from '@/lib/comments'

const REPLIES_SHOWN = 2   // per comment, before "View more"

export function commentAuthor(comment, t) {
  return comment.is_anonymous ? t('post.anonymous') : comment.author_name || t('common.resident')
}

function CommentRow({ comment, hasReplies, postId, deleteProps, reportPropsFor, canReply, replyTo, onReplyTo }) {
  const { t } = useLanguage()
  const report = reportPropsFor('comment', comment.id, postId)
  const name = commentAuthor(comment, t)
  return (
    <div className="flex gap-2.5">
      <div className="pt-0.5">
        <Avatar name={name} anonymous={comment.is_anonymous} size={26} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm">
          <span className="font-semibold text-ink"><AuthorName item={comment} name={name} /></span>
          <span className="text-muted"> · <RelativeTime datetime={comment.created_at} /></span>
        </p>
        <p className="text-base text-ink mt-0.5">{comment.content}</p>
        {comment.is_hidden && <HiddenNote />}
        <div className="flex items-center gap-5">
          {canReply && !comment.is_hidden && (
            <button
              onClick={() => onReplyTo(comment.id)}
              aria-pressed={replyTo === comment.id}
              className={`min-h-11 text-sm ${
                replyTo === comment.id ? 'text-brand font-semibold' : 'text-muted hover:text-ink'
              }`}
            >
              {t('comments.reply')}
            </button>
          )}
          <MoreMenu
            del={comment.is_mine
              ? {
                  kind: 'comment',
                  id: comment.id,
                  postId,
                  message: t(hasReplies ? 'delete.commentReplies' : 'delete.comment'),
                }
              : null}
            report={comment.is_mine ? null : report}
            deleteProps={deleteProps}
          />
        </div>
        <ReportPicker kind="comment" report={report} />
      </div>
    </div>
  )
}

// Replies under a post in Post detail: top-level comments as rows with 1px
// dividers, their replies (oldest first) indented 24px with a 1px left line.
// The reply input is the ReplyBar at the bottom of the screen.
export default function CommentThread({
  postId,
  comments,
  replyTo,
  onReplyTo,
  expanded,
  onExpand,
  canReply,
  deleteProps,
  reportPropsFor,
}) {
  const { t } = useLanguage()
  if (!comments) {
    return <p className="text-base text-muted py-4">{t('comments.loading')}</p>
  }
  if (comments.length === 0) {
    return <p className="text-base text-muted py-4">{t('comments.empty')}</p>
  }

  const threads = new Map()   // top-level id -> its replies
  const topLevel = []
  for (const comment of comments) {
    const topId = topLevelId(comment, comments)
    if (topId === comment.id) {
      topLevel.push(comment)
      continue
    }
    // Hidden parent: hold its place where its first reply comes in
    if (!threads.has(topId) && !comments.some(c => c.id === topId)) {
      topLevel.push({ id: topId, isPlaceholder: true })
    }
    threads.set(topId, [...(threads.get(topId) || []), comment])
  }
  const rowProps = { postId, deleteProps, reportPropsFor, canReply, replyTo, onReplyTo }

  return (
    <ul className="divide-y divide-line">
      {topLevel.map(comment => {
        const replies = threads.get(comment.id) || []
        const shown = expanded.has(comment.id) ? replies : replies.slice(0, REPLIES_SHOWN)
        const hiddenCount = replies.length - shown.length
        return (
          <li key={comment.id} className="py-3">
            {comment.isPlaceholder ? (
              <p className="text-base text-muted py-2">{t('comments.hidden')}</p>
            ) : (
              <CommentRow comment={comment} hasReplies={replies.length > 0} {...rowProps} />
            )}
            {replies.length > 0 && (
              <div className="ml-2 mt-1 pl-[15px] border-l border-line">
                <ul className="flex flex-col gap-3">
                  {shown.map(reply => (
                    <li key={reply.id}>
                      <CommentRow
                        comment={reply}
                        hasReplies={comments.some(c => c.parent_id === reply.id)}
                        {...rowProps}
                      />
                    </li>
                  ))}
                </ul>
                {hiddenCount > 0 && (
                  <button
                    onClick={() => onExpand(comment.id)}
                    className="min-h-11 text-sm font-medium text-brand"
                  >
                    {t('comments.viewMore', { count: hiddenCount })}
                  </button>
                )}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
