'use client'

// 先頭に追加
import { toast } from 'sonner'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { submitWeekRequests } from './actions'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { ChevronLeft, ChevronRight, Send, Loader2 } from 'lucide-react'

type SavedReq = { date: string; start_time: string; end_time: string; note: string | null }
type DayMode = 'off' | 'early' | 'late' | 'custom'
type DayInput = { date: string; mode: DayMode; start: string; end: string; note: string }

function buildInitial(dates: string[], saved: SavedReq[]): DayInput[] {
  return dates.map((date) => {
    const found = saved.find((r) => r.date === date)
    if (!found) return { date, mode: 'off', start: '10:00', end: '15:00', note: '' }
    const s = found.start_time.slice(0, 5)
    const e = found.end_time.slice(0, 5)
    const mode: DayMode =
      s === '10:00' && e === '15:00' ? 'early' : s === '17:00' && e === '22:00' ? 'late' : 'custom'
    return { date, mode, start: s, end: e, note: found.note ?? '' }
  })
}

// 日付から「MM/DD (曜)」と色クラスを返すヘルパー
function formatDayLabel(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dateObj = new Date(y, m - 1, d)
  const dayNames = ['日', '月', '火', '水', '木', '金', '土']
  const dow = dateObj.getDay()
  const colorClass =
    dow === 0 ? 'text-destructive' : dow === 6 ? 'text-blue-600' : 'text-foreground'
  return {
    text: `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')} (${dayNames[dow]})`,
    colorClass,
  }
}

export function RequestForm({
  dates,
  initialRequests,
}: {
  dates: string[]
  initialRequests: SavedReq[]
}) {
  const router = useRouter()
  const [days, setDays] = useState<DayInput[]>(() => buildInitial(dates, initialRequests))
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setDays(buildInitial(dates, initialRequests))
  }, [dates, initialRequests])

  const setMode = (idx: number, mode: DayMode) => {
    setDays((prev) =>
      prev.map((d, i) => {
        if (i !== idx) return d
        if (mode === 'early') return { ...d, mode, start: '10:00', end: '15:00' }
        if (mode === 'late') return { ...d, mode, start: '17:00', end: '22:00' }
        return { ...d, mode }
      })
    )
  }

  const updateField = (idx: number, key: 'start' | 'end' | 'note', val: string) => {
    setDays((prev) => prev.map((d, i) => (i === idx ? { ...d, [key]: val } : d)))
  }

  const moveWeek = (offset: number) => {
    if (offset === 0) {
      router.push('/requests')
      return
    }
    const d = new Date(dates[0])
    d.setDate(d.getDate() + offset)
    router.push(`/requests?date=${d.toISOString().split('T')[0]}`)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const items = days
        .filter((d) => d.mode !== 'off')
        .map((d) => ({ date: d.date, start_time: d.start, end_time: d.end, note: d.note }))
      await submitWeekRequests(dates, items)
      toast.success('希望シフトを提出しました！') // ★ 変更
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : '送信に失敗しました') // ★ 変更
    } finally {
      setLoading(false)
    }
  }

  return (
    // ① main 全体を max-w-3xl にして、ヘッダーとフォームの右端を完全に揃える
    <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      {/* ヘッダー部分：Navbar・他ページと左右のラインを統一 */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            希望シフト提出
          </h1>
          <p className="text-sm text-muted-foreground">
            入れる日のボタンを選んでまとめて提出してください
          </p>
        </div>

        {/* 週移動ボタングループ：週間シフト表と完全統一 */}
        <div className="flex items-center gap-1">
          <Button type="button" variant="outline" size="sm" onClick={() => moveWeek(-7)}>
            <ChevronLeft className="size-4 mr-1" />
            前週
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => moveWeek(0)}>
            今週
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => moveWeek(7)}>
            次週
            <ChevronRight className="size-4 ml-1" />
          </Button>
        </div>
      </div>

      {/* ② フォーム本体：親の max-w-3xl に合わせて全幅表示 */}
      <form onSubmit={handleSubmit} className="space-y-3">
        {days.map((day, idx) => {
          const label = formatDayLabel(day.date)
          const isOff = day.mode === 'off'

          return (
            <div
              key={day.date}
              className={`p-4 border rounded-lg space-y-3 transition-colors ${
                isOff
                  ? 'bg-muted/40 border-border'
                  : 'bg-card border-primary/40 shadow-xs'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`font-semibold text-sm ${label.colorClass}`}>
                    {label.text}
                  </span>
                  {!isOff && (
                    <Badge variant="secondary" className="text-[11px] font-normal">
                      出勤希望
                    </Badge>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(['off', 'early', 'late', 'custom'] as const).map((m) => (
                    <Button
                      key={m}
                      type="button"
                      size="sm"
                      variant={day.mode === m ? 'default' : 'outline'}
                      onClick={() => setMode(idx, m)}
                    >
                      {m === 'off' ? '休み' : m === 'early' ? '早番' : m === 'late' ? '遅番' : '指定'}
                    </Button>
                  ))}
                </div>
              </div>

              {!isOff && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Input
                    type="time"
                    value={day.start}
                    onChange={(e) => updateField(idx, 'start', e.target.value)}
                    className="w-32 min-w-0 bg-background"
                  />
                  <span className="text-sm text-muted-foreground">〜</span>
                  <Input
                    type="time"
                    value={day.end}
                    onChange={(e) => updateField(idx, 'end', e.target.value)}
                    className="w-32 min-w-0 bg-background"
                  />
                  <Input
                    type="text"
                    placeholder="メモ（例: 18時以降なら可）"
                    value={day.note}
                    onChange={(e) => updateField(idx, 'note', e.target.value)}
                    className="flex-1 min-w-[180px] bg-background"
                  />
                </div>
              )}
            </div>
          )
        })}

        <div className="pt-2">
          <Button type="submit" disabled={loading} className="w-full py-6 text-base">
            {loading ? (
              <>
                <Loader2 className="size-4 mr-2 animate-spin" />
                送信中...
              </>
            ) : (
              <>
                <Send className="size-4 mr-2" />
                この週の希望シフトをまとめて提出する
              </>
            )}
          </Button>
        </div>
      </form>
    </main>
  )
}
