'use client';

import React, { useState, useMemo } from 'react';
import {
  Search,
  Users,
  Phone,
  Cake,
  AlertTriangle,
  FileText,
  Clock,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, Reservation, ReservationStatus } from '@/types/reservation';
import { formatBusinessTime } from '@/utils/timeHelper';

type FilterStatus = 'all' | ReservationStatus | 'unassigned';

export function ReservationListView({
  reservations,
  tables,
  onSelectReservation,
}: {
  reservations: Reservation[];
  tables: Table[];
  onSelectReservation: (res: Reservation) => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');

  const filteredReservations = useMemo(() => {
    return reservations
      .filter((res) => {
        if (statusFilter === 'unassigned') {
          return res.tableId === null && res.status !== 'canceled';
        }
        if (statusFilter !== 'all' && res.status !== statusFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const nameMatch = res.customerName.toLowerCase().includes(q);
          const phoneMatch = (res.customerPhone ?? '').includes(q);
          const noteMatch = (res.note ?? '').toLowerCase().includes(q);
          return nameMatch || phoneMatch || noteMatch;
        }
        return true;
      })
      .sort((a, b) => a.startMinutes - b.startMinutes);
  }, [reservations, statusFilter, searchQuery]);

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
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-muted-foreground absolute left-2.5 top-2" />
          <Input
            placeholder="名前・電話番号・メモ検索..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8 h-8 text-sm"
          />
        </div>
      </div>
      <div className="border border-border rounded-lg bg-background overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-muted/50 border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="py-2.5 px-3 font-semibold">来店時間</th>
                <th className="py-2.5 px-3 font-semibold">ステータス</th>
                <th className="py-2.5 px-3 font-semibold">テーブル</th>
                <th className="py-2.5 px-3 font-semibold">お客様名</th>
                <th className="py-2.5 px-3 font-semibold">人数</th>
                <th className="py-2.5 px-3 font-semibold">特記事項・メモ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredReservations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted-foreground text-xs">
                    条件に一致する予約はありません
                  </td>
                </tr>
              ) : (
                filteredReservations.map((res) => {
                  const table = tables.find((t) => t.id === res.tableId);
                  return (
                    <tr
                      key={res.id}
                      onClick={() => onSelectReservation(res)}
                      className={`hover:bg-muted/40 cursor-pointer transition-colors ${res.status === 'canceled' ? 'opacity-55 bg-muted/20' : ''
                        }`}
                    >
                      <td className="py-2.5 px-3 font-mono font-semibold whitespace-nowrap">
                        {formatBusinessTime(res.startMinutes)}〜
                        <span className="text-xs font-normal text-muted-foreground ml-1">
                          ({res.durationMinutes}分)
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {res.status === 'confirmed' && <Badge variant="outline">来店前</Badge>}
                        {res.status === 'seated' && (
                          <Badge className="bg-emerald-600 hover:bg-emerald-600">着席中</Badge>
                        )}
                        {res.status === 'paid' && <Badge variant="secondary">会計済</Badge>}
                        {res.status === 'canceled' && <Badge variant="destructive">キャンセル済</Badge>}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {res.status === 'canceled' ? (
                          <span className="text-muted-foreground">-</span>
                        ) : table ? (
                          <span className="font-medium">{table.name}</span>
                        ) : (
                          <Badge variant="outline" className="text-amber-600 border-amber-500/50">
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
