'use client'
import { useLanguage } from '@/i18n/LanguageProvider'

// Fixed reply bar at the bottom of Post detail.
export default function ReplyBar({
  text,
  onTextChange,
  anonymous,
  onAnonymousChange,
  onSend,
  sending,
  error,
  replyingTo,
  onCancelReply,
  inputRef,
}) {
  const { t } = useLanguage()
  return (
    <form
      onSubmit={e => {
        e.preventDefault()
        onSend()
      }}
      className="fixed bottom-0 inset-x-0 mx-auto max-w-[480px] bg-surface border-t border-line px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
    >
      {replyingTo && (
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 truncate text-sm text-muted">{t('reply.to', { name: replyingTo })}</span>
          <button
            type="button"
            onClick={onCancelReply}
            aria-label={t('reply.cancel')}
            className="w-11 h-11 -mr-3 flex items-center justify-center flex-shrink-0 text-muted"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      )}
      {error && (
        <p className="text-sm text-danger pt-1 pb-2">
          {t(error === 'rate_limit' ? 'error.rateLimit'
            : error === 'blocked' ? 'error.blocked'
            : 'reply.error')}
        </p>
      )}
      <div className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={e => onTextChange(e.target.value)}
          placeholder={t(replyingTo ? 'reply.placeholderReply' : 'reply.placeholderPost')}
          aria-label={t('reply.label')}
          className="flex-1 min-w-0 min-h-11 border border-field-border rounded-[10px] px-3 text-base text-ink placeholder:text-muted outline-none focus:border-brand"
        />
        <button
          type="submit"
          disabled={!text.trim() || sending}
          className="min-h-11 px-5 rounded-[10px] bg-accent text-ink font-semibold flex-shrink-0 disabled:opacity-50"
        >
          {t('reply.send')}
        </button>
      </div>
      <label className="flex flex-wrap items-center gap-x-2 min-h-11 cursor-pointer">
        <input
          type="checkbox"
          checked={anonymous}
          onChange={e => onAnonymousChange(e.target.checked)}
          className="w-4 h-4 accent-brand"
        />
        <span className="text-sm text-ink">{t('reply.anonymous')}</span>
        <span className="text-sm text-muted">
          {t(anonymous ? 'reply.anonymousOn' : 'reply.anonymousOff')}
        </span>
      </label>
    </form>
  )
}
