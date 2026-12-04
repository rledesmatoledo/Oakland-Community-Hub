'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { LANG_COOKIE, translate } from './index'

const LanguageContext = createContext(null)

function saveCookie(lang) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${LANG_COOKIE}=${lang}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`
}

export function LanguageProvider({ initialLang, children }) {
  const router = useRouter()
  const [lang, setLangState] = useState(initialLang)

  const setLang = useCallback(next => {
    saveCookie(next)
    setLangState(next)
    document.documentElement.lang = next
    router.refresh()   // server pages, like Privacy
  }, [router])

  // First visit: no saved choice yet
  useEffect(() => {
    if (new RegExp(`(^|; )${LANG_COOKIE}=(en|es)(;|$)`).test(document.cookie)) return
    const detected = navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en'
    if (detected === initialLang) saveCookie(detected)
    else Promise.resolve().then(() => setLang(detected))
  }, [initialLang, setLang])

  const value = useMemo(
    () => ({ lang, setLang, t: (key, params) => translate(lang, key, params) }),
    [lang, setLang]
  )
  return <LanguageContext value={value}>{children}</LanguageContext>
}

// { lang, setLang, t }
export function useLanguage() {
  return useContext(LanguageContext)
}
