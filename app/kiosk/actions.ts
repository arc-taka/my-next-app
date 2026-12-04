'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export type PunchEventType = 'clock_in' | 'break_start' | 'break_end' | 'clock_out'

// 日本時間の「営業日（YYYY-MM-DD）」を計算する（朝5時切り替わり）
function getBusinessDateJST(cutoffHour = 5): string {
  const now = new Date()
  // JST (UTC+9) に変換
  const jstTime = new Date(now.getTime() + 9 * 60 * 60 * 1000)
  // 締め時間（5時）より前なら1日戻す
  if (jstTime.getUTCHours() < cutoffHour) {
    jstTime.setUTCDate(jstTime.getUTCDate() - 1)
  }
  return jstTime.toISOString().split('T')[0]
}

export async function recordTimeLog(params: {
  profileId: string
  pinCode: string
  eventType: PunchEventType
}) {
  const supabase = await createClient()

  // 1. 端末がログイン状態か確認
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: '端末の認証が切れています。再ログインしてください。' }
  }

  // 2. PINコードの検証（サーバー側でのみ照合）
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, name, pin_code')
    .eq('id', params.profileId)
    .single()

  if (profileError || !profile) {
    return { success: false, error: 'スタッフ情報が見つかりません。' }
  }

  if (profile.pin_code !== params.pinCode) {
    return { success: false, error: 'PINコードが正しくありません。' }
  }

  // 3. 営業日の取得と直近ステータスの整合性チェック
  const businessDate = getBusinessDateJST(5)

  const { data: latestLog } = await supabase
    .from('time_logs')
    .select('event_type')
    .eq('profile_id', params.profileId)
    .eq('business_date', businessDate)
    .order('recorded_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  const currentEvent = latestLog?.event_type

  // 不正な状態遷移をブロック
  if (params.eventType === 'clock_in' && currentEvent && currentEvent !== 'clock_out') {
    return { success: false, error: 'すでに出勤済みです。' }
  }
  if (params.eventType === 'break_start' && currentEvent !== 'clock_in' && currentEvent !== 'break_end') {
    return { success: false, error: '出勤中ではないため休憩に入れません。' }
  }
  if (params.eventType === 'break_end' && currentEvent !== 'break_start') {
    return { success: false, error: '休憩中ではありません。' }
  }
  if (params.eventType === 'clock_out' && (!currentEvent || currentEvent === 'clock_out' || currentEvent === 'break_start')) {
    return { success: false, error: '休憩を終了してから退勤してください。' }
  }

  // 4. 打刻レコードの登録
  const { error: insertError } = await supabase.from('time_logs').insert({
    profile_id: params.profileId,
    business_date: businessDate,
    event_type: params.eventType,
  })

  if (insertError) {
    console.error('Supabase insertError:', insertError)
    return {
      success: false,
      error: `保存失敗: ${insertError.message} (code: ${insertError.code})`,
    }
  }

  revalidatePath('/kiosk')
  return { success: true, staffName: profile.name }
}

// 管理者（店長）のPINコードを検証してロック解除を許可する
export async function verifyAdminPin(pinCode: string) {
  if (!/^\d{4}$/.test(pinCode)) {
    return { success: false, error: '4桁の数字を入力してください。' }
  }

  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'ログインが必要です。' }
  }

  // role = 'admin' のスタッフのPINコードと一致するレコードがあるか検索
  const { data: admins, error } = await supabase
    .from('profiles')
    .select('id, name')
    .eq('role', 'admin')
    .eq('pin_code', pinCode)
    .limit(1)

  if (error || !admins || admins.length === 0) {
    return { success: false, error: '管理者PINコードが正しくありません。' }
  }

  return { success: true, adminName: admins[0].name }
}
