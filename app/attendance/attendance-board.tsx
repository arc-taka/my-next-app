'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  addTimeLogByAdmin,
  updateTimeLogByAdmin,
  deleteTimeLogByAdmin,
  type PunchEventType,
} from './actions'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  AlertTriangle,
  Pencil,
  Trash2,
  Loader2,
  FileSpreadsheet,
  CalendarClock,
} from 'lucide-react'
import { toast } from 'sonner'

export type TimeLogItem = {
  id: string
  event_type: PunchEventType
  recorded_at: string
}

export type ShiftScheduleInfo = {
  startTime: string
  endTime: string
  rangeLabel: string
  position: string
  scheduledMinutes: number
  lateMinutes: number
  earlyLeaveMinutes: number
  overtimeMinutes: number
  isAbsent: boolean
}

export type StaffAttendanceRow = {
  profileId: string
  name: string
  position: string
  hourlyWage: number
  logs: TimeLogItem[]
  netWorkMinutes: number
  breakMinutes: number
  hasMissingClockOut: boolean
  estimatedPay: number
  schedule: ShiftScheduleInfo | null
}

const EVENT_LABELS: Record<PunchEventType, { label: string; color: string }> = {
  clock_in: { label: '出勤', color: 'bg-primary/10 text-primary border-primary/30' },
  break_start: { label: '休憩入', color: 'bg-amber-500/10 text-amber-700 border-amber-500/30' },
  break_end: { label: '休憩戻', color: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/30' },
  clock_out: { label: '退勤', color: 'bg-slate-500/10 text-slate-700 border-slate-500/30' },
}

const EVENT_SELECT_LABELS: Record<PunchEventType, string> = {
  clock_in: '出勤',
  break_start: '休憩開始',
  break_end: '休憩終了',
  clock_out: '退勤',
}

function formatTimeJST(isoString: string): string {
  const date = new Date(isoString)
  return date.toLocaleTimeString('ja-JP', {
    timeZone: 'Asia/Tokyo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function formatMinutes(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return `${h}時間${String(m).padStart(2, '0')}分`
}

export function AttendanceBoard({
  rows,
  businessDate,
  isAdmin,
}: {
  rows: StaffAttendanceRow[]
  businessDate: string
  isAdmin: boolean
}) {
  const router = useRouter()

  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null)
  const [targetStaff, setTargetStaff] = useState<{ id: string; name: string } | null>(null)
  const [editingLogId, setEditingLogId] = useState<string | null>(null)
  const [eventType, setEventType] = useState<PunchEventType>('clock_in')
  const [timeHHMM, setTimeHHMM] = useState<string>('09:00')
  const [isSubmitting, setIsSubmitting] = useState(false)

  // 日付移動（UTC基準の純粋な日付計算でタイムゾーンによる2日ズレを防止）
  const handleChangeDate = (offsetDays: number) => {
    const [y, m, d] = businessDate.split('-').map(Number)
    const date = new Date(Date.UTC(y, m - 1, d + offsetDays))
    const nextDate = date.toISOString().split('T')[0]
    router.push(`/attendance?date=${nextDate}`)
  }

  // 新規追加モーダルを開く（出勤の有無＆シフト予定時間を自動セット）
  const openAddModal = (row: StaffAttendanceRow) => {
    const hasClockIn = row.logs.some((l) => l.event_type === 'clock_in')
    setModalMode('add')
    setTargetStaff({ id: row.profileId, name: row.name })
    setEditingLogId(null)

    if (hasClockIn) {
      setEventType('clock_out')
      setTimeHHMM(row.schedule?.endTime ?? '22:00')
    } else {
      setEventType('clock_in')
      setTimeHHMM(row.schedule?.startTime ?? '09:00')
    }
  }

  // 既存打刻の編集モーダルを開く
  const openEditModal = (staffId: string, staffName: string, log: TimeLogItem) => {
    if (!isAdmin) return
    setModalMode('edit')
    setTargetStaff({ id: staffId, name: staffName })
    setEditingLogId(log.id)
    setEventType(log.event_type)
    setTimeHHMM(formatTimeJST(log.recorded_at))
  }

  // 保存実行（追加または更新）
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!targetStaff || !timeHHMM) return

    setIsSubmitting(true)
    try {
      if (modalMode === 'add') {
        await addTimeLogByAdmin({
          profileId: targetStaff.id,
          businessDate,
          eventType,
          timeHHMM,
        })
        toast.success(`${targetStaff.name} さんの打刻を追加しました`)
      } else if (modalMode === 'edit' && editingLogId) {
        await updateTimeLogByAdmin({
          logId: editingLogId,
          businessDate,
          eventType,
          timeHHMM,
        })
        toast.success(`${targetStaff.name} さんの打刻を修正しました`)
      }
      setModalMode(null)
      router.refresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'エラーが発生しました')
    } finally {
      setIsSubmitting(false)
    }
  }

  // 削除実行
  const handleDelete = async () => {
    if (!editingLogId || !targetStaff) return
    setIsSubmitting(true)
    try {
      await deleteTimeLogByAdmin(editingLogId)
      toast.success('打刻レコードを削除しました')
      setModalMode(null)
      router.refresh()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : '削除に失敗しました')
    } finally {
      setIsSubmitting(false)
    }
  }

  const totalPay = rows.reduce((sum, r) => sum + r.estimatedPay, 0)

  return (
    <div className="space-y-6">
      {/* ヘッダー（既存画面とデザイン統一） */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            勤怠実績・予実管理
          </h1>
          <p className="text-sm text-muted-foreground">
            {isAdmin
              ? '確定シフトと実打刻を比較し、遅刻・早退・残業を自動判定します。打刻クリックで修正可能です。'
              : '確定シフトと実打刻の履歴・勤務時間を確認できます。'}
          </p>
        </div>

        {/* 右側：営業日セレクター ＋ 月次集計へのリンク（店長のみ） */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => handleChangeDate(-1)}>
              <ChevronLeft className="size-4" />
            </Button>
            <Input
              type="date"
              value={businessDate}
              onChange={(e) => {
                if (e.target.value) router.push(`/attendance?date=${e.target.value}`)
              }}
              className="w-[160px] font-mono"
            />
            <Button variant="outline" size="icon" onClick={() => handleChangeDate(1)}>
              <ChevronRight className="size-4" />
            </Button>
          </div>

          {isAdmin && (
            <Link
              href={`/attendance/monthly?month=${businessDate.slice(0, 7)}`}
              className={buttonVariants({ variant: 'secondary' })}
            >
              <FileSpreadsheet className="size-4 mr-1.5" />
              月次集計・CSV
            </Link>
          )}
        </div>
      </div>

      {/* 店長用：日次概算人件費サマリー */}
      {isAdmin && (
        <div className="flex items-center justify-between px-4 py-3 rounded-lg border bg-card text-sm">
          <span className="text-muted-foreground">
            対象営業日（<span className="font-mono text-foreground">{businessDate}</span>）の概算人件費合計
          </span>
          <span className="text-lg font-bold font-mono text-foreground">
            ¥{totalPay.toLocaleString()}
          </span>
        </div>
      )}

      {/* スタッフ別 予実比較タイムライン一覧 */}
      <div className="space-y-3">
        {rows.map((row) => (
          <Card key={row.profileId} className="shadow-xs">
            <CardContent className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* 左：スタッフ名 & シフト予定時間 & 予実判定バッジ */}
              <div className="min-w-[210px] space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-foreground">{row.name}</span>
                  <Badge variant="outline" className="text-xs">
                    {row.schedule?.position ?? row.position}
                  </Badge>
                </div>

                {/* シフト予定の表示 */}
                {row.schedule ? (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
                    <CalendarClock className="size-3.5 text-primary shrink-0" />
                    <span>予定: {row.schedule.rangeLabel}</span>
                  </div>
                ) : (
                  <div className="text-xs text-muted-foreground">シフト予定なし</div>
                )}

                {/* 予実判定バッジ群 */}
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {row.schedule?.isAbsent && (
                    <Badge variant="destructive" className="text-[11px]">
                      未出勤 / 欠勤
                    </Badge>
                  )}
                  {!row.schedule && row.logs.length > 0 && (
                    <Badge variant="secondary" className="text-[11px]">
                      シフト外勤務
                    </Badge>
                  )}
                  {row.schedule && row.schedule.lateMinutes > 0 && (
                    <Badge variant="destructive" className="text-[11px]">
                      遅刻 +{row.schedule.lateMinutes}分
                    </Badge>
                  )}
                  {row.schedule && row.schedule.earlyLeaveMinutes > 0 && (
                    <Badge variant="destructive" className="text-[11px]">
                      早退 -{row.schedule.earlyLeaveMinutes}分
                    </Badge>
                  )}
                  {row.schedule && row.schedule.overtimeMinutes > 0 && (
                    <Badge className="bg-amber-600 hover:bg-amber-600 text-white text-[11px]">
                      残業 +{row.schedule.overtimeMinutes}分
                    </Badge>
                  )}
                  {row.hasMissingClockOut && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
                      <AlertTriangle className="size-3.5" />
                      <span>打刻漏れあり</span>
                    </span>
                  )}
                </div>
              </div>

              {/* 中央：打刻履歴バッジ一覧（クリックで修正） */}
              <div className="flex-1 flex flex-wrap items-center gap-2">
                {row.logs.length === 0 ? (
                  <span className="text-xs text-muted-foreground">打刻記録なし</span>
                ) : (
                  row.logs.map((log) => {
                    const meta = EVENT_LABELS[log.event_type]
                    return (
                      <button
                        key={log.id}
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => openEditModal(row.profileId, row.name, log)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-opacity ${
                          meta.color
                        } ${isAdmin ? 'hover:opacity-80 cursor-pointer' : 'cursor-default'}`}
                      >
                        <span>{meta.label}</span>
                        <span className="font-mono font-bold">
                          {formatTimeJST(log.recorded_at)}
                        </span>
                        {isAdmin && <Pencil className="size-3 opacity-60" />}
                      </button>
                    )
                  })
                )}

                {isAdmin && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => openAddModal(row)}
                  >
                    <Plus className="size-3.5 mr-1" />
                    打刻追加
                  </Button>
                )}
              </div>

              {/* 右：実働時間 & 概算給与 */}
              <div className="flex items-center justify-between lg:justify-end gap-4 pt-2 lg:pt-0 border-t lg:border-t-0 text-sm">
                <div className="text-right">
                  <div className="text-xs text-muted-foreground">
                    実働（休憩 {row.breakMinutes}分）
                  </div>
                  <div className="font-mono font-bold text-foreground">
                    {formatMinutes(row.netWorkMinutes)}
                  </div>
                </div>

                {isAdmin && (
                  <div className="text-right min-w-[85px]">
                    <div className="text-xs text-muted-foreground">概算給与</div>
                    <div className="font-mono font-bold text-foreground">
                      ¥{row.estimatedPay.toLocaleString()}
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* 打刻追加・修正モーダル（シフト編集モーダルとデザイン統一） */}
      <Dialog open={modalMode !== null} onOpenChange={(open) => !open && setModalMode(null)}>
        <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[425px] rounded-lg">
          <DialogHeader>
            <DialogTitle>
              {modalMode === 'add' ? '打刻の追加' : '打刻時間の編集'}
            </DialogTitle>
          </DialogHeader>

          {targetStaff && (
            <form onSubmit={handleSave} className="space-y-4 pt-2">
              <div className="text-xs text-muted-foreground">
                対象スタッフ：<span className="font-semibold text-foreground">{targetStaff.name}</span>（営業日: {businessDate}）
              </div>

              {/* スマホ（sm未満）は縦1列、PC以上は2列 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 min-w-0 max-w-full">
                  <label className="text-xs font-medium text-muted-foreground">打刻種別</label>
                  <Select
                    value={eventType}
                    onValueChange={(val) => {
                      if (val) setEventType(val as PunchEventType)
                    }}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue>{EVENT_SELECT_LABELS[eventType]}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="clock_in">出勤</SelectItem>
                      <SelectItem value="break_start">休憩開始</SelectItem>
                      <SelectItem value="break_end">休憩終了</SelectItem>
                      <SelectItem value="clock_out">退勤</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5 min-w-0 max-w-full">
                  <label className="text-xs font-medium text-muted-foreground">
                    時刻
                    {timeHHMM && Number(timeHHMM.split(':')[0]) < 5 && (
                      <span className="ml-1.5 text-[10px] text-primary font-semibold">
                        ※翌日扱い
                      </span>
                    )}
                  </label>
                  {/* block max-w-full appearance-none を追加して上のセレクトボックスと横幅を統一 */}
                  <Input
                    type="time"
                    value={timeHHMM}
                    onChange={(e) => setTimeHHMM(e.target.value)}
                    required
                    className="block w-full max-w-full min-w-0 appearance-none"
                  />
                </div>
              </div>

              <DialogFooter className="pt-2 gap-2">
                {modalMode === 'edit' && (
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={isSubmitting}
                    onClick={handleDelete}
                    className="sm:mr-auto"
                  >
                    <Trash2 className="size-4 mr-1.5" />
                    削除
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalMode(null)}
                  disabled={isSubmitting}
                >
                  キャンセル
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting && <Loader2 className="size-4 mr-1.5 animate-spin" />}
                  保存する
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
