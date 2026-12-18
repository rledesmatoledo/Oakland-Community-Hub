import { Public_Sans } from 'next/font/google'
import RightsCard from '@/components/RightsCard'

// The card's own copy of the body font: the variable version, upright and italic,
// so the extra-bold phrases and the italic line are real faces, not ones the
// browser fakes. Loaded on this page only; the rest of the app keeps 400–700 upright.
const cardFont = Public_Sans({ subsets: ['latin'], style: ['normal', 'italic'] })

// Public: no sign-in, no age check. Also cached by the service worker (public/sw.js)
// so it opens offline.
export const metadata = { title: 'Rights card · Oakland Hub' }

export const viewport = { themeColor: '#B91C1C' }

export default function RightsCardPage() {
  return <RightsCard fontClassName={cardFont.className} />
}
