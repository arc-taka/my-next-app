import { Suspense } from 'react'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card'
import {
  CalendarDays,
  Clock,
  Users,
  LayoutGrid,
  ArrowRight,
  Loader2,
} from 'lucide-react'

async function DashboardContent() {
  await connection()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('name, role').eq('id', user.id).single()
  const isAdmin = profile?.role === 'admin'

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          こんにちは、{profile?.name ?? 'ゲスト'} さん
        </h1>
        <p className="text-sm text-muted-foreground">
          {isAdmin
            ? '店長アカウントでログイン中です。シフトの作成・公開やフロア・スタッフ管理が行えます。'
            : 'スタッフアカウントでログイン中です。確定シフトの確認や希望シフトの提出、フロア状況の確認が行えます。'}
        </p>
      </div>

      {/* 4カード対応レスポンシブグリッド */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link href="/shifts" className="group block">
          <Card className="h-full transition-all group-hover:border-primary/50 group-hover:shadow-sm">
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <CalendarDays className="size-5" />
                </div>
                <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all" />
              </div>
              <CardTitle className="text-lg">週間シフト表</CardTitle>
              <CardDescription className="leading-relaxed">
                {isAdmin
                  ? 'ドラッグ＆ドロップでシフトを作成・編集し、スタッフへ公開します。'
                  : '確定・公開された店舗の週間シフト表を確認できます。'}
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/requests" className="group block">
          <Card className="h-full transition-all group-hover:border-primary/50 group-hover:shadow-sm">
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <Clock className="size-5" />
                </div>
                <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all" />
              </div>
              <CardTitle className="text-lg">希望シフト提出</CardTitle>
              <CardDescription className="leading-relaxed">
                1週間分の出勤希望日時とメモをまとめて提出・修正できます。
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/table" className="group block">
          <Card className="h-full transition-all group-hover:border-primary/50 group-hover:shadow-sm">
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <LayoutGrid className="size-5" />
                </div>
                <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all" />
              </div>
              <CardTitle className="text-lg">フロア・テーブル管理</CardTitle>
              <CardDescription className="leading-relaxed">
                座席の空き状況や滞在時間の管理、座席レイアウトの編集が行えます。
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href="/staff" className="group block">
          <Card className="h-full transition-all group-hover:border-primary/50 group-hover:shadow-sm">
            <CardHeader className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                  <Users className="size-5" />
                </div>
                <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all" />
              </div>
              <CardTitle className="text-lg">スタッフ管理</CardTitle>
              <CardDescription className="leading-relaxed">
                {isAdmin
                  ? 'スタッフの担当ポジション・時給・管理者権限を編集します。'
                  : '店舗のスタッフ一覧と担当ポジションを確認できます。'}
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>
      </div>
    </main>
  )
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>読み込み中...</span>
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  )
}
