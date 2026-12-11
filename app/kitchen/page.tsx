'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  ChefHat,
  Clock,
  CheckCircle2,
  Flame,
  Volume2,
  VolumeX,
  RotateCcw,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { StaffCallBanner } from '@/components/staff-call-banner'
import { normalizeOptions } from '@/lib/order-options'

type KitchenOrderItem = {
  id: string
  quantity: number
  status: 'pending' | 'preparing' | 'served' | 'canceled'
  created_at: string
  menu_name: string
  table_name: string
  order_id: string
  sort_order: number
  options: string[]
}

export default function KitchenDisplayPage() {
  const [items, setItems] = useState<KitchenOrderItem[]>([])
  const [soundEnabled, setSoundEnabled] = useState(true)
  // 修正後：初期値は null にする
  const [now, setNow] = useState<number | null>(null)

  // Web Audio API で外部音源ファイル不要の通知音（ピンポン音）を鳴らす
  const playNotificationSound = useCallback(() => {
    if (!soundEnabled) return
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(880, ctx.currentTime) // ラ（高）
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.15) // ミ
      gain.gain.setValueAtTime(0.2, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.4)
    } catch {
      // ブラウザの自動再生制限時は無視
    }
  }, [soundEnabled])

  // 未提供（pending / preparing）および直近の提供済データを取得
  const fetchKitchenItems = useCallback(async () => {
    const { data } = await supabase
      .from('order_items')
      .select(`
        id,
        item_name,
        quantity,
        status,
        options,
        created_at,
        order_id,
        menu_items ( name, sort_order ),
        orders (
          table_sessions (
            restaurant_tables ( name )
          )
        )
      `)
      .in('status', ['pending', 'preparing'])
      .order('created_at', { ascending: true })

    if (!data) return

    const formatted: KitchenOrderItem[] = data.map((row: any) => {
      const menu = Array.isArray(row.menu_items)
        ? row.menu_items[0]
        : row.menu_items
      const session = Array.isArray(row.orders?.table_sessions)
        ? row.orders.table_sessions[0]
        : row.orders?.table_sessions
      const table = Array.isArray(session?.restaurant_tables)
        ? session.restaurant_tables[0]
        : session?.restaurant_tables

      return {
        id: row.id,
        quantity: row.quantity,
        status: row.status,
        created_at: row.created_at,
        order_id: row.order_id,
        menu_name: row.item_name ?? menu?.name ?? '不明な商品',
        table_name: table?.name ?? '席不明',
        sort_order: menu?.sort_order ?? Number.MAX_SAFE_INTEGER,
        options: normalizeOptions(row.options),
      }
    })

    setItems(formatted)
  }, [])

  useEffect(() => {
    fetchKitchenItems()

    // マウント後に現在時刻をセットし、10秒ごとに更新
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 10000)

    // Supabase Realtime で新規注文・ステータス変更を監視
    const channel = supabase
      .channel('kitchen-orders-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'order_items' },
        () => {
          playNotificationSound()
          fetchKitchenItems()
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'order_items' },
        () => {
          fetchKitchenItems()
        }
      )
      .subscribe()

    return () => {
      clearInterval(timer)
      supabase.removeChannel(channel)
    }
  }, [fetchKitchenItems, playNotificationSound])

  // ステータス更新（楽観的UI更新 + DB反映）
  const updateItemStatus = async (id: string, nextStatus: 'preparing' | 'served') => {
    setItems((prev) =>
      nextStatus === 'served'
        ? prev.filter((item) => item.id !== id)
        : prev.map((item) => (item.id === id ? { ...item, status: nextStatus } : item))
    )

    await supabase.from('order_items').update({ status: nextStatus }).eq('id', id)

    // ★追加：お客様画面へステータス更新をリアルタイム通知（DBデータは送らずトリガーだけ送る）
    await supabase.channel('order-status-sync').send({
      type: 'broadcast',
      event: 'status-updated',
      payload: { itemId: id, status: nextStatus },
    })
  }

  // 注文単位（テーブル＆送信タイミングごと）にグループ化
  const groupedOrders = items.reduce<Record<string, KitchenOrderItem[]>>((acc, item) => {
    if (!acc[item.order_id]) acc[item.order_id] = []
    acc[item.order_id].push(item)
    return acc
  }, {})

  const orderGroups = Object.values(groupedOrders).map((group) =>
    [...group].sort((a, b) => {
      if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order
      const timeDiff =
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      if (timeDiff !== 0) return timeDiff
      return a.id.localeCompare(b.id)
    })
  )

  return (
    <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <StaffCallBanner />
      {/* ヘッダー */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
            <ChefHat className="size-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">キッチンモニター（KDS）</h1>
            <p className="text-sm text-muted-foreground">
              未提供のオーダー：{items.length} 品（{orderGroups.length} 件）
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={soundEnabled ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              const next = !soundEnabled
              setSoundEnabled(next)
              if (next) playNotificationSound()
            }}
            className="gap-1.5"
          >
            {soundEnabled ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
            {soundEnabled ? '通知音 ON' : '通知音 OFF'}
          </Button>
          <Button variant="outline" size="sm" onClick={fetchKitchenItems} className="gap-1.5">
            <RotateCcw className="size-4" />
            手動更新
          </Button>
        </div>
      </div>

      {/* オーダー伝票グリッド */}
      {orderGroups.length === 0 ? (
        <div className="py-24 text-center space-y-2 border rounded-xl bg-muted/20">
          <p className="text-lg font-medium text-muted-foreground">現在、調理待ちの注文はありません</p>
          <p className="text-xs text-muted-foreground">
            お客様が注文すると自動的にここへ表示されます
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-start">
          {orderGroups.map((group) => {
            const first = group[0]
            const elapsedMinutes = now
              ? Math.max(0, Math.floor((now - new Date(first.created_at).getTime()) / 60000))
              : 0
            // 10分以上経過したら警告表示
            const isDelayed = elapsedMinutes >= 10

            return (
              <Card
                key={first.order_id}
                className={`min-w-0 overflow-hidden border-2 ${
                  isDelayed ? 'border-destructive/70' : 'border-border'
                }`}
              >
                <CardHeader className="py-3 px-4 bg-muted/50 border-b flex flex-row items-center justify-between space-y-0">
                  <CardTitle className="text-lg font-bold">{first.table_name}</CardTitle>
                  <Badge variant={isDelayed ? 'destructive' : 'secondary'} className="gap-1">
                    <Clock className="size-3" />
                    {elapsedMinutes}分経過
                  </Badge>
                </CardHeader>

                <CardContent className="p-4 divide-y">
                  {group.map((item) => (
                    <div key={item.id} className="py-3 first:pt-0 last:pb-0 space-y-2.5">
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className="min-w-0 break-words font-bold text-base leading-snug">
                            {item.menu_name}
                          </span>
                          <span className="font-extrabold text-lg shrink-0">× {item.quantity}</span>
                        </div>

                        {item.options.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {item.options.map((opt) => (
                              <Badge
                                key={opt}
                                variant="outline"
                                className="text-xs border-amber-500/60 bg-amber-500/10 text-amber-900 dark:text-amber-200"
                              >
                                {opt}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        {item.status === 'pending' ? (
                          <Badge variant="outline" className="text-xs">
                            新規受付
                          </Badge>
                        ) : (
                          <Badge className="text-xs bg-amber-500 hover:bg-amber-600 text-white">
                            調理中
                          </Badge>
                        )}

                        <div className="flex items-center gap-1.5">
                          {item.status === 'pending' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              className="h-8 text-xs gap-1"
                              onClick={() => updateItemStatus(item.id, 'preparing')}
                            >
                              <Flame className="size-3.5 text-amber-500" />
                              調理開始
                            </Button>
                          )}
                          <Button
                            size="sm"
                            className="h-8 text-xs gap-1"
                            onClick={() => updateItemStatus(item.id, 'served')}
                          >
                            <CheckCircle2 className="size-3.5" />
                            提供完了
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>

                <CardFooter className="bg-muted/20 py-2 px-4 text-[11px] text-muted-foreground flex justify-between">
                  <span>
                    受付:{' '}
                    {new Date(first.created_at).toLocaleTimeString('ja-JP', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <span>計 {group.reduce((s, i) => s + i.quantity, 0)} 点</span>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}
    </main>
  )
}
