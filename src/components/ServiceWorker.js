'use client'
import { useEffect } from 'react'

// Registers public/sw.js, which keeps /rights-card available offline.
// Production only: dev builds change their files on every edit.
export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').catch(error => console.log(error))
  }, [])
  return null
}
