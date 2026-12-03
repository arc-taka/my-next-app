import { Suspense } from 'react'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { RequestForm } from './request-form'
import { Loader2 } from 'lucide-react'

async function RequestsContent({ baseDate }: { baseDate?: string }) {
  await connection()
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = baseDate ? new Date(baseDate) : new Date()
    d.setDate(d.getDate() + i)
    return d.toISOString().split('T')[0]
  })

  const { data: requests } = await supabase
    .from('shift_requests')
    .select('*')
    .eq('user_id', user.id)
    .in('date', dates)

  return <RequestForm dates={dates} initialRequests={requests ?? []} />
}

async function RequestsWrapper({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  const params = await searchParams
  return <RequestsContent baseDate={params.date} />
}

export default function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-3xl mx-auto px-4 py-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>希望シフト画面を読み込み中...</span>
        </div>
      }
    >
      <RequestsWrapper searchParams={searchParams} />
    </Suspense>
  )
}
