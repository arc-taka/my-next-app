import type { Metadata } from 'next'
import Link from 'next/link'
import './globals.css'
import { CheckSquare, CloudSun, Info, Layers, Sparkles } from 'lucide-react'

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
        {/* 全ページ共通ヘッダー */}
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

        {/* ★アップグレードしたモダン・フッター */}
        <footer className="border-t bg-background/80 backdrop-blur mt-16">
          <div className="max-w-md mx-auto px-4 py-8 space-y-6">
            {/* 上段：ブランド名とナビゲーション */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <div className="bg-primary/10 text-primary p-1 rounded">
                    <Layers className="h-3.5 w-3.5" />
                  </div>
                  <span>MyApp</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  日々のタスクと天気をスマートに管理
                </p>
              </div>

              <div className="flex gap-4 text-xs font-medium text-muted-foreground">
                <Link href="/" className="hover:text-foreground transition">
                  ToDo
                </Link>
                <Link href="/weather" className="hover:text-foreground transition">
                  お天気
                </Link>
                <Link href="/about" className="hover:text-foreground transition">
                  About
                </Link>
              </div>
            </div>

            {/* 中段：技術スタックのミニバッジ */}
            <div className="flex flex-wrap gap-1.5">
              {['Next.js 16', 'React', 'TypeScript', 'Supabase', 'shadcn/ui'].map((tech) => (
                <span
                  key={tech}
                  className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground border"
                >
                  {tech}
                </span>
              ))}
            </div>

            {/* 下段：稼働ステータスインジケーター ＆ コピーライト */}
            <div className="pt-4 border-t flex justify-between items-center text-[11px] text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span>All systems operational</span>
              </div>

              <span className="flex items-center gap-1">
                <Sparkles className="h-3 w-3 text-primary" />
                © 2026 MyApp
              </span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  )
}
