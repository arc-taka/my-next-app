import { Suspense } from 'react'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { ShiftBoard } from './shift-board'
import { Loader2 } from 'lucide-react'

// パート2：データ取得関数 ShiftsContent（認証とスタッフ取得）
async function ShiftsContent({ baseDate }: { baseDate?: string }) {
  await connection()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')
  const { data: myProfile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  const isAdmin = myProfile?.role === 'admin'
  const { data: staffs } = await supabase.from('profiles').select('id, name, position, hourly_wage').order('created_at')

  // パート3：今週7日間の日付作成とシフト取得
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = baseDate ? new Date(baseDate) : new Date()
    d.setDate(d.getDate() + i)
    return d.toISOString().split('T')[0]
  })
  const { data: shifts } = await supabase.from('shifts').select('*').in('date', dates)
  const { data: requests } = await supabase.from('shift_requests').select('*').in('date', dates)

  return (
    <ShiftBoard
      staffs={staffs ?? []}
      initialShifts={shifts ?? []}
      initialRequests={requests ?? []}
      dates={dates}
      isAdmin={isAdmin}
    />
  )
}

// パート4：ページ本体（Suspenseで囲む）
async function ShiftsWrapper({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const params = await searchParams
  return <ShiftsContent baseDate={params.date} />
}

export default function ShiftsPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>シフト表を読み込み中...</span>
        </div>
      }
    >
      <ShiftsWrapper searchParams={searchParams} />
    </Suspense>
  )
}
