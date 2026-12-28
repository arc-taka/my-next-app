'use client'

import { useRouter } from 'next/navigation'
import { Lock, Unlock } from 'lucide-react'
import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { recordTimeLog, verifyAdminPin, type PunchEventType } from './actions'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import {
  LogIn,
  LogOut,
  Coffee,
  Play,
  Delete,
  CheckCircle2,
  AlertCircle,
  Loader2,
  User,
} from 'lucide-react'

export type WorkStatus = 'off' | 'working' | 'breaking'

export type KioskStaff = {
  id: string
  name: string
  position: string
  status: WorkStatus
}

type Props = {
  initialStaff: KioskStaff[]
  businessDate: string
}

const STATUS_CONFIG: Record<
  WorkStatus,
  { label: string; badgeVariant: 'default' | 'secondary' | 'outline'; cardStyle: string }
> = {
  working: {
    label: '出勤中',
    badgeVariant: 'default',
    cardStyle: 'border-primary/60 bg-primary/5 shadow-sm',
  },
  breaking: {
    label: '休憩中',
    badgeVariant: 'secondary',
    cardStyle: 'border-amber-500/60 bg-amber-500/10',
  },
  off: {
    label: '未出勤 / 退勤済',
    badgeVariant: 'outline',
    cardStyle: 'border-border bg-card hover:border-primary/40',
  },
}

export function KioskBoard({ initialStaff, businessDate }: Props) {
  const router = useRouter() // ← ここ（KioskBoard の一番上）に入れます
  const [staffList, setStaffList] = useState<KioskStaff[]>(initialStaff)
  const [now, setNow] = useState<Date | null>(null)
  const [selectedPosition, setSelectedPosition] = useState<string>('ALL')

  const [selectedStaff, setSelectedStaff] = useState<KioskStaff | null>(null)
  const [pinCode, setPinCode] = useState<string>('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  // ▼ 管理者ロック解除モーダル用のステートもここに並べて入れます
  const [isUnlockOpen, setIsUnlockOpen] = useState(false)
  const [adminPin, setAdminPin] = useState('')
  const [unlockError, setUnlockError] = useState<string | null>(null)
  const [isVerifyingAdmin, setIsVerifyingAdmin] = useState(false)

  const handleAdminDigit = async (digit: string) => {
    if (adminPin.length >= 4 || isVerifyingAdmin) return
    const nextPin = adminPin + digit
    setAdminPin(nextPin)
    setUnlockError(null)

    if (nextPin.length === 4) {
      setIsVerifyingAdmin(true)
      const res = await verifyAdminPin(nextPin)
      setIsVerifyingAdmin(false)

      if (!res.success) {
        setUnlockError(res.error ?? '認証に失敗しました')
        setAdminPin('')
        return
      }

      setIsUnlockOpen(false)
      setAdminPin('')
      router.push('/')
    }
  }

  // 最新ステータスを手動・Realtimeで1回だけ取得する関数（router.refreshは一切使わない）
  const syncLatestStatuses = useCallback(async () => {
    const supabase = createClient()
    const { data: todayLogs } = await supabase
      .from('time_logs')
      .select('profile_id, event_type, recorded_at')
      .eq('business_date', businessDate)
      .order('recorded_at', { ascending: true })

    if (!todayLogs) return

    const latestEventMap = new Map<string, string>()
    for (const log of todayLogs) {
      latestEventMap.set(log.profile_id, log.event_type)
    }

    setStaffList((prev) =>
      prev.map((staff) => {
        const lastEvent = latestEventMap.get(staff.id)
        let nextStatus: WorkStatus = 'off'
        if (lastEvent === 'clock_in' || lastEvent === 'break_end') {
          nextStatus = 'working'
        } else if (lastEvent === 'break_start') {
          nextStatus = 'breaking'
        }
        return { ...staff, status: nextStatus }
      })
    )
  }, [businessDate])

  // 1秒ごとのデジタル時計更新
  useEffect(() => {
    setNow(new Date())
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  // Supabase Realtime 購読（マウント時に1回だけ登録）
  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel(`kiosk-sync-${businessDate}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'time_logs',
        },
        () => {
          syncLatestStatuses()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [businessDate, syncLatestStatuses])

  const positions = ['ALL', ...Array.from(new Set(staffList.map((s) => s.position)))]
  const filteredStaff =
    selectedPosition === 'ALL'
      ? staffList
      : staffList.filter((s) => s.position === selectedPosition)

  const handleSelectStaff = (staff: KioskStaff) => {
    setSelectedStaff(staff)
    setPinCode('')
    setFeedback(null)
  }

  const handleDigitClick = (digit: string) => {
    if (pinCode.length < 4 && !isSubmitting) {
      setPinCode((prev) => prev + digit)
      setFeedback(null)
    }
  }

  const handleBackspace = () => {
    if (!isSubmitting) {
      setPinCode((prev) => prev.slice(0, -1))
      setFeedback(null)
    }
  }

  const handlePunch = async (eventType: PunchEventType) => {
    if (!selectedStaff || pinCode.length !== 4 || isSubmitting) return

    setIsSubmitting(true)
    setFeedback(null)

    const result = await recordTimeLog({
      profileId: selectedStaff.id,
      pinCode,
      eventType,
    })

    setIsSubmitting(false)

    if (!result.success) {
      setFeedback({ type: 'error', message: result.error ?? 'エラーが発生しました' })
      setPinCode('')
      return
    }

    // 自分の画面も即座に最新化
    await syncLatestStatuses()

    const actionLabels: Record<PunchEventType, string> = {
      clock_in: '出勤',
      break_start: '休憩開始',
      break_end: '休憩終了',
      clock_out: '退勤',
    }

    setFeedback({
      type: 'success',
      message: `${result.staffName} さんの「${actionLabels[eventType]}」を記録しました`,
    })

    setTimeout(() => {
      setSelectedStaff(null)
      setPinCode('')
      setFeedback(null)
    }, 1200)
  }

  const formattedTime = now
    ? now.toLocaleTimeString('ja-JP', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '--:--:--'

  const formattedDate = now
    ? now.toLocaleDateString('ja-JP', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'short',
      })
    : ''

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            勤怠タイムレコーダー
          </h1>
          <p className="text-sm text-muted-foreground">
            自分の名前をタップし、4桁のPINコードで打刻してください（営業日:{' '}
            <span className="font-mono text-foreground">{businessDate}</span>）
          </p>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-xs text-muted-foreground">{formattedDate}</div>
            <div className="text-3xl sm:text-4xl font-bold font-mono tracking-wider tabular-nums text-foreground">
              {formattedTime}
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 text-muted-foreground hover:text-foreground"
            onClick={() => {
              setIsUnlockOpen(true)
              setAdminPin('')
              setUnlockError(null)
            }}
          >
            <Lock className="size-3.5" />
            <span className="hidden sm:inline">管理画面へ</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {positions.map((pos) => (
          <Button
            key={pos}
            variant={selectedPosition === pos ? 'default' : 'outline'}
            size="lg"
            className="rounded-full px-6"
            onClick={() => setSelectedPosition(pos)}
          >
            {pos === 'ALL' ? '全員表示' : pos}
          </Button>
        ))}
      </div>

      {/* ① grid-cols-2 を grid-cols-1 に変更（スマホ1列 / タブレット2〜3列 / PC4列） */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {filteredStaff.map((staff) => {
          const config = STATUS_CONFIG[staff.status]
          return (
            <button
              key={staff.id}
              type="button"
              onClick={() => handleSelectStaff(staff)}
              // ② スマホ1列時は高さを少しコンパクトに（min-h-[110px]）、sm以上は元の min-h-[140px]
              className={`flex flex-col justify-between p-4 sm:p-5 rounded-2xl border-2 text-left transition-all active:scale-95 min-h-[110px] sm:min-h-[140px] ${config.cardStyle}`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-background/80 border text-muted-foreground">
                  {staff.position}
                </span>
                <Badge variant={config.badgeVariant}>{config.label}</Badge>
              </div>

              <div className="mt-3 sm:mt-4 flex items-center gap-2.5">
                <div className="size-10 rounded-full bg-background border flex items-center justify-center shrink-0">
                  <User className="size-5 text-muted-foreground" />
                </div>
                <span className="text-lg font-bold leading-snug line-clamp-2">
                  {staff.name}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      <Dialog
        open={!!selectedStaff}
        onOpenChange={(open) => {
          if (!open && !isSubmitting) {
            setSelectedStaff(null)
            setPinCode('')
            setFeedback(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          {selectedStaff && (
            <>
              <DialogHeader>
                <div className="flex items-center justify-between pr-6">
                  <DialogTitle className="text-xl">{selectedStaff.name}</DialogTitle>
                  <Badge variant={STATUS_CONFIG[selectedStaff.status].badgeVariant}>
                    {STATUS_CONFIG[selectedStaff.status].label}
                  </Badge>
                </div>
                <DialogDescription>
                  4桁のPINコードを入力し、打刻ボタンを押してください（初期値: 0000）
                </DialogDescription>
              </DialogHeader>

              {feedback && (
                <div
                  className={`flex items-center gap-2 p-3 rounded-lg text-sm font-medium ${
                    feedback.type === 'success'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                      : 'bg-destructive/15 text-destructive'
                  }`}
                >
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="size-5 shrink-0" />
                  ) : (
                    <AlertCircle className="size-5 shrink-0" />
                  )}
                  <span>{feedback.message}</span>
                </div>
              )}

              <div className="flex justify-center gap-4 my-2">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className={`size-12 rounded-xl border-2 flex items-center justify-center text-2xl font-bold transition-colors ${
                      pinCode.length > idx
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-muted-foreground/30 bg-muted/30'
                    }`}
                  >
                    {pinCode.length > idx ? '●' : ''}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2.5 my-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                  <Button
                    key={digit}
                    type="button"
                    variant="outline"
                    className="h-14 text-2xl font-semibold rounded-xl"
                    onClick={() => handleDigitClick(digit)}
                    disabled={isSubmitting || pinCode.length >= 4}
                  >
                    {digit}
                  </Button>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  className="h-14 text-sm font-medium rounded-xl"
                  onClick={() => setPinCode('')}
                  disabled={isSubmitting || pinCode.length === 0}
                >
                  クリア
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-14 text-2xl font-semibold rounded-xl"
                  onClick={() => handleDigitClick('0')}
                  disabled={isSubmitting || pinCode.length >= 4}
                >
                  0
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-14 rounded-xl"
                  onClick={handleBackspace}
                  disabled={isSubmitting || pinCode.length === 0}
                >
                  <Delete className="size-6" />
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                {selectedStaff.status === 'off' && (
                  <Button
                    size="lg"
                    className="col-span-2 h-16 text-lg font-bold rounded-xl gap-2"
                    disabled={pinCode.length !== 4 || isSubmitting}
                    onClick={() => handlePunch('clock_in')}
                  >
                    {isSubmitting ? (
                      <Loader2 className="size-5 animate-spin" />
                    ) : (
                      <LogIn className="size-5" />
                    )}
                    出勤する
                  </Button>
                )}

                {selectedStaff.status === 'working' && (
                  <>
                    <Button
                      size="lg"
                      variant="secondary"
                      className="h-16 text-lg font-bold rounded-xl gap-2"
                      disabled={pinCode.length !== 4 || isSubmitting}
                      onClick={() => handlePunch('break_start')}
                    >
                      <Coffee className="size-5" />
                      休憩開始
                    </Button>
                    <Button
                      size="lg"
                      variant="destructive"
                      className="h-16 text-lg font-bold rounded-xl gap-2"
                      disabled={pinCode.length !== 4 || isSubmitting}
                      onClick={() => handlePunch('clock_out')}
                    >
                      <LogOut className="size-5" />
                      退勤する
                    </Button>
                  </>
                )}

                {selectedStaff.status === 'breaking' && (
                  <Button
                    size="lg"
                    className="col-span-2 h-16 text-lg font-bold rounded-xl gap-2 bg-amber-600 hover:bg-amber-700 text-white"
                    disabled={pinCode.length !== 4 || isSubmitting}
                    onClick={() => handlePunch('break_end')}
                  >
                    <Play className="size-5" />
                    休憩終了（戻る）
                  </Button>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
      {/* 管理者ロック解除モーダル */}
      {/* 管理者ロック解除モーダル（打刻モーダルとデザイン・サイズ完全統一） */}
      <Dialog
        open={isUnlockOpen}
        onOpenChange={(open) => {
          if (!open && !isVerifyingAdmin) {
            setIsUnlockOpen(false)
            setAdminPin('')
            setUnlockError(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-2">
              <Unlock className="size-5 text-primary" />
              <span>管理者ロック解除</span>
            </DialogTitle>
            <DialogDescription>
              管理画面へ移動するには、店長（管理者）の4桁PINコードを入力してください。
            </DialogDescription>
          </DialogHeader>

          {unlockError && (
            <div className="flex items-center gap-2 p-3 rounded-lg text-sm font-medium bg-destructive/15 text-destructive">
              <AlertCircle className="size-5 shrink-0" />
              <span>{unlockError}</span>
            </div>
          )}

          {/* 4桁PINインジケーター（打刻モーダルと同じ size-12） */}
          <div className="flex justify-center gap-4 my-2">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`size-12 rounded-xl border-2 flex items-center justify-center text-2xl font-bold transition-colors ${
                  adminPin.length > idx
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-muted-foreground/30 bg-muted/30'
                }`}
              >
                {adminPin.length > idx ? '●' : ''}
              </div>
            ))}
          </div>

          {/* タブレット用テンキー（打刻モーダルと同じ h-14 text-2xl） */}
          <div className="grid grid-cols-3 gap-2.5 my-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <Button
                key={digit}
                type="button"
                variant="outline"
                className="h-14 text-2xl font-semibold rounded-xl"
                onClick={() => handleAdminDigit(digit)}
                disabled={isVerifyingAdmin || adminPin.length >= 4}
              >
                {digit}
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              className="h-14 text-sm font-medium rounded-xl"
              onClick={() => {
                setAdminPin('')
                setUnlockError(null)
              }}
              disabled={isVerifyingAdmin || adminPin.length === 0}
            >
              クリア
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-14 text-2xl font-semibold rounded-xl"
              onClick={() => handleAdminDigit('0')}
              disabled={isVerifyingAdmin || adminPin.length >= 4}
            >
              0
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="h-14 rounded-xl"
              onClick={() => {
                setAdminPin((prev) => prev.slice(0, -1))
                setUnlockError(null)
              }}
              disabled={isVerifyingAdmin || adminPin.length === 0}
            >
              <Delete className="size-6" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

