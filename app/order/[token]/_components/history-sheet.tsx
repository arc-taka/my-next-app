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

const STATUS_LABEL: Record<string, { label: string; className: string }> = {
  pending: {
    label: '受付済',
    className: 'bg-zinc-800 text-zinc-200 border-zinc-700',
  },
  preparing: {
    label: '調理中',
    className: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
  },
  served: {
    label: '提供済',
    className: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  },
}

export function HistorySheet({ open, onOpenChange, history, totalPrice }: HistorySheetProps) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      {/* 背景オーバーレイ */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        onClick={() => onOpenChange(false)}
      />

      {/* 下から出るシート本体（重厚ダーク仕様） */}
      <div className="relative z-10 w-full max-w-lg mx-auto bg-zinc-900 border-t border-zinc-800 text-zinc-100 rounded-t-2xl p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-zinc-100">注文履歴</h2>
            <span className="text-sm font-bold text-amber-400">
              合計 ¥{totalPrice.toLocaleString()}
            </span>
          </div>
          <Button
            size="icon"
            variant="ghost"
            className="size-8 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
            onClick={() => onOpenChange(false)}
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="space-y-3 max-h-[60dvh] overflow-y-auto pr-3 dark-scrollbar">
          {history.length === 0 ? (
            <p className="text-sm text-zinc-400 text-center py-8">
              まだ注文履歴はありません。
            </p>
          ) : (
            history.map((item) => {
              const joinedName = Array.isArray(item.menu_items)
                ? item.menu_items[0]?.name
                : item.menu_items?.name
              const menuName = item.item_name ?? joinedName ?? '商品'
              const statusInfo = STATUS_LABEL[item.status] ?? {
                label: item.status,
                className: 'bg-zinc-800 text-zinc-300 border-zinc-700',
              }

              const options: string[] = Array.isArray(item.options) ? item.options : []

              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3 text-sm"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium break-words text-zinc-100">{menuName}</span>
                      <Badge variant="outline" className={`text-[10px] ${statusInfo.className}`}>
                        {statusInfo.label}
                      </Badge>
                    </div>
                    {options.length > 0 && (
                      <p className="text-xs text-zinc-400 break-words">
                        {formatOptionsInline(item.options)}
                      </p>
                    )}
                    <p className="text-xs text-zinc-400">
                      ¥{item.unit_price.toLocaleString()} × {item.quantity}
                    </p>
                  </div>
                  <span className="font-bold shrink-0 text-zinc-100">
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
