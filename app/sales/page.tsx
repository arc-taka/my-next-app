import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Loader2, BarChart3 } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { buttonVariants } from '@/components/ui/button'
import { SalesClient } from './sales-client'

async function SalesContent() {
  await connection()
  const supabase = await createClient()

  // 1. ログインユーザー確認
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // 2. 店長（admin）以外はトップへリダイレクト
  const { data: myProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (myProfile?.role !== 'admin') {
    redirect('/')
  }

  const jstNow = new Date(Date.now() + 9 * 60 * 60 * 1000)
  const defaultMonth = jstNow.toISOString().slice(0, 7)
  const defaultDate = jstNow.toISOString().slice(0, 10)

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <BarChart3 className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              日次・月次 売上集計
            </h1>
            <p className="text-sm text-muted-foreground">
              会計完了データをもとに売上金額・来客数・客単価・人気商品を集計し、CSVで出力します。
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

      <SalesClient defaultMonth={defaultMonth} defaultDate={defaultDate} />
    </main>
  )
}

export default function SalesPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>売上集計画面を読み込み中...</span>
        </div>
      }
    >
      <SalesContent />
    </Suspense>
  )
}