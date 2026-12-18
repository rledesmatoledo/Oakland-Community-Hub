import RightsCard from '@/components/RightsCard'

// Public: no sign-in, no age check. Also cached by the service worker (public/sw.js)
// so it opens offline.
export const metadata = { title: 'Rights card · Oakland Hub' }

export const viewport = { themeColor: '#B91C1C' }

export default function RightsCardPage() {
  return <RightsCard />
}
