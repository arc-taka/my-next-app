'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Download,
  JapaneseYen,
  Users,
  Receipt,
  TrendingUp,
  Trophy,
  Calendar,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

type SessionRecord = {
  id: string
  guest_count: number
  status: string
  started_at: string
  closed_at: string | null
  table_name: string
  items: {
    name: string
    quantity: number
    unit_price: number
  }[]
  total: number
}

export function SalesClient({
  defaultMonth,
  defaultDate,
}: {
  defaultMonth: string
  defaultDate: string
}) {
  const [mode, setMode] = useState<'monthly' | 'daily'>('monthly')
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth)
  const [selectedDate, setSelectedDate] = useState(defaultDate)
  const [includeActive, setIncludeActive] = useState(false)
  const [sessions, setSessions] = useState<SessionRecord[]>([])
  const [loading, setLoading] = useState(true)

  const fetchSalesData = useCallback(async () => {
    setLoading(true)

    let startIso: string
    let endIso: string

    if (mode === 'daily') {
      startIso = new Date(`${selectedDate}T00:00:00+09:00`).toISOString()
      endIso = new Date(`${selectedDate}T23:59:59.999+09:00`).toISOString()
    } else {
      const [y, m] = selectedMonth.split('-').map(Number)
      const lastDay = new Date(y, m, 0).getDate()
      startIso = new Date(`${selectedMonth}-01T00:00:00+09:00`).toISOString()
      endIso = new Date(
        `${selectedMonth}-${String(lastDay).padStart(2, '0')}T23:59:59.999+09:00`
      ).toISOString()
    }

    let query = supabase
      .from('table_sessions')
      .select(`
        id,
        guest_count,
        status,
        started_at,
        closed_at,
        restaurant_tables ( name ),
        orders (
          order_items (
            item_name,
            quantity,
            unit_price,
            status,
            menu_items ( name )
          )
        )
      `)
      .gte('started_at', startIso)
      .lte('started_at', endIso)
      .order('started_at', { ascending: false })

    if (!includeActive) {
      query = query.eq('status', 'closed')
    }

    const { data } = await query

    if (data) {
      const formatted: SessionRecord[] = data.map((row: any) => {
        const tableObj = Array.isArray(row.restaurant_tables)
          ? row.restaurant_tables[0]
          : row.restaurant_tables

        const flatItems: { name: string; quantity: number; unit_price: number }[] = []
        ;(row.orders ?? []).forEach((ord: any) => {
          ;(ord.order_items ?? []).forEach((oi: any) => {
            if (oi.status === 'canceled') return
            const joinedName = Array.isArray(oi.menu_items)
              ? oi.menu_items[0]?.name
              : oi.menu_items?.name
            flatItems.push({
              name: oi.item_name ?? joinedName ?? '商品',
              quantity: oi.quantity,
              unit_price: oi.unit_price,
            })
          })
        })

        const total = flatItems.reduce((s, i) => s + i.unit_price * i.quantity, 0)

        return {
          id: row.id,
          guest_count: row.guest_count ?? 1,
          status: row.status,
          started_at: row.started_at,
          closed_at: row.closed_at,
          table_name: tableObj?.name ?? '席不明',
          items: flatItems,
          total,
        }
      })

      setSessions(formatted)
    }

    setLoading(false)
  }, [mode, selectedMonth, selectedDate, includeActive])

  useEffect(() => {
    fetchSalesData()
  }, [fetchSalesData])
  
  // サマリー指標の算出
  const summary = useMemo(() => {
    const totalSales = sessions.reduce((s, r) => s + r.total, 0)
    const totalGroups = sessions.length
    const totalGuests = sessions.reduce((s, r) => s + r.guest_count, 0)
    const avgSpendPerGuest = totalGuests > 0 ? Math.round(totalSales / totalGuests) : 0
    return { totalSales, totalGroups, totalGuests, avgSpendPerGuest }
  }, [sessions])

  // 日別集計（月次モード用）
  const dailyBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { date: string; sales: number; groups: number; guests: number }
    >()
    sessions.forEach((s) => {
      const jstDate = new Date(new Date(s.started_at).getTime() + 9 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10)
      const cur = map.get(jstDate) ?? { date: jstDate, sales: 0, groups: 0, guests: 0 }
      cur.sales += s.total
      cur.groups += 1
      cur.guests += s.guest_count
      map.set(jstDate, cur)
    })
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date))
  }, [sessions])

  // 商品別ランキング
  const productRanking = useMemo(() => {
    const map = new Map<string, { name: string; quantity: number; sales: number }>()
    sessions.forEach((s) => {
      s.items.forEach((item) => {
        const cur = map.get(item.name) ?? { name: item.name, quantity: 0, sales: 0 }
        cur.quantity += item.quantity
        cur.sales += item.unit_price * item.quantity
        map.set(item.name, cur)
      })
    })
    return Array.from(map.values()).sort((a, b) => b.sales - a.sales)
  }, [sessions])

  // CSV出力（Excel文字化け防止のBOM付きUTF-8）
  const handleDownloadCsv = () => {
    const header = ['日時', 'テーブル', '人数', 'ステータス', '売上金額(税込)', '注文内訳']
    const rows = sessions.map((s) => {
      const timeStr = new Date(s.started_at).toLocaleString('ja-JP', {
        timeZone: 'Asia/Tokyo',
      })
      const detailStr = s.items.map((i) => `${i.name}×${i.quantity}`).join(' / ')
      return [
        `"${timeStr}"`,
        `"${s.table_name}"`,
        s.guest_count,
        s.status === 'closed' ? '会計済' : '食事中',
        s.total,
        `"${detailStr}"`,
      ].join(',')
    })

    const csvContent = '\uFEFF' + [header.join(','), ...rows].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `sales_${mode === 'monthly' ? selectedMonth : selectedDate}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* コントロールバー */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-lg border p-1 bg-muted/40">
              <Button
                type="button"
                size="sm"
                variant={mode === 'monthly' ? 'default' : 'ghost'}
                onClick={() => setMode('monthly')}
              >
                月次集計
              </Button>
              <Button
                type="button"
                size="sm"
                variant={mode === 'daily' ? 'default' : 'ghost'}
                onClick={() => setMode('daily')}
              >
                日次集計
              </Button>
            </div>

            {mode === 'monthly' ? (
              <Input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="w-40"
              />
            ) : (
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-40"
              />
            )}

            <Button
              type="button"
              size="sm"
              variant={includeActive ? 'secondary' : 'outline'}
              onClick={() => setIncludeActive((prev) => !prev)}
            >
              {includeActive ? '食事中も集計中' : '会計済のみ集計'}
            </Button>
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={sessions.length === 0}
            onClick={handleDownloadCsv}
            className="gap-1.5"
          >
            <Download className="size-4" />
            CSV出力
          </Button>
        </div>
      </Card>

      {/* KPIサマリー4カード */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>総売上（税込）</span>
            <JapaneseYen className="size-4 text-primary" />
          </div>
          <p className="text-2xl font-bold">¥{summary.totalSales.toLocaleString()}</p>
        </Card>

        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>会計組数</span>
            <Receipt className="size-4 text-primary" />
          </div>
          <p className="text-2xl font-bold">{summary.totalGroups} 組</p>
        </Card>

        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>総来客数</span>
            <Users className="size-4 text-primary" />
          </div>
          <p className="text-2xl font-bold">{summary.totalGuests} 名</p>
        </Card>

        <Card className="p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>客単価</span>
            <TrendingUp className="size-4 text-primary" />
          </div>
          <p className="text-2xl font-bold">¥{summary.avgSpendPerGuest.toLocaleString()}</p>
        </Card>
      </div>

      {/* 下段：日別売上/伝票履歴 ＋ 商品ランキング */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Calendar className="size-4 text-primary" />
              {mode === 'monthly' ? '日別売上推移' : '会計伝票一覧'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-muted-foreground py-8 text-center">集計中...</p>
            ) : sessions.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">
                対象期間の売上データがありません
              </p>
            ) : mode === 'monthly' ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                      <th className="py-2">日付</th>
                      <th className="py-2 text-right">組数</th>
                      <th className="py-2 text-right">来客数</th>
                      <th className="py-2 text-right">売上金額</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {dailyBreakdown.map((d) => (
                      <tr key={d.date}>
                        <td className="py-2.5 font-medium">{d.date}</td>
                        <td className="py-2.5 text-right">{d.groups}組</td>
                        <td className="py-2.5 text-right">{d.guests}名</td>
                        <td className="py-2.5 text-right font-bold">
                          ¥{d.sales.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="divide-y">
                {sessions.map((s) => (
                  <div key={s.id} className="py-3 flex items-start justify-between gap-3 text-sm">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{s.table_name}</span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(s.started_at).toLocaleTimeString('ja-JP', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          〜（{s.guest_count}名）
                        </span>
                        {s.status !== 'closed' && <Badge variant="secondary">食事中</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {s.items.map((i) => `${i.name}×${i.quantity}`).join(' / ') || '注文なし'}
                      </p>
                    </div>
                    <span className="font-bold shrink-0">¥{s.total.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Trophy className="size-4 text-amber-500" />
              商品別売上ランキング
            </CardTitle>
          </CardHeader>
          <CardContent>
            {productRanking.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">データなし</p>
            ) : (
              <div className="divide-y text-sm">
                {productRanking.map((p, idx) => (
                  <div key={p.name} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge
                        variant={idx < 3 ? 'default' : 'secondary'}
                        className="size-5 p-0 justify-center shrink-0 text-[11px]"
                      >
                        {idx + 1}
                      </Badge>
                      <span className="truncate font-medium">{p.name}</span>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold">¥{p.sales.toLocaleString()}</p>
                      <p className="text-[11px] text-muted-foreground">{p.quantity}点</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}