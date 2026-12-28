'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { Users, Cake, AlertTriangle, GripVertical } from 'lucide-react';
import {
  Table,
  Reservation,
  SLOT_MINUTES,
  SLOT_WIDTH_PX,
  START_HOUR,
  TOTAL_SLOTS,
} from '@/types/reservation';
import { formatHourLabel } from '@/utils/timeHelper';

// --- 予約バー（ドラッグ移動 ＋ 右端リサイズ対応） ---
function DraggableReservationBar({
  reservation,
  tableCapacity, // ← ① 引数に追加
  nowMinutes,
  onSelect,
  onResize,
}: {
  reservation: Reservation;
  tableCapacity: number; // ← ① 型に追加
  nowMinutes: number | null;
  onSelect: (res: Reservation) => void;
  onResize: (id: string, newDurationMinutes: number) => void;
}) {
  // リサイズ中のプレビュー幅（px）を保持するローカルstate
  const [resizingWidth, setResizingWidth] = useState<number | null>(null);

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: reservation.id,
    data: { type: 'timeline-bar', reservation },
    // リサイズ操作中はバー全体のドラッグを無効化
    disabled: resizingWidth !== null,
  });

  const leftPx = (reservation.startMinutes / SLOT_MINUTES) * SLOT_WIDTH_PX;
  const baseWidthPx = (reservation.durationMinutes / SLOT_MINUTES) * SLOT_WIDTH_PX;
  // リサイズ中ならプレビュー幅、通常時は確定幅を使用
  const currentWidthPx = resizingWidth !== null ? resizingWidth : baseWidthPx;

  const endMinutes = reservation.startMinutes + reservation.durationMinutes;
  const remainingMinutes = nowMinutes !== null ? endMinutes - nowMinutes : null;
  const isSeated = reservation.status === 'seated';
  const isOvertime = isSeated && remainingMinutes !== null && remainingMinutes <= 0;
  const isWarning = isSeated && remainingMinutes !== null && remainingMinutes > 0 && remainingMinutes <= 15;

  let barStyle = 'bg-emerald-50/90 border-emerald-200 border-l-emerald-500 text-emerald-950';
  if (reservation.status === 'canceled') {
    barStyle = 'hidden';
  } else if (reservation.status === 'paid') {
    barStyle = 'bg-slate-100/90 border-slate-300 border-l-slate-400 text-slate-600';
  } else if (isSeated) {
    if (isOvertime) {
      barStyle = 'bg-red-50 border-red-400 border-l-red-600 text-red-950 animate-pulse';
    } else if (isWarning) {
      barStyle = 'bg-orange-50 border-orange-300 border-l-orange-500 text-orange-950';
    } else {
      barStyle = 'bg-sky-50/90 border-sky-200 border-l-sky-600 text-sky-950';
    }
  }

  // 右端リサイズハンドルのドラッグ開始処理
  const handleResizePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation(); // 親（dnd-kit）へのイベント伝播をブロック
    e.preventDefault();

    const startX = e.clientX;
    const initialWidth = baseWidthPx;
    let latestDuration = reservation.durationMinutes;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const deltaX = moveEvent.clientX - startX;
      // 15分（SLOT_WIDTH_PX）単位でスナップ計算（最小30分 = 2スロット）
      const rawWidth = initialWidth + deltaX;
      const snappedSlots = Math.max(2, Math.round(rawWidth / SLOT_WIDTH_PX));
      latestDuration = snappedSlots * SLOT_MINUTES;
      setResizingWidth(snappedSlots * SLOT_WIDTH_PX);
    };

    const handlePointerUp = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      setResizingWidth(null);

      // 時間が変わっていれば親へ通知
      if (latestDuration !== reservation.durationMinutes) {
        onResize(reservation.id, latestDuration);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  };

  const style: React.CSSProperties = {
    left: `${leftPx}px`,
    width: `${currentWidthPx}px`,
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    opacity: isDragging ? 0.3 : 1,
    zIndex: isDragging || resizingWidth !== null ? 50 : 10,
  };

  // プレビュー中の滞在時間表示（例: 2.5h）
  const previewDuration =
    resizingWidth !== null
      ? (resizingWidth / SLOT_WIDTH_PX) * SLOT_MINUTES
      : reservation.durationMinutes;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={(e) => {
        if (resizingWidth !== null) return;
        onSelect(reservation);
      }}
      className={`group absolute top-1.5 bottom-1.5 rounded-md border border-l-4 pl-2 pr-3 py-1 text-xs shadow-xs transition-all cursor-grab active:cursor-grabbing flex items-center justify-between overflow-hidden select-none touch-none ${barStyle
        } ${resizingWidth !== null ? 'ring-2 ring-primary shadow-md' : 'hover:shadow-sm'}`}
    >
      <div className="flex items-center gap-1.5 truncate">
        <GripVertical className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        <span className="font-semibold truncate">{reservation.customerName}</span>

        {/* ② 既存の <span className="flex items-center text-[11px] opacity-80 shrink-0"> の部分を以下に置き換え */}
        <span
          className={`flex items-center text-[11px] shrink-0 ${reservation.partySize > tableCapacity
            ? 'text-red-600 font-bold bg-red-500/15 px-1 rounded'
            : 'opacity-80'
            }`}
        >
          <Users className="w-3 h-3 mr-0.5" />
          {reservation.partySize}
        </span>
      </div>

      <div className="flex items-center gap-1 shrink-0 ml-1">
        {/* リサイズ中だけ現在の分数（例: 150分）をバッジ表示 */}
        {resizingWidth !== null ? (
          <span className="text-[10px] font-bold bg-primary text-primary-foreground px-1 rounded">
            {previewDuration}分
          </span>
        ) : (
          <>
            {reservation.hasBirthday && <Cake className="w-3.5 h-3.5 text-pink-600" />}
            {reservation.hasAllergy && <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
          </>
        )}
      </div>

      {/* 右端リサイズハンドル（ホバー時・操作時に縦線が表示される） */}
      <div
        onPointerDown={handleResizePointerDown}
        onClick={(e) => e.stopPropagation()}
        title="ドラッグして滞在時間を変更"
        className="absolute right-0 top-0 bottom-0 w-2.5 cursor-ew-resize flex items-center justify-center hover:bg-black/10 active:bg-primary/30 transition-colors"
      >
        <div className="w-0.5 h-4 bg-current opacity-30 group-hover:opacity-70 rounded-full" />
      </div>
    </div>
  );
}

// --- テーブル行（ドロップ先） ---
function DroppableTableRow({
  table,
  reservations,
  nowMinutes,
  onSelectReservation,
  onClickEmptySlot,
  onResizeReservation,
}: {
  table: Table;
  reservations: Reservation[];
  nowMinutes: number | null;
  onSelectReservation: (res: Reservation) => void;
  onClickEmptySlot: (tableId: string, startMinutes: number) => void;
  onResizeReservation: (id: string, newDurationMinutes: number) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `table-${table.id}`,
    data: { type: 'table-row', tableId: table.id },
  });

  return (
    <div
      ref={setNodeRef}
      className={`flex border-b border-border transition-colors ${isOver ? 'bg-primary/10' : 'bg-background'
        }`}
    >
      {/* 左固定列：スマホは w-20 (80px)、PCは w-32 (128px) */}
      <div className="w-20 md:w-32 shrink-0 border-r border-border p-1.5 md:p-2.5 flex flex-col justify-center bg-muted/95 backdrop-blur-xs sticky left-0 z-20">
        <span className="font-medium text-xs md:text-sm truncate">{table.name}</span>
        <span className="text-[10px] md:text-xs text-muted-foreground">定員 {table.capacity}名</span>
      </div>

      {/* 右タイムライングリッドエリア */}
      <div
        data-timeline-grid="true"
        className="relative h-14"
        style={{ width: `${TOTAL_SLOTS * SLOT_WIDTH_PX}px` }}
      >
        <div
          className="grid h-full"
          style={{ gridTemplateColumns: `repeat(${TOTAL_SLOTS}, ${SLOT_WIDTH_PX}px)` }}
        >
          {Array.from({ length: TOTAL_SLOTS }).map((_, idx) => (
            <div
              key={idx}
              onClick={() => onClickEmptySlot(table.id, idx * SLOT_MINUTES)}
              className={`h-full border-r cursor-pointer hover:bg-muted/50 ${(idx + 1) % 4 === 0 ? 'border-border' : 'border-border/40 border-dashed'
                }`}
            />
          ))}
        </div>

        {reservations.map((res) => (
          <DraggableReservationBar
            key={res.id}
            reservation={res}
            nowMinutes={nowMinutes}
            tableCapacity={table.capacity} // ← ③ この1行を追加
            onSelect={onSelectReservation}
            onResize={onResizeReservation}
          />
        ))}
      </div>
    </div>
  );
}

// --- メインコンポーネント ---
export function ReservationTimeline({
  tables,
  reservations,
  currentDate,
  onSelectReservation,
  onClickEmptySlot,
  onResizeReservation,
}: {
  tables: Table[];
  reservations: Reservation[];
  currentDate: string;
  onSelectReservation: (res: Reservation) => void;
  onClickEmptySlot: (tableId: string, startMinutes: number) => void;
  onResizeReservation: (id: string, newDurationMinutes: number) => void;
}) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [nowMinutes, setNowMinutes] = useState<number | null>(null);
  const hasAutoScrolled = useRef(false);

  // 1. 現在時刻の計算（8:00〜翌8:00対応）＆1分ごとに更新
  useEffect(() => {
    const updateNow = () => {
      const now = new Date();
      const rawHour = now.getHours();
      const min = now.getMinutes();

      // 営業日としての「今日」の YYYY-MM-DD を算出（0時〜7時台は前日営業扱い）
      const businessDate = new Date(now);
      if (rawHour < START_HOUR) {
        businessDate.setDate(businessDate.getDate() - 1);
      }
      const y = businessDate.getFullYear();
      const m = String(businessDate.getMonth() + 1).padStart(2, '0');
      const d = String(businessDate.getDate()).padStart(2, '0');
      const businessDateStr = `${y}-${m}-${d}`;

      // 表示中の日付と一致しない場合は赤い線を非表示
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

  // 2. 初回表示時に現在時刻の少し左へ自動スクロール
  useEffect(() => {
    if (nowMinutes === null || hasAutoScrolled.current || !scrollContainerRef.current) return;

    const nowLeftPx = (nowMinutes / SLOT_MINUTES) * SLOT_WIDTH_PX;
    // 現在時刻の2時間分（8スロット分）左に余白を持たせてスクロール
    const targetScrollLeft = Math.max(0, nowLeftPx - SLOT_WIDTH_PX * 8);

    scrollContainerRef.current.scrollTo({
      left: targetScrollLeft,
      behavior: 'smooth',
    });
    hasAutoScrolled.current = true;
  }, [nowMinutes]);

  const nowLineLeftPx =
    nowMinutes !== null ? (nowMinutes / SLOT_MINUTES) * SLOT_WIDTH_PX : null;

  return (
    <div className="border border-border rounded-lg overflow-hidden bg-background shadow-sm">
      {/* スクロールコンテナに CSS変数で左列幅を定義（スマホ80px / PC128px） */}
      <div
        ref={scrollContainerRef}
        className="overflow-x-auto [--col-w:80px] md:[--col-w:128px]"
      >
        <div className="inline-block min-w-full relative">
          {/* 時間軸ヘッダー */}
          <div className="flex border-b border-border bg-muted/50 sticky top-0 z-30">
            <div className="w-20 md:w-32 shrink-0 border-r border-border p-1.5 md:p-2 text-[11px] md:text-xs font-semibold text-muted-foreground sticky left-0 bg-muted/95 z-40 truncate">
              テーブル / 時間
            </div>
            <div
              className="grid relative"
              style={{ gridTemplateColumns: `repeat(${TOTAL_SLOTS}, ${SLOT_WIDTH_PX}px)` }}
            >
              {Array.from({ length: TOTAL_SLOTS }).map((_, idx) => {
                const isHour = idx % 4 === 0;
                const hour = START_HOUR + Math.floor(idx / 4);
                return (
                  <div
                    key={idx}
                    className={`h-8 flex items-center text-xs text-muted-foreground border-r whitespace-nowrap ${isHour ? 'border-border font-semibold text-foreground pl-1' : 'border-transparent'
                      }`}
                  >
                    {isHour ? formatHourLabel(hour) : ''}
                  </div>
                );
              })}
            </div>
          </div>

          {/* テーブル行のリスト（相対配置の親としてラップ） */}
          <div className="relative">
            {tables.map((table) => (
              <DroppableTableRow
                key={table.id}
                table={table}
                reservations={reservations.filter((r) => r.tableId === table.id)}
                nowMinutes={nowMinutes}
                onSelectReservation={onSelectReservation}
                onClickEmptySlot={onClickEmptySlot}
                onResizeReservation={onResizeReservation}
              />
            ))}

            {/* 現在時刻の赤い縦線 */}
            {nowLineLeftPx !== null && (
              <div
                style={{ left: `calc(var(--col-w) + ${nowLineLeftPx}px)` }}
                className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-25 pointer-events-none"
              >
                <div className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-[4px] -mt-1 shadow-sm" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
