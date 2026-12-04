'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useRef, useState } from 'react'
import AuthorName from './AuthorName'
import PostActions from './PostActions'
import CommentThread, { commentAuthor } from './CommentThread'
import { formatDate } from '@/i18n'
import { topLevelId } from '@/lib/comments'
import ReplyBar from './ReplyBar'
import { CategoryTag, postAuthor } from './PostCard'

// Full-screen view of one post and its replies.
export default function PostDetail({
  post,
  backLabel,
  onBack,
  actionProps,
  comments,
  replyTo,
  onReplyTo,
  commentText,
  onCommentTextChange,
  commentAnonymous,
  onCommentAnonymousChange,
  onAddComment,
  sendingReply,
  replyError,
  deleteProps,
  reportPropsFor,
}) {
  const { lang, t } = useLanguage()
  const inputRef = useRef(null)
  const [expanded, setExpanded] = useState(() => new Set())   // comments showing all replies
  const replyingTo = replyTo && comments?.find(c => c.id === replyTo && !c.is_hidden)

  function expand(commentId) {
    setExpanded(prev => new Set(prev).add(commentId))
  }

  function handleSend() {
    const parentId = replyingTo ? topLevelId(replyingTo, comments) : null
    // So the new reply isn't hidden behind "View more"
    if (parentId) expand(parentId)
    onAddComment(parentId)
  }

  function handleReplyTo(commentId) {
    onReplyTo(commentId)
    inputRef.current?.focus()
  }

  return (
    <div className="px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(12rem+env(safe-area-inset-bottom))]">
      <button onClick={onBack} className="min-h-11 text-base font-medium text-brand">
        ‹ {backLabel}
      </button>

      <article className="mt-2 pb-2 border-b border-line">
        <div className="flex items-center justify-between gap-3">
          <CategoryTag category={post.category} />
          <span className="text-sm text-muted">
            {formatDate(lang, post.created_at)}
          </span>
        </div>
        <p className="font-display font-bold text-2xl leading-snug tracking-[-0.01em] text-ink mt-3">
          {post.content}
        </p>
        <p className="text-sm text-muted mt-3"><AuthorName item={post} name={postAuthor(post, t)} /></p>
        <div className="mt-1">
          <PostActions post={post} {...actionProps} />
        </div>
      </article>

      <CommentThread
        postId={post.id}
        comments={comments}
        replyTo={replyTo}
        onReplyTo={handleReplyTo}
        expanded={expanded}
        onExpand={expand}
        canReply={!post.is_hidden}
        reportPropsFor={reportPropsFor}
        deleteProps={deleteProps}
      />

      {!post.is_hidden && (
        <ReplyBar
          text={commentText}
          onTextChange={onCommentTextChange}
          anonymous={commentAnonymous}
          onAnonymousChange={onCommentAnonymousChange}
          onSend={handleSend}
          sending={sendingReply}
          error={replyError}
          replyingTo={replyingTo ? commentAuthor(replyingTo, t) : null}
          onCancelReply={() => onReplyTo(null)}
          inputRef={inputRef}
        />
      )}
    </div>
  )
}
