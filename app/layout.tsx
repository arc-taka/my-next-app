import type { Metadata } from 'next'
import Link from 'next/link'
import './globals.css'
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});


// ブラウザのタブに表示されるタイトルと説明文（SEO設定）
export const metadata: Metadata = {
  title: 'My Next.js App | ToDo & お天気',
  description: 'Next.js と React で作成した学習用Webアプリ',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ja" className={cn("font-sans", geist.variable)}>
      <body className="min-h-screen flex flex-col">
        {/* ★全ページ共通のヘッダー */}
        <header className="bg-slate-800 text-white shadow">
          <nav className="max-w-md mx-auto px-4 py-3 flex justify-between items-center">
            <Link href="/" className="font-bold text-lg hover:text-blue-300 transition">
              MyApp
            </Link>

            <div className="flex gap-4 text-sm">
              <Link href="/" className="hover:text-blue-300 transition">
                ToDo
              </Link>
              <Link href="/weather" className="hover:text-blue-300 transition">
                お天気
              </Link>
              <Link href="/about" className="hover:text-blue-300 transition">
                About
              </Link>
            </div>
          </nav>
        </header>

        {/* ★ここに各ページ（page.tsx）の中身が差し込まれる */}
        <div className="flex-1">
          {children}
        </div>

        {/* ★全ページ共通のフッター */}
        <footer className="text-center text-xs text-gray-400 py-6 border-t border-gray-200 mt-12">
          © 2026 My Next.js App
        </footer>
      </body>
    </html>
  )
}
