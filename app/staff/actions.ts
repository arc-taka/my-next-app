'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function updateStaffProfile(
  targetUserId: string,
  data: { name: string; position: string; role: 'admin' | 'staff'; hourly_wage: number }
) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('profiles')
    .update({
      name: data.name,
      position: data.position,
      role: data.role,
      hourly_wage: data.hourly_wage,
    })
    .eq('id', targetUserId)

  if (error) {
    throw new Error('更新に失敗しました: ' + error.message)
  }

  // 画面のキャッシュを最新化
  revalidatePath('/staff')
}
