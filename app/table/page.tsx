import { Suspense } from 'react'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { TableBoard, ActiveSession } from './table-board'
import { TableItem } from './DraggableTable'
import { HallStaff } from './TableActionModal'
import { Loader2 } from 'lucide-react'

async function TableContent() {
  await connection()
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: myProfile } = await supabase
    .from('profiles')
    .select('name, role')
    .eq('id', user.id)
    .single()
  const isAdmin = myProfile?.role === 'admin'
  const currentUserName = myProfile?.name ?? ''

  // テーブル一覧・アクティブセッション・ホール担当スタッフを並列取得
  const [{ data: tableRows }, { data: sessionRows }, { data: hallStaffRows }] =
    await Promise.all([
      supabase
        .from('restaurant_tables')
        .select('*')
        .order('created_at', { ascending: true }),
      supabase
        .from('table_sessions')
        .select(
          'id, table_id, session_token, guest_count, started_at, limit_minutes, staff, memo, reservation_id'
        )
        .eq('status', 'active'),
      supabase
        .from('profiles')
        .select('id, name, role')
        .eq('position', 'ホール')
        .order('role', { ascending: true }) // 'admin' が 'staff' より先に並ぶ
        .order('name', { ascending: true }), // 同じ role 内は名前の昇順
    ])

  const initialTables: TableItem[] = (tableRows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    capacity: row.capacity,
    shape: row.shape,
    isVertical: row.is_vertical,
    x: row.x,
    y: row.y,
    status: row.status,
    seatedAt: null,
    limitMinutes: row.limit_minutes,
    guests: undefined,
    staff: undefined,
    memo: undefined,
  }))

  const initialSessionsMap: Record<string, ActiveSession> = {}
  ;(sessionRows ?? []).forEach((s) => {
    initialSessionsMap[s.table_id] = s
  })

  const hallStaffList: HallStaff[] = hallStaffRows ?? []

  return (
    <TableBoard
      initialTables={initialTables}
      initialSessionsMap={initialSessionsMap}
      hallStaffList={hallStaffList}
      currentUserName={currentUserName}
      isAdmin={isAdmin}
    />
  )
}

export default function TablePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>テーブル状況を読み込み中...</span>
        </div>
      }
    >
      <TableContent />
    </Suspense>
  )
}
