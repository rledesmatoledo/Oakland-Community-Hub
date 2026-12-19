'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useEffect, useRef, useState } from 'react'

function DeleteDialog({ message, onCancel, onConfirm }) {
  const { t } = useLanguage()
  const ref = useRef(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()   // gives focus back
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={message}
      // Escape key or Android back
      onCancel={e => {
        e.preventDefault()
        onCancel()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm bg-surface border border-line rounded-xl p-4 backdrop:bg-ink/40"
    >
      <p className="text-base text-ink">{message}</p>
      <div className="mt-4 flex justify-end gap-3">
        <button
          onClick={onCancel}
          className="min-h-11 px-5 rounded-[10px] border border-field-border text-base font-medium text-ink"
        >
          {t('common.cancel')}
        </button>
        <button
          disabled={deleting}
          onClick={() => {
            setDeleting(true)
            onConfirm()
          }}
          className="min-h-11 px-5 rounded-[10px] bg-danger text-base font-semibold text-white disabled:opacity-50"
        >
          {t('common.delete')}
        </button>
      </div>
    </dialog>
  )
}

const itemClass = 'block w-full min-h-11 px-4 text-left text-base whitespace-nowrap'

// "···" menu on posts and comments: Delete on your own, Report on other people's, and
// Mute notifications on every post. The delete, report and mute state lives in lib/usePostActions.js.
// del: { kind, id, postId, message } or null. report: reportPropsFor result or null.
// mute: mutePropsFor result, posts only.
export default function MoreMenu({ del, report, mute, deleteProps }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    function handlePointerDown(e) {
      if (!ref.current?.contains(e.target)) setOpen(false)
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const key = del && `${del.kind}-${del.id}`

  return (
    <span className="ml-auto inline-flex items-center gap-3">
      {del && deleteProps.deleteErrors[key] && (
        <span className="text-sm text-danger">{t('delete.error')}</span>
      )}
      {mute?.notice && (
        <span role="status" className={`text-sm ${mute.notice.error ? 'text-danger' : 'text-muted'}`}>
          {t(mute.notice.key)}
        </span>
      )}
      <span ref={ref} className="relative">
        <button
          onClick={() => {
            if (!open) mute?.onCheck()
            setOpen(!open)
          }}
          aria-label={t('menu.more')}
          aria-expanded={open}
          className="w-11 h-11 -mr-2 flex items-center justify-center text-lg font-bold text-muted hover:text-ink"
        >
          <span aria-hidden="true">···</span>
        </button>
        {open && (
          // Opens upward so the bottom nav and reply bar never cover it
          <span className="absolute right-0 bottom-full z-10 block min-w-36 bg-surface border border-line rounded-xl">
            {mute && (
              // Disabled until we know whether it's muted
              <button
                disabled={mute.muted === undefined || mute.saving}
                onClick={() => {
                  setOpen(false)
                  mute.onToggle()
                }}
                className={`${itemClass} text-ink disabled:text-muted`}
              >
                {t(mute.muted ? 'menu.unmute' : 'menu.mute')}
              </button>
            )}
            {del && (
              <button
                onClick={() => {
                  setOpen(false)
                  deleteProps.onRequestDelete(key)
                }}
                className={`${itemClass} text-danger`}
              >
                {t('common.delete')}
              </button>
            )}
            {report && (
              <button
                disabled={report.status === 'done'}
                onClick={() => {
                  setOpen(false)
                  report.onToggle()
                }}
                className={`${itemClass} ${report.status === 'done' ? 'text-muted' : 'text-ink'}`}
              >
                {t(report.status === 'done' ? 'menu.reported' : 'menu.report')}
              </button>
            )}
          </span>
        )}
      </span>
      {del && deleteProps.confirmDelete === key && (
        <DeleteDialog
          message={del.message}
          onCancel={deleteProps.onCancelDelete}
          onConfirm={() => deleteProps.onDelete(del.kind, del.id, del.postId)}
        />
      )}
    </span>
  )
}
