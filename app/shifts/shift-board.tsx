'use client'

// 先頭に追加
import { toast } from 'sonner'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { DndContext, useDraggable, useDroppable, useSensor, useSensors, PointerSensor, type DragEndEvent } from '@dnd-kit/core'
import { createShift, moveShift, deleteShift, publishWeekShifts } from './actions'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useRouter } from 'next/navigation'
import { updateShiftDetails } from './actions'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
// ファイル先頭の import に追加してください
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Send,
  GripVertical,
} from 'lucide-react'
// インポートに追加
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

type Staff = { id: string; name: string; position: string; hourly_wage?: number }
type Shift = {
  id: string
  user_id: string
  date: string
  start_time: string
  end_time: string
  position: string
  is_published: boolean
}

const TEMPLATES = [
  { id: 'tpl-early', label: '早番 10:00-15:00', start: '10:00', end: '15:00' },
  { id: 'tpl-late', label: '遅番 17:00-22:00', start: '17:00', end: '22:00' },
  { id: 'tpl-full', label: '通し 11:00-21:00', start: '11:00', end: '21:00' },
  { id: 'tpl-night', label: '深夜 22:00-翌05:00', start: '22:00', end: '05:00' },
]

function DraggableItem({
  id,
  data,
  children,
  disabled,
}: {
  id: string
  data: Record<string, unknown>
  children: React.ReactNode
  disabled?: boolean
}) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id, data, disabled })
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, zIndex: 50 }
    : undefined

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}>
      {children}
    </div>
  )
}

function DroppableCell({ id, children }: { id: string; children: React.ReactNode }) {
  const { isOver, setNodeRef } = useDroppable({ id })

  return (
    <td
      ref={setNodeRef}
      className={`border-r p-1.5 align-top min-w-[105px] h-24 transition-colors ${isOver ? 'bg-primary/10 ring-1 ring-inset ring-primary/30' : 'bg-card'
        }`}
    >
      {children}
    </td>
  )
}

// 開始・終了時間から「22:00-翌05:00 (7.0h)」のような表示文字を作る関数
function formatShiftTime(start: string, end: string) {
  const s = start.slice(0, 5)
  const e = end.slice(0, 5)
  const [sh, sm] = s.split(':').map(Number)
  const [eh, em] = e.split(':').map(Number)

  const startMin = sh * 60 + sm
  let endMin = eh * 60 + em
  const isOvernight = endMin <= startMin // 終了が開始以下なら日付またぎと判定

  if (isOvernight) {
    endMin += 24 * 60 // 24時間（1440分）を足して実働時間を計算
  }
  const hours = ((endMin - startMin) / 60).toFixed(1)

  return {
    label: `${s}-${isOvernight ? '翌' : ''}${e}`,
    hours,
    isOvernight,
  }
}

function formatHeaderDate(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dayIndex = new Date(y, m - 1, d).getDay()
  const weekDays = ['日', '月', '火', '水', '木', '金', '土']

  const colorClass =
    dayIndex === 0 ? 'text-red-600' : dayIndex === 6 ? 'text-blue-600' : 'text-gray-800'

  return {
    text: `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')} (${weekDays[dayIndex]})`,
    colorClass,
  }
}

function calcShiftHours(start: string, end: string): number {
  const [sh, sm] = start.slice(0, 5).split(':').map(Number)
  const [eh, em] = end.slice(0, 5).split(':').map(Number)
  const startMin = sh * 60 + sm
  let endMin = eh * 60 + em
  if (endMin <= startMin) endMin += 24 * 60
  return (endMin - startMin) / 60
}

export function ShiftBoard({
  staffs,
  initialShifts,
  initialRequests, // ★ 1. 引数に追加
  dates,
  isAdmin,
}: {
  staffs: Staff[]
  initialShifts: Shift[]
  initialRequests: { id: string; user_id: string; date: string; start_time: string; end_time: string; note: string | null }[] // ★ 2. 型定義に追加
  dates: string[]
  isAdmin: boolean
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  const [shifts, setShifts] = useState<Shift[]>(initialShifts)
  const [loading, setLoading] = useState(false)
  // ShiftBoard コンポーネント内の useState に以下2つを追加
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [isPublishDialogOpen, setIsPublishDialogOpen] = useState(false)


  type ShiftRequest = { id: string; user_id: string; date: string; start_time: string; end_time: string; note: string | null }
  const [requests, setRequests] = useState<ShiftRequest[]>(initialRequests)
  useEffect(() => {
    setRequests(initialRequests)
  }, [initialRequests])

  // サーバーから新しい週のデータが渡されたら state を同期
  useEffect(() => {
    setShifts(initialShifts)
  }, [initialShifts])

  // Supabase Realtime によるリアルタイム同期
  useEffect(() => {
    const supabase = createClient()
    let channel: ReturnType<typeof supabase.channel> | null = null
    let isMounted = true

    const setupRealtime = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!isMounted) return // ★ すでにクリーンアップ済みなら何もしない

      if (session?.access_token) {
        supabase.realtime.setAuth(session.access_token)
      }

      // ★ 毎回ユニークなチャンネル名にする
      channel = supabase
        .channel(`realtime-shifts-${crypto.randomUUID()}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'shifts' },
          (payload) => {
            console.log('Realtime受信:', payload)
            if (payload.eventType === 'INSERT') {
              const newShift = payload.new as Shift
              if (dates.includes(newShift.date)) {
                setShifts((prev) =>
                  prev.some((s) => s.id === newShift.id) ? prev : [...prev, newShift]
                )
              }
            } else if (payload.eventType === 'UPDATE') {
              const updated = payload.new as Shift
              setShifts((prev) => {
                if (!dates.includes(updated.date)) {
                  return prev.filter((s) => s.id !== updated.id)
                }
                const exists = prev.some((s) => s.id === updated.id)
                return exists
                  ? prev.map((s) => (s.id === updated.id ? updated : s))
                  : [...prev, updated]
              })
            } else if (payload.eventType === 'DELETE') {
              const deletedId = payload.old?.id
              if (deletedId) {
                setShifts((prev) => prev.filter((s) => s.id !== deletedId))
              }
            }
          }
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'shift_requests' },
          (payload) => {
            if (payload.eventType === 'INSERT') {
              const newReq = payload.new as ShiftRequest
              if (dates.includes(newReq.date)) {
                setRequests((prev) =>
                  prev.some((r) => r.id === newReq.id) ? prev : [...prev, newReq]
                )
              }
            } else if (payload.eventType === 'UPDATE') {
              const updated = payload.new as ShiftRequest
              setRequests((prev) =>
                prev.map((r) => (r.id === updated.id ? updated : r))
              )
            } else if (payload.eventType === 'DELETE') {
              const deletedId = payload.old?.id
              if (deletedId) {
                setRequests((prev) => prev.filter((r) => r.id !== deletedId))
              }
            }
          }
        )
        .subscribe((status) => {
          console.log('Realtime接続ステータス:', status)
        })
    }

    setupRealtime()

    return () => {
      isMounted = false
      if (channel) supabase.removeChannel(channel)
    }
  }, [dates])

  const router = useRouter()
  const [editingShift, setEditingShift] = useState<Shift | null>(null)
  const moveWeek = (days: number) => {
    if (days === 0) { router.push('/shifts'); return }
    const d = new Date(dates[0])
    d.setDate(d.getDate() + days)
    router.push(`/shifts?date=${d.toISOString().split('T')[0]}`)
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingShift) return
    setLoading(true)
    await updateShiftDetails(editingShift.id, {
      start_time: editingShift.start_time,
      end_time: editingShift.end_time,
      position: editingShift.position,
    })
    setShifts((prev) => prev.map((s) => (s.id === editingShift.id ? editingShift : s)))
    setEditingShift(null)
    setLoading(false)
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || !isAdmin) return

    const [targetUserId, targetDate] = String(over.id).split('__')
    const dragData = active.data.current
    if (!targetUserId || !targetDate || !dragData) return

    setLoading(true)
    try {
      if (dragData.type === 'template') {
        const staff = staffs.find((s) => s.id === targetUserId)
        await createShift({
          user_id: targetUserId,
          date: targetDate,
          start_time: String(dragData.start),
          end_time: String(dragData.end),
          position: staff?.position || 'ホール',
        })
        //window.location.reload()
      } else if (dragData.type === 'shift') {
        const shiftId = String(dragData.shiftId)
        setShifts((prev) =>
          prev.map((s) =>
            s.id === shiftId ? { ...s, user_id: targetUserId, date: targetDate } : s
          )
        )
        await moveShift(shiftId, targetUserId, targetDate)
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : '操作に失敗しました') // ★ 変更
      window.location.reload()
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (shiftId: string) => {
    try {
      await deleteShift(shiftId)
      setShifts((prev) => prev.filter((s) => s.id !== shiftId))
      toast.success('シフトを削除しました')
    } catch (error) {
      toast.error('シフトの削除に失敗しました')
    }
  }

  const handlePublish = async () => {
    setLoading(true)
    try {
      await publishWeekShifts(dates)
      // ★ 画面上のシフト枠も即座に「公開済み（青色）」へ切り替える
      setShifts((prev) => prev.map((s) => ({ ...s, is_published: true })))
      toast.success('この週のシフトを公開しました！')
    } catch (error) {
      toast.error('シフトの公開に失敗しました')
    } finally {
      setLoading(false)
    }
  }

  return (
    <DndContext id="shift-dnd-context" sensors={sensors} onDragEnd={handleDragEnd}>
      {/* ① max-w-6xl を max-w-[1440px] or max-w-full に変更して横幅を広く確保 */}
      <div className="max-w-full mx-auto px-4 py-8 space-y-6">
        {/* ヘッダー部分：トップページと見出しスタイルを統一 */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              週間シフト表
            </h1>
            <p className="text-sm text-muted-foreground">
              {isAdmin
                ? '上のシフト枠をマス目へドラッグ＆ドロップして配置できます'
                : '確定済みのシフト一覧です'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 週移動ボタングループ */}
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" onClick={() => moveWeek(-7)}>
                <ChevronLeft className="size-4 mr-1" />
                前週
              </Button>
              <Button variant="outline" size="sm" onClick={() => moveWeek(0)}>
                今週
              </Button>
              <Button variant="outline" size="sm" onClick={() => moveWeek(7)}>
                次週
                <ChevronRight className="size-4 ml-1" />
              </Button>
            </div>

            {isAdmin && (
              <Button size="sm" onClick={() => setIsPublishDialogOpen(true)} disabled={loading}>
                <Send className="size-4 mr-1.5" />
                この週のシフトを公開する
              </Button>
            )}
          </div>
        </div>

        {/* シフト枠パレット（店長のみ） */}
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2.5 p-3.5 bg-muted/40 border rounded-lg">
            <span className="text-xs font-semibold text-muted-foreground mr-1">
              シフト枠：
            </span>
            {TEMPLATES.map((tpl) => (
              <DraggableItem
                key={tpl.id}
                id={tpl.id}
                data={{ type: 'template', start: tpl.start, end: tpl.end }}
              >
                <div className="flex items-center gap-1 px-2.5 py-1.5 bg-background border rounded-md shadow-xs text-xs font-medium text-foreground cursor-grab active:cursor-grabbing hover:border-primary/60 hover:bg-accent/50 transition-colors">
                  <GripVertical className="size-3.5 text-muted-foreground/70" />
                  <span>{tpl.label}</span>
                </div>
              </DraggableItem>
            ))}
          </div>
        )}

        {/* シフト表本体 */}
        <div className="border rounded-lg overflow-x-auto bg-card shadow-xs">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-muted/60 text-muted-foreground">
                {/* ② スタッフ列と合計列は最小限にし、日付列に幅を譲る */}
                <th className="border-b border-r p-2.5 text-center font-semibold w-[110px] min-w-[110px]">
                  スタッフ
                </th>
                {dates.map((date) => {
                  const header = formatHeaderDate(date)
                  return (
                    <th
                      key={date}
                      className={`border-b border-r p-2.5 text-center font-semibold min-w-[125px] ${header.colorClass}`}
                    >
                      {header.text}
                    </th>
                  )
                })}
                <th className="border-b p-2.5 text-center font-semibold min-w-[110px] whitespace-nowrap bg-muted/60">
                  週間合計
                </th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {staffs.map((staff) => (
                <tr key={staff.id} className="hover:bg-muted/20 transition-colors">
                  {/* スタッフ名セルの余白も p-2.5 に統一 */}
                  <td className="border-r p-2.5 font-medium bg-muted/30 align-top">
                    <div className="text-foreground">{staff.name}</div>
                    <Badge variant="outline" className="mt-1.5 text-[11px] font-normal">
                      {staff.position}
                    </Badge>
                  </td>

                  {dates.map((date) => {
                    const cellShifts = shifts.filter(
                      (s) => s.user_id === staff.id && s.date === date
                    )
                    return (
                      <DroppableCell key={`${staff.id}__${date}`} id={`${staff.id}__${date}`}>
                        {/* 希望シフト表示 */}
                        {(() => {
                          const req = requests.find(
                            (r) => r.user_id === staff.id && r.date === date
                          )
                          if (!req) return null

                          const timeInfo = formatShiftTime(req.start_time, req.end_time)

                          return (
                            <div className="mb-1.5 px-2 py-1.5 rounded-md bg-emerald-50/80 border border-emerald-200/80 text-[11px] text-emerald-900">
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-medium">
                                  希望: {timeInfo.label} ({timeInfo.hours}h)
                                </span>
                                {isAdmin && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      createShift({
                                        user_id: staff.id,
                                        date: date,
                                        start_time: req.start_time.slice(0, 5),
                                        end_time: req.end_time.slice(0, 5),
                                        position: staff.position || 'ホール',
                                      })
                                    }
                                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-emerald-600 text-white rounded text-[10px] font-medium hover:bg-emerald-700 transition-colors shrink-0"
                                  >
                                    <Plus className="size-2.5" />
                                    採用
                                  </button>
                                )}
                              </div>
                              {req.note && (
                                <div className="text-[10px] text-emerald-700 truncate mt-0.5">
                                  {req.note}
                                </div>
                              )}
                            </div>
                          )
                        })()}

                        {/* 配置済みシフト */}
                        <div className="space-y-1.5">
                          {cellShifts.map((shift) => {
                            const info = formatShiftTime(shift.start_time, shift.end_time)
                            return (
                              <DraggableItem
                                key={shift.id}
                                id={shift.id}
                                disabled={!isAdmin}
                                data={{ type: 'shift', shiftId: shift.id }}
                              >
                                <div
                                  className={`px-2 py-1.5 rounded-md text-xs border flex items-center justify-between gap-1 transition-colors ${shift.is_published
                                      ? 'bg-blue-50/80 border-blue-200 text-blue-950'
                                      : 'bg-amber-50/80 border-dashed border-amber-400 text-amber-950'
                                    } ${isAdmin ? 'cursor-grab active:cursor-grabbing' : ''}`}
                                >
                                  <span
                                    onClick={() => isAdmin && setEditingShift(shift)}
                                    className={`whitespace-nowrap ${isAdmin
                                        ? 'cursor-pointer hover:underline decoration-dotted font-medium'
                                        : 'font-medium'
                                      }`}
                                  >
                                    {info.label}{' '}
                                    <span className="text-[10px] font-normal opacity-75">
                                      ({info.hours}h)
                                    </span>
                                  </span>

                                  {isAdmin && (
                                    <button
                                      type="button"
                                      onClick={() => setDeleteTargetId(shift.id)}
                                      aria-label="シフトを削除"
                                      className="p-0.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                                    >
                                      <X className="size-3.5" />
                                    </button>
                                  )}
                                </div>
                              </DraggableItem>
                            )
                          })}
                        </div>
                      </DroppableCell>
                    )
                  })}

                  {/* スタッフごとの週間合計 */}
                  {/* 週間合計セルの余白も p-2.5 に統一 */}
                  {(() => {
                    const staffShifts = shifts.filter((s) => s.user_id === staff.id)
                    const totalHours = staffShifts.reduce(
                      (sum, s) => sum + calcShiftHours(s.start_time, s.end_time),
                      0
                    )
                    const wage = staff.hourly_wage ?? 1200
                    const totalCost = Math.round(totalHours * wage)

                    return (
                      <td className="p-2.5 text-right bg-muted/30 align-middle whitespace-nowrap">
                        <div className="font-semibold text-foreground">
                          {totalHours.toFixed(1)} 時間
                        </div>
                        {isAdmin && (
                          <div className="text-xs text-muted-foreground mt-0.5">
                            約 {totalCost.toLocaleString()} 円
                          </div>
                        )}
                      </td>
                    )
                  })()}
                </tr>
              ))}
            </tbody>

            {/* 店舗合計フッター（店長のみ） */}
            {isAdmin && (
              <tfoot>
                <tr className="bg-muted/60 border-t font-semibold">
                  <td colSpan={dates.length + 1} className="border-r p-3 text-right text-foreground">
                    店舗合計（週間）：
                  </td>
                  <td className="p-3 text-right text-primary whitespace-nowrap">
                    {(() => {
                      const allHours = shifts.reduce(
                        (sum, s) => sum + calcShiftHours(s.start_time, s.end_time),
                        0
                      )
                      const allCost = shifts.reduce((sum, s) => {
                        const st = staffs.find((staff) => staff.id === s.user_id)
                        return (
                          sum +
                          calcShiftHours(s.start_time, s.end_time) * (st?.hourly_wage ?? 1200)
                        )
                      }, 0)
                      return (
                        <>
                          <div className="text-base font-bold">{allHours.toFixed(1)} 時間</div>
                          <div className="text-xs font-medium text-muted-foreground mt-0.5">
                            約 {Math.round(allCost).toLocaleString()} 円
                          </div>
                        </>
                      )
                    })()}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* シフト編集モーダル */}
      <Dialog open={!!editingShift} onOpenChange={(open) => !open && setEditingShift(null)}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[425px] rounded-lg">
          <DialogHeader>
            <DialogTitle>シフト時間の編集</DialogTitle>
          </DialogHeader>
          {editingShift && (
            <form onSubmit={handleSaveEdit} className="space-y-4 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 min-w-0 max-w-full">
                  <label className="text-xs font-medium text-muted-foreground">開始時間</label>
                  {/* block max-w-full appearance-none を追加して横幅を統一 */}
                  <Input
                    type="time"
                    value={editingShift.start_time.slice(0, 5)}
                    onChange={(e) =>
                      setEditingShift({ ...editingShift, start_time: e.target.value })
                    }
                    className="block w-full max-w-full min-w-0 appearance-none"
                  />
                </div>
                <div className="space-y-1.5 min-w-0 max-w-full">
                  <label className="text-xs font-medium text-muted-foreground">
                    終了時間
                    {editingShift.end_time.slice(0, 5) <=
                      editingShift.start_time.slice(0, 5) && (
                        <span className="ml-1.5 text-[10px] text-primary font-semibold">
                          ※翌日扱い
                        </span>
                      )}
                  </label>
                  {/* こちらも同様に block max-w-full appearance-none を追加 */}
                  <Input
                    type="time"
                    value={editingShift.end_time.slice(0, 5)}
                    onChange={(e) =>
                      setEditingShift({ ...editingShift, end_time: e.target.value })
                    }
                    className="block w-full max-w-full min-w-0 appearance-none"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  担当ポジション
                </label>
                <Input
                  value={editingShift.position}
                  onChange={(e) =>
                    setEditingShift({ ...editingShift, position: e.target.value })
                  }
                  className="w-full"
                />
              </div>
              <DialogFooter className="pt-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditingShift(null)}
                >
                  キャンセル
                </Button>
                <Button type="submit" disabled={loading}>
                  保存する
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
      {/* 1. シフト削除の確認ダイアログ */}
      <AlertDialog
        open={!!deleteTargetId}
        onOpenChange={(open) => !open && setDeleteTargetId(null)}
      >
        <AlertDialogContent className="w-[calc(100vw-2rem)] sm:max-w-[400px] rounded-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>このシフトを削除しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              削除したシフト枠は元に戻せません。必要に応じて再度ドラッグ＆ドロップで配置してください。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deleteTargetId) {
                  handleDelete(deleteTargetId)
                  setDeleteTargetId(null)
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              削除する
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 2. シフト公開の確認ダイアログ */}
      <AlertDialog
        open={isPublishDialogOpen}
        onOpenChange={setIsPublishDialogOpen}
      >
        <AlertDialogContent className="w-[calc(100vw-2rem)] sm:max-w-[420px] rounded-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>この週のシフトを公開しますか？</AlertDialogTitle>
            <AlertDialogDescription>
              公開すると、すべてのスタッフが週間シフト表から自分の確定シフトを確認できるようになります。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>キャンセル</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                handlePublish()
                setIsPublishDialogOpen(false)
              }}
            >
              公開する
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DndContext>
  )
}