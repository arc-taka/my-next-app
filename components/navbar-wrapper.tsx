// components/navbar-wrapper.tsx
'use client'

import { usePathname } from 'next/navigation'

export function NavbarWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  // タイムレコーダー画面（/kiosk）ではスタッフの誤操作防止のためナビゲーションを隠す
  if (pathname?.startsWith('/kiosk')) {
    return null
  }

  return <>{children}</>
}
