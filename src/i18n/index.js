import en from './en.json'
import es from './es.json'

const DICTIONARIES = { en, es }

export const LANG_COOKIE = 'lang'
export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
]

export const isLang = value => value === 'en' || value === 'es'

export const hasKey = key => Object.hasOwn(en, key)

// t('key', { name }) fills {name}. With a `count`, uses key_one or key_other.
export function translate(lang, key, params = {}) {
  const fullKey = params.count !== undefined && hasKey(`${key}_other`)
    ? `${key}_${Number(params.count) === 1 ? 'one' : 'other'}`
    : key
  const text = DICTIONARIES[lang][fullKey] ?? en[fullKey] ?? key
  return text.replace(/\{(\w+)\}/g, (match, name) => params[name] ?? match)
}

// Same as "12/3/2026" in English. Spanish spells the month out, because day and
// month order would be ambiguous.
export function formatDate(lang, date) {
  return lang === 'es'
    ? new Date(date).toLocaleDateString('es-US', { day: 'numeric', month: 'short', year: 'numeric' })
    : new Date(date).toLocaleDateString('en-US')
}
