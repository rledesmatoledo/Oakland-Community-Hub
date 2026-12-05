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

