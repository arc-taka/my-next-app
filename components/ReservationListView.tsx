'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Users,
  Phone,
  Cake,
  AlertTriangle,
  FileText,
  Clock,
  UserCheck, // ← 追加
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  Reservation,
  ReservationStatus,
  START_HOUR,
  SLOT_MINUTES,
  TOTAL_SLOTS,
} from '@/types/reservation';
import { formatBusinessTime } from '@/utils/timeHelper';

type FilterStatus = 'all' | ReservationStatus | 'unassigned';
type BookingTypeFilter = 'all' | 'advance' | 'walkin';

const isWalkInReservation = (res: Reservation) =>
  res.customerName.startsWith('ウォークイン');

export function ReservationListView({
  reservations,
  tables,
  currentDate,
  onSelectReservation,
}: {
  reservations: Reservation[];
  tables: Table[];
  currentDate: string;
  onSelectReservation: (res: Reservation) => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [typeFilter, setTypeFilter] = useState<BookingTypeFilter>('all');
  const [nowMinutes, setNowMinutes] = useState<number | null>(null);

  useEffect(() => {
    const updateNow = () => {
      const now = new Date();
      const rawHour = now.getHours();
      const min = now.getMinutes();

      const businessDate = new Date(now);
      if (rawHour < START_HOUR) {
        businessDate.setDate(businessDate.getDate() - 1);
      }
      const y = businessDate.getFullYear();
      const m = String(businessDate.getMonth() + 1).padStart(2, '0');
      const d = String(businessDate.getDate()).padStart(2, '0');
      const businessDateStr = `${y}-${m}-${d}`;

      if (currentDate && currentDate !== businessDateStr) {
        setNowMinutes(null);
        return;
      }

      const adjustedHour = rawHour < START_HOUR ? rawHour + 24 : rawHour;
      const elapsed = (adjustedHour - START_HOUR) * 60 + min;
      const maxMinutes = TOTAL_SLOTS * SLOT_MINUTES;

      if (elapsed >= 0 && elapsed <= maxMinutes) {
        setNowMinutes(elapsed);
      } else {
        setNowMinutes(null);
      }
    };

    updateNow();
    const timer = setInterval(updateNow, 60 * 1000);
    return () => clearInterval(timer);
  }, [currentDate]);

  const filteredReservations = useMemo(() => {
    return reservations
      .filter((res) => {
        // 種別フィルター（事前予約 / ウォークイン）
        const isWalkIn = isWalkInReservation(res);
        if (typeFilter === 'walkin' && !isWalkIn) return false;
        if (typeFilter === 'advance' && isWalkIn) return false;

        // ステータスフィルター
        if (statusFilter === 'unassigned') {
          if (!(res.tableId === null && res.status !== 'canceled')) return false;
        } else if (statusFilter !== 'all' && res.status !== statusFilter) {
          return false;
        }

        // キーワード検索
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const nameMatch = res.customerName.toLowerCase().includes(q);
          const phoneMatch = (res.customerPhone ?? '').includes(q);
          const noteMatch = (res.note ?? '').toLowerCase().includes(q);
          const staffMatch = (res.staff ?? '').toLowerCase().includes(q); // ← 追加
          return nameMatch || phoneMatch || noteMatch || staffMatch;
        }
        return true;
      })
      .sort((a, b) => a.startMinutes - b.startMinutes);
  }, [reservations, statusFilter, typeFilter, searchQuery]);

  const summary = useMemo(() => {
    const active = reservations.filter((r) => r.status !== 'canceled');
    const walkIns = active.filter(isWalkInReservation);
    const advances = active.filter((r) => !isWalkInReservation(r));

    return {
      advanceGroups: advances.length,
      advanceGuests: advances.reduce((sum, r) => sum + r.partySize, 0),
      walkInGroups: walkIns.length,
      walkInGuests: walkIns.reduce((sum, r) => sum + r.partySize, 0),
    };
  }, [reservations]);

  const filterButtons: { key: FilterStatus; label: string }[] = [
    { key: 'all', label: 'すべて' },
    { key: 'confirmed', label: '来店前' },
    { key: 'seated', label: '着席中' },
    { key: 'paid', label: '会計済' },
    { key: 'unassigned', label: '未配席のみ' },
    { key: 'canceled', label: 'キャンセル済' }, // ← 追加
  ];

  return (
    <div className="space-y-4">
      {/* サマリー件数バー */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-border bg-muted/30 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
            事前予約：
            <strong className="text-foreground font-semibold">{summary.advanceGroups}</strong> 組（
            {summary.advanceGuests}名）
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-violet-500" />
            ウォークイン：
            <strong className="text-foreground font-semibold">{summary.walkInGroups}</strong> 組（
            {summary.walkInGuests}名）
          </span>
        </div>
        <span>
          表示中：<strong className="text-foreground font-semibold">{filteredReservations.length}</strong> 件
        </span>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-background p-3 rounded-lg border border-border">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterButtons.map((btn) => (
            <Button
              key={btn.key}
              variant={statusFilter === btn.key ? 'default' : 'outline'}
              size="sm"
              className="h-8 text-xs"
              onClick={() => setStatusFilter(btn.key)}
            >
              {btn.label}
            </Button>
          ))}

          <span className="h-4 w-px bg-border mx-1" />

          {(
            [
              { key: 'all', label: '全種別' },
              { key: 'advance', label: '事前予約' },
              { key: 'walkin', label: 'ウォークイン' },
            ] as const
          ).map((t) => (
            <Button
              key={t.key}
              variant={typeFilter === t.key ? 'secondary' : 'ghost'}
              size="sm"
              className="h-8 text-xs"
              onClick={() => setTypeFilter(t.key)}
            >
              {t.label}
            </Button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-muted-foreground absolute left-2.5 top-2" />
          <Input
            placeholder="名前・電話番号・担当者・メモ検索..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-8 text-sm"
          />
        </div>
      </div>
      <div className="border border-border rounded-lg bg-background shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="py-2.5 px-3 font-semibold">予約時間</th>
                <th className="py-2.5 px-3 font-semibold">来店時間</th>
                <th className="py-2.5 px-3 font-semibold">ステータス</th>
                <th className="py-2.5 px-3 font-semibold">区分</th>
                <th className="py-2.5 px-3 font-semibold">テーブル</th>
                <th className="py-2.5 px-3 font-semibold">お客様名</th>
                <th className="py-2.5 px-3 font-semibold">人数</th>
                <th className="py-2.5 px-3 font-semibold">特記事項・メモ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredReservations.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-muted-foreground text-xs">
                    条件に一致する予約はありません
                  </td>
                </tr>
              ) : (
                filteredReservations.map((res) => {
                  const table = tables.find((t) => t.id === res.tableId);
                  const isWalkIn = isWalkInReservation(res);
                  const effectiveStart =
                    (res.status === 'seated' || res.status === 'paid') &&
                    res.actualStartMinutes !== undefined
                      ? res.actualStartMinutes
                      : res.startMinutes;
                  const endMinutes = effectiveStart + res.durationMinutes;
                  const remainingMinutes = nowMinutes !== null ? endMinutes - nowMinutes : null;
                  const isSeated = res.status === 'seated';
                  const isOvertime = isSeated && remainingMinutes !== null && remainingMinutes <= 0;
                  const isWarning = isSeated && remainingMinutes !== null && remainingMinutes > 0 && remainingMinutes <= 15;
                  // （※ rowStyle の判定は元のコードのままでOKです）
                  let rowStyle = 'border-l-4 border-l-transparent';
                  if (!res.tableId && res.status !== 'canceled' && res.status !== 'paid') {
                    rowStyle = 'border-l-4 border-l-amber-500 bg-amber-50/30';
                  } else if (res.status === 'confirmed') {
                    rowStyle = 'border-l-4 border-l-emerald-500';
                  } else if (res.status === 'paid') {
                    rowStyle = 'border-l-4 border-l-slate-400';
                  } else if (isSeated) {
                    if (isOvertime) {
                      rowStyle = 'border-l-4 border-l-red-600 bg-red-50/40';
                    } else if (isWarning) {
                      rowStyle = 'border-l-4 border-l-orange-500 bg-orange-50/40';
                    } else {
                      rowStyle = 'border-l-4 border-l-sky-600';
                    }
                  }
                  return (
                    <tr
                      key={res.id}
                      onClick={() => onSelectReservation(res)}
                      className={`hover:bg-muted/40 cursor-pointer transition-colors ${rowStyle} ${res.status === 'canceled' ? 'opacity-55 bg-muted/20' : ''}`}
                    >
                      {/* 1列目：予約時間（ウォークインは '-'） */}
                      <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                        {isWalkIn ? (
                          <span className="text-xs text-muted-foreground">-</span>
                        ) : (
                          <>
                            <span className="font-semibold">
                              {formatBusinessTime(res.startMinutes)}〜
                            </span>
                            <span className="text-xs font-normal text-muted-foreground ml-1">
                              ({res.durationMinutes}分)
                            </span>
                          </>
                        )}
                      </td>

                      {/* 2列目：来店時間（table_sessions.started_at） */}
                      <td className="py-2.5 px-3 font-mono whitespace-nowrap">
                        {res.actualStartMinutes !== undefined ? (
                          <>
                            <span className="font-semibold text-sky-700">
                              {formatBusinessTime(res.actualStartMinutes)}〜
                            </span>
                            {isWalkIn && (
                              <span className="text-xs font-normal text-muted-foreground ml-1">
                                ({res.durationMinutes}分)
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {res.status === 'confirmed' && (
                          <Badge variant="outline" className="text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 border-emerald-500/20">
                            来店前
                          </Badge>
                        )}
                        {isSeated && isOvertime && (
                          <Badge variant="outline" className="text-[11px] font-semibold bg-red-600 text-white border-red-600">
                            時間超過
                          </Badge>
                        )}
                        {isSeated && isWarning && (
                          <Badge variant="outline" className="text-[11px] font-semibold bg-orange-500/15 text-orange-800 border-orange-500/30">
                            まもなく終了
                          </Badge>
                        )}
                        {isSeated && !isOvertime && !isWarning && (
                          <Badge variant="outline" className="text-[11px] font-semibold bg-sky-500/15 text-sky-800 border-sky-500/20">
                            着席中
                          </Badge>
                        )}
                        {res.status === 'paid' && (
                          <Badge variant="outline" className="text-[11px] font-semibold bg-slate-100 text-slate-600 border-slate-300">
                            会計済
                          </Badge>
                        )}
                        {res.status === 'canceled' && (
                          <Badge variant="destructive" className="text-[11px] font-semibold">
                            キャンセル済
                          </Badge>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {isWalkInReservation(res) ? (
                          <Badge
                            variant="outline"
                            className="text-[11px] font-semibold bg-violet-500/10 text-violet-700 border-violet-500/25"
                          >
                            ウォークイン
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-[11px] font-semibold bg-indigo-500/10 text-indigo-700 border-indigo-500/25"
                          >
                            事前予約
                          </Badge>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {res.status === 'canceled' ? (
                          <span className="text-muted-foreground">-</span>
                        ) : table ? (
                          <span className="font-medium">{table.name}</span>
                        ) : (
                          <Badge variant="outline" className="text-[11px] font-semibold bg-amber-500/15 text-amber-800 border-amber-500/30">
                            未配席
                          </Badge>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold">{res.customerName}</div>
                        {res.customerPhone && (
                          <div className="text-xs text-muted-foreground flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {res.customerPhone}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-medium">
                          <Users className="w-3.5 h-3.5 text-muted-foreground" />
                          {res.partySize}名
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {/* ★ 追加：担当者バッジ */}
                          {res.staff && (
                            <Badge
                              variant="outline"
                              className="bg-muted/60 text-foreground border-border text-[11px] gap-1 font-medium"
                            >
                              <UserCheck className="w-3 h-3 text-muted-foreground" />
                              {res.staff}
                            </Badge>
                          )}
                          {res.hasBirthday && (
                            <Badge variant="secondary" className="bg-pink-500/10 text-pink-700 text-[11px] gap-1">
                              <Cake className="w-3 h-3" /> 誕生日
                            </Badge>
                          )}
                          {res.hasAllergy && (
                            <Badge variant="secondary" className="bg-amber-500/10 text-amber-700 text-[11px] gap-1">
                              <AlertTriangle className="w-3 h-3" /> アレルギー
                            </Badge>
                          )}
                          {res.note && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <FileText className="w-3 h-3 shrink-0" />
                              {res.note}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
