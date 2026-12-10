'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export type PunchEventType = 'clock_in' | 'break_start' | 'break_end' | 'clock_out'

// 営業日（YYYY-MM-DD）と時刻（HH:mm）から JST の ISO文字列を生成
function formatJstIso(businessDate: string, timeHHMM: string, addDays = 0): string {
  const [y, m, d] = businessDate.split('-').map(Number)
  const [hour, minute] = timeHHMM.split(':').map(Number)

  const dateObj = new Date(Date.UTC(y, m - 1, d + addDays))
  const yyyy = dateObj.getUTCFullYear()
  const mm = String(dateObj.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(dateObj.getUTCDate()).padStart(2, '0')
  const hh = String(hour).padStart(2, '0')
  const mi = String(minute).padStart(2, '0')

  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:00+09:00`
}

// 出勤時刻（clock_in）より前の時刻なら翌日（+1日）としてタイムスタンプを生成する
async function resolveRecordedAt(
  supabase: Awaited<ReturnType<typeof createClient>>,
  profileId: string,
  businessDate: string,
  eventType: PunchEventType,
  timeHHMM: string,
  excludeLogId?: string
): Promise<string> {
  const sameDayIso = formatJstIso(businessDate, timeHHMM, 0)

  // 「出勤」そのものを登録する場合は常に当日扱い
  if (eventType === 'clock_in') {
    return sameDayIso
  }

  // 同じ営業日の出勤ログを取得
  let query = supabase
    .from('time_logs')
    .select('recorded_at')
    .eq('profile_id', profileId)
    .eq('business_date', businessDate)
    .eq('event_type', 'clock_in')
    .order('recorded_at', { ascending: true })
    .limit(1)

  if (excludeLogId) {
    query = query.neq('id', excludeLogId)
  }

  const { data: clockInLogs } = await query
  const firstClockIn = clockInLogs?.[0]

  // 出勤時刻が存在し、かつ入力時刻が出勤時刻より前なら +1日 する
  if (firstClockIn) {
    const clockInMs = new Date(firstClockIn.recorded_at).getTime()
    const inputMs = new Date(sameDayIso).getTime()
    if (inputMs < clockInMs) {
      return formatJstIso(businessDate, timeHHMM, 1)
    }
  }

  return sameDayIso
}

// 店長権限チェック用ヘルパー
async function verifyAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) throw new Error('ログインが必要です')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'admin') {
    throw new Error('この操作は店長（管理者）のみ実行できます')
  }

  return supabase
}

// 1. 打刻忘れの追加
export async function addTimeLogByAdmin(params: {
  profileId: string
  businessDate: string
  eventType: PunchEventType
  timeHHMM: string
}) {
  const supabase = await verifyAdmin()
  const recordedAt = await resolveRecordedAt(
    supabase,
    params.profileId,
    params.businessDate,
    params.eventType,
    params.timeHHMM
  )

  const { error } = await supabase.from('time_logs').insert({
    profile_id: params.profileId,
    business_date: params.businessDate,
    event_type: params.eventType,
    recorded_at: recordedAt,
  })

  if (error) {
    throw new Error('打刻の追加に失敗しました: ' + error.message)
  }

  revalidatePath('/attendance')
  revalidatePath('/attendance/monthly')
  revalidatePath('/kiosk')
}

// 2. 打刻ミス（時刻・種別）の修正
export async function updateTimeLogByAdmin(params: {
  logId: string
  businessDate: string
  eventType: PunchEventType
  timeHHMM: string
}) {
  const supabase = await verifyAdmin()

  // 対象ログの profile_id を取得
  const { data: targetLog } = await supabase
    .from('time_logs')
    .select('profile_id')
    .eq('id', params.logId)
    .single()

  if (!targetLog) {
    throw new Error('対象の打刻データが見つかりません')
  }

  const recordedAt = await resolveRecordedAt(
    supabase,
    targetLog.profile_id,
    params.businessDate,
    params.eventType,
    params.timeHHMM,
    params.logId
  )

  const { error } = await supabase
    .from('time_logs')
    .update({
      event_type: params.eventType,
      recorded_at: recordedAt,
    })
    .eq('id', params.logId)

  if (error) {
    throw new Error('打刻の修正に失敗しました: ' + error.message)
  }

  revalidatePath('/attendance')
  revalidatePath('/attendance/monthly')
  revalidatePath('/kiosk')
}

// 3. 重複・誤打刻の削除
export async function deleteTimeLogByAdmin(logId: string) {
  const supabase = await verifyAdmin()

  const { error } = await supabase.from('time_logs').delete().eq('id', logId)

  if (error) {
    throw new Error('打刻の削除に失敗しました: ' + error.message)
  }

  revalidatePath('/attendance')
  revalidatePath('/attendance/monthly')
  revalidatePath('/kiosk')
}
