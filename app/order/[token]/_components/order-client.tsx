'use client'

// import に useEffect, useCallback と supabase, getLatestHistoryByToken を追加
import { useState, useMemo, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { getLatestHistoryByToken, callStaffAction } from '../actions'
import { ShoppingBag, ReceiptText, Plus, Minus, BellRing } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { CartDrawer } from './cart-drawer'
import { HistorySheet } from './history-sheet'

export type CartItem = {
  menuItemId: string
  name: string
  price: number
  quantity: number
}

export function OrderClient({
  sessionToken,
  tableName,
  isBilling,
  categories,
  menuItems,
  initialHistory,
}: {
  sessionToken: string
  tableName: string
  isBilling: boolean
  categories: any[]
  menuItems: any[]
  initialHistory: any[]
}) {  
  const [items, setItems] = useState<any[]>(menuItems) // ← 初期値 menuItems を state 化
  const [cart, setCart] = useState<CartItem[]>([])
  const [history, setHistory] = useState(initialHistory)
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  // 1. 商品が1件以上登録されているカテゴリだけを抽出
  const visibleCategories = useMemo(() => {
    return categories.filter((cat) =>
      items.some((item) => item.category_id === cat.id)
    )
  }, [categories, items])

  // 2. 初期選択カテゴリ（商品がある先頭カテゴリを優先）
  const [selectedCategory, setSelectedCategory] = useState<string>(
    () =>
      categories.find((cat) => menuItems.some((item) => item.category_id === cat.id))?.id ??
      'all'
  )

  // 3. リアルタイム削除などで選択中カテゴリの商品が0件になったら、有効な先頭カテゴリへ自動切替
  useEffect(() => {
    if (visibleCategories.length === 0) return
    const exists = visibleCategories.some((cat) => cat.id === selectedCategory)
    if (!exists) {
      setSelectedCategory(visibleCategories[0].id)
    }
  }, [visibleCategories, selectedCategory])

  // カテゴリ別フィルタリング（sort_order 順に並べる）
  const filteredItems = useMemo(() => {
    const list =
      selectedCategory === 'all'
        ? items
        : items.filter((item) => item.category_id === selectedCategory)
    return [...list].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  }, [items, selectedCategory])

  // カート操作ヘルパー
  const updateQuantity = (item: any, delta: number) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.menuItemId === item.id)
      if (!existing && delta > 0) {
        return [...prev, { menuItemId: item.id, name: item.name, price: item.price, quantity: 1 }]
      }
      return prev
        .map((i) => (i.menuItemId === item.id ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    })
  }

  // カート合計・注文履歴合計の算出
  const cartTotalCount = cart.reduce((sum, i) => sum + i.quantity, 0)
  const cartTotalPrice = cart.reduce((sum, i) => sum + i.price * i.quantity, 0)
  const historyTotalPrice = history.reduce((sum, i) => sum + i.unit_price * i.quantity, 0)

  // OrderClient コンポーネント内に追加
  const refreshHistory = useCallback(async () => {
    const latest = await getLatestHistoryByToken(sessionToken)
    setHistory(latest)
  }, [sessionToken])

  useEffect(() => {
    // キッチンからのリアルタイム更新通知を購読
    const channel = supabase
      .channel('order-status-sync')
      .on('broadcast', { event: 'status-updated' }, () => {
        refreshHistory()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [refreshHistory])

  // ▼▼▼ 2. ここに新しい useEffect をそのまま貼り付ける！ ▼▼▼
  useEffect(() => {
    // メニュー（売切状態・価格・追加削除）のリアルタイム同期
    const menuChannel = supabase
      .channel('public-menu-items-sync')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'menu_items' },
        (payload) => {
          const updated = payload.new as any
          setItems((prev) =>
            prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
          )
          // もし売切になった商品がカートに入っていたら自動でカートから外す
          if (updated.is_available === false) {
            setCart((prev) => prev.filter((c) => c.menuItemId !== updated.id))
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'menu_items' },
        (payload) => {
          setItems((prev) => [...prev, payload.new])
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'menu_items' },
        (payload) => {
          const deletedId = (payload.old as any).id
          setItems((prev) => prev.filter((item) => item.id !== deletedId))
          setCart((prev) => prev.filter((c) => c.menuItemId !== deletedId))
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(menuChannel)
    }
  }, [])
  // ▲▲▲ ここまで貼り付け ▲▲▲

  const [isCallingStaff, setIsCallingStaff] = useState(false)
  const [callCompleted, setCallCompleted] = useState(false)

  const handleCallStaff = async () => {
    if (isCallingStaff || callCompleted) return
    setIsCallingStaff(true)
    const res = await callStaffAction(sessionToken)
    setIsCallingStaff(false)
    if (res.success) {
      setCallCompleted(true)
      // 10秒後に再度押せるようにリセット
      setTimeout(() => setCallCompleted(false), 10000)
    }
  }

  return (
    <div className="min-h-dvh bg-background pb-24">
      {/* ヘッダー固定 */}
      <header className="sticky top-0 z-20 bg-background/95 backdrop-blur border-b px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-sm font-bold px-2.5 py-0.5">
            {tableName}
          </Badge>
          <span className="text-xs text-muted-foreground">モバイルオーダー</span>
        </div>
        <Button
          variant={callCompleted ? 'default' : 'outline'}
          size="sm"
          className="gap-1.5 text-xs"
          disabled={isCallingStaff || isBilling}
          onClick={handleCallStaff}
        >
          <BellRing className={`size-3.5 ${callCompleted ? 'animate-bounce' : ''}`} />
          {callCompleted ? 'スタッフ呼出中...' : '店員呼出'}
        </Button>
      </header>

      {/* カテゴリタブ（商品が1つ以上あるカテゴリのみ表示） */}
      <nav className="sticky top-[53px] z-10 bg-background border-b px-4 py-2 flex gap-2 overflow-x-auto no-scrollbar">
        {visibleCategories.map((cat) => (
          <Button
            key={cat.id}
            size="sm"
            variant={selectedCategory === cat.id ? 'default' : 'ghost'}
            className="rounded-full shrink-0"
            onClick={() => setSelectedCategory(cat.id)}
          >
            {cat.name}
          </Button>
        ))}
      </nav>

      {/* メニュー一覧 */}
      <main className="p-4 space-y-3 max-w-lg mx-auto">
        {filteredItems.map((item) => {
          const inCartQty = cart.find((c) => c.menuItemId === item.id)?.quantity ?? 0
          return (
            <Card key={item.id} className="p-3.5 flex items-center justify-between gap-4">
              {/* 商品画像（元の比率を維持して枠内に収める） */}
              {item.image_url && (
                <div className="w-20 h-20 rounded-lg overflow-hidden bg-muted/40 border shrink-0 flex items-center justify-center">
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="w-full h-full object-contain p-1"
                  />
                </div>
              )}

              {/* 商品名・説明・価格（画像との間隔を広めに確保） */}
              <div className="space-y-1 flex-1 min-w-0 pl-0.5">
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold text-base leading-tight truncate">{item.name}</h2>
                  {!item.is_available && <Badge variant="destructive">売切</Badge>}
                </div>
                {item.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
                )}
                <p className="font-bold text-sm pt-1">¥{item.price.toLocaleString()}</p>
              </div>

              {/* 数量コントローラー（既存のまま） */}
              <div className="shrink-0">
                {!item.is_available || isBilling ? (
                  <Button size="sm" variant="secondary" disabled>
                    注文不可
                  </Button>
                ) : inCartQty === 0 ? (
                  <Button size="sm" onClick={() => updateQuantity(item, 1)}>
                    <Plus className="size-4 mr-1" /> 追加
                  </Button>
                ) : (
                  <div className="flex items-center gap-2 bg-muted rounded-md p-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7"
                      onClick={() => updateQuantity(item, -1)}
                    >
                      <Minus className="size-3.5" />
                    </Button>
                    <span className="font-bold text-sm w-4 text-center">{inCartQty}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7"
                      onClick={() => updateQuantity(item, 1)}
                    >
                      <Plus className="size-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          )
        })}
      </main>

      {/* 下部固定アクションバー */}
      <div className="fixed bottom-0 inset-x-0 z-20 bg-background border-t p-3 safe-area-pb">
        <div className="max-w-lg mx-auto grid grid-cols-2 gap-3">
          <Button
            variant="outline"
            className="h-12 flex items-center justify-between px-3"
            onClick={() => {
              setIsHistoryOpen(true)
              refreshHistory() // 開いた瞬間も最新化
            }}
          >
            <span className="flex items-center gap-1.5 text-xs font-medium">
              <ReceiptText className="size-4 text-muted-foreground" />
              注文履歴
            </span>
            <span className="font-bold text-sm">¥{historyTotalPrice.toLocaleString()}</span>
          </Button>

          <Button
            className="h-12 flex items-center justify-between px-3"
            disabled={cartTotalCount === 0 || isBilling}
            onClick={() => setIsCartOpen(true)}
          >
            <span className="flex items-center gap-1.5 text-xs font-medium">
              <ShoppingBag className="size-4" />
              カート ({cartTotalCount})
            </span>
            <span className="font-bold text-sm">¥{cartTotalPrice.toLocaleString()}</span>
          </Button>
        </div>
      </div>

      {/* カート確認ドロワー & 注文履歴シート */}
      <CartDrawer
        open={isCartOpen}
        onOpenChange={setIsCartOpen}
        sessionToken={sessionToken}
        cart={cart}
        onUpdateQuantity={updateQuantity}
        onOrderSuccess={(latestHistory) => {
          setCart([])
          setHistory(latestHistory)
          setIsCartOpen(false)
        }}
      />

      <HistorySheet
        open={isHistoryOpen}
        onOpenChange={setIsHistoryOpen}
        history={history}
        totalPrice={historyTotalPrice}
      />
    </div>
  )
}
