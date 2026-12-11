'use client'

import { useState } from 'react'
import { Plus, Minus, Loader2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { submitOrderAction } from '../actions'
import type { CartItem } from './order-client'
import { formatOptionsInline } from '@/lib/order-options'

type CartDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  sessionToken: string
  cart: CartItem[]
  onUpdateQuantity: (
    item: { id: string; name: string; price: number },
    delta: number,
    options?: string[]
  ) => void
  onOrderSuccess: (latestHistory: any[]) => void
}

export function CartDrawer({
  open,
  onOpenChange,
  sessionToken,
  cart,
  onUpdateQuantity,
  onOrderSuccess,
}: CartDrawerProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID())

  if (!open) return null

  const totalPrice = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)

  const handleConfirmOrder = async () => {
    setIsSubmitting(true)
    setErrorMsg(null)

    const result = await submitOrderAction(
      sessionToken,
      idempotencyKey,
      cart.map((c) => ({
        menuItemId: c.menuItemId,
        quantity: c.quantity,
        options: c.options,
      }))
    )

    setIsSubmitting(false)

    if (!result.success) {
      setErrorMsg(result.error ?? 'エラーが発生しました')
      return
    }

    setIdempotencyKey(crypto.randomUUID())
    onOrderSuccess(result.history ?? [])
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      {/* 背景の暗いオーバーレイ（タップで閉じる） */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-xs"
        onClick={() => !isSubmitting && onOpenChange(false)}
      />

      {/* 下から出るシート本体（重厚ダーク仕様） */}
      <div className="relative z-10 w-full max-w-lg mx-auto bg-zinc-900 border-t border-zinc-800 text-zinc-100 rounded-t-2xl p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <h2 className="text-lg font-bold text-zinc-100">ご注文内容の確認</h2>
          <Button
            size="icon"
            variant="ghost"
            className="size-8 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="space-y-3 max-h-[50dvh] overflow-y-auto pr-3 dark-scrollbar">
          {cart.map((item) => (
            <div
              key={item.cartKey}
              className="flex items-center justify-between gap-2 border-b border-zinc-800 pb-3"
            >
              <div className="min-w-0">
                <p className="font-medium text-sm text-zinc-100">{item.name}</p>
                {item.options.length > 0 && (
                  <p className="text-xs text-zinc-400">{formatOptionsInline(item.options)}</p>
                )}
                <p className="text-xs text-zinc-400">¥{item.price.toLocaleString()}</p>
              </div>
              <div className="flex items-center gap-2 bg-zinc-800 rounded-md p-1">
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-7 text-zinc-200 hover:bg-zinc-700"
                  disabled={isSubmitting}
                  onClick={() =>
                    onUpdateQuantity(
                      { id: item.menuItemId, name: item.name, price: item.price },
                      -1,
                      item.options
                    )
                  }
                >
                  <Minus className="size-3.5" />
                </Button>
                <span className="font-bold text-sm w-4 text-center text-zinc-100">
                  {item.quantity}
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-7 text-zinc-200 hover:bg-zinc-700"
                  disabled={isSubmitting}
                  onClick={() =>
                    onUpdateQuantity(
                      { id: item.menuItemId, name: item.name, price: item.price },
                      1,
                      item.options
                    )
                  }
                >
                  <Plus className="size-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>

        {errorMsg && <p className="text-xs text-red-400 font-medium">{errorMsg}</p>}

        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between text-base font-bold">
            <span className="text-zinc-200">今回の注文合計</span>
            <span className="text-amber-400">¥{totalPrice.toLocaleString()}</span>
          </div>
          <Button
            className="w-full h-12 text-base font-bold bg-amber-600 hover:bg-amber-500 text-zinc-950"
            disabled={isSubmitting || cart.length === 0}
            onClick={handleConfirmOrder}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 mr-2 animate-spin" />
                送信中...
              </>
            ) : (
              'ご注文を確定する'
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
