'use client'
import { useLanguage } from '@/i18n/LanguageProvider'

const REPORT_REASONS = ['spam', 'harassment', 'misinformation', 'other']

// Report reasons and result message for a post or comment.
// `report` comes from reportPropsFor in lib/usePostActions.js.
export default function ReportPicker({ kind, report }) {
  const { t } = useLanguage()
  return (
    <>
      {report.isOpen && (
        <div className="mt-2 border-t border-line-soft pt-3">
          <p className="text-sm text-muted">{t(`report.why.${kind}`)}</p>
          <div className="flex flex-wrap gap-x-5">
            {REPORT_REASONS.map(reason => (
              <button
                key={reason}
                onClick={() => report.onReport(reason)}
                className="min-h-11 text-sm text-ink hover:text-danger"
              >
                {t(`report.${reason}`)}
              </button>
            ))}
            <button onClick={report.onCancel} className="min-h-11 text-sm text-muted">
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
      {report.status === 'done' && (
        <p className="text-sm text-muted mt-1">
          {t(`report.done.${kind}`)}
        </p>
      )}
      {report.status === 'error' && (
        <p className="text-sm text-danger mt-1">{t('report.error')}</p>
      )}
      {report.status === 'rate_limit' && (
        <p className="text-sm text-danger mt-1">{t('error.rateLimit')}</p>
      )}
    </>
  )
}
