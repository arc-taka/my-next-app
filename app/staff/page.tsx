import { Suspense } from 'react'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { StaffList, type Profile } from './staff-list'
import Link from 'next/link'
import { buttonVariants } from '@/components/ui/button'
import { ArrowLeft, Loader2 } from 'lucide-react'

async function StaffContent() {
  await connection()
  const supabase = await createClient()

  // 1. ログインユーザー取得
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // 2. 自分のプロフィール（権限確認用）を取得
  const { data: myProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  const isAdmin = myProfile?.role === 'admin'

  // 3. 全スタッフ一覧を取得（pin_code を追加）
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, name, role, position, hourly_wage, pin_code')
    .order('created_at', { ascending: true })

  const formattedProfiles: Profile[] = (profiles ?? []).map((p) => ({
    id: p.id,
    name: p.name ?? '名称未設定',
    role: p.role === 'admin' ? 'admin' : 'staff',
    position: p.position ?? 'ホール',
    hourly_wage: isAdmin ? (p.hourly_wage ?? 1200) : 0,
    // 店長のみ実際のPINを渡し、一般スタッフにはマスクして渡す
    pin_code: isAdmin ? (p.pin_code ?? '0000') : '****',
  }))

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            スタッフ管理
          </h1>
          <p className="text-sm text-muted-foreground">
            {isAdmin
              ? 'スタッフの担当ポジションと管理者権限を編集できます'
              : '店舗のスタッフ一覧です（編集は店長のみ可能です）'}
          </p>
        </div>

        <Link
          href="/"
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          <ArrowLeft className="size-4 mr-1.5" />
          トップへ戻る
        </Link>
      </div>

      <StaffList initialProfiles={formattedProfiles} isAdmin={isAdmin} />
    </main>
  )
}

export default function StaffPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 py-8 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>スタッフ一覧を読み込み中...</span>
        </div>
      }
    >
      <StaffContent />
    </Suspense>
  )
}
