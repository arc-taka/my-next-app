'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

// 1. 既存のプロフィール更新関数（pin_code も任意で受け取れるように拡張）
export async function updateStaffProfile(
  targetUserId: string,
  data: {
    name: string
    position: string
    role: 'admin' | 'staff'
    hourly_wage: number
    pin_code?: string // 既存呼び出しを壊さないようオプショナルに
  }
) {
  const supabase = await createClient()

  // pin_code が渡された場合のみバリデーションして更新対象に含める
  if (data.pin_code !== undefined && !/^\d{4}$/.test(data.pin_code)) {
    throw new Error('PINコードは4桁の半角数字で入力してください')
  }

  const updatePayload: Record<string, unknown> = {
    name: data.name,
    position: data.position,
    role: data.role,
    hourly_wage: data.hourly_wage,
  }

  if (data.pin_code !== undefined) {
    updatePayload.pin_code = data.pin_code
  }

  const { error } = await supabase
    .from('profiles')
    .update(updatePayload)
    .eq('id', targetUserId)

  if (error) {
    throw new Error('更新に失敗しました: ' + error.message)
  }

  // 画面のキャッシュを最新化（キオスク側の表示も念のため更新）
  revalidatePath('/staff')
  revalidatePath('/kiosk')
}

// 2. PINコードだけを単独で変更する関数（PinEditDialog から呼び出し用）
export async function updateStaffPinCode(targetUserId: string, newPinCode: string) {
  if (!/^\d{4}$/.test(newPinCode)) {
    return { success: false, error: 'PINコードは4桁の半角数字で入力してください。' }
  }

  const supabase = await createClient()

  // 操作者がログイン済みかつ admin かチェック
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { success: false, error: 'ログインが必要です。' }
  }

  const { data: myProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (myProfile?.role !== 'admin') {
    return { success: false, error: 'PINコードの変更権限がありません（店長のみ操作可能）。' }
  }

  const { error } = await supabase
    .from('profiles')
    .update({ pin_code: newPinCode })
    .eq('id', targetUserId)

  if (error) {
    return { success: false, error: '更新に失敗しました: ' + error.message }
  }

  revalidatePath('/staff')
  revalidatePath('/kiosk')
  return { success: true }
}
