import { Suspense } from 'react'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import {
  MonthlyBoard,
  type MonthlyStaffSummary,
  type DailyCostPoint,
} from './monthly-board'
import { Loader2 } from 'lucide-react'

type RawLog = {
  id: string
  profile_id: string
  business_date: string
  event_type: 'clock_in' | 'break_start' | 'break_end' | 'clock_out'
  recorded_at: string
}

function getCurrentMonthJST(): string {
  const now = new Date()
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000)
  return jst.toISOString().slice(0, 7)
}

function splitRegularAndNightMinutes(startMs: number, endMs: number) {
  let regularMinutes = 0
  let nightMinutes = 0

  const startMin = Math.floor(startMs / 60000)
  const endMin = Math.floor(endMs / 60000)

  for (let m = startMin; m < endMin; m++) {
    const jstHour = Math.floor(((((m + 540) % 1440) + 1440) % 1440) / 60)
    if (jstHour >= 22 || jstHour < 5) {
      nightMinutes++
    } else {
      regularMinutes++
    }
  }

  return { regularMinutes, nightMinutes }
}

// 営業日（YYYY-MM-DD）と時刻文字列（HH:mm）を JST のエポックミリ秒に変換（cutoffHour不要）
function parseShiftTimestampJST(businessDate: string, timeStr: string): number {
  const [hStr, mStr] = timeStr.split(':')
  const hh = String(Number(hStr)).padStart(2, '0')
  const mi = String(Number(mStr)).padStart(2, '0')
  return new Date(`${businessDate}T${hh}:${mi}:00+09:00`).getTime()
}

function calculateDailyBreakdown(dayLogs: RawLog[]) {
  let regularMinutes = 0
  let nightMinutes = 0
  let breakMinutes = 0

  let workStartMs: number | null = null
  let breakStartMs: number | null = null

  for (const log of dayLogs) {
    const ts = new Date(log.recorded_at).getTime()

    if (log.event_type === 'clock_in') {
      workStartMs = ts
    } else if (log.event_type === 'break_start') {
      if (workStartMs !== null) {
        const res = splitRegularAndNightMinutes(workStartMs, ts)
        regularMinutes += res.regularMinutes
        nightMinutes += res.nightMinutes
        workStartMs = null
      }
      breakStartMs = ts
    } else if (log.event_type === 'break_end') {
      if (breakStartMs !== null) {
        breakMinutes += Math.max(0, Math.floor((ts - breakStartMs) / 60000))
        breakStartMs = null
      }
      workStartMs = ts
    } else if (log.event_type === 'clock_out') {
      if (workStartMs !== null) {
        const res = splitRegularAndNightMinutes(workStartMs, ts)
        regularMinutes += res.regularMinutes
        nightMinutes += res.nightMinutes
        workStartMs = null
      }
    }
  }

  const hasError = dayLogs.length > 0 && (workStartMs !== null || breakStartMs !== null)

  return {
    regularMinutes,
    nightMinutes,
    breakMinutes,
    hasError,
  }
}

async function MonthlyContent({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>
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

  if (myProfile?.role !== 'admin') {
    redirect('/attendance')
  }

  const resolvedParams = await searchParams
  const targetMonth =
    resolvedParams.month && /^\d{4}-\d{2}$/.test(resolvedParams.month)
      ? resolvedParams.month
      : getCurrentMonthJST()

  const [yearStr, monthStr] = targetMonth.split('-')
  const year = Number(yearStr)
  const month = Number(monthStr)
  const lastDay = new Date(year, month, 0).getDate()
  const startDate = `${targetMonth}-01`
  const endDate = `${targetMonth}-${String(lastDay).padStart(2, '0')}`

  // プロフィール・打刻ログ・公開済み確定シフトを3並列で取得
  const [{ data: profiles }, { data: monthLogs }, { data: monthShifts }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, name, position, hourly_wage')
      .order('created_at', { ascending: true }),
    supabase
      .from('time_logs')
      .select('id, profile_id, business_date, event_type, recorded_at')
      .gte('business_date', startDate)
      .lte('business_date', endDate)
      .order('recorded_at', { ascending: true }),
    supabase
      .from('shifts')
      .select('id, user_id, date, start_time, end_time, is_published')
      .gte('date', startDate)
      .lte('date', endDate)
      .eq('is_published', true),
  ])

  const wageMap = new Map<string, number>()
  for (const p of profiles ?? []) {
    wageMap.set(p.id, p.hourly_wage ?? 1200)
  }

  // 日別の予定人件費・実績人件費マップを初期化
  const dailyMap = new Map<string, { scheduledCost: number; actualCost: number }>()
  for (let d = 1; d <= lastDay; d++) {
    const dateKey = `${targetMonth}-${String(d).padStart(2, '0')}`
    dailyMap.set(dateKey, { scheduledCost: 0, actualCost: 0 })
  }

  // 1. 確定シフトから「日別・予定人件費（深夜割増も考慮）」を算出
  for (const s of monthShifts ?? []) {
    const wage = wageMap.get(s.user_id) ?? 1200
    const startMs = parseShiftTimestampJST(s.date, String(s.start_time).slice(0, 5))
    let endMs = parseShiftTimestampJST(s.date, String(s.end_time).slice(0, 5))
    if (endMs <= startMs) endMs += 24 * 60 * 60 * 1000

    const split = splitRegularAndNightMinutes(startMs, endMs)
    const cost =
      Math.round((split.regularMinutes / 60) * wage) +
      Math.round((split.nightMinutes / 60) * wage * 1.25)

    const current = dailyMap.get(s.date)
    if (current) {
      current.scheduledCost += cost
    }
  }

  // 2. スタッフ別集計 ＆ 日別の「実績人件費」を算出
  const summaries: MonthlyStaffSummary[] = (profiles ?? []).map((p) => {
    const staffLogs = (monthLogs ?? []).filter((l) => l.profile_id === p.id) as RawLog[]
    const hourlyWage = p.hourly_wage ?? 1200

    const logsByDate = new Map<string, RawLog[]>()
    for (const log of staffLogs) {
      const list = logsByDate.get(log.business_date) ?? []
      list.push(log)
      logsByDate.set(log.business_date, list)
    }

    let workDays = 0
    let totalRegularMinutes = 0
    let totalNightMinutes = 0
    let totalBreakMinutes = 0
    let unclosedDays = 0

    for (const [dateKey, dayLogs] of logsByDate) {
      if (dayLogs.length > 0) workDays++
      const daily = calculateDailyBreakdown(dayLogs)
      totalRegularMinutes += daily.regularMinutes
      totalNightMinutes += daily.nightMinutes
      totalBreakMinutes += daily.breakMinutes
      if (daily.hasError) unclosedDays++

      // 日別実績人件費へ加算
      const dayCost =
        Math.round((daily.regularMinutes / 60) * hourlyWage) +
        Math.round((daily.nightMinutes / 60) * hourlyWage * 1.25)
      const currentDay = dailyMap.get(dateKey)
      if (currentDay) {
        currentDay.actualCost += dayCost
      }
    }

    const regularPay = Math.round((totalRegularMinutes / 60) * hourlyWage)
    const nightPay = Math.round((totalNightMinutes / 60) * hourlyWage * 1.25)

    return {
      profileId: p.id,
      name: p.name ?? '名称未設定',
      position: p.position ?? 'ホール',
      hourlyWage,
      workDays,
      regularMinutes: totalRegularMinutes,
      nightMinutes: totalNightMinutes,
      totalWorkMinutes: totalRegularMinutes + totalNightMinutes,
      breakMinutes: totalBreakMinutes,
      regularPay,
      nightPay,
      totalPay: regularPay + nightPay,
      unclosedDays,
    }
  })

  const dailyCharts: DailyCostPoint[] = Array.from(dailyMap.entries()).map(([date, val]) => ({
    date,
    dayLabel: `${Number(date.slice(8, 10))}日`,
    scheduledCost: val.scheduledCost,
    actualCost: val.actualCost,
  }))

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <MonthlyBoard
        summaries={summaries}
        dailyCharts={dailyCharts}
        targetMonth={targetMonth}
      />
    </main>
  )
}

export default function MonthlyAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>月次勤怠データを集計中...</span>
        </div>
      }
    >
      <MonthlyContent searchParams={searchParams} />
    </Suspense>
  )
}