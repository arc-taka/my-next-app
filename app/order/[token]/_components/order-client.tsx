'use client'

// import に useEffect, useCallback と supabase, getLatestHistoryByToken を追加
import { useState, useMemo, useEffect, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { getLatestHistoryByToken, callStaffAction } from '../actions'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { CartDrawer } from './cart-drawer'
import { HistorySheet } from './history-sheet'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  ShoppingBag,
  ReceiptText,
  Plus,
  Minus,
  BellRing,
  UtensilsCrossed,
  CupSoda,
} from 'lucide-react'
import { normalizeOptions } from '@/lib/order-options'

export function buildCartKey(
  menuItemId: string,
  options: string[] = [],
  presets?: string[]
) {
  return `${menuItemId}::${normalizeOptions(options, presets).join('|')}`
}

export type CartItem = {
  cartKey: string
  menuItemId: string
  name: string
  price: number
  quantity: number
  options: string[]
}

export function OrderClient({
  sessionToken,
  tableName,
  isBilling,
  categories: initialCategories, // ← 名前を変更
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
  const [categoryList, setCategoryList] = useState<any[]>(initialCategories) // ← 追加（state化）
  const [items, setItems] = useState<any[]>(menuItems) // ← 初期値 menuItems を state 化
  const [cart, setCart] = useState<CartItem[]>([])
  const [history, setHistory] = useState(initialHistory)
  const [isCartOpen, setIsCartOpen] = useState(false)
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  const [optionTargetItem, setOptionTargetItem] = useState<any | null>(null)
  const [selectedOptions, setSelectedOptions] = useState<string[]>([])

  const drinkCategoryIds = useMemo(() => {
    const drinkPattern = /ドリンク|飲み物|ソフトドリンク|アルコール|酒|drink/i
    return new Set(
      categoryList
        .filter((cat) => drinkPattern.test(cat.name ?? ''))
        .map((cat) => cat.id)
    )
  }, [categoryList])

  // 1. 商品が1件以上登録されているカテゴリだけを抽出し、sort_order 順に並べる
  const visibleCategories = useMemo(() => {
    return categoryList
      .filter((cat) => items.some((item) => item.category_id === cat.id))
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  }, [categoryList, items])

  // 2. 初期選択カテゴリ（商品がある先頭カテゴリを優先）
  const [selectedCategory, setSelectedCategory] = useState<string>(
    () =>
      [...initialCategories]
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .find((cat) => menuItems.some((item) => item.category_id === cat.id))?.id ??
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
  const updateQuantity = (item: any, delta: number, options: string[] = []) => {
    const presets =
      item.option_presets ??
      items.find((i) => i.id === item.id)?.option_presets
    const normalizedOptions = normalizeOptions(options, presets)
    const cartKey = buildCartKey(item.id, normalizedOptions, presets)

    setCart((prev) => {
      const existing = prev.find((i) => i.cartKey === cartKey)
      if (!existing && delta > 0) {
        return [
          ...prev,
          {
            cartKey,
            menuItemId: item.id,
            name: item.name,
            price: item.price,
            quantity: delta,
            options: normalizedOptions,
          },
        ]
      }
      return prev
        .map((i) =>
          i.cartKey === cartKey ? { ...i, quantity: i.quantity + delta } : i
        )
        .filter((i) => i.quantity > 0)
    })
  }

  const decreaseFromList = (item: any) => {
    const variants = cart.filter((c) => c.menuItemId === item.id)
    if (variants.length === 1) {
      updateQuantity(item, -1, variants[0].options)
      return
    }
    if (variants.length > 1) {
      setIsCartOpen(true)
    }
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
    // メニュー（売切状態・価格・追加削除）＆カテゴリのリアルタイム同期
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
      // ▼▼▼ ここからカテゴリ用の監視を追加 ▼▼▼
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'menu_categories' },
        (payload) => {
          const updated = payload.new as any
          setCategoryList((prev) =>
            prev.map((cat) => (cat.id === updated.id ? { ...cat, ...updated } : cat))
          )
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'menu_categories' },
        (payload) => {
          setCategoryList((prev) => [...prev, payload.new])
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'menu_categories' },
        (payload) => {
          const deletedId = (payload.old as any).id
          setCategoryList((prev) => prev.filter((cat) => cat.id !== deletedId))
        }
      )
      // ▲▲▲ ここまで追加 ▲▲▲
      .subscribe()

    return () => {
      supabase.removeChannel(menuChannel)
    }
  }, [])
  // ▲▲▲ ここまで貼り付け ▲▲▲

  // オーダー画面表示中はページ全体（html/body）の背景もダーク色に揃える（スクロール時の白抜け防止）
  useEffect(() => {
    const prevHtmlBg = document.documentElement.style.backgroundColor
    const prevBodyBg = document.body.style.backgroundColor

    document.documentElement.style.backgroundColor = '#09090b' // zinc-950
    document.body.style.backgroundColor = '#09090b'

    return () => {
      document.documentElement.style.backgroundColor = prevHtmlBg
      document.body.style.backgroundColor = prevBodyBg
    }
  }, [])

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
    <div className="min-h-screen w-full bg-zinc-950 text-zinc-100 pb-28">
      {/* ヘッダー固定 */}
      <header className="sticky top-0 z-20 bg-zinc-950/95 backdrop-blur border-b border-zinc-800">
        <div className="max-w-lg sm:max-w-2xl mx-auto px-3 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Badge
              variant="secondary"
              className="text-sm font-bold px-2.5 py-0.5 bg-amber-500/15 text-amber-400 border border-amber-500/30"
            >
              {tableName}
            </Badge>
            <span className="text-xs text-zinc-400">モバイルオーダー</span>
          </div>

          <Button
            variant={callCompleted ? 'default' : 'outline'}
            size="sm"
            className={`gap-1.5 text-xs ${
              callCompleted
                ? 'bg-amber-600 hover:bg-amber-500 text-zinc-950 font-bold'
                : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800'
            }`}
            disabled={isCallingStaff || isBilling}
            onClick={handleCallStaff}
          >
            <BellRing className={`size-3.5 ${callCompleted ? 'animate-bounce' : ''}`} />
            {callCompleted ? 'スタッフ呼出中...' : '店員呼出'}
          </Button>
        </div>
      </header>

      {/* カテゴリタブ */}
      <nav className="sticky top-[53px] z-10 bg-zinc-950/95 backdrop-blur border-b border-zinc-800">
        <div className="max-w-lg sm:max-w-2xl mx-auto px-3 py-2 flex sm:flex-wrap gap-2 overflow-x-auto no-scrollbar">
          {visibleCategories.map((cat) => {
            const isSelected = selectedCategory === cat.id
            return (
              <Button
                key={cat.id}
                size="sm"
                variant={isSelected ? 'default' : 'ghost'}
                className={`rounded-full shrink-0 ${
                  isSelected
                    ? 'bg-amber-600 hover:bg-amber-500 text-zinc-950 font-bold'
                    : 'text-zinc-400 hover:bg-zinc-800/80 hover:text-zinc-100'
                }`}
                onClick={() => setSelectedCategory(cat.id)}
              >
                {cat.name}
              </Button>
            )
          })}
        </div>
      </nav>

      {/* メニュー一覧 */}
      <main className="p-3 grid grid-cols-2 sm:grid-cols-3 gap-3 max-w-lg sm:max-w-2xl mx-auto">
        {filteredItems.map((item) => {
          const inCartQty = cart
            .filter((c) => c.menuItemId === item.id)
            .reduce((sum, c) => sum + c.quantity, 0)
          const hasImage = Boolean(item.image_url?.trim())
          const isDrink = drinkCategoryIds.has(item.category_id)

          return (
            <Card key={item.id} className="min-w-0 p-2.5 flex flex-col gap-2 bg-zinc-900 border-zinc-800 text-zinc-100">
              <button
                type="button"
                className="w-full text-left space-y-2 focus:outline-none"
                onClick={() => {
                  setOptionTargetItem(item)
                  setSelectedOptions([])
                }}
              >
                <div className="relative w-full aspect-[4/3] rounded-md overflow-hidden flex flex-col items-center justify-center bg-gradient-to-br from-zinc-800/80 to-zinc-950 border border-zinc-800/90">
                  {hasImage ? (
                    <img
                      src={item.image_url}
                      alt={item.name}
                      className={`w-full h-full object-contain p-1 ${
                        item.is_available === false ? 'opacity-50' : ''
                      }`}
                    />
                  ) : isDrink ? (
                    <>
                      <CupSoda className="size-7 text-amber-500/40" />
                      <span className="text-[10px] text-zinc-500 mt-1 tracking-wider">DRINK</span>
                    </>
                  ) : (
                    <>
                      <UtensilsCrossed className="size-7 text-amber-500/40" />
                      <span className="text-[10px] text-zinc-500 mt-1 tracking-wider">FOOD</span>
                    </>
                  )}
                </div>

                <div className="space-y-1 min-w-0">
                  <h2 className="font-semibold text-sm leading-snug line-clamp-2 min-h-[2.5rem]">
                    {item.name}
                  </h2>
                  <p className="text-[11px] leading-4 h-4 text-zinc-400 truncate">
                    {item.description?.trim() || ''}
                  </p>
                </div>
              </button>

              <div className="mt-auto space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-sm">¥{item.price.toLocaleString()}</p>
                  {!item.is_available ? (
                    <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                      売切
                    </Badge>
                  ) : (
                    (item.option_presets?.length ?? 0) > 0 && (
                      <Badge
                        variant="secondary"
                        className="text-[10px] px-1.5 py-0 shrink-0"
                      >
                        選択可
                      </Badge>
                    )
                  )}
                </div>

                {!item.is_available || isBilling ? (
                  <Button size="sm" variant="secondary" className="w-full h-8 text-xs" disabled>
                    注文不可
                  </Button>
                ) : inCartQty === 0 ? (
                  <Button
                    size="sm"
                    className="w-full h-8 text-xs bg-amber-600 hover:bg-amber-500 text-zinc-950 font-bold"
                    onClick={() => {
                      if ((item.option_presets?.length ?? 0) > 0) {
                        setOptionTargetItem(item)
                        setSelectedOptions([])
                        return
                      }
                      updateQuantity(item, 1)
                    }}
                  >
                    <Plus className="size-3.5 mr-1" /> 追加
                  </Button>
                ) : (
                  <div className="flex items-center justify-between bg-zinc-800 rounded-md p-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7"
                      onClick={() => decreaseFromList(item)}
                    >
                      <Minus className="size-3.5" />
                    </Button>
                    <span className="font-bold text-sm text-center">{inCartQty}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7"
                      onClick={() => {
                        if ((item.option_presets?.length ?? 0) > 0) {
                          setOptionTargetItem(item)
                          setSelectedOptions([])
                          return
                        }
                        updateQuantity(item, 1)
                      }}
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
      <div className="fixed bottom-0 inset-x-0 z-20 bg-zinc-950/95 backdrop-blur border-t border-zinc-800 p-3 safe-area-pb">
        <div className="max-w-lg sm:max-w-2xl mx-auto space-y-2">
          {cartTotalCount > 0 && !isBilling && (
            <p className="text-[11px] text-center font-medium text-amber-400 whitespace-nowrap">
              ※注文は未確定です。「カート」から確定してください
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              className="h-12 flex items-center justify-between px-3 border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-100"
              onClick={() => {
                setIsHistoryOpen(true)
                refreshHistory()
              }}
            >
              <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <ReceiptText className="size-4 text-amber-400" />
                注文履歴
              </span>
              <span className="font-bold text-sm text-zinc-100">
                ¥{historyTotalPrice.toLocaleString()}
              </span>
            </Button>

            <Button
              className="h-12 flex items-center justify-between px-3 bg-amber-600 hover:bg-amber-500 text-zinc-950 font-bold disabled:bg-zinc-800 disabled:text-zinc-500"
              disabled={cartTotalCount === 0 || isBilling}
              onClick={() => setIsCartOpen(true)}
            >
              <span className="flex items-center gap-1.5 text-xs font-bold">
                <ShoppingBag className="size-4" />
                カート ({cartTotalCount})
              </span>
              <span className="font-extrabold text-sm">¥{cartTotalPrice.toLocaleString()}</span>
            </Button>
          </div>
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

      <Dialog
        open={!!optionTargetItem}
        onOpenChange={(open) => {
          if (!open) {
            setOptionTargetItem(null)
            setSelectedOptions([])
          }
        }}
      >
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[400px] max-h-[90dvh] overflow-y-auto rounded-lg bg-zinc-900 border-zinc-800 text-zinc-100 dark-scrollbar">
          <DialogHeader>
            <DialogTitle className="text-zinc-100">{optionTargetItem?.name}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-1">
            {optionTargetItem?.image_url?.trim() && (
              <div className="w-full aspect-[4/3] rounded-md overflow-hidden border border-zinc-800 bg-zinc-950/70 flex items-center justify-center">
                <img
                  src={optionTargetItem.image_url}
                  alt={optionTargetItem.name}
                  className="w-full h-full object-contain p-1"
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <p className="font-bold text-base text-amber-400">
                ¥{(optionTargetItem?.price ?? 0).toLocaleString()}
              </p>
              {optionTargetItem && !optionTargetItem.is_available && (
                <Badge variant="destructive">売切</Badge>
              )}
            </div>

            {optionTargetItem?.description?.trim() && (
              <p className="text-sm text-zinc-400 whitespace-pre-wrap break-words">
                {optionTargetItem.description}
              </p>
            )}

            {(optionTargetItem?.option_presets?.length ?? 0) > 0 && (
              <div className="space-y-2 pt-2 border-t border-zinc-800">
                <p className="text-xs text-zinc-400">
                  オプションを選択してください（指定なしも可）
                </p>
                <div className="flex flex-wrap gap-2">
                  {optionTargetItem.option_presets.map((opt: string) => {
                    const selected = selectedOptions.includes(opt)
                    return (
                      <Button
                        key={opt}
                        type="button"
                        size="sm"
                        variant={selected ? 'default' : 'outline'}
                        className={
                          selected
                            ? 'bg-amber-600 hover:bg-amber-500 text-zinc-950 font-bold border-amber-600'
                            : 'border-zinc-700 bg-zinc-950/60 text-zinc-200 hover:bg-zinc-800 hover:text-zinc-100'
                        }
                        onClick={() =>
                          setSelectedOptions((prev) =>
                            selected ? prev.filter((v) => v !== opt) : [...prev, opt]
                          )
                        }
                      >
                        {opt}
                      </Button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800 hover:text-zinc-100"
              onClick={() => {
                setOptionTargetItem(null)
                setSelectedOptions([])
              }}
            >
              閉じる
            </Button>
            <Button
              type="button"
              className="bg-amber-600 hover:bg-amber-500 text-zinc-950 font-bold disabled:bg-zinc-800 disabled:text-zinc-500"
              disabled={!optionTargetItem?.is_available || isBilling}
              onClick={() => {
                if (!optionTargetItem) return
                updateQuantity(optionTargetItem, 1, selectedOptions)
                setOptionTargetItem(null)
                setSelectedOptions([])
              }}
            >
              カートに追加
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
