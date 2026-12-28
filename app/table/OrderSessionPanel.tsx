'use client'

import { useState, useEffect, useCallback } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Copy, Check, ExternalLink, Receipt } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'

type OrderSessionPanelProps = {
  sessionId: string
  sessionToken: string
}

export function OrderSessionPanel({ sessionId, sessionToken }: OrderSessionPanelProps) {
  const [copied, setCopied] = useState(false)
  const [orderItems, setOrderItems] = useState<any[]>([])
  const [origin, setOrigin] = useState('')

  useEffect(() => {
    setOrigin(window.location.origin)
  }, [])

  const orderUrl = origin ? `${origin}/order/${sessionToken}` : ''

  const fetchSessionOrders = useCallback(async () => {
    const { data } = await supabase
      .from('order_items')
      .select('id, item_name, quantity, unit_price, status, menu_items(name), orders!inner(session_id)')
      .eq('orders.session_id', sessionId)
      .neq('status', 'canceled')
      .order('created_at', { ascending: true })

    if (data) setOrderItems(data)
  }, [sessionId])

  useEffect(() => {
    fetchSessionOrders()

    // 食事中に追加注文が入ったらモーダル内の金額もリアルタイム更新
    const channel = supabase
      .channel(`session-orders-${sessionId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'order_items' },
        () => fetchSessionOrders()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [sessionId, fetchSessionOrders])

  const totalAmount = orderItems.reduce(
    (sum, item) => sum + item.unit_price * item.quantity,
    0
  )

  const handleCopy = () => {
    if (!orderUrl) return
    navigator.clipboard.writeText(orderUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-3 pt-2 border-t border-border min-w-0">
      {/* QRコード発行エリア */}
      <div className="rounded-lg border border-border bg-background p-3 flex items-center gap-3">
        <div className="bg-white p-2 rounded-md border shrink-0">
          {orderUrl ? (
            <QRCodeSVG value={orderUrl} size={84} />
          ) : (
            <div className="size-[84px] bg-muted animate-pulse rounded" />
          )}
        </div>
        <div className="space-y-1.5 flex-1 min-w-0">
          <p className="text-xs font-bold text-foreground">お客様注文用 QRコード</p>
          <p className="text-[11px] text-muted-foreground leading-snug">
            スマホのカメラで読み取るとメニュー画面が開きます。
          </p>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 text-xs gap-1 px-2"
              onClick={handleCopy}
            >
              {copied ? <Check className="size-3 text-green-600" /> : <Copy className="size-3" />}
              {copied ? 'コピー済' : 'URLコピー'}
            </Button>
            {orderUrl && (
              <a
                href={orderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-input bg-background hover:bg-accent text-xs font-medium"
              >
                <ExternalLink className="size-3" />
                開く
              </a>
            )}
          </div>
        </div>
      </div>

      {/* 現在の注文明細＆お会計合計 */}
      <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold flex items-center gap-1.5 text-muted-foreground">
            <Receipt className="size-3.5 shrink-0" />
            現在の注文明細（{orderItems.reduce((s, i) => s + i.quantity, 0)}点）
          </span>
          <span className="text-base font-extrabold text-primary shrink-0">
            合計 ¥{totalAmount.toLocaleString()}
          </span>
        </div>

        {orderItems.length === 0 ? (
          <p className="text-xs text-muted-foreground py-1">まだ注文はありません</p>
        ) : (
          <div className="max-h-28 overflow-y-auto divide-y divide-border/60 text-xs">
            {orderItems.map((item) => {
              const joinedName = Array.isArray(item.menu_items)
                ? item.menu_items[0]?.name
                : item.menu_items?.name
              const name = item.item_name ?? joinedName ?? '商品'
              return (
                <div key={item.id} className="py-1.5 flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-1 min-w-0 flex-1">
                    <span className="truncate font-medium">{name}</span>
                    <span className="shrink-0 font-medium text-muted-foreground">
                      × {item.quantity}
                    </span>
                  </div>
                  <span className="shrink-0 font-semibold">
                    ¥{(item.unit_price * item.quantity).toLocaleString()}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
