'use client'

import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatOptionsInline } from '@/lib/order-options'

type HistorySheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  history: any[]
  totalPrice: number
}

const STATUS_LABEL: Record<string, { label: string; variant: 'secondary' | 'default' | 'outline' }> = {
  pending: { label: '受付済', variant: 'secondary' },
  preparing: { label: '調理中', variant: 'default' },
  served: { label: '提供済', variant: 'outline' },
}

export function HistorySheet({ open, onOpenChange, history, totalPrice }: HistorySheetProps) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      {/* 背景オーバーレイ */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={() => onOpenChange(false)}
      />

      {/* 下から出るシート本体 */}
      <div className="relative z-10 w-full max-w-lg mx-auto bg-background border-t rounded-t-2xl p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold">注文履歴</h2>
            <span className="text-sm font-bold text-primary">
              合計 ¥{totalPrice.toLocaleString()}
            </span>
          </div>
          <Button size="icon" variant="ghost" className="size-8" onClick={() => onOpenChange(false)}>
            <X className="size-4" />
          </Button>
        </div>

        <div className="space-y-3 max-h-[60dvh] overflow-y-auto">
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              まだ注文履歴はありません。
            </p>
          ) : (
            history.map((item) => {
              const joinedName = Array.isArray(item.menu_items)
                ? item.menu_items[0]?.name
                : item.menu_items?.name
              const menuName = item.item_name ?? joinedName ?? '商品'
              const statusInfo = STATUS_LABEL[item.status] ?? { label: item.status, variant: 'secondary' }

              const options: string[] = Array.isArray(item.options) ? item.options : []

              return (
                <div key={item.id} className="flex items-center justify-between gap-2 border-b pb-3 text-sm">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium break-words">{menuName}</span>
                      <Badge variant={statusInfo.variant} className="text-[10px]">
                        {statusInfo.label}
                      </Badge>
                    </div>
                    {options.length > 0 && (
                      <p className="text-xs text-muted-foreground break-words">
                        {formatOptionsInline(item.options)}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      ¥{item.unit_price.toLocaleString()} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-bold shrink-0">
                    ¥{(item.unit_price * item.quantity).toLocaleString()}
                  </span>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
