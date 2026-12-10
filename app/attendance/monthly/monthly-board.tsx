'use client'

import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button, buttonVariants } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
// app/attendance/monthly/monthly-board.tsx の追加・変更箇所
import { LaborCostChart } from './labor-cost-chart'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ArrowLeft,
  AlertTriangle,
} from 'lucide-react'
import { toast } from 'sonner'

export type MonthlyStaffSummary = {
  profileId: string
  name: string
  position: string
  hourlyWage: number
  workDays: number
  regularMinutes: number
  nightMinutes: number
  totalWorkMinutes: number
  breakMinutes: number
  regularPay: number
  nightPay: number
  totalPay: number
  unclosedDays: number
}

function formatHoursMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${h}h ${String(m).padStart(2, '0')}m`
}

// CSV用の10進数時間表記（例: 90分 -> 1.50）
function formatDecimalHours(minutes: number): string {
  return (minutes / 60).toFixed(2)
}

export type DailyCostPoint = {
  date: string
  dayLabel: string
  scheduledCost: number
  actualCost: number
}

export function MonthlyBoard({
  summaries,
  dailyCharts,
  targetMonth,
}: {
  summaries: MonthlyStaffSummary[]
  dailyCharts: DailyCostPoint[]
  targetMonth: string
}) {
  const router = useRouter()

  const handleMoveMonth = (offset: number) => {
    const [y, m] = targetMonth.split('-').map(Number)
    const d = new Date(y, m - 1 + offset, 1)
    const nextMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    router.push(`/attendance/monthly?month=${nextMonth}`)
  }

  // Excelで文字化けしないBOM付きUTF-8 CSVをダウンロード
  const handleExportCsv = () => {
    const headers = [
      '対象年月',
      'スタッフ名',
      '担当ポジション',
      '時給(円)',
      '出勤日数(日)',
      '総実働時間(h)',
      '通常労働時間(h)',
      '深夜労働時間(h)',
      '休憩時間(h)',
      '通常給与(円)',
      '深夜割増給与(円)',
      '支給見込合計(円)',
      '未確定打刻日数(日)',
    ]

    const rows = summaries.map((s) => [
      targetMonth,
      `"${s.name.replace(/"/g, '""')}"`,
      `"${s.position.replace(/"/g, '""')}"`,
      s.hourlyWage,
      s.workDays,
      formatDecimalHours(s.totalWorkMinutes),
      formatDecimalHours(s.regularMinutes),
      formatDecimalHours(s.nightMinutes),
      formatDecimalHours(s.breakMinutes),
      s.regularPay,
      s.nightPay,
      s.totalPay,
      s.unclosedDays,
    ])

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `勤怠集計_${targetMonth}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    toast.success(`${targetMonth} の勤怠集計CSVをダウンロードしました`)
  }

  const grandTotalPay = summaries.reduce((acc, s) => acc + s.totalPay, 0)
  const totalUnclosed = summaries.reduce((acc, s) => acc + s.unclosedDays, 0)
  const [yearLabel, monthLabel] = targetMonth.split('-')

  return (
    <div className="space-y-6">
      {/* ヘッダー */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link
              href="/attendance"
              className={buttonVariants({ variant: 'ghost', size: 'sm' })}
            >
              <ArrowLeft className="size-4 mr-1" />
              日次打刻修正へ戻る
            </Link>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            月次勤怠集計・給与計算
          </h1>
          <p className="text-sm text-muted-foreground">
            深夜時間帯（22:00〜翌05:00）は自動的に時給1.25倍で計算されます。
          </p>
        </div>

        {/* 月切り替え ＆ CSV出力ボタン */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-card border rounded-md px-1 py-1">
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={() => handleMoveMonth(-1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="font-mono font-bold px-3 text-sm">
              {yearLabel}年 {Number(monthLabel)}月
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="size-8"
              onClick={() => handleMoveMonth(1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>

          <Button onClick={handleExportCsv} className="gap-1.5">
            <Download className="size-4" />
            CSVエクスポート
          </Button>
        </div>
      </div>

      {/* 打刻漏れ警告バナー */}
      {totalUnclosed > 0 && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-sm">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0" />
            <span>
              退勤・休憩戻りの打刻漏れが合計 <strong>{totalUnclosed}件</strong> あります（未確定の日は労働時間に含まれません）。
            </span>
          </div>
          <Link
            href="/attendance"
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            打刻を修正する
          </Link>
        </div>
      )}

      {/* 月間人件費サマリー */}
      <div className="flex items-center justify-between px-4 py-3 rounded-lg border bg-card text-sm">
        <span className="text-muted-foreground">
          {yearLabel}年{Number(monthLabel)}月 支給見込総額（深夜割増含む）
        </span>
        <span className="text-xl font-bold font-mono text-foreground">
          ¥{grandTotalPay.toLocaleString()}
        </span>
      </div>

      {/* ▼ ここに予実比較グラフを追加します */}
      <LaborCostChart dailyCharts={dailyCharts} />
      
      {/* ① スマホ表示（md未満）：カード形式 */}
      <div className="space-y-3 md:hidden">
        {summaries.map((s) => (
          <Card key={s.profileId} className="shadow-xs">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-foreground">{s.name}</span>
                  <Badge variant="outline">{s.position}</Badge>
                </div>
                <span className="text-xs text-muted-foreground font-mono">
                  時給 ¥{s.hourlyWage.toLocaleString()}
                </span>
              </div>

              {s.unclosedDays > 0 && (
                <div className="text-xs text-amber-600 font-medium flex items-center gap-1">
                  <AlertTriangle className="size-3.5" />
                  <span>未確定打刻: {s.unclosedDays}日あり</span>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 pt-2 border-t text-xs">
                <div>
                  <div className="text-muted-foreground">出勤日数</div>
                  <div className="font-mono font-bold text-sm mt-0.5">{s.workDays}日</div>
                </div>
                <div>
                  <div className="text-muted-foreground">総実働</div>
                  <div className="font-mono font-bold text-sm mt-0.5">
                    {formatHoursMinutes(s.totalWorkMinutes)}
                  </div>
                </div>
                <div>
                  <div className="text-muted-foreground">うち深夜</div>
                  <div className="font-mono font-bold text-sm mt-0.5 text-primary">
                    {formatHoursMinutes(s.nightMinutes)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t">
                <span className="text-xs text-muted-foreground">支給見込額</span>
                <span className="font-mono font-bold text-base">
                  ¥{s.totalPay.toLocaleString()}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* ② PC・タブレット表示（md以上）：テーブル形式 */}
      <div className="hidden md:block border rounded-lg bg-card shadow-xs overflow-hidden">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow>
              <TableHead className="font-semibold">スタッフ名</TableHead>
              <TableHead className="font-semibold">ポジション</TableHead>
              <TableHead className="text-right font-semibold">時給</TableHead>
              <TableHead className="text-right font-semibold">出勤日数</TableHead>
              <TableHead className="text-right font-semibold">総実働時間</TableHead>
              <TableHead className="text-right font-semibold">うち深夜(22-5時)</TableHead>
              <TableHead className="text-right font-semibold">支給見込額</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {summaries.map((s) => (
              <TableRow key={s.profileId}>
                <TableCell className="font-medium">
                  <div className="flex items-center gap-2">
                    <span>{s.name}</span>
                    {s.unclosedDays > 0 && (
                      <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                        漏れ {s.unclosedDays}日
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{s.position}</Badge>
                </TableCell>
                <TableCell className="text-right font-mono">
                  ¥{s.hourlyWage.toLocaleString()}
                </TableCell>
                <TableCell className="text-right font-mono">{s.workDays}日</TableCell>
                <TableCell className="text-right font-mono font-semibold">
                  {formatHoursMinutes(s.totalWorkMinutes)}
                </TableCell>
                <TableCell className="text-right font-mono text-primary">
                  {formatHoursMinutes(s.nightMinutes)}
                </TableCell>
                <TableCell className="text-right font-mono font-bold text-base">
                  ¥{s.totalPay.toLocaleString()}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
