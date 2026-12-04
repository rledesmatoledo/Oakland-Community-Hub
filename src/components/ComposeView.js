'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import Switch from './Switch'
import { COMPOSE_CATEGORIES, categoryDisplay } from '@/lib/categories'

// Full-screen compose view, opened from "+ Post" in the header.
export default function ComposeView({
  content,
  onContentChange,
  category,
  onCategoryChange,
  isAnonymous,
  onAnonymousChange,
  onPost,
  onCancel,
  posting,
  postError,
}) {
  const { t } = useLanguage()
  return (
    <div className="px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between">
        <button onClick={onCancel} className="min-h-11 text-base font-medium text-brand">
          {t('common.cancel')}
        </button>
        <h1 className="font-display font-bold text-lg text-ink tracking-[-0.01em]">{t('compose.title')}</h1>
        {/* keeps the title centered */}
        <span className="w-14" aria-hidden="true" />
      </div>

      <fieldset className="mt-4">
        <legend className="text-sm text-muted">{t('compose.category')}</legend>
        <div className="flex flex-wrap gap-x-6 mt-1">
          {COMPOSE_CATEGORIES.map(value => {
            const cat = categoryDisplay(value)
            return (
              <label key={value} className="flex items-center gap-2 min-h-11 cursor-pointer">
                <input
                  type="radio"
                  name="category"
                  value={value}
                  checked={category === value}
                  onChange={() => onCategoryChange(value)}
                  className="w-4 h-4 accent-brand"
                />
                <span className={`w-2 h-2 rounded-full ${cat.dot}`} aria-hidden="true" />
                <span className={`text-base ${category === value ? 'text-ink font-semibold' : 'text-ink'}`}>
                  {t(cat.labelKey)}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <textarea
        value={content}
        onChange={e => onContentChange(e.target.value)}
        placeholder={t('compose.placeholder')}
        aria-label={t('compose.textLabel')}
        rows={6}
        autoFocus
        className="mt-3 w-full bg-surface border border-field-border rounded-[10px] p-3 text-base text-ink placeholder:text-muted outline-none focus:border-brand resize-none"
      />

      <p className="mt-4 border-l-[3px] border-brand pl-3 text-base text-ink">
        {t('compose.tip')}
      </p>

      <div className="mt-5 flex items-start justify-between gap-4">
        <div>
          <p id="anon-label" className="text-base font-medium text-ink">{t('compose.anonymous')}</p>
          <p className="text-sm text-muted">
            {t(isAnonymous ? 'compose.anonymousOn' : 'compose.anonymousOff')}
          </p>
        </div>
        <Switch checked={isAnonymous} onChange={onAnonymousChange} labelledBy="anon-label" />
      </div>

      {postError && (
        <p className="mt-4 text-sm text-danger">
          {t(postError === 'rate_limit' ? 'error.rateLimit'
            : postError === 'blocked' ? 'error.blocked'
            : 'compose.error')}
        </p>
      )}

      <button
        onClick={onPost}
        disabled={!content.trim() || posting}
        className="mt-6 w-full min-h-12 rounded-[10px] bg-accent text-ink text-base font-semibold disabled:opacity-50"
      >
        {t(posting ? 'compose.posting' : 'compose.post')}
      </button>
    </div>
  )
}
