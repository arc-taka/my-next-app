// app/attendance/monthly/labor-cost-chart.tsx
'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import type { DailyCostPoint } from './monthly-board'

export function LaborCostChart({ dailyCharts }: { dailyCharts: DailyCostPoint[] }) {
  const [hoveredDay, setHoveredDay] = useState<DailyCostPoint | null>(null)

  const maxCost = Math.max(
    10000,
    ...dailyCharts.map((d) => Math.max(d.scheduledCost, d.actualCost))
  )

  const totalScheduled = dailyCharts.reduce((sum, d) => sum + d.scheduledCost, 0)
  const totalActual = dailyCharts.reduce((sum, d) => sum + d.actualCost, 0)
  const diffTotal = totalActual - totalScheduled

  return (
    <Card className="shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">日別 人件費の予実比較グラフ</CardTitle>
            <CardDescription className="text-xs mt-1">
              確定シフト（予定）と実際の打刻（実績）の日別推移です。バーを選択すると詳細金額を確認できます。
            </CardDescription>
          </div>

          {/* 凡例 ＆ 選択日の詳細表示 */}
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5">
              <span
                style={{ backgroundColor: '#94a3b8' }}
                className="size-3 rounded-xs inline-block"
              />
              <span className="text-muted-foreground">シフト予定</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                style={{ backgroundColor: '#2563eb' }}
                className="size-3 rounded-xs inline-block"
              />
              <span className="text-muted-foreground">実績（予算内）</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                style={{ backgroundColor: '#f59e0b' }}
                className="size-3 rounded-xs inline-block"
              />
              <span className="text-muted-foreground">実績（予定超過）</span>
            </div>
          </div>
        </div>

        {/* ホバー・タップ時の日別詳細バー */}
        <div className="mt-3 px-3 py-2 rounded-md bg-muted/50 border text-xs flex flex-wrap items-center justify-between gap-2 min-h-[38px]">
          {hoveredDay ? (
            <>
              <span className="font-mono font-bold text-foreground">{hoveredDay.date}</span>
              <div className="flex flex-wrap items-center gap-4 font-mono">
                <span>
                  予定: <strong>¥{hoveredDay.scheduledCost.toLocaleString()}</strong>
                </span>
                <span>
                  実績: <strong>¥{hoveredDay.actualCost.toLocaleString()}</strong>
                </span>
                <span
                  className={
                    hoveredDay.actualCost - hoveredDay.scheduledCost > 0
                      ? 'text-amber-600 font-bold'
                      : 'text-emerald-600 font-bold'
                  }
                >
                  差額:{' '}
                  {hoveredDay.actualCost - hoveredDay.scheduledCost >= 0 ? '+' : ''}
                  ¥{(hoveredDay.actualCost - hoveredDay.scheduledCost).toLocaleString()}
                </span>
              </div>
            </>
          ) : (
            <>
              <span className="text-muted-foreground">月間合計比較（バーにカーソルを合わせると日別内訳を表示）</span>
              <div className="flex flex-wrap items-center gap-4 font-mono">
                <span>
                  予定合計: <strong>¥{totalScheduled.toLocaleString()}</strong>
                </span>
                <span>
                  実績合計: <strong>¥{totalActual.toLocaleString()}</strong>
                </span>
                <span
                  className={
                    diffTotal > 0 ? 'text-amber-600 font-bold' : 'text-emerald-600 font-bold'
                  }
                >
                  差額: {diffTotal >= 0 ? '+' : ''}¥{diffTotal.toLocaleString()}
                </span>
              </div>
            </>
          )}
        </div>
      </CardHeader>

      <CardContent>
        {/* 横スクロール可能な棒グラフエリア */}
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[680px] flex items-end gap-1 pt-6 px-1 border-b">
            {dailyCharts.map((d) => {
              const maxBarHeight = 140
              const schedPx =
                d.scheduledCost > 0
                  ? Math.max(6, Math.round((d.scheduledCost / maxCost) * maxBarHeight))
                  : 0
              const actualPx =
                d.actualCost > 0
                  ? Math.max(6, Math.round((d.actualCost / maxCost) * maxBarHeight))
                  : 0

              const isOver = d.actualCost > d.scheduledCost && d.scheduledCost > 0
              const isSelected = hoveredDay?.date === d.date

              return (
                <button
                  key={d.date}
                  type="button"
                  onMouseEnter={() => setHoveredDay(d)}
                  onClick={() => setHoveredDay(d)}
                  style={{ flex: '1 1 0%', minWidth: '18px' }}
                  className={`flex flex-col items-center justify-end group rounded-t-sm px-0.5 pt-2 transition-colors ${
                    isSelected ? 'bg-accent/70' : 'hover:bg-accent/40'
                  }`}
                >
                  {/* 2本並びの棒グラフ */}
                  <div
                    style={{ height: '140px', width: '100%' }}
                    className="flex items-end justify-center gap-[2px]"
                  >
                    {/* 予定バー */}
                    <div
                      style={{
                        height: `${schedPx}px`,
                        width: '45%',
                        backgroundColor: '#94a3b8', // 確実にグレーで表示
                        borderRadius: '2px 2px 0 0',
                      }}
                    />
                    {/* 実績バー */}
                    <div
                      style={{
                        height: `${actualPx}px`,
                        width: '45%',
                        backgroundColor: isOver ? '#f59e0b' : '#2563eb', // 超過ならオレンジ、予算内なら青
                        borderRadius: '2px 2px 0 0',
                      }}
                    />
                  </div>

                  {/* 日付ラベル */}
                  <span className="text-[10px] font-mono text-muted-foreground mt-1.5">
                    {Number(d.date.slice(8, 10))}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}