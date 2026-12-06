import { notFound } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabaseServer'
import { getT } from '@/i18n/server'
import ModPage from '@/components/mod/ModPage'

export async function generateMetadata() {
  const t = await getT()
  return { title: `${t('mod.title')} · Oakland Hub` }
}

// Admins only. Everyone else, signed in or not, gets the normal 404, and the
// database functions check admins again on every call.
export default async function ModerationRoute() {
  const supabase = await createServerSupabase()
  const { data, error } = await supabase.rpc('is_admin')
  if (error || data !== true) notFound()
  return <ModPage />
}
