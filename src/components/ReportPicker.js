import { RATE_LIMIT_MESSAGE } from '@/lib/rateLimit'

const REPORT_REASONS = [
  { value: 'spam', label: 'Spam' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'misinformation', label: 'Misinformation' },
  { value: 'other', label: 'Other' },
]

// Report reasons and result message for a post or comment.
// `report` comes from reportPropsFor in lib/usePostActions.js.
export default function ReportPicker({ kind, report }) {
  return (
    <>
      {report.isOpen && (
        <div className="mt-2 border-t border-line-soft pt-3">
          <p className="text-sm text-muted">Why are you reporting this {kind}?</p>
          <div className="flex flex-wrap gap-x-5">
            {REPORT_REASONS.map(r => (
              <button
                key={r.value}
                onClick={() => report.onReport(r.value)}
                className="min-h-11 text-sm text-ink hover:text-danger"
              >
                {r.label}
              </button>
            ))}
            <button onClick={report.onCancel} className="min-h-11 text-sm text-muted">
              Cancel
            </button>
          </div>
        </div>
      )}
      {report.status === 'done' && (
        <p className="text-sm text-muted mt-1">
          {kind === 'post' ? 'Post' : 'Comment'} reported. Thank you for keeping Oakland Hub safe.
        </p>
      )}
      {report.status === 'error' && (
        <p className="text-sm text-danger mt-1">Couldn&apos;t send report. Please try again.</p>
      )}
      {report.status === 'rate_limit' && (
        <p className="text-sm text-danger mt-1">{RATE_LIMIT_MESSAGE}</p>
      )}
    </>
  )
}
