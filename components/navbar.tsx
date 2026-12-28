import Link from 'next/link'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { signOut } from '@/app/auth/actions'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
  ChevronDown,
  LogOut,
  UtensilsCrossed,
  ChefHat,
} from 'lucide-react'

export async function Navbar() {
  await connection()
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile } = await supabase
    .from('profiles')
    .select('name, role')
    .eq('id', user.id)
    .single()
  const isAdmin = profile?.role === 'admin'

  return (
    <header className="border-b bg-background/95 backdrop-blur sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          {/* ロゴ部分 */}
          <Link
            href="/"
            className="flex items-center gap-2 font-bold text-lg text-foreground tracking-tight"
          >
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10">
              <UtensilsCrossed className="size-4 text-primary" />
            </div>
            <span>店舗管理</span>
          </Link>

          {/* メニューリンク（Base UI 対応 DropdownMenu） */}
          <nav className="flex flex-wrap items-center gap-1 text-sm font-medium">
            {/* ① 店舗・オーダー関連ドロップダウン */}
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground outline-none cursor-pointer">
                <LayoutGrid className="size-4" />
                <span>オーダー・フロア</span>
                <ChevronDown className="size-3.5 opacity-70" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-52">
                <DropdownMenuItem
                  render={<Link href="/table" />}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <LayoutGrid className="size-4 text-muted-foreground" />
                  <span>フロア・テーブル管理</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  render={<Link href="/reservations" />}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <CalendarCheck2 className="size-4 text-muted-foreground" />
                  <span>予約管理</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  render={<Link href="/kitchen" />}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <ChefHat className="size-4 text-muted-foreground" />
                  <span>キッチンモニター</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  render={<Link href="/menu" />}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <UtensilsCrossed className="size-4 text-muted-foreground" />
                  <span>メニュー・在庫管理</span>
                </DropdownMenuItem>
                {isAdmin && (
                  <DropdownMenuItem
                    render={<Link href="/sales" />}
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <BarChart3 className="size-4 text-muted-foreground" />
                    <span>日次・月次売上集計</span>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* ② シフト関連ドロップダウン */}
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground outline-none cursor-pointer">
                <CalendarDays className="size-4" />
                <span>シフト</span>
                <ChevronDown className="size-3.5 opacity-70" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48">
                <DropdownMenuItem
                  render={<Link href="/shifts" />}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <CalendarDays className="size-4 text-muted-foreground" />
                  <span>週間シフト表</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  render={<Link href="/requests" />}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <Clock className="size-4 text-muted-foreground" />
                  <span>希望シフト提出</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* ③ 勤怠関連ドロップダウン */}
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground outline-none cursor-pointer">
                <Timer className="size-4" />
                <span>勤怠</span>
                <ChevronDown className="size-3.5 opacity-70" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-52">
                <DropdownMenuItem
                  render={<Link href="/kiosk" />}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <Timer className="size-4 text-muted-foreground" />
                  <span>勤怠タイムレコーダー</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  render={<Link href="/attendance" />}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <ClipboardCheck className="size-4 text-muted-foreground" />
                  <span>勤怠実績・打刻修正</span>
                </DropdownMenuItem>
                {isAdmin && (
                  <DropdownMenuItem
                    render={<Link href="/attendance/monthly" />}
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <FileSpreadsheet className="size-4 text-muted-foreground" />
                    <span>月次勤怠集計・CSV</span>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* ④ スタッフ管理 */}
            <Link
              href="/staff"
              className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Users className="size-4" />
              <span>スタッフ管理</span>
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-sm">
            <span className="font-medium text-foreground">
              {profile?.name ?? 'ゲスト'}
            </span>
            <Badge variant={isAdmin ? 'default' : 'secondary'}>
              {isAdmin ? '店長' : 'スタッフ'}
            </Badge>
          </div>
          <form action={signOut}>
            <Button type="submit" variant="outline" size="sm">
              <LogOut className="size-4 mr-1.5" />
              ログアウト
            </Button>
          </form>
        </div>
      </div>
    </header>
  )
}
