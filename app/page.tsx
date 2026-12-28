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
  CalendarCheck2,
  Clock,
  Users,
  LayoutGrid,
  Timer,
  ClipboardCheck,
  FileSpreadsheet,
  BarChart3,
  ArrowRight,
  Loader2,
  ChefHat,
  UtensilsCrossed,
} from 'lucide-react'

async function DashboardContent() {
  await connection()
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('name, role')
    .eq('id', user.id)
    .single()
  const isAdmin = profile?.role === 'admin'

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-10">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          こんにちは、{profile?.name ?? 'ゲスト'} さん
        </h1>
        <p className="text-sm text-muted-foreground">
          {isAdmin
            ? '店長アカウントでログイン中です。予約・フロア・オーダー・売上からシフト・勤怠・スタッフの管理まで行えます。'
            : 'スタッフアカウントでログイン中です。フロア・予約・キッチン業務や確定シフト、打刻履歴の確認が行えます。'}
        </p>
      </div>

      {/* セクション1：店舗オペレーション・売上（ヘッダー「オーダー・フロア」と対応） */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-foreground tracking-tight">
          店舗オペレーション・売上
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                  座席の空き状況や滞在時間、注文用QRコードの発行・お会計管理が行えます。
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/reservations" className="group block">
            <Card className="h-full transition-all group-hover:border-primary/50 group-hover:shadow-sm">
              <CardHeader className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <CalendarCheck2 className="size-5" />
                  </div>
                  <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all" />
                </div>
                <CardTitle className="text-lg">予約管理</CardTitle>
                <CardDescription className="leading-relaxed">
                  来店予約の登録・確認や、時間帯ごとの予約状況とテーブル割り当てを管理します。
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/kitchen" className="group block">
            <Card className="h-full transition-all group-hover:border-primary/50 group-hover:shadow-sm">
              <CardHeader className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <ChefHat className="size-5" />
                  </div>
                  <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all" />
                </div>
                <CardTitle className="text-lg">キッチンモニター</CardTitle>
                <CardDescription className="leading-relaxed">
                  テーブルからの新規注文をリアルタイムで受信し、調理・提供状況を管理します。
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/menu" className="group block">
            <Card className="h-full transition-all group-hover:border-primary/50 group-hover:shadow-sm">
              <CardHeader className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <UtensilsCrossed className="size-5" />
                  </div>
                  <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all" />
                </div>
                <CardTitle className="text-lg">メニュー・在庫管理</CardTitle>
                <CardDescription className="leading-relaxed">
                  {isAdmin
                    ? '商品の追加・価格変更や、営業中の売り切れステータスをワンタップで切り替えます。'
                    : 'メニュー一覧の確認と、営業中の売り切れステータスの切り替えが行えます。'}
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          {isAdmin && (
            <Link href="/sales" className="group block">
              <Card className="h-full transition-all group-hover:border-primary/50 group-hover:shadow-sm">
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                      <BarChart3 className="size-5" />
                    </div>
                    <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all" />
                  </div>
                  <CardTitle className="text-lg">日次・月次売上集計</CardTitle>
                  <CardDescription className="leading-relaxed">
                    日別・月別の売上実績や客単価、商品別の販売数レポートを確認できます。
                  </CardDescription>
                </CardHeader>
              </Card>
            </Link>
          )}
        </div>
      </section>

      {/* セクション2：シフト・勤怠・スタッフ管理（ヘッダー「シフト」「勤怠」「スタッフ管理」と対応） */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-foreground tracking-tight">
          シフト・勤怠・スタッフ管理
        </h2>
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

          <Link href="/kiosk" className="group block">
            <Card className="h-full transition-all group-hover:border-primary/50 group-hover:shadow-sm">
              <CardHeader className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <Timer className="size-5" />
                  </div>
                  <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all" />
                </div>
                <CardTitle className="text-lg">勤怠タイムレコーダー</CardTitle>
                <CardDescription className="leading-relaxed">
                  店舗タブレット用の打刻画面です。PINコードで出勤・休憩・退勤を記録します。
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          <Link href="/attendance" className="group block">
            <Card className="h-full transition-all group-hover:border-primary/50 group-hover:shadow-sm">
              <CardHeader className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <ClipboardCheck className="size-5" />
                  </div>
                  <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all" />
                </div>
                <CardTitle className="text-lg">勤怠実績・打刻修正</CardTitle>
                <CardDescription className="leading-relaxed">
                  {isAdmin
                    ? '日別の打刻履歴と実働時間の確認、打刻漏れ・ミスの修正が行えます。'
                    : '日別の打刻履歴と自分の実働時間を確認できます。'}
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>

          {isAdmin && (
            <Link href="/attendance/monthly" className="group block">
              <Card className="h-full transition-all group-hover:border-primary/50 group-hover:shadow-sm">
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                      <FileSpreadsheet className="size-5" />
                    </div>
                    <ArrowRight className="size-4 text-muted-foreground group-hover:text-foreground group-hover:translate-x-1 transition-all" />
                  </div>
                  <CardTitle className="text-lg">月次勤怠集計・CSV</CardTitle>
                  <CardDescription className="leading-relaxed">
                    深夜割増を含む月間の労働時間・給与見込を集計し、CSVで出力します。
                  </CardDescription>
                </CardHeader>
              </Card>
            </Link>
          )}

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
                    ? 'スタッフの担当ポジション・時給・打刻PIN・管理者権限を編集します。'
                    : '店舗のスタッフ一覧と担当ポジションを確認できます。'}
                </CardDescription>
              </CardHeader>
            </Card>
          </Link>
        </div>
      </section>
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
