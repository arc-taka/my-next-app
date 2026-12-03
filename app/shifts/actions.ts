'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

// 1. シフト新規作成（テンプレートをドロップした時）:
export async function createShift(
  data: { user_id: string; date: string; start_time: string; end_time: string; position: string }
) {
  const supabase = await createClient()
  const { error } = await supabase.from('shifts').insert({ ...data, is_published: false })

  if (error) throw new Error(error.message)
  revalidatePath('/shifts')
}

// 2. シフト移動（配置済みカードを別枠へドロップした時）:
export async function moveShift(shiftId: string, newUserId: string, newDate: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('shifts').update({ user_id: newUserId, date: newDate }).eq('id', shiftId)

  if (error) throw new Error(error.message)
  revalidatePath('/shifts')
}

// 3. シフト削除（カードの×ボタンを押した時）:
export async function deleteShift(shiftId: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('shifts').delete().eq('id', shiftId)
  if (error) throw new Error(error.message)
  revalidatePath('/shifts')
}

// 4. 週間のシフトを公開状態にする:
export async function publishWeekShifts(dates: string[]) {
  const supabase = await createClient()
  const { error } = await supabase.from('shifts').update({ is_published: true }).in('date', dates)
  if (error) throw new Error(error.message)
  revalidatePath('/shifts')
}

// 5. シフトの時間・ポジションを個別編集する
export async function updateShiftDetails(
  shiftId: string,
  data: { start_time: string; end_time: string; position: string }
) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('shifts')
    .update({
      start_time: data.start_time,
      end_time: data.end_time,
      position: data.position,
    })
    .eq('id', shiftId)

  if (error) throw new Error(error.message)
  revalidatePath('/shifts')
}

