import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2, UtensilsCrossed } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { buttonVariants } from '@/components/ui/button'
import { MenuManager } from './menu-manager'

async function MenuContent() {
  await connection()
  const supabase = await createClient()

  // 1. ログインユーザー取得
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // 2. 自分のプロフィール（権限確認用）を取得（staff/page.tsx と同じロジック）
  const { data: myProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  const isAdmin = myProfile?.role === 'admin'

  // 3. カテゴリと商品一覧を初期取得（sort_order 順に統一）
  const [{ data: categories }, { data: items }] = await Promise.all([
    supabase.from('menu_categories').select('*').order('sort_order', { ascending: true }),
    supabase
      .from('menu_items')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
  ])

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <UtensilsCrossed className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              メニュー・在庫管理
            </h1>
            <p className="text-sm text-muted-foreground">
              {isAdmin
                ? '商品の追加・価格変更や、営業中の「売切」ステータスを切り替えられます'
                : 'メニュー一覧の確認と、営業中の「売切」切り替えが行えます（商品追加・編集は店長のみ可能です）'}
            </p>
          </div>
        </div>

        <Link
          href="/"
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          <ArrowLeft className="size-4 mr-1.5" />
          トップへ戻る
        </Link>
      </div>

      <MenuManager
        initialCategories={categories ?? []}
        initialItems={items ?? []}
        isAdmin={isAdmin}
      />
    </main>
  )
}

export default function MenuManagementPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>メニュー一覧を読み込み中...</span>
        </div>
      }
    >
      <MenuContent />
    </Suspense>
  )
}
