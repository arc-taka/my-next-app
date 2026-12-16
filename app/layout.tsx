import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Navbar } from '@/components/navbar'
import { NavbarWrapper } from '@/components/navbar-wrapper'
import { Toaster } from '@/components/ui/sonner' // ★ 追加
import './globals.css'

export const metadata: Metadata = {
  title: '店舗管理システム',
  description: 'Next.js 16 + Supabase で構築した飲食店向け店舗管理アプリ',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ja">
      <body className="min-h-screen flex flex-col bg-muted/30 font-sans text-foreground antialiased">
        <Suspense fallback={null}>
          <NavbarWrapper>
            <Navbar />
          </NavbarWrapper>
        </Suspense>

        <div className="flex-1">
          {children}
        </div>

        <Suspense fallback={null}>
          <NavbarWrapper>
            <footer className="border-t bg-background mt-12">
              <div className="max-w-6xl mx-auto px-4 py-6 text-center text-xs text-muted-foreground">
                © 2026 飲食店向け店舗管理システム
              </div>
            </footer>
          </NavbarWrapper>
        </Suspense>

        {/* ★ トースト通知の表示領域を追加 */}
        <Toaster position="bottom-right" richColors />
      </body>
    </html>
  )
}
