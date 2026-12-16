// components/navbar-wrapper.tsx
'use client'

import { usePathname } from 'next/navigation'

export function NavbarWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  // タイムレコーダー画面（/kiosk）とモバイルオーダー画面（/order）ではナビ・フッターを隠す
  if (pathname?.startsWith('/kiosk') || pathname?.startsWith('/order')) {
    return null
  }

  return <>{children}</>
}