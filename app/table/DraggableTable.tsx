"use client";

import React from "react";
import { useDraggable } from "@dnd-kit/core";

export type TableStatus = "available" | "occupied" | "cleaning";
export type TableShape = "counter" | "table2" | "table4";

export interface TableItem {
  id: string;
  name: string;
  capacity: number;
  shape: TableShape;
  isVertical: boolean;
  x: number;
  y: number;
  status: TableStatus;
  seatedAt: number | null;
  limitMinutes: number;
  // ↓ 以下の3行を追加
  guests?: number;
  staff?: string;
  memo?: string;
}

// DraggableTable.tsx の Props 型定義
interface DraggableTableProps {
  table: TableItem;
  isEditMode: boolean;
  now: number | null; // ← null を許容する
  onClick: () => void;
  onRotate: () => void;
  onDelete: () => void;
}

export function DraggableTable({
  table,
  isEditMode,
  now,
  onClick,
  onRotate,
  onDelete,
}: DraggableTableProps) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: table.id,
    disabled: !isEditMode,
  });

  const style: React.CSSProperties = {
    position: "absolute",
    left: `${table.x}px`,
    top: `${table.y}px`,
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    // 編集モード中はテーブル上の指操作をドラッグ専用にし、営業モード中は画面スクロールを許可する
    touchAction: isEditMode ? "none" : "pan-x pan-y",
  };

  // 形状と回転状態に応じたサイズ決定
  const getSizeClass = () => {
    if (table.shape === "counter") return "w-20 h-20";
    if (table.shape === "table2") return table.isVertical ? "w-24 h-32" : "w-32 h-24";
    return table.isVertical ? "w-28 h-44" : "w-44 h-28";
  };

  // 滞在時間の計算
  // 滞在時間の計算（now が null でない時だけ計算する）
  const elapsedSeconds =
    table.status === "occupied" && table.seatedAt && now !== null
      ? Math.floor((now - table.seatedAt) / 1000)
      : 0;
  const remainingSeconds = table.limitMinutes * 60 - elapsedSeconds;
  const isOvertime = table.status === "occupied" && remainingSeconds <= 0;
  const isWarning = table.status === "occupied" && remainingSeconds > 0 && remainingSeconds <= 15;

  // 背景色とステータスの決定
  let bgColor = "bg-emerald-500 text-white";
  let statusText = "空席";

  if (table.status === "cleaning") {
    bgColor = "bg-amber-400 text-gray-900";
    statusText = "片付け待ち";
  } else if (table.status === "occupied") {
    if (isOvertime) {
      bgColor = "bg-red-600 text-white animate-pulse";
      statusText = "時間超過！";
    } else if (isWarning) {
      bgColor = "bg-orange-500 text-white";
      statusText = "まもなく終了";
    } else {
      bgColor = "bg-sky-600 text-white";
      statusText = "食事中";
    }
  }

  const formatTime = (sec: number) => {
    const absSec = Math.abs(sec);
    const m = Math.floor(absSec / 60);
    const s = absSec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={onClick}
      className={`${getSizeClass()} rounded-lg shadow-md p-2 flex flex-col justify-between select-none transition-all ${bgColor} ${
        isEditMode ? "cursor-grab active:cursor-grabbing ring-2 ring-blue-500 ring-offset-2" : "cursor-pointer"
      }`}
    >
      {/* 上部：テーブル名と定員（または編集ボタン） */}
      <div className="flex justify-between items-center font-bold">
        <span className="text-sm truncate">{table.name}</span>

        {isEditMode ? (
          <div className="flex gap-1" onPointerDown={(e) => e.stopPropagation()}>
            {table.shape !== "counter" && (
              <button
                onClick={onRotate}
                title="90度回転"
                className="w-6 h-6 bg-white/90 text-gray-800 rounded hover:bg-white flex items-center justify-center text-xs shadow"
              >
                ↻
              </button>
            )}
            <button
              onClick={onDelete}
              title="削除"
              className="w-6 h-6 bg-red-500 text-white rounded hover:bg-red-600 flex items-center justify-center text-xs shadow"
            >
              ×
            </button>
          </div>
        ) : (
          <span className="text-xs bg-black/20 px-1.5 py-0.5 rounded">{table.capacity}名</span>
        )}
      </div>

      {/* 中央：ステータスと人数・担当者 */}
      <div className="text-center my-auto">
        <div className="font-bold text-sm">{statusText}</div>
        {table.status === "occupied" && (
          <div className="text-[11px] opacity-90 mt-0.5 flex items-center justify-center gap-1">
            <span>{table.guests ?? table.capacity}名</span>
            {table.staff && <span>/ {table.staff}</span>}
            {table.memo && <span title={table.memo}>📝</span>}
          </div>
        )}
      </div>

      {/* 下部：タイマー */}
      <div className="text-xs text-center h-4">
        {table.status === "occupied" && (
          <span>
            {isOvertime
              ? `超過 +${formatTime(remainingSeconds)}`
              : `残り ${formatTime(remainingSeconds)}`}
          </span>
        )}
      </div>
    </div>
  );
}
