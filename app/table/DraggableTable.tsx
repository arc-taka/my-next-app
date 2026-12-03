'use client'

import React from 'react'
import { useDraggable } from '@dnd-kit/core'
import { Badge } from '@/components/ui/badge'
import { RotateCw, Trash2, StickyNote, Users, Clock } from 'lucide-react'

export type TableStatus = 'available' | 'occupied' | 'cleaning'
export type TableShape = 'counter' | 'table2' | 'table4'

export interface TableItem {
  id: string
  name: string
  capacity: number
  shape: TableShape
  isVertical: boolean
  x: number
  y: number
  status: TableStatus
  seatedAt: number | null
  limitMinutes: number
  guests?: number
  staff?: string
  memo?: string
}

interface DraggableTableProps {
  table: TableItem
  isEditMode: boolean
  now: number | null
  onClick: () => void
  onRotate: () => void
  onDelete: () => void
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
  })

  const style: React.CSSProperties = {
    position: 'absolute',
    left: `${table.x}px`,
    top: `${table.y}px`,
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    touchAction: isEditMode ? 'none' : 'pan-x pan-y',
  }

  const getSizeClass = () => {
    if (table.shape === 'counter') return 'size-24'
    if (table.shape === 'table2') return table.isVertical ? 'w-28 h-36' : 'w-36 h-28'
    return table.isVertical ? 'w-32 h-48' : 'w-48 h-32'
  }

  const elapsedSeconds =
    table.status === 'occupied' && table.seatedAt && now !== null
      ? Math.floor((now - table.seatedAt) / 1000)
      : 0
  const remainingSeconds = table.limitMinutes * 60 - elapsedSeconds
  const isOvertime = table.status === 'occupied' && remainingSeconds <= 0
  const isWarning = table.status === 'occupied' && remainingSeconds > 0 && remainingSeconds <= 15

  let cardStyle = 'bg-card border-border border-l-4 border-l-emerald-500 text-card-foreground'
  let badgeStyle = 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20'
  let statusText = '空席'

  if (table.status === 'cleaning') {
    cardStyle = 'bg-amber-50/70 border-amber-300 border-l-4 border-l-amber-500 text-amber-950'
    badgeStyle = 'bg-amber-500/15 text-amber-800 border-amber-500/30'
    statusText = '片付け待ち'
  } else if (table.status === 'occupied') {
    if (isOvertime) {
      cardStyle = 'bg-red-50 border-red-400 border-l-4 border-l-red-600 text-red-950 animate-pulse'
      badgeStyle = 'bg-red-600 text-white border-red-600'
      statusText = '時間超過'
    } else if (isWarning) {
      cardStyle = 'bg-orange-50 border-orange-300 border-l-4 border-l-orange-500 text-orange-950'
      badgeStyle = 'bg-orange-500/15 text-orange-800 border-orange-500/30'
      statusText = 'まもなく終了'
    } else {
      cardStyle = 'bg-sky-50/60 border-sky-200 border-l-4 border-l-sky-600 text-foreground'
      badgeStyle = 'bg-sky-500/15 text-sky-800 border-sky-500/20'
      statusText = '食事中'
    }
  }

  const formatTime = (sec: number) => {
    const absSec = Math.abs(sec)
    const m = Math.floor(absSec / 60)
    const s = absSec % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={onClick}
      className={`${getSizeClass()} rounded-lg border shadow-xs p-2.5 flex flex-col justify-between select-none transition-all ${cardStyle} ${
        isEditMode
          ? 'cursor-grab active:cursor-grabbing ring-2 ring-primary ring-offset-2'
          : 'cursor-pointer hover:shadow-md'
      }`}
    >
      {/* 上部：テーブル名と定員（または編集アイコンボタン） */}
      <div className="flex justify-between items-center gap-1">
        <span className="font-semibold text-sm tracking-tight truncate">{table.name}</span>

        {isEditMode ? (
          <div className="flex gap-1" onPointerDown={(e) => e.stopPropagation()}>
            {table.shape !== 'counter' && (
              <button
                type="button"
                onClick={onRotate}
                title="90度回転"
                className="size-6 rounded-md border border-border bg-background text-foreground hover:bg-muted flex items-center justify-center shadow-xs transition-colors"
              >
                <RotateCw className="size-3" />
              </button>
            )}
            <button
              type="button"
              onClick={onDelete}
              title="削除"
              className="size-6 rounded-md bg-destructive text-destructive-foreground hover:bg-destructive/90 flex items-center justify-center shadow-xs transition-colors"
            >
              <Trash2 className="size-3" />
            </button>
          </div>
        ) : (
          <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-muted-foreground bg-muted px-1.5 py-0.5 rounded-md">
            <Users className="size-2.5" />
            {table.capacity}
          </span>
        )}
      </div>

      {/* 中央：ステータスバッジと来店情報 */}
      <div className="flex flex-col items-center justify-center my-auto gap-1">
        <Badge variant="outline" className={`text-[11px] font-semibold px-2 py-0.5 ${badgeStyle}`}>
          {statusText}
        </Badge>

        {table.status === 'occupied' && (
          <div className="text-[11px] text-muted-foreground flex items-center gap-1 font-medium">
            <span>{table.guests ?? table.capacity}名</span>
            {table.staff && <span>・{table.staff}</span>}
            {table.memo && (
              <span title={table.memo} className="text-amber-600">
                <StickyNote className="size-3" />
              </span>
            )}
          </div>
        )}
      </div>

      {/* 下部：残り時間タイマー */}
      <div className="h-4 flex items-center justify-center">
        {table.status === 'occupied' && (
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold ${
              isOvertime
                ? 'text-destructive'
                : isWarning
                ? 'text-orange-600'
                : 'text-muted-foreground'
            }`}
          >
            <Clock className="size-3" />
            {isOvertime ? `超過 +${formatTime(remainingSeconds)}` : `残り ${formatTime(remainingSeconds)}`}
          </span>
        )}
      </div>
    </div>
  )
}
