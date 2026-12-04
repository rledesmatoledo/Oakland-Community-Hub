'use client'
import { useLanguage } from '@/i18n/LanguageProvider'
import TextTabs from './TextTabs'
import { FEED_FILTERS } from '@/lib/categories'

export default function FeedFilters({ activeFilter, onFilterChange }) {
  const { t } = useLanguage()
  return (
    <TextTabs
      tabs={FEED_FILTERS.map(f => ({ key: f.key, label: t(f.labelKey) }))}
      active={activeFilter}
      onChange={onFilterChange}
      className="mb-4"
    />
  )
}
