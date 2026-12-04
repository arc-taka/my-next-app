import { Suspense } from 'react'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { KioskBoard, type KioskStaff, type WorkStatus } from './kiosk-board'
import { Loader2 } from 'lucide-react'

function getBusinessDateJST(cutoffHour = 5): string {
  const now = new Date()
  const jstTime = new Date(now.getTime() + 9 * 60 * 60 * 1000)
  if (jstTime.getUTCHours() < cutoffHour) {
    jstTime.setUTCDate(jstTime.getUTCDate() - 1)
  }
  return jstTime.toISOString().split('T')[0]
}

async function KioskContent() {
  await connection()
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const businessDate = getBusinessDateJST(5)

  // スタッフ一覧と本日の打刻ログを並列取得（pin_codeやhourly_wageは取得しない）
  const [{ data: profiles }, { data: todayLogs }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, name, position')
      .order('created_at', { ascending: true }),
    supabase
      .from('time_logs')
      .select('profile_id, event_type, recorded_at')
      .eq('business_date', businessDate)
      .order('recorded_at', { ascending: true }),
  ])

  // 各スタッフの最新イベントから現在の勤務状態を判定
  const latestEventMap = new Map<string, string>()
  for (const log of todayLogs ?? []) {
    latestEventMap.set(log.profile_id, log.event_type)
  }

  const staffList: KioskStaff[] = (profiles ?? []).map((p) => {
    const lastEvent = latestEventMap.get(p.id)
    let status: WorkStatus = 'off'
    if (lastEvent === 'clock_in' || lastEvent === 'break_end') {
      status = 'working'
    } else if (lastEvent === 'break_start') {
      status = 'breaking'
    }

    return {
      id: p.id,
      name: p.name ?? '名称未設定',
      position: p.position ?? 'ホール',
      status,
    }
  })

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <KioskBoard initialStaff={staffList} businessDate={businessDate} />
    </main>
  )
}

export default function KioskPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>打刻システムを起動中...</span>
        </div>
      }
    >
      <KioskContent />
    </Suspense>
  )
}

