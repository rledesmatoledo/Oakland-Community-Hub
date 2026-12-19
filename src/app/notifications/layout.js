import { getT } from '@/i18n/server'

export async function generateMetadata() {
  const t = await getT()
  return { title: `${t('notifications.title')} · Oakland Hub` }
}

export default function NotificationsLayout({ children }) {
  return children
}
