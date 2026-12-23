'use client';

// 変更後（useEffect を追加）
import React, { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client'
import { mapRowToReservation, ReservationRow } from '@/utils/reservationMapper';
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
} from '@/utils/timeHelper';
import { ReservationListView } from '@/components/ReservationListView';
import { OrderSessionPanel } from '@/app/table/OrderSessionPanel';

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
      className={`w-64 border-r border-border flex flex-col shrink-0 transition-colors ${isOver ? 'bg-amber-500/10' : 'bg-background'
        }`}
    >
      <div className="p-3 border-b border-border flex items-center justify-between">
        <span className="text-xs font-semibold text-muted-foreground">
          未配席の予約 ({reservations.length})
        </span>
      </div>
      <div className="p-2.5 space-y-2 overflow-y-auto flex-1">
        {reservations.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-8">
            未配席の予約はありません
            <br />
            <span className="text-[10px]">（ここにドロップで席を解除）</span>
          </p>
        ) : (
          reservations.map((res) => (
            <DraggableUnassignedCard
              key={res.id}
              reservation={res}
              onSelect={onSelectReservation}
            />
          ))
        )}
      </div>
    </aside>
  );
}

// 営業日基準の「今日」を 'YYYY-MM-DD' で取得するヘルパー（8:00未満は前日営業扱い）
function getTodayBusinessDate(): string {
  const now = new Date();
  if (now.getHours() < START_HOUR) {
    now.setDate(now.getDate() - 1);
  }
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function ReservationsPage() {
  const [view, setView] = useState<'timeline' | 'floormap' | 'list'>('timeline');
  const [reservations, setReservations] = useState<Reservation[]>([]);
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

  const supabase = createClient();

  // ★ 今日の日付を 'YYYY-MM-DD' 形式で初期セットする state
  // 1. 初期値は空文字（または固定文字列）にしてサーバーと一致させる
  const [currentDate, setCurrentDate] = useState<string>('');

  // 2. ブラウザ側でマウントされた直後に「営業日基準の今日」をセットする
  useEffect(() => {
    setCurrentDate(getTodayBusinessDate());
  }, []);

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
  // 選択中の予約（selectedRes）の時間超過・まもなく終了判定
  const selectedEndMinutes = selectedRes ? selectedRes.startMinutes + selectedRes.durationMinutes : 0;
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

  // 1. MOCK_TABLES の代わりに state を定義
  const [tables, setTables] = useState<Table[]>([]);

  // 2. 初回マウント時に restaurant_tables を取得
  useEffect(() => {
    const fetchTables = async () => {
      const { data, error } = await supabase
        .from('restaurant_tables')
        .select('id, name, capacity, limit_minutes')
        .order('name', { ascending: true }); // または id 順などお好みの並び順

      if (error) {
        toast.error('テーブル情報の取得に失敗しました');
        console.error(error);
        return;
      }

      if (data) {
        setTables(
          data.map((row) => ({
            id: row.id,
            name: row.name,
            capacity: row.capacity,
            limitMinutes: row.limit_minutes,
          }))
        );
      }
    };

    fetchTables();
  }, []);

  // ★ ここ（3つ目の useEffect として追加！）
  useEffect(() => {
    if (!currentDate) return;

    const fetchReservations = async () => {
      // 1. fetchReservations の .neq('status', 'canceled') を削除
      const { data, error } = await supabase
        .from('reservations')
        .select('*')
        .eq('reservation_date', currentDate);

      if (error) {
        toast.error(`予約の取得に失敗しました: ${error.message}`);
        return;
      }
      if (data) {
        setReservations(data.map(mapRowToReservation));
      }
    };

    fetchReservations();

    // ★ Realtime購読を追加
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
            const newRes = mapRowToReservation(payload.new as ReservationRow);
            setReservations((prev) =>
              prev.some((r) => r.id === newRes.id) ? prev : [...prev, newRes]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = mapRowToReservation(payload.new as ReservationRow);
            setReservations((prev) =>
              prev.map((r) => (r.id === updated.id ? updated : r))
            );
          } else if (payload.eventType === 'DELETE') {
            setReservations((prev) => prev.filter((r) => r.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentDate]);

  // 日付を前後に移動するヘルパー関数
  const changeDate = (diffDays: number) => {
    const [y, m, d] = currentDate.split('-').map(Number);
    const date = new Date(y, m - 1, d + diffDays);
    const nextY = date.getFullYear();
    const nextM = String(date.getMonth() + 1).padStart(2, '0');
    const nextD = String(date.getDate()).padStart(2, '0');
    setCurrentDate(`${nextY}-${nextM}-${nextD}`);
  };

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
        allReservations: activeReservations, // ← キャンセル済の席と重複エラーにならないよう変更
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
      allReservations: activeReservations, // ← キャンセル済の席と重複エラーにならないよう変更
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

  // 新規予約フォームの入力 state
  const [newForm, setNewForm] = useState({
    time: '19:00',
    durationMinutes: 90, // 既存 restaurant_tables.limit_minutes に合わせたデフォルト90分
    partySize: 2,
    tableId: 'unassigned', // 'unassigned' の場合は null（未配席）として保存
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
        allReservations: activeReservations, // ← キャンセル済の席と重複エラーにならないよう変更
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
    customerName: '',
    customerPhone: '',
    hasBirthday: false,
    hasAllergy: false,
    note: '',
  });

  // 詳細Sheetを開くときに編集モードをリセットし、編集フォームに初期値を詰めるヘルパー
  const handleSelectReservation = (res: Reservation) => {
    setSelectedRes(res);
    setIsEditing(false);
    setEditForm({
      time: minutesToTimeString(res.startMinutes),
      durationMinutes: res.durationMinutes,
      partySize: res.partySize,
      tableId: res.tableId ?? 'unassigned',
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

    // テーブル指定ありの場合は重複・営業時間チェック
    if (targetTableId) {
      const check = validateReservationPlacement({
        targetReservationId: selectedRes.id,
        targetTableId,
        newStartMinutes: startMinutes,
        newDurationMinutes: editForm.durationMinutes,
        partySize: editForm.partySize,
        allReservations: activeReservations, // ← キャンセル済の席と重複エラーにならないよう変更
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

    const { data, error } = await supabase
      .from('reservations')
      .update({
        table_id: targetTableId,
        customer_name: editForm.customerName.trim(),
        customer_phone: editForm.customerPhone.trim() || null,
        party_size: editForm.partySize,
        start_minutes: startMinutes,
        duration_minutes: editForm.durationMinutes,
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

    const nowIso = new Date().toISOString();

    // 1. 該当テーブルに万が一古い未終了セッションが残っていれば閉じる
    await supabase
      .from('table_sessions')
      .update({ status: 'closed', closed_at: nowIso })
      .eq('table_id', selectedRes.tableId)
      .neq('status', 'closed');

    // 2. 新しい注文用セッションを作成（reservation_id と滞在情報をセット）
    const { data: newSession, error: sessionError } = await supabase
      .from('table_sessions')
      .insert({
        table_id: selectedRes.tableId,
        reservation_id: selectedRes.id,
        guest_count: selectedRes.partySize,
        limit_minutes: selectedRes.durationMinutes,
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

    // 5. 画面の状態を更新（パネルを開いたまま QRコードを表示）
    setReservations((prev) =>
      prev.map((r) => (r.id === selectedRes.id ? { ...r, status: 'seated' } : r))
    );
    setSelectedRes({ ...selectedRes, status: 'seated' });
    setActiveResSession(newSession);
    toast.success(`${selectedRes.customerName} 様を着席処理し、注文QRを発行しました`);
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

  return (
    <div className="flex flex-col h-screen bg-muted/20">
      {/* 1. 上部ヘッダー */}
      <header className="h-14 border-b border-border bg-background px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <Tabs value={view} onValueChange={(v) => setView(v as any)}>
            <TabsList>
              <TabsTrigger value="floormap" className="gap-1.5">
                <LayoutGrid className="w-4 h-4" />
                フロアマップ
              </TabsTrigger>
              <TabsTrigger value="timeline" className="gap-1.5">
                <GanttChartSquare className="w-4 h-4" />
                タイムライン
              </TabsTrigger>
              <TabsTrigger value="list" className="gap-1.5">
                <List className="w-4 h-4" />
                予約一覧
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* 日付ナビゲーション ＋ 「今日」ボタン */}
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => changeDate(-1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Input
              type="date"
              value={currentDate}
              onChange={(e) => {
                if (e.target.value) setCurrentDate(e.target.value);
              }}
              className="h-8 w-[150px] font-mono text-sm"
            />
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => changeDate(1)}
            >
              <ChevronRight className="size-4" />
            </Button>

            {/* ★ 「今日」へ一発で戻るボタン */}
            <Button
              variant="outline"
              size="sm"
              className="h-8 px-2.5 text-xs"
              disabled={!currentDate || currentDate === getTodayBusinessDate()}
              onClick={() => setCurrentDate(getTodayBusinessDate())}
            >
              今日
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-3 text-sm text-muted-foreground">
            <span>
              予約: <strong className="text-foreground">{totalGroups}</strong> 組 /{' '}
              <strong className="text-foreground">{totalGuests}</strong> 名
            </span>
          </div>

          <Button onClick={() => handleOpenNewWithSlot()} className="gap-1.5">
            <Plus className="w-4 h-4" />
            新規予約
          </Button>
        </div>
      </header>

      {/* 2. DndContext をサイドバーとメインエリアの親に配置 */}
      <DndContext
        id="reservation-dnd-context" // ← この1行を追加するだけ！
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="flex flex-1 overflow-hidden">
          {/* 左サイドバー：未配席リスト */}
          <UnassignedSidebar
            reservations={unassignedReservations}
            onSelectReservation={handleSelectReservation}
          />

          {/* メインビュー表示領域 */}
          <main className="flex-1 min-w-0 p-4 overflow-y-auto">
            {view === 'timeline' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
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
                  <span>※ 左の未配席カードをタイムラインへドラッグして配席できます</span>
                </div>

                <ReservationTimeline
                  tables={tables} // ← MOCK_TABLES から変更
                  reservations={activeReservations} // ← reservations から変更
                  currentDate={currentDate} // ← この1行を追加
                  onSelectReservation={handleSelectReservation}
                  onClickEmptySlot={handleOpenNewWithSlot}
                  onResizeReservation={handleResizeReservation} // ★ ここに渡す！
                />
              </div>
            )}

            {view === 'floormap' && (
              <div className="h-full border-2 border-dashed border-border rounded-lg flex flex-col items-center justify-center text-muted-foreground p-8 text-center">
                <LayoutGrid className="w-10 h-10 mb-2 opacity-40" />
                <p className="font-medium text-foreground">既存のフロアマップコンポーネントをここに配置</p>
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
        <DragOverlay>
          {activeDragRes ? (
            <div
              style={{
                width: `${(activeDragRes.durationMinutes / SLOT_MINUTES) * SLOT_WIDTH_PX}px`,
              }}
              className="h-11 rounded-md border border-emerald-300 border-l-4 border-l-emerald-600 bg-emerald-50/95 text-emerald-950 px-2.5 py-1 text-xs shadow-xl flex items-center justify-between pointer-events-none"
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
          ) : null}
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
        <SheetContent hideOverlay className="sm:max-w-md flex flex-col justify-between overflow-y-auto shadow-2xl border-l-2 border-border">
          {selectedRes && !isEditing && (
            /* --- 閲覧モード --- */
            <>
              <div className="space-y-5">
                <div
                  className={`rounded-lg border border-l-4 p-4 shadow-xs ${!selectedRes.tableId && selectedRes.status !== 'canceled' && selectedRes.status !== 'paid' ? 'bg-amber-50/80 border-amber-300 border-l-amber-500' : isSelectedOvertime ? 'bg-red-50/80 border-red-300 border-l-red-600' : isSelectedWarning ? 'bg-orange-50/80 border-orange-300 border-l-orange-500' : selectedRes.status === 'confirmed' ? 'bg-emerald-50/70 border-emerald-200 border-l-emerald-500' : selectedRes.status === 'seated' ? 'bg-sky-50/70 border-sky-200 border-l-sky-600' : selectedRes.status === 'paid' ? 'bg-slate-100/80 border-slate-300 border-l-slate-400' : 'bg-muted/30 border-border border-l-destructive'}`}
                >
                  <SheetHeader className="p-0 space-y-2">
                    <div className="flex items-center justify-between pr-6">
                      <div className="flex items-center gap-2">
                        {!selectedRes.tableId && selectedRes.status !== 'canceled' && selectedRes.status !== 'paid' ? (
                          <Badge variant="outline" className="text-[11px] font-semibold bg-amber-500/15 text-amber-800 border-amber-500/30">
                            未配席（来店前）
                          </Badge>
                        ) : isSelectedOvertime ? (
                          <Badge variant="outline" className="text-[11px] font-semibold bg-red-600 text-white border-red-600">
                            時間超過
                          </Badge>
                        ) : isSelectedWarning ? (
                          <Badge variant="outline" className="text-[11px] font-semibold bg-orange-500/15 text-orange-800 border-orange-500/30">
                            まもなく終了
                          </Badge>
                        ) : (
                          <>
                            {selectedRes.status === 'confirmed' && (
                              <Badge variant="outline" className="text-[11px] font-semibold bg-emerald-500/10 text-emerald-700 border-emerald-500/20">
                                来店前
                              </Badge>
                            )}
                            {selectedRes.status === 'seated' && (
                              <Badge variant="outline" className="text-[11px] font-semibold bg-sky-500/15 text-sky-800 border-sky-500/20">
                                着席・QR発行済
                              </Badge>
                            )}
                            {selectedRes.status === 'paid' && (
                              <Badge variant="outline" className="text-[11px] font-semibold bg-slate-100 text-slate-600 border-slate-300">
                                会計済
                              </Badge>
                            )}
                            {selectedRes.status === 'canceled' && (
                              <Badge variant="destructive" className="text-[11px] font-semibold">
                                キャンセル済
                              </Badge>
                            )}
                          </>
                        )}
                        <span className="text-xs font-mono font-semibold text-muted-foreground">
                          {formatBusinessTime(selectedRes.startMinutes)} 〜（{selectedRes.durationMinutes}分）
                        </span>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1.5 h-7 px-2 text-xs hover:bg-background/80"
                        onClick={() => setIsEditing(true)}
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
                {/* ★ 2. ここのボタンに onClick と disabled を追加 */}
                {selectedRes.status === 'confirmed' && (
                  <Button
                    className="w-full gap-2 bg-sky-600 hover:bg-sky-700 text-white"
                    disabled={isSubmitting}
                    onClick={handleCheckInReservation}
                  >
                    <QrCode className="w-4 h-4" />
                    {isSubmitting ? '発行中...' : '来店処理＆注文用QRコードを発行'}
                  </Button>
                )}
                {selectedRes.status === 'seated' && (
                  <Button className="w-full gap-2" variant="secondary">
                    <CheckCircle2 className="w-4 h-4" />
                    お会計画面を開く（モバイルオーダー連携）
                  </Button>
                )}

                <div className="flex gap-2 w-full">
                  {/* 予約キャンセル（確認ダイアログ付き） */}
                  {selectedRes.status === 'confirmed' && (
                    <AlertDialog>
                      <AlertDialogTrigger
                        render={
                          <Button
                            variant="outline"
                            className="text-destructive hover:text-destructive hover:bg-destructive/10 gap-1.5"
                          />
                        }
                      >
                        <Trash2 className="w-4 h-4" />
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
                <SheetHeader>
                  <SheetTitle>予約内容の編集</SheetTitle>
                  <SheetDescription>日時・人数・テーブルやメモを変更できます。</SheetDescription>
                </SheetHeader>

                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-time">来店時間 *</Label>
                      <Input
                        id="edit-time"
                        type="time"
                        step={900}
                        required
                        value={editForm.time}
                        onChange={(e) => setEditForm({ ...editForm, time: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-duration">滞在予定</Label>
                      <Select
                        value={String(editForm.durationMinutes)}
                        onValueChange={(v) =>
                          setEditForm({ ...editForm, durationMinutes: Number(v ?? 90) })
                        }
                      >
                        <SelectTrigger id="edit-duration">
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

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-party">人数 *</Label>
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
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="edit-table">テーブル</Label>
                      <Select
                        value={editForm.tableId}
                        onValueChange={(v) =>
                          setEditForm({ ...editForm, tableId: v ?? 'unassigned' })
                        }
                      >
                        <SelectTrigger id="edit-table">
                          {/* ★ ここに変換後のラベルを渡すことで、IDではなく「未定」「T-1」が表示される */}
                          <SelectValue>{selectedEditTableLabel}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unassigned">未定（未配席リストへ）</SelectItem>
                          {tables.map((t) => (
                            <SelectItem key={t.id} value={t.id}>
                              {t.name}（定員{t.capacity}名）
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* お客様名 */}
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-name">お客様名（カタカナ） *</Label>
                    <Input
                      id="edit-name"
                      required
                      value={editForm.customerName}
                      onChange={(e) =>
                        setEditForm({ ...editForm, customerName: e.target.value })
                      }
                    />
                  </div>

                  {/* 電話番号 */}
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-phone">電話番号</Label>
                    <Input
                      id="edit-phone"
                      type="tel"
                      value={editForm.customerPhone}
                      onChange={(e) =>
                        setEditForm({ ...editForm, customerPhone: e.target.value })
                      }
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
                    <Label htmlFor="edit-note">メモ・特記事項</Label>
                    <Input
                      id="edit-note"
                      value={editForm.note}
                      onChange={(e) => setEditForm({ ...editForm, note: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <SheetFooter className="border-t border-border pt-4 mt-6 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setIsEditing(false)}
                >
                  キャンセル
                </Button>
                <Button type="submit" className="flex-1" disabled={isSubmitting}>
                  {isSubmitting ? '保存中...' : '変更を保存'}
                </Button>
              </SheetFooter>
            </form>
          )}
        </SheetContent>
      </Sheet>

      {/* 4. 新規予約登録用 Sheet */}
      <Sheet modal={false} open={isNewOpen} onOpenChange={setIsNewOpen}>
        <SheetContent hideOverlay className="sm:max-w-md flex flex-col justify-between overflow-y-auto shadow-2xl border-l-2 border-border">
          <form onSubmit={handleCreateReservation} className="flex flex-col justify-between h-full">
            <div className="space-y-5">
              <SheetHeader>
                <SheetTitle>新規予約の登録</SheetTitle>
                <SheetDescription>
                  電話・店頭での予約を手入力で登録します。
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-4">
                {/* 来店時間 ＆ 滞在時間 */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="res-time">来店時間 *</Label>
                    <Input
                      id="res-time"
                      type="time"
                      step={900}
                      required
                      value={newForm.time}
                      onChange={(e) => setNewForm({ ...newForm, time: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="res-duration">滞在予定</Label>
                    <Select
                      value={String(newForm.durationMinutes)}
                      onValueChange={(v) =>
                        setNewForm({ ...newForm, durationMinutes: Number(v ?? 90) })
                      }
                    >
                      <SelectTrigger id="res-duration">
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
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="res-party">人数 *</Label>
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
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="res-table">テーブル</Label>
                    <Select
                      value={newForm.tableId}
                      onValueChange={(val) => {
                        if (val) setNewForm({ ...newForm, tableId: val });
                      }}
                    >
                      <SelectTrigger className="w-full">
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

                {/* お客様名 */}
                <div className="space-y-1.5">
                  <Label htmlFor="res-name">お客様名（カタカナ） *</Label>
                  <Input
                    id="res-name"
                    required
                    placeholder="例：ヤマダ タロウ"
                    value={newForm.customerName}
                    onChange={(e) => setNewForm({ ...newForm, customerName: e.target.value })}
                  />
                </div>

                {/* 電話番号 */}
                <div className="space-y-1.5">
                  <Label htmlFor="res-phone">電話番号</Label>
                  <Input
                    id="res-phone"
                    type="tel"
                    placeholder="例：090-1234-5678"
                    value={newForm.customerPhone}
                    onChange={(e) => setNewForm({ ...newForm, customerPhone: e.target.value })}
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
                  <Label htmlFor="res-note">メモ・特記事項</Label>
                  <Input
                    id="res-note"
                    placeholder="席の希望、コース内容、プレート名など"
                    value={newForm.note}
                    onChange={(e) => setNewForm({ ...newForm, note: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <SheetFooter className="border-t border-border pt-4 mt-6">
              <Button
                type="submit"
                disabled={isSubmitting}
                className={`w-full text-white ${newForm.tableId === 'unassigned' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}>
                {isSubmitting
                  ? '登録中...'
                  : newForm.tableId === 'unassigned'
                    ? '未配席リストに登録する'
                    : 'この席に予約を登録する'}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
