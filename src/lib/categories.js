// How stored post categories are shown in the UI (see docs/design.md).
// The database values stay the same; only labels (dictionary keys) and dot colors change.
export const CATEGORY_DISPLAY = {
  general: { labelKey: 'category.general', dot: 'bg-cat-neighbors' },
  safety: { labelKey: 'category.safety', dot: 'bg-cat-safety' },
  events: { labelKey: 'category.events', dot: 'bg-cat-happening' },
  resources: { labelKey: 'category.resources', dot: 'bg-cat-help' },
}

export function categoryDisplay(category) {
  return CATEGORY_DISPLAY[category] || CATEGORY_DISPLAY.general
}

// Feed filter tabs. `category: null` means show everything.
export const FEED_FILTERS = [
  { key: 'all', labelKey: 'filter.all', category: null },
  { key: 'safety', labelKey: 'category.safety', category: 'safety' },
  { key: 'neighbors', labelKey: 'category.general', category: 'general' },
]

// Categories offered in Compose (stored values). "events" and "resources" are no longer
// offered, but old posts with them still render.
export const COMPOSE_CATEGORIES = ['safety', 'general']
