import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import { isLang, LANG_COOKIE } from '@/i18n'

export async function proxy(request) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  await supabase.auth.getUser()

  // Safari drops cookies set by page scripts after 7 days, so renew the language
  // choice from the server. Page loads only: a slower background request could
  // otherwise bring back the old choice right after someone switches.
  const lang = request.cookies.get(LANG_COOKIE)?.value
  if (isLang(lang) && request.headers.get('sec-fetch-dest') === 'document') {
    response.cookies.set(LANG_COOKIE, lang, {
      path: '/',
      maxAge: 31536000,
      sameSite: 'lax',
      secure: request.nextUrl.protocol === 'https:',
    })
  }
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}