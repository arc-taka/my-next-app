'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { normalizeOptions } from '@/lib/order-options'

export type CartItemInput = {
  menuItemId: string
  quantity: number
  options?: string[]
}

// 最新の注文履歴を取得するヘルパー関数
export async function fetchOrderHistory(sessionId: string) {
  const supabase = createAdminClient()
  const { data } = await supabase
    .from('order_items')
    .select('id, item_name, quantity, unit_price, status, options, created_at, menu_items(name), orders!inner(session_id)')
    .eq('orders.session_id', sessionId)
    .neq('status', 'canceled')
    .order('created_at', { ascending: false })

  return data ?? []
}

// 注文を確定してDBに保存するServer Action
export async function submitOrderAction(
  sessionToken: string,
  idempotencyKey: string,
  items: CartItemInput[]
) {
  if (items.length === 0) {
    return { success: false, error: 'カートが空です。' }
  }

  const supabase = createAdminClient()

  // 1. セッション検証
  const { data: session, error: sessionError } = await supabase
    .from('table_sessions')
    .select('id, status')
    .eq('session_token', sessionToken)
    .single()

  if (sessionError || !session || session.status !== 'active') {
    return { success: false, error: '有効なテーブルセッションではありません。スタッフにお声がけください。' }
  }

  // 2. 最新価格と在庫チェック
  const itemIds = Array.from(new Set(items.map((i) => i.menuItemId)))
  const { data: menuItems } = await supabase
    .from('menu_items')
    .select('id, price, is_available, name, option_presets')
    .in('id', itemIds)

  const menuMap = new Map(menuItems?.map((m) => [m.id, m]))
  for (const item of items) {
    const menu = menuMap.get(item.menuItemId)
    if (!menu || !menu.is_available) {
      return { success: false, error: `「${menu?.name ?? '選択商品'}」は現在売り切れです。` }
    }
  }

  // 3. 注文ヘッダ作成（二重送信防止）
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert({
      session_id: session.id,
      idempotency_key: idempotencyKey,
    })
    .select('id')
    .single()

  if (orderError) {
    if (orderError.code === '23505') {
      const latestHistory = await fetchOrderHistory(session.id)
      return { success: true, history: latestHistory }
    }
    return { success: false, error: '注文の登録に失敗しました。' }
  }

  // 4. 注文明細の登録（商品名もスナップショット保存）
  const orderItemsData = items.map((item) => {
    const menu = menuMap.get(item.menuItemId)!
    const presets: string[] = Array.isArray(menu.option_presets)
      ? menu.option_presets
      : []
    const allowed = new Set(presets.map((p) => p.trim()).filter(Boolean))
    const safeOptions = normalizeOptions(
      (item.options ?? [])
        .map((opt) => opt.trim())
        .filter((opt) => allowed.has(opt)),
      presets
    )

    return {
      order_id: order.id,
      menu_item_id: item.menuItemId,
      item_name: menu.name,
      quantity: item.quantity,
      unit_price: menu.price,
      options: safeOptions,
    }
  })

  const { error: itemsError } = await supabase.from('order_items').insert(orderItemsData)
  if (itemsError) {
    return { success: false, error: '注文明細の登録に失敗しました。' }
  }

  // 5. 最新の注文履歴を返却
  const latestHistory = await fetchOrderHistory(session.id)
  return { success: true, history: latestHistory }
}

// お客様画面から最新履歴を安全に再取得するための Server Action
export async function getLatestHistoryByToken(sessionToken: string) {
  const supabase = createAdminClient()
  const { data: session } = await supabase
    .from('table_sessions')
    .select('id')
    .eq('session_token', sessionToken)
    .single()

  if (!session) return []
  return await fetchOrderHistory(session.id)
}

// 店員呼出リクエストを送信する Server Action
export async function callStaffAction(sessionToken: string) {
  const supabase = createAdminClient()

  const { data: session, error } = await supabase
    .from('table_sessions')
    .update({
      is_calling: true,
      called_at: new Date().toISOString(),
    })
    .eq('session_token', sessionToken)
    .eq('status', 'active')
    .select('id')
    .single()

  if (error || !session) {
    return { success: false, error: '呼び出しに失敗しました。' }
  }

  return { success: true }
}
