'use client'

import React, { useState } from 'react'
import { TableItem } from './DraggableTable'
import { OrderSessionPanel } from './OrderSessionPanel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Users,
  Clock,
  UserCheck,
  StickyNote,
  Plus,
  Minus,
  CheckCircle2,
  Sparkles,
  Receipt,
} from 'lucide-react'

export type HallStaff = {
  id: string
  name: string
  role: string
}

type Props = {
  table: TableItem
  activeSession?: { id: string; session_token: string } | null
  hallStaffList: HallStaff[]
  currentUserName: string // ← 追加
  onClose: () => void
  onSeat: (guests: number, limit: number, staff: string, memo: string) => void
  onCheckout: () => void
  onCleanComplete: () => void
  onExtendTime: (addMinutes: number) => void
}

export function TableActionModal({
  table,
  activeSession,
  hallStaffList,
  currentUserName, // ← 追加
  onClose,
  onSeat,
  onCheckout,
  onCleanComplete,
  onExtendTime,
}: Props) {
  const [guests, setGuests] = useState(table.capacity)
  const [limit, setLimit] = useState(table.limitMinutes)
  // ★ ログイン中の本人がホール担当ならその人、いなければ先頭の人を初期値にする
  const defaultStaff =
    hallStaffList.find((m) => m.name === currentUserName)?.name ??
    hallStaffList[0]?.name ??
    ''
  const [staff, setStaff] = useState(defaultStaff)
  const [memo, setMemo] = useState('')

  return (
    <Dialog open={true} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100vw-2rem)] max-w-[calc(100vw-2rem)] sm:max-w-[425px] max-h-[90dvh] overflow-y-auto overflow-x-hidden rounded-lg">
        <DialogHeader className="min-w-0">
          <DialogTitle className="flex items-center gap-2 text-lg">
            <span>{table.name}</span>
            <span className="text-xs font-normal text-muted-foreground">
              （定員 {table.capacity}名）
            </span>
            <Badge
              variant={
                table.status === 'available'
                  ? 'secondary'
                  : table.status === 'occupied'
                    ? 'default'
                    : 'outline'
              }
              className="ml-auto mr-6 text-[11px]"
            >
              {table.status === 'available'
                ? '空席'
                : table.status === 'occupied'
                  ? '食事中'
                  : '片付け待ち'}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="pt-2 min-w-0 w-full">
          {/* 1. 空席のとき：着席フォーム */}
          {table.status === 'available' && (
            <div className="space-y-4 min-w-0">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Users className="size-3.5" />
                  <span>来店人数</span>
                </label>
                <Select
                  value={String(guests)}
                  onValueChange={(val) => val && setGuests(Number(val))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n}名
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Clock className="size-3.5" />
                  <span>滞在制限時間</span>
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 60, 90, 120].map((min) => (
                    <Button
                      key={min}
                      type="button"
                      size="sm"
                      variant={limit === min ? 'default' : 'outline'}
                      onClick={() => setLimit(min)}
                    >
                      {min === 1 ? 'テスト1分' : `${min}分`}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <UserCheck className="size-3.5" />
                  <span>担当者</span>
                </label>
                <Select
                  value={staff}
                  onValueChange={(val) => val && setStaff(val)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="担当者を選択" />
                  </SelectTrigger>
                  <SelectContent>
                    {hallStaffList.map((member) => (
                      <SelectItem key={member.id} value={member.name}>
                        {member.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <StickyNote className="size-3.5" />
                  <span>メモ（アレルギー・要望など）</span>
                </label>
                <Input
                  type="text"
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                  placeholder="例：誕生日プレートあり、甲殻類NG"
                />
              </div>

              <Button
                onClick={() => onSeat(guests, limit, staff, memo)}
                disabled={!staff}
                className="w-full"
              >
                <CheckCircle2 className="size-4 mr-1.5" />
                この内容で案内する（着席）
              </Button>
            </div>
          )}

          {/* 2. 食事中のとき：詳細確認と延長・お会計 */}
          {table.status === 'occupied' &&
            (() => {
              const formatDateTime = (timestamp: number) => {
                const d = new Date(timestamp)
                const month = d.getMonth() + 1
                const date = d.getDate()
                const hours = d.getHours().toString().padStart(2, '0')
                const minutes = d.getMinutes().toString().padStart(2, '0')
                return `${month}/${date} ${hours}:${minutes}`
              }

              const startTimeText = table.seatedAt ? formatDateTime(table.seatedAt) : '-'
              const endTimeText = table.seatedAt
                ? formatDateTime(table.seatedAt + table.limitMinutes * 60 * 1000)
                : '-'

              return (
                <div className="space-y-4 min-w-0">
                  <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-2 text-sm">
                    <p>
                      <span className="font-medium text-muted-foreground">来店人数：</span>
                      <span className="font-semibold text-foreground">{table.guests}名</span>
                    </p>
                    <p>
                      <span className="font-medium text-muted-foreground">開始日時：</span>
                      <span className="font-medium text-foreground">{startTimeText}</span>
                    </p>
                    <p>
                      <span className="font-medium text-muted-foreground">終了予定：</span>
                      <span className="font-semibold text-primary">
                        {endTimeText}（{table.limitMinutes}分制）
                      </span>
                    </p>
                    <p>
                      <span className="font-medium text-muted-foreground">担当者：</span>
                      <span className="font-medium text-foreground">{table.staff}</span>
                    </p>
                    <div className="pt-1.5 border-t border-border/60">
                      <span className="text-xs font-medium text-muted-foreground block mb-0.5">
                        メモ
                      </span>
                      <span className="text-foreground">{table.memo || 'なし'}</span>
                    </div>
                  </div>

                  {activeSession && (
                    <OrderSessionPanel
                      sessionId={activeSession.id}
                      sessionToken={activeSession.session_token}
                    />
                  )}

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground">
                      滞在時間の調整・延長
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onExtendTime(-1)}
                      >
                        <Minus className="size-3 mr-0.5" />
                        1分
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => onExtendTime(1)}
                      >
                        <Plus className="size-3 mr-0.5" />
                        1分
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => onExtendTime(15)}
                      >
                        <Plus className="size-3 mr-0.5" />
                        15分
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => onExtendTime(30)}
                      >
                        <Plus className="size-3 mr-0.5" />
                        30分
                      </Button>
                    </div>
                  </div>

                  <Button variant="destructive" onClick={onCheckout} className="w-full">
                    <Receipt className="size-4 mr-1.5" />
                    お会計済にする（片付け待ちへ）
                  </Button>
                </div>
              )
            })()}

          {/* 3. 片付け待ちのとき：片付け完了 */}
          {table.status === 'cleaning' && (
            <div className="space-y-4 min-w-0">
              <p className="text-sm text-muted-foreground">
                テーブルの片付け・アルコール消毒は完了しましたか？
              </p>
              <Button onClick={onCleanComplete} className="w-full">
                <Sparkles className="size-4 mr-1.5" />
                片付け完了（空席に戻す）
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
