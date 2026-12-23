import { Suspense } from 'react'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { ReservationBoard } from './reservation-board'
import { mapRowToReservation, ReservationRow } from '@/utils/reservationMapper'
import { START_HOUR, Table } from '@/types/reservation'
import { Loader2 } from 'lucide-react'
import { getTodayBusinessDate } from '@/utils/timeHelper'

// データ取得関数 ReservationsContent（認証・ロール・テーブル・初期予約取得）
async function ReservationsContent({ baseDate }: { baseDate?: string }) {
  await connection()
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: myProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()
  const isAdmin = myProfile?.role === 'admin'

  const targetDate = baseDate || getTodayBusinessDate()

  // テーブル一覧と当日の予約を並列取得
  const [{ data: tableRows }, { data: reservationRows }] = await Promise.all([
    supabase
      .from('restaurant_tables')
      .select('id, name, capacity, limit_minutes')
      .order('name', { ascending: true }),
    supabase
      .from('reservations')
      .select('*')
      .eq('reservation_date', targetDate),
  ])

  const initialTables: Table[] = (tableRows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    capacity: row.capacity,
    limitMinutes: row.limit_minutes,
  }))

  const initialReservations = (reservationRows ?? []).map((row) =>
    mapRowToReservation(row as ReservationRow)
  )

  return (
    <ReservationBoard
      initialTables={initialTables}
      initialReservations={initialReservations}
      initialDate={targetDate}
      isAdmin={isAdmin}
    />
  )
}

async function ReservationsWrapper({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  const params = await searchParams
  return <ReservationsContent baseDate={params.date} />
}

export default function ReservationsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>予約台帳を読み込み中...</span>
        </div>
      }
    >
      <ReservationsWrapper searchParams={searchParams} />
    </Suspense>
  )
}
