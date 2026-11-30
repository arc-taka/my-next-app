import type { Metadata } from 'next'
import Link from 'next/link'
import './globals.css'
import { CheckSquare, CloudSun, Info, Layers } from 'lucide-react'

export const metadata: Metadata = {
  title: 'MyApp | クラウド同期 ToDo & リアルタイムお天気',
  description: 'Next.js 16 + Supabase + shadcn/ui で構築したフルスタックWebアプリケーション',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ja">
      <body className="min-h-screen flex flex-col bg-muted/20 text-foreground antialiased">
        {/* ★全ページ共通ヘッダー（ガラス風の半透明固定バー） */}
        <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur">
          <nav className="max-w-md mx-auto px-4 h-14 flex justify-between items-center">
            <Link
              href="/"
              className="font-bold text-base flex items-center gap-2 text-foreground hover:opacity-80 transition"
            >
              <div className="bg-primary text-primary-foreground p-1.5 rounded-md">
                <Layers className="h-4 w-4" />
              </div>
              <span>MyApp</span>
            </Link>

            <div className="flex items-center gap-1 sm:gap-2 text-xs font-medium">
              <Link
                href="/"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition"
              >
                <CheckSquare className="h-3.5 w-3.5" />
                <span>ToDo</span>
              </Link>
              <Link
                href="/weather"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition"
              >
                <CloudSun className="h-3.5 w-3.5" />
                <span>お天気</span>
              </Link>
              <Link
                href="/about"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition"
              >
                <Info className="h-3.5 w-3.5" />
                <span>About</span>
              </Link>
            </div>
          </nav>
        </header>

        {/* 各ページ本体 */}
        <div className="flex-1">
          {children}
        </div>

        {/* ★全ページ共通フッター */}
        <footer className="text-center text-xs text-muted-foreground py-6 border-t bg-background mt-12">
          Built with Next.js 16, Supabase &amp; shadcn/ui
        </footer>
      </body>
    </html>
  )
}
