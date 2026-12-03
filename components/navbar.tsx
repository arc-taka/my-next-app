import Link from 'next/link'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { signOut } from '@/app/auth/actions'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  CalendarDays,
  Clock,
  Users,
  LayoutGrid,
  LogOut,
  UtensilsCrossed,
} from 'lucide-react'

export async function Navbar() {
  await connection()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile } = await supabase.from('profiles').select('name, role').eq('id', user.id).single()
  const isAdmin = profile?.role === 'admin'

  return (
    <header className="border-b bg-background/95 backdrop-blur sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          {/* ロゴ部分 */}
          <Link href="/" className="flex items-center gap-2 font-bold text-lg text-foreground tracking-tight">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10">
              <UtensilsCrossed className="size-4 text-primary" />
            </div>
            <span>シフト管理</span>
          </Link>

          {/* メニューリンク（4項目に統一） */}
          <nav className="flex flex-wrap items-center gap-1 text-sm font-medium">
            <Link
              href="/shifts"
              className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <CalendarDays className="size-4" />
              <span>週間シフト表</span>
            </Link>
            <Link
              href="/requests"
              className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Clock className="size-4" />
              <span>希望シフト提出</span>
            </Link>
            <Link
              href="/table"
              className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <LayoutGrid className="size-4" />
              <span>フロア管理</span>
            </Link>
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
            <span className="font-medium text-foreground">{profile?.name ?? 'ゲスト'}</span>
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
