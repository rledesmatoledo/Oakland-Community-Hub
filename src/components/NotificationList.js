'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import Link from 'next/link'
import { rich } from '@/i18n/rich'
import RelativeTime from './RelativeTime'

const SNIPPET_LENGTH = 60   // my_notifications() cuts the post to this many characters

// The sentence for one notification. May contain {name}, filled in by the caller.
// last_actor_name is the newest non-anonymous commenter; null when there isn't one.
function notificationText(n, t) {
  if (n.kind === 'post_comments' || n.kind === 'thread_reply') {
    const base = n.kind === 'post_comments' ? 'notifications.postComments' : 'notifications.threadReply'
    if (n.last_actor_name) {
      return n.count > 1 ? t(`${base}.nameOthers`, { count: n.count - 1 }) : t(`${base}.name`)
    }
    return n.count > 1 ? t(`${base}.many`, { count: n.count }) : t(`${base}.someone`)
  }
  if (n.kind === 'report_kept') return t('notifications.reportKept')
  if (n.kind === 'report_removed') return t('notifications.reportRemoved')
  return t('notifications.contentRemoved')
}

const ICON_PATHS = {
  // speech bubble
  post_comments: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z" />,
  // reply arrow
  thread_reply: <><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>,
  // check
  report_kept: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  // shield
  report_removed: <path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z" />,
  // alert
  content_removed: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5" /><path d="M12 16.5h.01" /></>,
}

function KindIcon({ kind }) {
  const danger = kind === 'content_removed'
  return (
    <span className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center ${
      danger ? 'bg-danger/10 text-danger' : 'bg-brand/10 text-brand'
    }`} aria-hidden="true">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        {ICON_PATHS[kind] ?? ICON_PATHS.post_comments}
      </svg>
    </span>
  )
}

// unread: unread when this screen loaded (they're marked read right after)
function NotificationRow({ n, unread }) {
  const { t } = useLanguage()
  const body = (
    <>
      <KindIcon kind={n.kind} />
      <span className="flex-1 min-w-0">
        <span className="block text-base text-ink">
          {rich(notificationText(n, t), {
            name: <span className="font-semibold">{n.last_actor_name}</span>,
          })}
        </span>
        {n.snippet && (
          <span className="block text-sm text-muted mt-0.5 break-words">
            “{n.snippet}{n.snippet.length >= SNIPPET_LENGTH ? '…' : ''}”
          </span>
        )}
        <span className="block text-sm text-muted mt-0.5">
          <RelativeTime datetime={n.updated_at} />
        </span>
      </span>
      {unread && (
        <span className="w-2 h-2 mt-2 rounded-full bg-brand flex-shrink-0">
          <span className="sr-only">{t('notifications.unread')}</span>
        </span>
      )}
    </>
  )
  const rowClass = 'flex items-start gap-3 px-4 py-3'

  return (
    <li className={unread ? 'bg-brand/5' : ''}>
      {/* Opens the post the same way Your posts does; no post (gone or hidden): not tappable */}
      {n.post_id ? (
        <Link href={`/?post=${n.post_id}&from=notifications`} className={`${rowClass} hover:bg-canvas`}>
          {body}
        </Link>
      ) : (
        <div className={rowClass}>{body}</div>
      )}
      {n.kind === 'content_removed' && (
        // Lines up with the text, past the icon. Outside the row link, so links aren't nested.
        <Link href="/privacy#moderation" className="-mt-2 mb-1 ml-[3.75rem] inline-flex items-center min-h-11 text-sm font-medium text-brand underline">
          {t('notifications.seeRules')}
        </Link>
      )}
    </li>
  )
}

export function NotificationGroup({ title, items, unread }) {
  return (
    <section className="mt-6">
      <h2 className="text-sm font-semibold text-muted mb-2">{title}</h2>
      <ul className="bg-surface border border-line rounded-xl divide-y divide-line overflow-hidden">
        {items.map(n => <NotificationRow key={n.id} n={n} unread={unread} />)}
      </ul>
    </section>
  )
}
