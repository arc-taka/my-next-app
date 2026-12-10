import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { OrderClient } from './_components/order-client'

// 1. エントリーポイント（ここで Suspense 境界を作る）
export default function CustomerOrderPage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  return (
    <Suspense
      fallback={
        <main className="min-h-dvh flex items-center justify-center p-6 text-sm text-muted-foreground">
          メニューを読み込み中...
        </main>
      }
    >
      <OrderContent params={params} />
    </Suspense>
  )
}

// 2. 実際のデータ取得コンポーネント
async function OrderContent({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  const supabase = createAdminClient()

  // セッション検証
  const { data: session, error } = await supabase
    .from('table_sessions')
    .select('id, status, restaurant_tables(name)')
    .eq('session_token', token)
    .single()

  //console.log('★デバッグ確認:', { session, error }) // ← これを追加してターミナルを見る

  if (!session) return notFound()

  if (session.status === 'closed') {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center p-6 text-center space-y-3">
        <h1 className="text-xl font-bold">ご利用ありがとうございました</h1>
        <p className="text-sm text-muted-foreground">
          このテーブルのお会計は完了しています。追加のご注文はスタッフまでお声がけください。
        </p>
      </main>
    )
  }

  const [{ data: categories }, { data: menuItems }, { data: orderHistory }] = await Promise.all([
    supabase.from('menu_categories').select('*').order('sort_order'),
    supabase.from('menu_items').select('*').order('sort_order'),
    supabase
      .from('order_items')
      .select('id, item_name, quantity, unit_price, status, created_at, menu_items(name), orders!inner(session_id)')
      .eq('orders.session_id', session.id)
      .neq('status', 'canceled')
      .order('created_at', { ascending: false }),
  ])

  return (
    <OrderClient
      sessionToken={token}
      tableName={
        Array.isArray(session.restaurant_tables)
          ? session.restaurant_tables[0]?.name ?? 'テーブル'
          : (session.restaurant_tables as { name?: string } | null)?.name ?? 'テーブル'
      }
      isBilling={session.status === 'billing'}
      categories={categories ?? []}
      menuItems={menuItems ?? []}
      initialHistory={orderHistory ?? []}
    />
  )
}
