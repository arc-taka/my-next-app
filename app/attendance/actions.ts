'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export type PunchEventType = 'clock_in' | 'break_start' | 'break_end' | 'clock_out'

// 営業日（YYYY-MM-DD）と時刻（HH:mm）から JST の ISO文字列を生成（00:00〜04:59は翌日扱い）
function buildJstTimestamp(businessDate: string, timeHHMM: string, cutoffHour = 5): string {
  const [hourStr, minStr] = timeHHMM.split(':')
  const hour = Number(hourStr)
  const minute = Number(minStr)

  const baseDate = new Date(`${businessDate}T00:00:00+09:00`)
  if (hour < cutoffHour) {
    baseDate.setDate(baseDate.getDate() + 1)
  }

  const yyyy = baseDate.getFullYear()
  const mm = String(baseDate.getMonth() + 1).padStart(2, '0')
  const dd = String(baseDate.getDate()).padStart(2, '0')
  const hh = String(hour).padStart(2, '0')
  const mi = String(minute).padStart(2, '0')

  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:00+09:00`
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
  const recordedAt = buildJstTimestamp(params.businessDate, params.timeHHMM, 5)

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
  const recordedAt = buildJstTimestamp(params.businessDate, params.timeHHMM, 5)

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
  revalidatePath('/kiosk')
}
