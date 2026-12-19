'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import HiddenNote from './HiddenNote'
import MoreMenu from './MoreMenu'
import ReportPicker from './ReportPicker'

// Upvote row with the "···" menu (Mute, and Report or Delete), plus the report reason
// picker. Used by PostCard and PostDetail. `children` go right after the upvote
// button. A hidden post shows a note instead, and keeps only Delete.
export default function PostActions({ post, onToggleUpvote, report, mute, deleteProps, children }) {
  const { t } = useLanguage()
  return (
    <>
      {post.is_hidden && <HiddenNote />}
      <div className="flex items-center gap-5 flex-wrap">
        {!post.is_hidden && (
          <>
            <button
              onClick={onToggleUpvote}
              aria-pressed={post.i_upvoted}
              aria-label={t(post.i_upvoted ? 'post.removeUpvote' : 'post.upvote', { count: post.upvote_count })}
              className={`min-h-11 flex items-center gap-1.5 text-sm font-medium ${
                post.i_upvoted ? 'text-accent-ink' : 'text-muted'
              }`}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill={post.i_upvoted ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/>
                <path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>
              </svg>
              {post.upvote_count}
            </button>
            {children}
          </>
        )}
        <MoreMenu
          del={post.is_mine
            ? { kind: 'post', id: post.id, message: t('delete.post') }
            : null}
          report={post.is_mine ? null : report}
          mute={mute}
          deleteProps={deleteProps}
        />
      </div>

      <ReportPicker kind="post" report={report} />
    </>
  )
}
