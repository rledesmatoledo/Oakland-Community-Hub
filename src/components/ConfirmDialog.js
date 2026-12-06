'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import { useEffect, useRef, useState } from 'react'

// Modal "Are you sure?" with Cancel and one confirm button (red when danger).
export default function ConfirmDialog({ message, confirmLabel, danger = false, onCancel, onConfirm }) {
  const { t } = useLanguage()
  const ref = useRef(null)
  const [busy, setBusy] = useState(false)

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
          disabled={busy}
          onClick={() => {
            setBusy(true)
            onConfirm()
          }}
          className={`min-h-11 px-5 rounded-[10px] text-base font-semibold text-white disabled:opacity-50 ${danger ? 'bg-danger' : 'bg-brand'}`}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}
