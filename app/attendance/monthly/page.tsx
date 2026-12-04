import { Suspense } from 'react'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { MonthlyBoard, type MonthlyStaffSummary } from './monthly-board'
import { Loader2 } from 'lucide-react'

type RawLog = {
  id: string
  profile_id: string
  business_date: string
  event_type: 'clock_in' | 'break_start' | 'break_end' | 'clock_out'
  recorded_at: string
}

// 現在の日本時間の年月（YYYY-MM）を取得
function getCurrentMonthJST(): string {
  const now = new Date()
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000)
  return jst.toISOString().slice(0, 7)
}

// 2つのタイムスタンプ間の「通常分」と「深夜分（JST 22:00〜05:00）」を1分刻みで計算
function splitRegularAndNightMinutes(startMs: number, endMs: number) {
  let regularMinutes = 0
  let nightMinutes = 0

  const startMin = Math.floor(startMs / 60000)
  const endMin = Math.floor(endMs / 60000)

  for (let m = startMin; m < endMin; m++) {
    // UTC分に +9時間（540分）して日本時間の時(0-23)を算出
    const jstHour = Math.floor((((m + 540) % 1440) + 1440) % 1440 / 60)
    if (jstHour >= 22 || jstHour < 5) {
      nightMinutes++
    } else {
      regularMinutes++
    }
  }

  return { regularMinutes, nightMinutes }
}

// 1日分の打刻ログから、休憩を除いた「通常実働分」と「深夜実働分」を算出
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
      // 休憩開始までの勤務区間を集計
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
      // 休憩終了から勤務再開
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

  // 店長権限チェック（給与データは店長のみ閲覧可）
  const { data: myProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (myProfile?.role !== 'admin') {
    redirect('/attendance')
  }

  const resolvedParams = await searchParams
  const targetMonth = resolvedParams.month && /^\d{4}-\d{2}$/.test(resolvedParams.month)
    ? resolvedParams.month
    : getCurrentMonthJST()

  // 対象月の開始日と終了日（例: 2026-12-01 〜 2026-12-31）
  const [yearStr, monthStr] = targetMonth.split('-')
  const year = Number(yearStr)
  const month = Number(monthStr)
  const lastDay = new Date(year, month, 0).getDate()
  const startDate = `${targetMonth}-01`
  const endDate = `${targetMonth}-${String(lastDay).padStart(2, '0')}`

  const [{ data: profiles }, { data: monthLogs }] = await Promise.all([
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
  ])

  const summaries: MonthlyStaffSummary[] = (profiles ?? []).map((p) => {
    const staffLogs = (monthLogs ?? []).filter((l) => l.profile_id === p.id) as RawLog[]

    // 営業日ごとにグループ化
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

    for (const [, dayLogs] of logsByDate) {
      if (dayLogs.length > 0) workDays++
      const daily = calculateDailyBreakdown(dayLogs)
      totalRegularMinutes += daily.regularMinutes
      totalNightMinutes += daily.nightMinutes
      totalBreakMinutes += daily.breakMinutes
      if (daily.hasError) unclosedDays++
    }

    const hourlyWage = p.hourly_wage ?? 1200
    const regularPay = Math.round((totalRegularMinutes / 60) * hourlyWage)
    // 深夜時間（22:00〜05:00）は25%割増（1.25倍）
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

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <MonthlyBoard summaries={summaries} targetMonth={targetMonth} />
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
