import { cookies, headers } from 'next/headers'
import { isLang, LANG_COOKIE, translate } from './index'

// Saved choice, or the browser's preferred language on a first visit
export async function getLang() {
  const saved = (await cookies()).get(LANG_COOKIE)?.value
  if (isLang(saved)) return saved
  const accepted = (await headers()).get('accept-language') || ''
  return accepted.trim().toLowerCase().startsWith('es') ? 'es' : 'en'
}

export async function getT() {
  const lang = await getLang()
  return (key, params) => translate(lang, key, params)
}
