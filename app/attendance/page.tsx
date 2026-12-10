import { Suspense } from 'react'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import {
  AttendanceBoard,
  type StaffAttendanceRow,
  type TimeLogItem,
  type ShiftScheduleInfo,
} from './attendance-board'
import { Loader2 } from 'lucide-react'

function getBusinessDateJST(cutoffHour = 5): string {
  const now = new Date()
  const jstTime = new Date(now.getTime() + 9 * 60 * 60 * 1000)
  if (jstTime.getUTCHours() < cutoffHour) {
    jstTime.setUTCDate(jstTime.getUTCDate() - 1)
  }
  return jstTime.toISOString().split('T')[0]
}

// 営業日（YYYY-MM-DD）と時刻文字列（HH:mm）を JST のエポックミリ秒に変換（cutoffHour不要）
function parseShiftTimestampJST(businessDate: string, timeStr: string): number {
  const [hStr, mStr] = timeStr.split(':')
  const hh = String(Number(hStr)).padStart(2, '0')
  const mi = String(Number(mStr)).padStart(2, '0')
  return new Date(`${businessDate}T${hh}:${mi}:00+09:00`).getTime()
}

// ログ配列から実働時間（分）とアラートを算出
function calculateWorkSummary(logs: TimeLogItem[]) {
  let workMinutes = 0
  let breakMinutes = 0
  let clockInTime: number | null = null
  let breakStartTime: number | null = null
  let firstClockInMs: number | null = null
  let lastClockOutMs: number | null = null

  for (const log of logs) {
    const ts = new Date(log.recorded_at).getTime()
    if (log.event_type === 'clock_in') {
      if (firstClockInMs === null) firstClockInMs = ts
      clockInTime = ts
    } else if (log.event_type === 'break_start') {
      breakStartTime = ts
    } else if (log.event_type === 'break_end' && breakStartTime !== null) {
      breakMinutes += Math.max(0, Math.floor((ts - breakStartTime) / 60000))
      breakStartTime = null
    } else if (log.event_type === 'clock_out' && clockInTime !== null) {
      workMinutes += Math.max(0, Math.floor((ts - clockInTime) / 60000))
      lastClockOutMs = ts
      clockInTime = null
    }
  }

  const netWorkMinutes = Math.max(0, workMinutes - breakMinutes)
  const hasMissingClockOut = logs.length > 0 && (clockInTime !== null || breakStartTime !== null)

  return {
    netWorkMinutes,
    breakMinutes,
    hasMissingClockOut,
    firstClockInMs,
    lastClockOutMs,
  }
}

async function AttendanceContent({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  await connection()
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: myProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  const isAdmin = myProfile?.role === 'admin'

  const resolvedParams = await searchParams
  const targetDate = resolvedParams.date || getBusinessDateJST(5)

  // プロフィール・打刻ログ・公開済み確定シフトを並列取得
  const [{ data: profiles }, { data: logs }, { data: shifts }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, name, position, hourly_wage')
      .order('created_at', { ascending: true }),
    supabase
      .from('time_logs')
      .select('id, profile_id, event_type, recorded_at')
      .eq('business_date', targetDate)
      .order('recorded_at', { ascending: true }),
    supabase
      .from('shifts')
      .select('id, user_id, date, start_time, end_time, position, is_published')
      .eq('date', targetDate)
      .eq('is_published', true)
      .order('start_time', { ascending: true }),
  ])

  const rows: StaffAttendanceRow[] = (profiles ?? []).map((p) => {
    const staffLogs: TimeLogItem[] = (logs ?? [])
      .filter((l) => l.profile_id === p.id)
      .map((l) => ({
        id: l.id,
        event_type: l.event_type,
        recorded_at: l.recorded_at,
      }))

    // 該当スタッフの確定シフト一覧（1日に複数シフトがある場合も対応）
    const staffShifts = (shifts ?? []).filter((s) => s.user_id === p.id)

    const summary = calculateWorkSummary(staffLogs)
    const hourlyWage = isAdmin ? (p.hourly_wage ?? 1200) : 0
    const estimatedPay = Math.round((summary.netWorkMinutes / 60) * hourlyWage)

    let scheduleInfo: ShiftScheduleInfo | null = null
    if (staffShifts.length > 0) {
      // 最初のシフト開始〜最後のシフト終了を基準に判定（複数シフトもまとめて表記）
      const firstShift = staffShifts[0]
      const lastShift = staffShifts[staffShifts.length - 1]

      const startHHMM = String(firstShift.start_time).slice(0, 5)
      const endHHMM = String(lastShift.end_time).slice(0, 5)

      // 複数シフトがある場合は「11:00〜14:00 / 17:00〜翌05:00」のように表示
      const rangeLabel = staffShifts
        .map((s) => {
          const startStr = String(s.start_time).slice(0, 5)
          const endStr = String(s.end_time).slice(0, 5)

          const sStart = parseShiftTimestampJST(targetDate, startStr)
          const sEnd = parseShiftTimestampJST(targetDate, endStr)
          const isNextDay = sEnd <= sStart

          return `${startStr}〜${isNextDay ? '翌' : ''}${endStr}`
        })
        .join(' / ')

      const schedStartMs = parseShiftTimestampJST(targetDate, startHHMM)
      let schedEndMs = parseShiftTimestampJST(targetDate, endHHMM)
      if (schedEndMs <= schedStartMs) {
        schedEndMs += 24 * 60 * 60 * 1000
      }

      // 予定合計時間（分）
      const scheduledMinutes = staffShifts.reduce((sum, s) => {
        const sStart = parseShiftTimestampJST(targetDate, String(s.start_time).slice(0, 5))
        let sEnd = parseShiftTimestampJST(targetDate, String(s.end_time).slice(0, 5))
        if (sEnd <= sStart) sEnd += 24 * 60 * 60 * 1000
        return sum + Math.max(0, Math.floor((sEnd - sStart) / 60000))
      }, 0)

      let lateMinutes = 0
      let earlyLeaveMinutes = 0
      let overtimeMinutes = 0

      if (summary.firstClockInMs !== null) {
        const diffIn = Math.floor((summary.firstClockInMs - schedStartMs) / 60000)
        if (diffIn >= 5) lateMinutes = diffIn
      }

      if (summary.lastClockOutMs !== null) {
        const diffOut = Math.floor((summary.lastClockOutMs - schedEndMs) / 60000)
        if (diffOut <= -5) earlyLeaveMinutes = Math.abs(diffOut)
        if (diffOut >= 15) overtimeMinutes = diffOut
      }

      scheduleInfo = {
        startTime: startHHMM,
        endTime: endHHMM,
        rangeLabel,
        position: firstShift.position ?? p.position ?? 'ホール',
        scheduledMinutes,
        lateMinutes,
        earlyLeaveMinutes,
        overtimeMinutes,
        isAbsent: staffLogs.length === 0,
      }
    }

    return {
      profileId: p.id,
      name: p.name ?? '名称未設定',
      position: p.position ?? 'ホール',
      hourlyWage,
      logs: staffLogs,
      netWorkMinutes: summary.netWorkMinutes,
      breakMinutes: summary.breakMinutes,
      hasMissingClockOut: summary.hasMissingClockOut,
      estimatedPay,
      schedule: scheduleInfo,
    }
  })

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <AttendanceBoard
        rows={rows}
        businessDate={targetDate}
        isAdmin={isAdmin}
      />
    </main>
  )
}

export default function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>勤怠データを読み込み中...</span>
        </div>
      }
    >
      <AttendanceContent searchParams={searchParams} />
    </Suspense>
  )
}
