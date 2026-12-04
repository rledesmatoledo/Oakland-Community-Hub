'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
// Author of a post or comment, with a "You" tag on your own. `name` is what
// everyone else sees; ownership comes only from is_mine in the database views.
export default function AuthorName({ item, name }) {
  const { t } = useLanguage()
  if (!item.is_mine) return name
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      {!item.is_anonymous && name}
      <span className="inline-flex items-center gap-2 font-medium text-brand">
        <span className="w-2 h-2 rounded-full bg-brand" aria-hidden="true" />
        {item.is_anonymous ? t('post.youAnonymous') : t('post.you')}
      </span>
    </span>
  )
}
