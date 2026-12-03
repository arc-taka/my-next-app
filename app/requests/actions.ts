'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

type RequestItem = { date: string; start_time: string; end_time: string; note: string }

export async function submitWeekRequests(dates: string[], items: RequestItem[]) {
   const supabase = await createClient()
   const { data: { user } } = await supabase.auth.getUser()
   if (!user) throw new Error('ログインが必要です')

   const { error: delError } = await supabase.from('shift_requests').delete().eq('user_id', user.id).in('date', dates)
   if (delError) throw new Error(delError.message)

   if (items.length > 0) {
     const rows = items.map((item) => ({ ...item, user_id: user.id, status: 'pending' }))
     const { error: insError } = await supabase.from('shift_requests').insert(rows)
     if (insError) throw new Error(insError.message)
   }

   revalidatePath('/requests')
   revalidatePath('/shifts')
 }
