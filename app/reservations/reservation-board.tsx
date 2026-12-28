'use client';

// 変更後（useEffect を追加）
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation'; // ← ここに追加
import { createClient } from '@/lib/supabase/client'
import {
  mapRowToReservation,
  ReservationRow,
  isoToBusinessMinutes, // ← 追加
} from '@/utils/reservationMapper';
import {
  DndContext,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
} from '@dnd-kit/core';
import {
  Calendar as CalendarIcon,
  ChevronLeft,  // ← 追加
  ChevronRight, // ← 追加
  Plus,
  Users,
  LayoutGrid,
  GanttChartSquare,
  List,
  QrCode,
  CheckCircle2,
  Phone,
  FileText,
  Cake,
  AlertTriangle,
  GripVertical,
  Pencil,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ReservationTimeline } from '@/components/ReservationTimeline';
import {
  Table,
  Reservation,
  START_HOUR,
  SLOT_MINUTES,
  SLOT_WIDTH_PX,
} from '@/types/reservation';
// page.tsx の上部 import に追加
import { toast } from 'sonner';
import { validateReservationPlacement } from '@/utils/reservationValidation';
import { TOTAL_SLOTS } from '@/types/reservation';
// page.tsx の import に追加
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  timeStringToMinutes,
  minutesToTimeString,
  formatBusinessTime,
  getTodayBusinessDate,
} from '@/utils/timeHelper';
import { ReservationListView } from '@/components/ReservationListView';
import { OrderSessionPanel } from '@/app/table/OrderSessionPanel';
import { DraggableTable, TableItem } from '@/app/table/DraggableTable';
import { TableActionModal, HallStaff } from '@/app/table/TableActionModal';

function formatTime(startMinutes: number) {
  return formatBusinessTime(startMinutes);
}

// --- 未配席カード（ドラッグ可能） ---
function DraggableUnassignedCard({
  reservation,
  onSelect,
}: {
  reservation: Reservation;
  onSelect: (res: Reservation) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: reservation.id,
    data: { type: 'unassigned-card', reservation },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => onSelect(reservation)}
      className={`p-2.5 rounded-lg border border-amber-300 border-l-4 border-l-amber-500 bg-amber-50 text-amber-950 shadow-xs hover:bg-amber-100/70 hover:shadow-sm cursor-grab active:cursor-grabbing transition-all space-y-1.5 select-none touch-none ${isDragging ? 'opacity-40 ring-2 ring-primary' : ''}`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <GripVertical className="w-4 h-4 text-muted-foreground -ml-1" />
          <Badge variant="outline" className="text-[11px] font-semibold bg-amber-500/15 text-amber-800 border-amber-500/30">
            {formatBusinessTime(reservation.startMinutes)}〜
          </Badge>
        </div>
        <span className="text-xs font-medium flex items-center gap-1">
          <Users className="w-3 h-3" /> {reservation.partySize}名
        </span>
      </div>
      <div className="font-semibold text-sm flex items-center justify-between gap-1">
        <span className="truncate">{reservation.customerName}</span>
        {/* ★ 誕生日とアレルギーの両方のアイコンを表示するように修正 */}
        <div className="flex items-center gap-1 shrink-0">
          {reservation.hasBirthday && <Cake className="w-3.5 h-3.5 text-pink-600" />}
          {reservation.hasAllergy && (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
          )}
        </div>
      </div>
      {reservation.note && (
        <p className="text-[11px] text-muted-foreground line-clamp-1">{reservation.note}</p>
      )}
    </div>
  );
}

// --- 未配席エリア（ドロップ先：席を解除したい時用） ---
function UnassignedSidebar({
  reservations,
  onSelectReservation,
}: {
  reservations: Reservation[];
  onSelectReservation: (res: Reservation) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: 'unassigned-zone',
    data: { type: 'unassigned-zone' },
  });

  return (
    <aside
      ref={setNodeRef}
      // ① スマホでは w-full と下線(border-b)、PC(md以上)では w-64 と右線(md:border-r) に切り替え
      className={`w-full md:w-64 border-b md:border-b-0 md:border-r border-border flex flex-col shrink-0 transition-colors ${isOver ? 'bg-amber-500/10' : 'bg-muted/30'
        }`}
    >
      <div className="p-3 border-b border-border flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">
          未配席の予約 ({reservations.length})
        </span>
      </div>

      {/* ② スマホ時は縦に長くなりすぎないよう max-h-48 で制限（または横並びにする場合は flex-row overflow-x-auto） */}
      <div className="p-2.5 flex flex-row md:flex-col gap-2 overflow-x-auto md:overflow-x-visible md:overflow-y-auto flex-1">
        {reservations.length === 0 ? (
          // ③ 0件のときはスマホで場所を取りすぎないよう py-3 に短縮
          <p className="w-full text-xs text-muted-foreground text-center py-3 md:py-8">
            未配席の予約はありません
            <span className="hidden md:inline">
              <br />
              <span className="text-[10px]">（ここにドロップで席を解除）</span>
            </span>
          </p>
        ) : (
          reservations.map((res) => (
            // ④ スマホで横並びになった際にカードが潰れないよう min-w-[200px] md:min-w-0 を付与
            <div key={res.id} className="min-w-[200px] md:min-w-0 shrink-0">
              <DraggableUnassignedCard
                reservation={res}
                onSelect={onSelectReservation}
              />
            </div>
          ))
        )}
      </div>
    </aside>
  );
}

interface ReservationBoardProps {
  initialTables: Table[];
  initialReservations: Reservation[];
  initialDate: string;
  hallStaffList: HallStaff[]; // ← 追加
  currentUserName: string;   // ← 追加
  isAdmin: boolean;
}

export function ReservationBoard({
  initialTables,
  initialReservations,
  initialDate,
  hallStaffList,   // ← 追加
  currentUserName, // ← 追加
  isAdmin,
}: ReservationBoardProps) {
  const router = useRouter();
  const supabase = createClient();

  const [view, setView] = useState<'timeline' | 'floormap' | 'list'>('timeline');
  const [tables] = useState<Table[]>(initialTables);
  const [reservations, setReservations] = useState<Reservation[]>(initialReservations);
  const [currentDate, setCurrentDate] = useState<string>(initialDate);
  const [activeDragRes, setActiveDragRes] = useState<Reservation | null>(null);
  const [selectedRes, setSelectedRes] = useState<Reservation | null>(null);
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [activeResSession, setActiveResSession] = useState<{
    id: string;
    session_token: string;
  } | null>(null);

  // 着席中の予約を選択したとき、紐づく active な table_sessions を取得する
  useEffect(() => {
    if (!selectedRes || selectedRes.status !== 'seated') {
      setActiveResSession(null);
      return;
    }

    const fetchSession = async () => {
      const { data } = await supabase
        .from('table_sessions')
        .select('id, session_token')
        .eq('reservation_id', selectedRes.id)
        .eq('status', 'active')
        .maybeSingle();

      setActiveResSession(data ?? null);
    };

    fetchSession();
  }, [selectedRes]);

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
      const businessDateStr = getTodayBusinessDate();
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
  // 実効開始分数（seated / paid なら actualStartMinutes を優先）
  const selectedEffectiveStart =
    selectedRes &&
      (selectedRes.status === 'seated' || selectedRes.status === 'paid') &&
      selectedRes.actualStartMinutes !== undefined
      ? selectedRes.actualStartMinutes
      : selectedRes?.startMinutes ?? 0;
  // 選択中の予約（selectedRes）の時間超過・まもなく終了判定
  // 終了予定・残り時間も実来店時間ベースで計算
  const selectedEndMinutes = selectedEffectiveStart + (selectedRes?.durationMinutes ?? 0);
  const selectedRemainingMinutes =
    selectedRes && nowMinutes !== null ? selectedEndMinutes - nowMinutes : null;
  const isSelectedSeated = selectedRes?.status === 'seated';
  const isSelectedOvertime =
    isSelectedSeated && selectedRemainingMinutes !== null && selectedRemainingMinutes <= 0;
  const isSelectedWarning =
    isSelectedSeated &&
    selectedRemainingMinutes !== null &&
    selectedRemainingMinutes > 0 &&
    selectedRemainingMinutes <= 15;

  useEffect(() => {
    setReservations(initialReservations)
  }, [initialReservations])

  useEffect(() => {
    if (!currentDate) return

    const fetchReservations = async () => {
      const { data, error } = await supabase
        .from('reservations')
        .select('*, table_sessions(started_at, status)') // ← リレーション追加
        .eq('reservation_date', currentDate)

      if (error) {
        toast.error(`予約の取得に失敗しました: ${error.message}`)
        return
      }
      if (data) {
        setReservations(data.map(mapRowToReservation))
      }
    }

    if (currentDate !== initialDate) {
      fetchReservations()
    }

    const channel = supabase
      .channel(`reservations-${currentDate}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'reservations',
          filter: `reservation_date=eq.${currentDate}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newRes = mapRowToReservation(payload.new as ReservationRow)
            setReservations((prev) =>
              prev.some((r) => r.id === newRes.id) ? prev : [...prev, newRes]
            )
          } else if (payload.eventType === 'UPDATE') {
            const updated = mapRowToReservation(payload.new as ReservationRow)
            setReservations((prev) =>
              prev.map((r) => {
                if (r.id !== updated.id) return r
                // ★ 修正：payload.new には table_sessions が含まれないため、
                // 既存の actualStartMinutes を保持して上書き消去を防ぐ
                return {
                  ...updated,
                  actualStartMinutes:
                    updated.status === 'seated' || updated.status === 'paid'
                      ? (updated.actualStartMinutes ?? r.actualStartMinutes)
                      : undefined,
                }
              })
            )
            // 別画面（/table等）で着席された場合に備えて started_at を補完
            if (updated.status === 'seated' || updated.status === 'paid') {
              supabase
                .from('table_sessions')
                .select('started_at')
                .eq('reservation_id', updated.id)
                .order('started_at', { ascending: false })
                .limit(1)
                .maybeSingle()
                .then(({ data: session }) => {
                  if (session?.started_at) {
                    const actualStart = isoToBusinessMinutes(session.started_at)
                    setReservations((prev) =>
                      prev.map((r) =>
                        r.id === updated.id
                          ? { ...r, actualStartMinutes: actualStart }
                          : r
                      )
                    )
                  }
                })
            }
          } else if (payload.eventType === 'DELETE') {
            setReservations((prev) => prev.filter((r) => r.id !== payload.old.id))
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [currentDate, initialDate])


  const [floorTables, setFloorTables] = useState<TableItem[]>([]);
  const [floorNow, setFloorNow] = useState<number | null>(null);
  const [selectedFloorTableId, setSelectedFloorTableId] = useState<string | null>(null);

  useEffect(() => {
    setFloorNow(Date.now());
    const timer = setInterval(() => setFloorNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const fetchFloorData = async () => {
      const [{ data: tRows }, { data: sRows }] = await Promise.all([
        supabase
          .from('restaurant_tables')
          .select('*')
          .order('created_at', { ascending: true }),
        supabase
          .from('table_sessions')
          .select('id, table_id, session_token, guest_count, started_at, limit_minutes, staff, memo, reservation_id')
          .eq('status', 'active'),
      ]);

      if (!tRows) return;

      const sessionMap: Record<string, any> = {};
      (sRows ?? []).forEach((s) => {
        sessionMap[s.table_id] = s;
      });

      const merged: TableItem[] = tRows.map((row) => {
        const session = sessionMap[row.id];
        const isOccupiedWithSession = row.status === 'occupied' && session;
        return {
          id: row.id,
          name: row.name,
          capacity: row.capacity,
          shape: row.shape,
          isVertical: row.is_vertical,
          x: row.x,
          y: row.y,
          status: row.status,
          seatedAt: isOccupiedWithSession ? new Date(session.started_at).getTime() : null,
          limitMinutes: isOccupiedWithSession
            ? (session.limit_minutes ?? row.limit_minutes)
            : row.limit_minutes,
          guests: isOccupiedWithSession ? session.guest_count : undefined,
          staff: isOccupiedWithSession ? (session.staff ?? undefined) : undefined,
          memo: isOccupiedWithSession ? (session.memo ?? undefined) : undefined,
        };
      });

      setFloorTables(merged);
    };

    fetchFloorData();

    const channel = supabase
      .channel('reservations-floormap-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'restaurant_tables' },
        () => fetchFloorData()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'table_sessions' },
        () => fetchFloorData()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);




  const updateDate = (nextDate: string) => {
    setCurrentDate(nextDate)
    router.replace(`/reservations?date=${nextDate}`, { scroll: false })
  }

  const changeDate = (diffDays: number) => {
    const [y, m, d] = currentDate.split('-').map(Number)
    const date = new Date(y, m - 1, d + diffDays)
    const nextY = date.getFullYear()
    const nextM = String(date.getMonth() + 1).padStart(2, '0')
    const nextD = String(date.getDate()).padStart(2, '0')
    updateDate(`${nextY}-${nextM}-${nextD}`)
  }

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  // ドラッグ開始時：DragOverlayに表示する予約データをセット
  const handleDragStart = (event: DragStartEvent) => {
    const res = event.active.data.current?.reservation as Reservation | undefined;
    if (res) setActiveDragRes(res);
  };

  // ドロップ完了時：座標とドロップ先から新しいテーブル・時間を計算
  const maxTimelineMinutes = TOTAL_SLOTS * SLOT_MINUTES;

  // ドロップ完了時の処理（バリデーション付き）
  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveDragRes(null);
    const { active, over, delta } = event;
    if (!over) return;

    const draggedRes = active.data.current?.reservation as Reservation;
    const sourceType = active.data.current?.type;
    const targetType = over.data.current?.type;

    // パターンA：未配席エリアへ戻された場合
    if (targetType === 'unassigned-zone') {
      // ▼▼▼ ここに挿入 ▼▼▼
      if (draggedRes.status === 'seated') {
        toast.error('着席中の予約は未配席に戻せません');
        return;
      }
      if (draggedRes.status === 'paid') {
        toast.error('会計済の予約は未配席に戻せません');
        return;
      }
      // ▲▲▲ ここまで ▲▲▲
      const prevReservations = [...reservations];
      // 先に画面を更新（楽観的UI更新）
      setReservations((prev) =>
        prev.map((r) => (r.id === draggedRes.id ? { ...r, tableId: null } : r))
      );

      // Supabase に保存
      const { error } = await supabase
        .from('reservations')
        .update({ table_id: null })
        .eq('id', draggedRes.id);

      if (error) {
        toast.error('未配席への変更に失敗しました');
        setReservations(prevReservations);
      } else {
        toast.info(`${draggedRes.customerName} を未配席に戻しました`);
      }
      return;
    }

    // パターンB：タイムラインのテーブル行へドロップされた場合
    if (targetType === 'table-row') {
      const newTableId = over.data.current?.tableId as string;
      // ▼▼▼ ここに挿入 ▼▼▼
      if (draggedRes.status === 'seated') {
        const alreadySeated = occupiableReservations.find(
          (r) =>
            r.id !== draggedRes.id &&
            r.tableId === newTableId &&
            r.status === 'seated'
        );
        if (alreadySeated) {
          toast.error(
            `移動先のテーブルにはすでに「${alreadySeated.customerName}」様が着席中のため移動できません`
          );
          return;
        }

        // ★ 追加：フロアマップ側のテーブル状態（片付け待ち等）もチェック
        const targetFloorTable = floorTables.find((t) => t.id === newTableId);
        if (targetFloorTable && targetFloorTable.status !== 'available') {
          const statusLabel =
            targetFloorTable.status === 'cleaning' ? '片付け待ち' : '食事中';
          toast.error(
            `${targetFloorTable.name} は現在「${statusLabel}」のため席移動できません`
          );
          return;
        }
      }
      // ▲▲▲ ここまで ▲▲▲
      let nextStart = draggedRes.startMinutes;

      if (sourceType === 'timeline-bar') {
        const deltaSlots = Math.round(delta.x / SLOT_WIDTH_PX);
        nextStart = draggedRes.startMinutes + deltaSlots * SLOT_MINUTES;
      } else if (sourceType === 'unassigned-card') {
        const gridEl = document.querySelector('[data-timeline-grid="true"]');
        const translatedRect = active.rect.current.translated;
        if (gridEl && translatedRect) {
          const gridRect = gridEl.getBoundingClientRect();
          const relativeX = translatedRect.left - gridRect.left;
          const snappedSlots = Math.round(relativeX / SLOT_WIDTH_PX);
          nextStart = snappedSlots * SLOT_MINUTES;
        }
      }

      // バリデーション実行
      const check = validateReservationPlacement({
        targetReservationId: draggedRes.id,
        targetTableId: newTableId,
        newStartMinutes: nextStart,
        newDurationMinutes: draggedRes.durationMinutes,
        partySize: draggedRes.partySize,
        allReservations: occupiableReservations, // ← activeReservations から変更
        tables: tables,
        maxMinutes: maxTimelineMinutes,
      });

      if (!check.isValid) {
        toast.error(check.message);
        return;
      }

      if (check.isOverCapacity && check.message) {
        toast.warning(check.message);
      }

      const prevReservations = [...reservations];
      // 先に画面を更新
      setReservations((prev) =>
        prev.map((r) =>
          r.id === draggedRes.id ? { ...r, tableId: newTableId, startMinutes: nextStart } : r
        )
      );

      // Supabase に保存
      const { error } = await supabase
        .from('reservations')
        .update({
          table_id: newTableId,
          start_minutes: nextStart,
        })
        .eq('id', draggedRes.id);

      if (error) {
        toast.error('配置の保存に失敗しました');
        setReservations(prevReservations); // 失敗時は元の位置に戻す
      }

      // ▼▼▼ ここから追加：着席中の席移動だった場合、セッションと両テーブルの状態を移し替える ▼▼▼
      if (draggedRes.status === 'seated' && draggedRes.tableId !== newTableId) {
        await Promise.all([
          // 1. アクティブな注文セッションの table_id を新テーブルへ変更
          supabase
            .from('table_sessions')
            .update({ table_id: newTableId })
            .eq('reservation_id', draggedRes.id)
            .eq('status', 'active'),
          // 2. 元のテーブルを「空席(available)」に戻す
          draggedRes.tableId
            ? supabase
              .from('restaurant_tables')
              .update({ status: 'available' })
              .eq('id', draggedRes.tableId)
            : Promise.resolve(),
          // 3. 新しいテーブルを「食事中(occupied)」にする
          supabase
            .from('restaurant_tables')
            .update({ status: 'occupied' })
            .eq('id', newTableId),
        ]);

        const destTableName = tables.find((t) => t.id === newTableId)?.name ?? '';
        toast.success(`${draggedRes.customerName} 様を ${destTableName} へ席移動しました`);
      }
      // ▲▲▲ ここまで追加 ▲▲▲
    }
  };

  // リサイズ完了時の処理（バリデーション付き）
  const handleResizeReservation = async (id: string, newDurationMinutes: number) => {
    const targetRes = reservations.find((r) => r.id === id);
    if (!targetRes || !targetRes.tableId) return;

    const check = validateReservationPlacement({
      targetReservationId: id,
      targetTableId: targetRes.tableId,
      newStartMinutes: targetRes.startMinutes,
      newDurationMinutes,
      partySize: targetRes.partySize,
      allReservations: occupiableReservations, // ← activeReservations から変更
      tables: tables,
      maxMinutes: maxTimelineMinutes,
    });

    if (!check.isValid) {
      toast.error(check.message);
      return;
    }

    const prevReservations = [...reservations];
    // 先に画面を更新
    setReservations((prev) =>
      prev.map((r) =>
        r.id === id ? { ...r, durationMinutes: newDurationMinutes } : r
      )
    );

    // Supabase に保存
    const { error } = await supabase
      .from('reservations')
      .update({ duration_minutes: newDurationMinutes })
      .eq('id', id);

    if (error) {
      toast.error('滞在時間の保存に失敗しました');
      setReservations(prevReservations);
      return;
    }

    // ★ 追加：着席中（activeなセッションがある）場合は table_sessions 側も同期
    if (targetRes.status === 'seated') {
      await supabase
        .from('table_sessions')
        .update({ limit_minutes: newDurationMinutes })
        .eq('reservation_id', id)
        .eq('status', 'active');
    }
  };

  // キャンセル以外の有効な予約一覧（タイムライン・未配席・集計用）
  const activeReservations = reservations.filter((r) => r.status !== 'canceled');

  // 既存の集計・未配席も activeReservations から計算する
  const unassignedReservations = activeReservations.filter((r) => r.tableId === null);
  const totalGroups = activeReservations.length;
  const totalGuests = activeReservations.reduce((sum, r) => sum + r.partySize, 0);

  // --- ReservationsPage コンポーネント内 ---
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ログイン中のスタッフ名からデフォルト担当者を決定
  const defaultStaff =
    hallStaffList.find((m) => m.name === currentUserName)?.name ??
    hallStaffList[0]?.name ??
    'unassigned';

  // 新規予約フォームの入力 state
  const [newForm, setNewForm] = useState({
    time: '19:00',
    durationMinutes: 90, // 既存 restaurant_tables.limit_minutes に合わせたデフォルト90分
    partySize: 2,
    tableId: 'unassigned', // 'unassigned' の場合は null（未配席）として保存
    staff: defaultStaff, // ← 追加
    customerName: '',
    customerPhone: '',
    hasBirthday: false,
    hasAllergy: false,
    note: '',
  });

  // タイムラインの空き枠クリック時に、時間とテーブルをセットしてフォームを開く
  const handleOpenNewWithSlot = (tableId?: string, startMinutes?: number) => {
    setNewForm({
      time: startMinutes !== undefined ? minutesToTimeString(startMinutes) : '19:00',
      durationMinutes: 90,
      partySize: 2,
      tableId: tableId ?? 'unassigned',
      staff: defaultStaff, // ← 追加
      customerName: '',
      customerPhone: '',
      hasBirthday: false,
      hasAllergy: false,
      note: '',
    });
    setIsNewOpen(true);
  };

  // 新規予約の保存処理（バリデーション ＋ Supabase insert）
  const handleCreateReservation = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newForm.customerName.trim()) {
      toast.error('お客様名を入力してください');
      return;
    }

    const startMinutes = timeStringToMinutes(newForm.time);
    const targetTableId = newForm.tableId === 'unassigned' ? null : newForm.tableId;

    // テーブル指定ありの場合はダブルブッキング・営業時間チェックを実行
    if (targetTableId) {
      const check = validateReservationPlacement({
        targetReservationId: 'new-temp-id',
        targetTableId,
        newStartMinutes: startMinutes,
        newDurationMinutes: newForm.durationMinutes,
        partySize: newForm.partySize,
        allReservations: occupiableReservations, // ← activeReservations から変更
        tables: tables, // DBから取得した restaurant_tables 一覧
        maxMinutes: maxTimelineMinutes,
      });

      if (!check.isValid) {
        toast.error(check.message);
        return;
      }
      if (check.isOverCapacity && check.message) {
        toast.warning(check.message);
      }
    }

    setIsSubmitting(true);

    const targetStaff = newForm.staff === 'unassigned' ? null : newForm.staff;

    // Supabase に insert
    const { data, error } = await supabase
      .from('reservations')
      .insert({
        table_id: targetTableId,
        customer_name: newForm.customerName.trim(),
        customer_phone: newForm.customerPhone.trim() || null,
        party_size: newForm.partySize,
        reservation_date: currentDate, // 例: '2026-12-16'
        start_minutes: startMinutes,
        duration_minutes: newForm.durationMinutes,
        status: 'confirmed',
        staff: targetStaff, // ← 追加
        has_birthday: newForm.hasBirthday,
        has_allergy: newForm.hasAllergy,
        note: newForm.note.trim() || null,
      })
      .select()
      .single();

    setIsSubmitting(false);

    if (error) {
      toast.error('予約の登録に失敗しました');
      console.error(error);
      return;
    }

    // 即時画面反映（Realtime購読側の重複防止チェックと組み合わせて安全に追加）
    if (data) {
      const created = mapRowToReservation(data as ReservationRow);
      setReservations((prev) =>
        prev.some((r) => r.id === created.id) ? prev : [...prev, created]
      );
    }

    toast.success(`${newForm.customerName} 様の予約を登録しました`);
    setIsNewOpen(false);
  };

  // 編集モード状態と編集フォームの入力値
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    time: '19:00',
    durationMinutes: 90,
    partySize: 2,
    tableId: 'unassigned',
    staff: 'unassigned', // ← 追加
    customerName: '',
    customerPhone: '',
    hasBirthday: false,
    hasAllergy: false,
    note: '',
  });

  // 詳細Sheetを開くときに編集モードをリセットし、編集フォームに初期値を詰めるヘルパー
  const handleSelectReservation = (res: Reservation) => {
    const effectiveStart =
      (res.status === 'seated' || res.status === 'paid') &&
        res.actualStartMinutes !== undefined
        ? res.actualStartMinutes
        : res.startMinutes;

    setSelectedRes(res);
    setIsEditing(false);
    setEditForm({
      time: minutesToTimeString(effectiveStart), // ← 実来店時間を初期値にセット
      durationMinutes: res.durationMinutes,
      partySize: res.partySize,
      tableId: res.tableId ?? 'unassigned',
      staff: res.staff ?? 'unassigned',
      customerName: res.customerName,
      customerPhone: res.customerPhone ?? '',
      hasBirthday: res.hasBirthday ?? false,
      hasAllergy: res.hasAllergy ?? false,
      note: res.note ?? '',
    });
  };

  // 予約内容の更新保存処理
  const handleUpdateReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRes) return;

    if (!editForm.customerName.trim()) {
      toast.error('お客様名を入力してください');
      return;
    }

    const startMinutes = timeStringToMinutes(editForm.time);
    const targetTableId = editForm.tableId === 'unassigned' ? null : editForm.tableId;

    if (selectedRes.status === 'seated' && !targetTableId) {
      toast.error('着席中の予約は未配席に変更できません');
      return;
    }

    // テーブル指定ありの場合は重複・営業時間チェック
    if (targetTableId) {
      // ▼▼▼ ここに挿入 ▼▼▼
      if (selectedRes.status === 'seated') {
        const alreadySeated = occupiableReservations.find(
          (r) =>
            r.id !== selectedRes.id &&
            r.tableId === targetTableId &&
            r.status === 'seated'
        );
        if (alreadySeated) {
          toast.error(
            `選択したテーブルにはすでに「${alreadySeated.customerName}」様が着席中のため変更できません`
          );
          return;
        }

        // ★ 追加：片付け待ち等のチェック
        const targetFloorTable = floorTables.find((t) => t.id === targetTableId);
        if (targetFloorTable && targetFloorTable.status !== 'available') {
          const statusLabel =
            targetFloorTable.status === 'cleaning' ? '片付け待ち' : '食事中';
          toast.error(
            `${targetFloorTable.name} は現在「${statusLabel}」のため席移動できません`
          );
          return;
        }
      }
      // ▲▲▲ ここまで ▲▲▲
      const check = validateReservationPlacement({
        targetReservationId: selectedRes.id,
        targetTableId,
        newStartMinutes: startMinutes,
        newDurationMinutes: editForm.durationMinutes,
        partySize: editForm.partySize,
        allReservations: occupiableReservations, // ← activeReservations から変更
        tables: tables,
        maxMinutes: maxTimelineMinutes,
      });

      if (!check.isValid) {
        toast.error(check.message);
        return;
      }
      if (check.isOverCapacity && check.message) {
        toast.warning(check.message);
      }
    }

    setIsSubmitting(true);

    const targetStaff = editForm.staff === 'unassigned' ? null : editForm.staff;

    const { data, error } = await supabase
      .from('reservations')
      .update({
        table_id: targetTableId,
        customer_name: editForm.customerName.trim(),
        customer_phone: editForm.customerPhone.trim() || null,
        party_size: editForm.partySize,
        // seated / paid のときは元の予約時間を維持し、来店前(confirmed)のときだけ予約時間を更新
        start_minutes:
          selectedRes.status === 'seated' || selectedRes.status === 'paid'
            ? selectedRes.startMinutes
            : startMinutes,
        duration_minutes: editForm.durationMinutes,
        staff: targetStaff,
        has_birthday: editForm.hasBirthday,
        has_allergy: editForm.hasAllergy,
        note: editForm.note.trim() || null,
      })
      .eq('id', selectedRes.id)
      .select()
      .single();

    setIsSubmitting(false);

    if (error) {
      toast.error(`更新に失敗しました: ${error.message}`);
      return;
    }

    if (data) {
      const updated = mapRowToReservation(data as ReservationRow);
      setReservations((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );
      setSelectedRes(updated);

      // ★ 紐づく table_sessions（未終了セッション）が存在すれば staff も含めて同時更新
      // ▼▼▼ ここから置き換え ▼▼▼
      if (updated.status === 'seated' || updated.status === 'paid') {
        // 編集した来店時間(startMinutes)と営業日(currentDate)から JST の ISO 文字列を生成
        const [y, m, d] = currentDate.split('-').map(Number);
        const totalHours = START_HOUR + Math.floor(startMinutes / 60);
        const mins = startMinutes % 60;
        const dayOffset = Math.floor(totalHours / 24);
        const hour24 = totalHours % 24;
        const jstDate = new Date(Date.UTC(y, m - 1, d + dayOffset, hour24 - 9, mins));
        const updatedStartedAt = jstDate.toISOString();

        // table_sessions の時間・人数・席・担当者・メモを同時更新
        await supabase
          .from('table_sessions')
          .update({
            table_id: updated.tableId,
            guest_count: updated.partySize,
            limit_minutes: updated.durationMinutes,
            staff: updated.staff ?? null,
            memo: updated.note ?? null,
            started_at: updatedStartedAt,
          })
          .eq('reservation_id', updated.id);

        // 画面の state（actualStartMinutes）にも即座に反映
        const withActual = { ...updated, actualStartMinutes: startMinutes };
        setReservations((prev) =>
          prev.map((r) => (r.id === withActual.id ? withActual : r))
        );
        setSelectedRes(withActual);

        // ★ 追加：着席中で、かつテーブルが別の席に変更された場合は両テーブルの status も更新
        if (
          updated.status === 'seated' &&
          selectedRes.tableId !== updated.tableId &&
          updated.tableId
        ) {
          await Promise.all([
            selectedRes.tableId
              ? supabase
                .from('restaurant_tables')
                .update({ status: 'available' })
                .eq('id', selectedRes.tableId)
              : Promise.resolve(),
            supabase
              .from('restaurant_tables')
              .update({ status: 'occupied' })
              .eq('id', updated.tableId),
          ]);
        }
      }
      // ▲▲▲ ここまで置き換え ▲▲▲
    }

    setIsEditing(false);
    toast.success('予約内容を更新しました');
  };

  // 予約キャンセル処理（status を 'canceled' に更新）
  const handleCancelReservation = async () => {
    if (!selectedRes) return;

    setIsSubmitting(true);

    const { error } = await supabase
      .from('reservations')
      .update({ status: 'canceled', table_id: null })
      .eq('id', selectedRes.id);

    setIsSubmitting(false);

    if (error) {
      toast.error(`キャンセル処理に失敗しました: ${error.message}`);
      return;
    }

    // 画面のリストから除外してSheetを閉じる
    setReservations((prev) => prev.filter((r) => r.id !== selectedRes.id));
    setSelectedRes(null);
    setIsEditing(false);
    toast.info(`${selectedRes.customerName} の予約をキャンセルしました`);
  };

  const handleCheckInReservation = async () => {
    if (!selectedRes) return;
    if (!selectedRes.tableId) {
      toast.error('先にテーブルを割り当ててください');
      return;
    }

    setIsSubmitting(true);

    // ★ 追加：対象テーブルが現在「空席(available)」かチェックする
    const { data: targetTable, error: tableError } = await supabase
      .from('restaurant_tables')
      .select('name, status')
      .eq('id', selectedRes.tableId)
      .single();

    if (tableError || !targetTable) {
      setIsSubmitting(false);
      toast.error('テーブル情報の確認に失敗しました');
      return;
    }

    if (targetTable.status !== 'available') {
      setIsSubmitting(false);
      const statusLabel =
        targetTable.status === 'occupied' ? '食事中（別のお客様が利用中）' : '片付け待ち';
      toast.error(`${targetTable.name} は現在「${statusLabel}」のため案内できません`);
      return;
    }

    // ▼▼▼ ここに挿入 ▼▼▼
    const alreadySeated = occupiableReservations.find(
      (r) =>
        r.id !== selectedRes.id &&
        r.tableId === selectedRes.tableId &&
        r.status === 'seated'
    );
    if (alreadySeated) {
      setIsSubmitting(false);
      toast.error(
        `このテーブルにはすでに「${alreadySeated.customerName}」様が着席中のため案内できません`
      );
      return;
    }
    // ▲▲▲ ここまで ▲▲▲

    const nowIso = new Date().toISOString();

    // 1. 該当テーブルに万が一古い未終了セッションが残っていれば閉じる
    await supabase
      .from('table_sessions')
      .update({ status: 'closed', closed_at: nowIso })
      .eq('table_id', selectedRes.tableId)
      .neq('status', 'closed');

    // 2. 新しい注文用セッションを作成（reservation_id と滞在情報・担当者を引き継ぎ）
    const { data: newSession, error: sessionError } = await supabase
      .from('table_sessions')
      .insert({
        table_id: selectedRes.tableId,
        reservation_id: selectedRes.id,
        guest_count: selectedRes.partySize,
        limit_minutes: selectedRes.durationMinutes,
        staff: selectedRes.staff || null, // ← 追加
        memo: selectedRes.note || null,
        status: 'active',
        started_at: nowIso,
      })
      .select('id, session_token')
      .single();

    if (sessionError || !newSession) {
      setIsSubmitting(false);
      toast.error('QRセッションの発行に失敗しました');
      return;
    }

    // 3. restaurant_tables を「食事中(occupied)」に更新
    await supabase
      .from('restaurant_tables')
      .update({ status: 'occupied' })
      .eq('id', selectedRes.tableId);

    // 4. reservations のステータスを「着席中(seated)」に更新
    const { error: resError } = await supabase
      .from('reservations')
      .update({ status: 'seated' })
      .eq('id', selectedRes.id);

    setIsSubmitting(false);

    if (resError) {
      toast.error('予約ステータスの更新に失敗しました');
      return;
    }

    // ▼▼▼ ここから置き換え（5. 画面の状態を更新） ▼▼▼
    const actualStart = isoToBusinessMinutes(nowIso);

    setReservations((prev) =>
      prev.map((r) =>
        r.id === selectedRes.id
          ? { ...r, status: 'seated', actualStartMinutes: actualStart }
          : r
      )
    );
    setSelectedRes({
      ...selectedRes,
      status: 'seated',
      actualStartMinutes: actualStart,
    });
    // ★ 追加：パネルを開いたまま編集ボタンを押した時に備えて editForm も更新
    setEditForm((prev) => ({
      ...prev,
      time: minutesToTimeString(actualStart),
    }));
    setActiveResSession(newSession);
    toast.success(`${selectedRes.customerName} 様を着席処理し、注文QRを発行しました`);
    // ▲▲▲ ここまで置き換え ▲▲▲
  };

  // 新規予約フォームの選択テーブル名を取得
  const selectedNewTableLabel =
    newForm.tableId === 'unassigned'
      ? '未定（未配席）'
      : tables.find((t) => t.id === newForm.tableId)?.name ?? '未定（未配席）';

  // 編集フォームの選択テーブル名を取得（※編集モード側でも同じ現象が起きている場合用）
  const selectedEditTableLabel =
    editForm.tableId === 'unassigned'
      ? '未定（未配席）'
      : tables.find((t) => t.id === editForm.tableId)?.name ?? '未定（未配席）';

  // return ( の直前に追加
  const selectedNewStaffLabel =
    newForm.staff === 'unassigned' ? '未指定' : newForm.staff;

  const selectedEditStaffLabel =
    editForm.staff === 'unassigned' ? '未指定' : editForm.staff;

  // タイムライン表示用：着席済・会計済は実来店時刻（actualStartMinutes）の位置に配置
  const timelineReservations = activeReservations.map((r) =>
    (r.status === 'seated' || r.status === 'paid') && r.actualStartMinutes !== undefined
      ? { ...r, startMinutes: r.actualStartMinutes }
      : r
  );

  // ★ 重複チェック用はこれ1つだけ残す（confirmed と seated のみ）
  const occupiableReservations = timelineReservations.filter(
    (r) => r.status === 'confirmed' || r.status === 'seated'
  );

  return (
    <div className="max-w-full mx-auto px-4 py-8 space-y-6">
      {/* 1. ヘッダー部分：shift-board.tsx と見出し・余白スタイルを統一 */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            予約管理
          </h1>
          <p className="text-sm text-muted-foreground">
            未配席カードをタイムラインへドラッグ＆ドロップして配席できます（本日：
            <strong className="text-foreground font-semibold">{totalGroups}</strong> 組 /{' '}
            <strong className="text-foreground font-semibold">{totalGuests}</strong> 名）
          </p>
        </div>

        {/* 右側コントロール群：ビュー切替 ＋ 日付移動 ＋ 新規予約 */}
        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={view} onValueChange={(v) => setView(v as 'timeline' | 'floormap' | 'list')}>
            <TabsList className="h-8">
              <TabsTrigger value="floormap" className="gap-1.5 text-xs px-2.5">
                <LayoutGrid className="size-3.5" />
                フロアマップ
              </TabsTrigger>
              <TabsTrigger value="timeline" className="gap-1.5 text-xs px-2.5">
                <GanttChartSquare className="size-3.5" />
                タイムライン
              </TabsTrigger>
              <TabsTrigger value="list" className="gap-1.5 text-xs px-2.5">
                <List className="size-3.5" />
                予約一覧
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* 日付移動ボタングループ（shift-board.tsx と同じ size="sm" 統一） */}
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" onClick={() => changeDate(-1)}>
              <ChevronLeft className="size-4 mr-1" />
              前日
            </Button>
            <Input
              type="date"
              value={currentDate}
              onChange={(e) => {
                if (e.target.value) updateDate(e.target.value)
              }}
              className="h-8 w-[142px] font-mono text-xs"
            />
            <Button
              variant="outline"
              size="sm"
              disabled={!currentDate || currentDate === getTodayBusinessDate()}
              onClick={() => updateDate(getTodayBusinessDate())}
            >
              今日
            </Button>
            <Button variant="outline" size="sm" onClick={() => changeDate(1)}>
              翌日
              <ChevronRight className="size-4 ml-1" />
            </Button>
          </div>

          <Button size="sm" onClick={() => handleOpenNewWithSlot()}>
            <Plus className="size-4 mr-1.5" />
            新規予約
          </Button>
        </div>
      </div>

      {/* 2. DndContext とメインボード（シフト表と同じ border rounded-lg bg-card shadow-xs 枠） */}
      <DndContext
        id="reservation-dnd-context"
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        {/* ① flex-col md:flex-row に変更し、overflow-hidden は md 以上に限定 */}
        <div className="flex flex-col md:flex-row border rounded-lg md:overflow-hidden bg-card shadow-xs min-h-[600px]">
          {/* 左サイドバー：未配席リスト */}
          {/* ※スマホ時に横幅いっぱいになるよう、UnassignedSidebar側も w-full md:w-64 などの指定になっているか確認してください */}
          <UnassignedSidebar
            reservations={unassignedReservations}
            onSelectReservation={handleSelectReservation}
          />

          {/* ② メインビュー表示領域：w-full を追加して横幅を確保 */}
          <main className="w-full flex-1 min-w-0 p-4 overflow-x-auto bg-background">
            {view === 'timeline' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-sm bg-emerald-50 border border-emerald-200 border-l-2 border-l-emerald-500" />
                      予約確定（来店前）
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-sm bg-sky-50 border border-sky-200 border-l-2 border-l-sky-600" />
                      着席中（QR発行済）
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-sm bg-orange-50 border border-orange-300 border-l-2 border-l-orange-500" />
                      まもなく終了（残り15分以内）
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-sm bg-red-50 border border-red-400 border-l-2 border-l-red-600" />
                      時間超過
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-sm bg-slate-100 border border-slate-300 border-l-2 border-l-slate-400" />
                      会計済
                    </span>
                  </div>
                </div>

                {/* ③ タイムライン自体がスマホで潰れる場合は、ここもシフト表のように overflow-x-auto の枠で囲むとスムーズに横スクロールできます */}
                <div>
                  <ReservationTimeline
                    tables={tables}
                    reservations={timelineReservations}
                    currentDate={currentDate}
                    onSelectReservation={handleSelectReservation}
                    onClickEmptySlot={handleOpenNewWithSlot}
                    onResizeReservation={handleResizeReservation}
                  />
                </div>
              </div>
            )}

            {view === 'floormap' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-sm bg-emerald-50 border border-emerald-300" />
                      空席（クリックで新規予約）
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-sm bg-sky-50 border border-sky-300" />
                      食事中（クリックで予約詳細）
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-sm bg-amber-50 border border-amber-300" />
                      片付け待ち
                    </span>
                  </div>
                  <span>※ テーブルをクリックして予約登録・詳細確認ができます</span>
                </div>

                <div
                  className="w-full overflow-x-auto rounded-xl border border-border bg-card shadow-xs"
                  style={{ WebkitOverflowScrolling: 'touch' }}
                >
                  <div
                    className="relative w-full min-w-[900px]"
                    style={{ height: '560px' }}
                  >
                    {floorTables.map((table) => (
                      <DraggableTable
                        key={table.id}
                        table={table}
                        isEditMode={false}
                        now={floorNow}
                        onClick={() => {
                          // 着席中の予約が紐づいていれば予約詳細シートを開く
                          const seatedRes = activeReservations.find(
                            (r) => r.tableId === table.id && r.status === 'seated'
                          );
                          if (seatedRes) {
                            handleSelectReservation(seatedRes);
                            return;
                          }
                          // 空席ならそのテーブルを指定して新規予約シートを開く
                          if (table.status === 'available') {
                            handleOpenNewWithSlot(table.id);
                            return;
                          }
                          toast.info(`${table.name} は現在片付け待ちです`);
                        }}
                        onRotate={() => { }}
                        onDelete={() => { }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {view === 'list' && (
              <ReservationListView
                reservations={reservations}
                tables={tables}
                currentDate={currentDate}
                onSelectReservation={handleSelectReservation}
              />
            )}
          </main>
        </div>

        {/* ドラッグ中に浮遊するプレビューバー */}
        {/* ドラッグ中に浮遊するプレビューバー（ステータスに応じた色で表示） */}
        <DragOverlay>
          {activeDragRes ? (() => {
            const dragColorClass = !activeDragRes.tableId
              ? 'border-amber-300 border-l-amber-500 bg-amber-50/95 text-amber-950'
              : activeDragRes.status === 'seated'
                ? 'border-sky-200 border-l-sky-600 bg-sky-50/95 text-sky-950'
                : activeDragRes.status === 'paid'
                  ? 'border-slate-300 border-l-slate-400 bg-slate-100/95 text-slate-800'
                  : 'border-emerald-300 border-l-emerald-600 bg-emerald-50/95 text-emerald-950';

            return (
              <div
                style={{
                  width: `${(activeDragRes.durationMinutes / SLOT_MINUTES) * SLOT_WIDTH_PX}px`,
                }}
                className={`h-11 rounded-md border border-l-4 px-2.5 py-1 text-xs shadow-xl flex items-center justify-between pointer-events-none ${dragColorClass}`}
              >
                <div className="flex items-center gap-1.5 truncate">
                  <span className="font-semibold truncate">{activeDragRes.customerName}</span>
                  <span className="flex items-center text-[11px] opacity-90 shrink-0">
                    <Users className="w-3 h-3 mr-0.5" />
                    {activeDragRes.partySize}
                  </span>
                </div>
                <span className="text-[10px] opacity-90 shrink-0">
                  {formatBusinessTime(activeDragRes.startMinutes)}〜
                </span>
              </div>
            );
          })() : null}
        </DragOverlay>
      </DndContext>

      {/* 3. 右スライドパネル：予約詳細 */}
      {/* 3. 右スライドパネル：予約詳細・編集・キャンセル */}
      <Sheet
        modal={false}
        open={!!selectedRes}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedRes(null);
            setIsEditing(false);
          }
        }}
      >
        <SheetContent
          hideOverlay
          className="!w-[92vw] sm:!max-w-sm p-4 sm:p-6 flex flex-col justify-between overflow-y-auto shadow-2xl border-l-2 border-border"
        >
          {selectedRes && !isEditing && (
            /* --- 閲覧モード --- */
            <>
              <div className="space-y-5">
                <div
                  className={`rounded-lg border border-l-4 p-4 shadow-xs ${!selectedRes.tableId && selectedRes.status !== 'canceled' && selectedRes.status !== 'paid' ? 'bg-amber-50/80 border-amber-300 border-l-amber-500' : isSelectedOvertime ? 'bg-red-50/80 border-red-300 border-l-red-600' : isSelectedWarning ? 'bg-orange-50/80 border-orange-300 border-l-orange-500' : selectedRes.status === 'confirmed' ? 'bg-emerald-50/70 border-emerald-200 border-l-emerald-500' : selectedRes.status === 'seated' ? 'bg-sky-50/70 border-sky-200 border-l-sky-600' : selectedRes.status === 'paid' ? 'bg-slate-100/80 border-slate-300 border-l-slate-400' : 'bg-muted/30 border-border border-l-destructive'}`}
                >
                  <SheetHeader className="p-0 space-y-2">
                    <div className="flex items-center justify-between gap-1.5 pr-6">
                      {/* 左側：バッジ ＋ 時間（min-w-0 と flex-wrap でボタンを押し出さないようにする） */}
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        {/* --- ステータスバッジ群（変更なし） --- */}
                        {!selectedRes.tableId && selectedRes.status !== 'canceled' && selectedRes.status !== 'paid' ? (
                          <Badge variant="outline" className="text-[11px] font-semibold bg-amber-500/15 text-amber-800 border-amber-500/30 shrink-0">
                            未配席（来店前）
                          </Badge>
                        ) : isSelectedOvertime ? (
                          <Badge variant="outline" className="text-[11px] font-semibold bg-red-600 text-white border-red-600 shrink-0">
                            時間超過
                          </Badge>
                        ) : isSelectedWarning ? (
                          <Badge variant="outline" className="text-[11px] font-semibold bg-orange-500/15 text-orange-800 border-orange-500/30 shrink-0">
                            まもなく終了
                          </Badge>
                        ) : (
                          <>
                            {selectedRes.status === 'confirmed' && (
                              <Badge variant="outline" className="text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 border-emerald-500/20 shrink-0">
                                来店前
                              </Badge>
                            )}
                            {selectedRes.status === 'seated' && (
                              <Badge variant="outline" className="text-[11px] font-semibold bg-sky-500/15 text-sky-800 border-sky-500/20 shrink-0">
                                着席・QR発行済
                              </Badge>
                            )}
                            {selectedRes.status === 'paid' && (
                              <Badge variant="outline" className="text-[11px] font-semibold bg-slate-100 text-slate-600 border-slate-300 shrink-0">
                                会計済
                              </Badge>
                            )}
                            {selectedRes.status === 'canceled' && (
                              <Badge variant="destructive" className="text-[11px] font-semibold shrink-0">
                                キャンセル済
                              </Badge>
                            )}
                          </>
                        )}

                        {/* 時間表示：スペースを詰めて1行に収まりやすくする */}
                        <span className="text-[11px] font-mono font-semibold text-muted-foreground whitespace-nowrap">
                          {formatBusinessTime(selectedEffectiveStart)}〜({selectedRes.durationMinutes}分)
                          {selectedRes.actualStartMinutes !== undefined &&
                            selectedRes.actualStartMinutes !== selectedRes.startMinutes && (
                              <span className="ml-1 font-normal">
                                [予{formatBusinessTime(selectedRes.startMinutes)}]
                              </span>
                            )}
                        </span>
                      </div>

                      {/* 右側：編集ボタン（shrink-0 で絶対に潰れず・改行されない） */}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1 h-7 px-1.5 text-xs hover:bg-background/80 shrink-0"
                        onClick={() => {
                          const effectiveStart =
                            (selectedRes.status === 'seated' || selectedRes.status === 'paid') &&
                              selectedRes.actualStartMinutes !== undefined
                              ? selectedRes.actualStartMinutes
                              : selectedRes.startMinutes;

                          setEditForm({
                            time: minutesToTimeString(effectiveStart),
                            durationMinutes: selectedRes.durationMinutes,
                            partySize: selectedRes.partySize,
                            tableId: selectedRes.tableId ?? 'unassigned',
                            staff: selectedRes.staff ?? 'unassigned',
                            customerName: selectedRes.customerName,
                            customerPhone: selectedRes.customerPhone ?? '',
                            hasBirthday: selectedRes.hasBirthday ?? false,
                            hasAllergy: selectedRes.hasAllergy ?? false,
                            note: selectedRes.note ?? '',
                          });
                          setIsEditing(true);
                        }}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        編集
                      </Button>
                    </div>
                    <SheetTitle className="text-xl pt-0.5">{selectedRes.customerName}</SheetTitle>
                    <SheetDescription className="flex items-center gap-4 pt-0.5">
                      <span className="flex items-center gap-1 text-foreground font-medium">
                        <Users className="w-4 h-4 text-muted-foreground" />
                        {selectedRes.partySize}名
                      </span>
                      <span className="flex items-center gap-1">
                        <Phone className="w-4 h-4 text-muted-foreground" />
                        {selectedRes.customerPhone || '電話番号なし'}
                      </span>
                    </SheetDescription></SheetHeader>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs bg-muted/30 border border-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground font-medium">割り当て席</span>
                    {tables.find((t) => t.id === selectedRes.tableId) ? (
                      <span className="font-semibold text-sm text-foreground">
                        {tables.find((t) => t.id === selectedRes.tableId)?.name}
                      </span>
                    ) : (
                      <Badge variant="outline" className="text-[11px] font-semibold bg-amber-500/15 text-amber-800 border-amber-500/30">
                        未配席
                      </Badge>
                    )}
                  </div>
                  {/* ★ 追加：担当者表示 */}
                  <div className="flex items-center justify-between text-xs bg-muted/30 border border-border rounded-md px-3 py-2">
                    <span className="text-muted-foreground font-medium flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5" />
                      担当者
                    </span>
                    <span className="font-semibold text-sm text-foreground">
                      {selectedRes.staff || '未指定'}
                    </span>
                  </div>
                  {(selectedRes.hasBirthday || selectedRes.hasAllergy) && (
                    <div className="flex flex-wrap gap-2">
                      {selectedRes.hasBirthday && (
                        <Badge variant="outline" className="bg-pink-500/10 text-pink-700 border-pink-500/20 text-[11px] font-semibold gap-1">
                          <Cake className="w-3.5 h-3.5" /> 誕生日・記念日
                        </Badge>
                      )}
                      {selectedRes.hasAllergy && (
                        <Badge variant="outline" className="bg-amber-500/10 text-amber-700 border-amber-500/20 text-[11px] font-semibold gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" /> アレルギー注意
                        </Badge>
                      )}
                    </div>
                  )}
                  <div className="bg-muted/40 border border-border p-3 rounded-lg space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <FileText className="w-3.5 h-3.5" /> 店舗メモ
                    </div>
                    <p className="text-sm">{selectedRes.note || '特記事項なし'}</p>
                  </div>

                  {/* ★ 1. ここに追加：着席中ならQRコード＆注文明細パネルを表示 */}
                  {selectedRes.status === 'seated' && activeResSession && (
                    <OrderSessionPanel
                      sessionId={activeResSession.id}
                      sessionToken={activeResSession.session_token}
                    />
                  )}</div>
              </div>

              <SheetFooter className="flex-col sm:flex-col gap-2 border-t border-border pt-4">
                {selectedRes.status === 'confirmed' && (
                  <Button
                    variant="ghost"
                    className="w-full bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 hover:text-sky-800 border border-sky-500/20"
                    disabled={isSubmitting}
                    onClick={handleCheckInReservation}
                  >
                    <QrCode className="size-4 mr-1.5" />
                    {isSubmitting ? '発行中...' : '来店処理＆注文用QRコードを発行'}
                  </Button>
                )}
                {selectedRes.status === 'seated' && (
                  <Button className="w-full" variant="secondary">
                    <CheckCircle2 className="size-4 mr-1.5" />
                    お会計画面を開く（モバイルオーダー連携）
                  </Button>
                )}

                <div className="flex gap-2 w-full">
                  {selectedRes.status === 'confirmed' && (
                    <AlertDialog>
                      <AlertDialogTrigger
                        render={
                          <Button
                            variant="outline"
                            className="flex-1 text-destructive hover:text-destructive hover:bg-destructive/10"
                          />
                        }
                      >
                        <Trash2 className="size-4 mr-1.5" />
                        予約取消
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>予約をキャンセルしますか？</AlertDialogTitle>
                          <AlertDialogDescription>
                            {selectedRes.customerName}（{formatBusinessTime(selectedRes.startMinutes)}〜 /{' '}
                            {selectedRes.partySize}名）の予約をキャンセル扱いにし、タイムラインから非表示にします。
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>戻る</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={handleCancelReservation}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            キャンセルを確定する
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}

                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => setSelectedRes(null)}
                  >
                    閉じる
                  </Button>
                </div>
              </SheetFooter>
            </>
          )}

          {selectedRes && isEditing && (
            /* --- 編集モード --- */
            <form onSubmit={handleUpdateReservation} className="flex flex-col justify-between h-full">
              <div className="space-y-5">
                <SheetHeader className="p-0 space-y-1.5 text-left">
                  <SheetTitle>予約内容の編集</SheetTitle>
                  <SheetDescription>日時・人数・テーブルやメモを変更できます。</SheetDescription>
                </SheetHeader>

                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="edit-time" className="text-xs font-medium text-muted-foreground">来店時間 *</Label>
                      <Input
                        id="edit-time"
                        type="time"
                        required
                        value={editForm.time}
                        onChange={(e) => setEditForm({ ...editForm, time: e.target.value })}
                        className="block w-full max-w-full min-w-0 appearance-none"
                      />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="edit-duration" className="text-xs font-medium text-muted-foreground">滞在予定</Label>
                      <Select
                        value={String(editForm.durationMinutes)}
                        onValueChange={(v) =>
                          setEditForm({ ...editForm, durationMinutes: Number(v ?? 90) })
                        }
                      >
                        <SelectTrigger id="edit-duration" className="min-w-0 w-full">
                          <SelectValue>{editForm.durationMinutes}分</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="60">60分（1時間）</SelectItem>
                          <SelectItem value="90">90分（標準）</SelectItem>
                          <SelectItem value="120">120分（2時間）</SelectItem>
                          <SelectItem value="150">150分（2.5時間）</SelectItem>
                          <SelectItem value="180">180分（3時間）</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="edit-party" className="text-xs font-medium text-muted-foreground">人数 *</Label>
                      <Input
                        id="edit-party"
                        type="number"
                        min={1}
                        max={30}
                        required
                        value={editForm.partySize}
                        onChange={(e) =>
                          setEditForm({ ...editForm, partySize: Number(e.target.value) })
                        }
                        className="min-w-0 w-full"
                      />
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <Label htmlFor="edit-table" className="text-xs font-medium text-muted-foreground">テーブル</Label>
                      <Select
                        value={editForm.tableId}
                        onValueChange={(v) => {
                          const nextVal = v ?? 'unassigned';
                          // 着席中・会計済のときは未定への変更をブロック
                          if (
                            (selectedRes.status === 'seated' || selectedRes.status === 'paid') &&
                            nextVal === 'unassigned'
                          ) {
                            return;
                          }
                          setEditForm({ ...editForm, tableId: nextVal });
                        }}
                      >
                        <SelectTrigger id="edit-table" className="min-w-0 w-full">
                          <SelectValue>{selectedEditTableLabel}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem
                            value="unassigned"
                            disabled={
                              selectedRes.status === 'seated' ||
                              selectedRes.status === 'paid'
                            }
                          >
                            未定（未配席リストへ）
                          </SelectItem>
                          {tables.map((t) => (
                            <SelectItem key={t.id} value={t.id}>
                              {t.name}（定員{t.capacity}名）
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* 担当者 */}
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-staff" className="text-xs font-medium text-muted-foreground">担当者</Label>
                    <Select
                      value={editForm.staff}
                      onValueChange={(v) =>
                        setEditForm({ ...editForm, staff: v ?? 'unassigned' })
                      }
                    >
                      <SelectTrigger id="edit-staff" className="w-full">
                        <SelectValue>{selectedEditStaffLabel}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unassigned">未指定</SelectItem>
                        {hallStaffList.map((member) => (
                          <SelectItem key={member.id} value={member.name}>
                            {member.name}
                          </SelectItem>
                        ))}
                        {/* 過去の担当者が現在のホール一覧にいない場合のフォールバック */}
                        {editForm.staff !== 'unassigned' &&
                          !hallStaffList.some((m) => m.name === editForm.staff) && (
                            <SelectItem value={editForm.staff}>{editForm.staff}</SelectItem>
                          )}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* お客様名 */}
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-name" className="text-xs font-medium text-muted-foreground">お客様名（カタカナ） *</Label>
                    <Input
                      id="edit-name"
                      required
                      value={editForm.customerName}
                      onChange={(e) =>
                        setEditForm({ ...editForm, customerName: e.target.value })
                      }
                      className="w-full"
                    />
                  </div>

                  {/* 電話番号 */}
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-phone" className="text-xs font-medium text-muted-foreground">電話番号</Label>
                    <Input
                      id="edit-phone"
                      type="tel"
                      value={editForm.customerPhone}
                      onChange={(e) =>
                        setEditForm({ ...editForm, customerPhone: e.target.value })
                      }
                      className="w-full"
                    />
                  </div>

                  {/* 特記事項フラグ */}
                  <div className="flex items-center gap-6 pt-1">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="edit-birthday"
                        checked={editForm.hasBirthday}
                        onCheckedChange={(checked) =>
                          setEditForm({ ...editForm, hasBirthday: checked === true })
                        }
                      />
                      <Label
                        htmlFor="edit-birthday"
                        className="text-sm font-normal cursor-pointer"
                      >
                        誕生日・記念日
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="edit-allergy"
                        checked={editForm.hasAllergy}
                        onCheckedChange={(checked) =>
                          setEditForm({ ...editForm, hasAllergy: checked === true })
                        }
                      />
                      <Label
                        htmlFor="edit-allergy"
                        className="text-sm font-normal cursor-pointer"
                      >
                        アレルギーあり
                      </Label>
                    </div>
                  </div>

                  {/* メモ */}
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-note" className="text-xs font-medium text-muted-foreground">メモ・特記事項</Label>
                    <Input
                      id="edit-note"
                      value={editForm.note}
                      onChange={(e) => setEditForm({ ...editForm, note: e.target.value })}
                      className="w-full"
                    />
                  </div>
                </div>
              </div>

              <SheetFooter className="border-t border-border pt-4 mt-6 flex-row gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setIsEditing(false)}
                >
                  キャンセル
                </Button>
                <Button type="submit" className="flex-1" disabled={isSubmitting}>
                  <CheckCircle2 className="size-4 mr-1.5" />
                  {isSubmitting ? '保存中...' : '変更を保存'}
                </Button>
              </SheetFooter>
            </form>
          )}
        </SheetContent>
      </Sheet>

      {/* 4. 新規予約登録用 Sheet */}
      <Sheet modal={false} open={isNewOpen} onOpenChange={setIsNewOpen}>
        <SheetContent
          hideOverlay
          className="!w-[92vw] sm:!max-w-sm p-4 sm:p-6 flex flex-col justify-between overflow-y-auto shadow-2xl border-l-2 border-border"
        >
          <form onSubmit={handleCreateReservation} className="flex flex-col justify-between h-full">
            <div className="space-y-5">
              <SheetHeader className="p-0 space-y-1.5 text-left">
                <SheetTitle>新規予約の登録</SheetTitle>
                <SheetDescription>
                  電話・店頭での予約を手入力で登録します。
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-4">
                {/* 来店時間 ＆ 滞在時間 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <Label htmlFor="res-time" className="text-xs font-medium text-muted-foreground">来店時間 *</Label>
                    <Input
                      id="res-time"
                      type="time"
                      required
                      value={newForm.time}
                      onChange={(e) => setNewForm({ ...newForm, time: e.target.value })}
                      className="block w-full max-w-full min-w-0 appearance-none"
                    />
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <Label htmlFor="res-duration" className="text-xs font-medium text-muted-foreground">滞在予定</Label>
                    <Select
                      value={String(newForm.durationMinutes)}
                      onValueChange={(v) =>
                        setNewForm({ ...newForm, durationMinutes: Number(v ?? 90) })
                      }
                    >
                      <SelectTrigger id="res-duration" className="min-w-0 w-full">
                        <SelectValue>{newForm.durationMinutes}分</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="60">60分（1時間）</SelectItem>
                        <SelectItem value="90">90分（標準）</SelectItem>
                        <SelectItem value="120">120分（2時間）</SelectItem>
                        <SelectItem value="150">150分（2.5時間）</SelectItem>
                        <SelectItem value="180">180分（3時間）</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* 人数 ＆ テーブル割り当て */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <Label htmlFor="res-party" className="text-xs font-medium text-muted-foreground">人数 *</Label>
                    <Input
                      id="res-party"
                      type="number"
                      min={1}
                      max={30}
                      required
                      value={newForm.partySize}
                      onChange={(e) =>
                        setNewForm({ ...newForm, partySize: Number(e.target.value) })
                      }
                      className="min-w-0 w-full"
                    />
                  </div>
                  <div className="space-y-1.5 min-w-0">
                    <Label htmlFor="res-table" className="text-xs font-medium text-muted-foreground">テーブル</Label>
                    <Select
                      value={newForm.tableId}
                      onValueChange={(val) => {
                        if (val) setNewForm({ ...newForm, tableId: val });
                      }}
                    >
                      <SelectTrigger className="min-w-0 w-full">
                        {/* ★ ここに変換後のラベルを渡すことで、IDではなく「未定」「T-1」が表示される */}
                        <SelectValue>{selectedNewTableLabel}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unassigned">未定（未配席）</SelectItem>
                        {tables.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.name}（定員{t.capacity}名）
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* 担当者 */}
                <div className="space-y-1.5">
                  <Label htmlFor="res-staff" className="text-xs font-medium text-muted-foreground">担当者</Label>
                  <Select
                    value={newForm.staff}
                    onValueChange={(val) => {
                      if (val) setNewForm({ ...newForm, staff: val });
                    }}
                  >
                    <SelectTrigger id="res-staff" className="w-full">
                      <SelectValue>{selectedNewStaffLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unassigned">未指定</SelectItem>
                      {hallStaffList.map((member) => (
                        <SelectItem key={member.id} value={member.name}>
                          {member.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* お客様名 */}
                <div className="space-y-1.5">
                  <Label htmlFor="res-name" className="text-xs font-medium text-muted-foreground">お客様名（カタカナ） *</Label>
                  <Input
                    id="res-name"
                    required
                    placeholder="例：ヤマダ タロウ"
                    value={newForm.customerName}
                    onChange={(e) => setNewForm({ ...newForm, customerName: e.target.value })}
                    className="w-full"
                  />
                </div>

                {/* 電話番号 */}
                <div className="space-y-1.5">
                  <Label htmlFor="res-phone" className="text-xs font-medium text-muted-foreground">電話番号</Label>
                  <Input
                    id="res-phone"
                    type="tel"
                    placeholder="例：090-1234-5678"
                    value={newForm.customerPhone}
                    onChange={(e) => setNewForm({ ...newForm, customerPhone: e.target.value })}
                    className="w-full"
                  />
                </div>

                {/* 特記事項フラグ（アイコン表示用） */}
                <div className="flex items-center gap-6 pt-1">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="res-birthday"
                      checked={newForm.hasBirthday}
                      onCheckedChange={(checked) =>
                        setNewForm({ ...newForm, hasBirthday: checked === true })
                      }
                    />
                    <Label htmlFor="res-birthday" className="text-sm font-normal cursor-pointer">
                      誕生日・記念日
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="res-allergy"
                      checked={newForm.hasAllergy}
                      onCheckedChange={(checked) =>
                        setNewForm({ ...newForm, hasAllergy: checked === true })
                      }
                    />
                    <Label htmlFor="res-allergy" className="text-sm font-normal cursor-pointer">
                      アレルギーあり
                    </Label>
                  </div>
                </div>

                {/* メモ */}
                <div className="space-y-1.5">
                  <Label htmlFor="res-note" className="text-xs font-medium text-muted-foreground">メモ・特記事項</Label>
                  <Input
                    id="res-note"
                    placeholder="席の希望、コース内容、プレート名など"
                    value={newForm.note}
                    onChange={(e) => setNewForm({ ...newForm, note: e.target.value })}
                    className="w-full"
                  />
                </div>
              </div>
            </div>

            <SheetFooter className="border-t border-border pt-4 mt-6 flex-col sm:flex-col gap-2">
              <Button
                type="submit"
                variant="ghost"
                disabled={isSubmitting}
                className={`w-full border ${newForm.tableId === 'unassigned'
                  ? 'bg-amber-500/10 text-amber-800 hover:bg-amber-500/20 hover:text-amber-900 border-amber-500/25'
                  : 'bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 hover:text-emerald-800 border-emerald-500/25'
                  }`}
              >
                <CheckCircle2 className="size-4 mr-1.5" />
                {isSubmitting
                  ? '登録中...'
                  : newForm.tableId === 'unassigned'
                    ? '未配席リストに登録する'
                    : 'この席に予約を登録する'}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => setIsNewOpen(false)}
              >
                キャンセル
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
