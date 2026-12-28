"use client";

import React, { useState, useEffect, startTransition } from "react";
// 1. import に TouchSensor を追加
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  TouchSensor, // ← これを追加！
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { DraggableTable, TableItem, TableShape } from "./DraggableTable";
import { TableActionModal, HallStaff } from "./TableActionModal";
import { supabase } from "@/lib/supabase"; // ← lib/supabase に作った場合は "@/lib/supabase" に変更
// 既存の import の下に以下を追加
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Settings2,
  Check,
  Plus,
  Users,
  Utensils,
  PieChart,
  Sparkles,
  MoveHorizontal,
} from "lucide-react";
import { START_HOUR } from '@/types/reservation';
import { getTodayBusinessDate } from '@/utils/timeHelper';
import { toast } from 'sonner'
import { formatBusinessTime } from '@/utils/timeHelper';

// 1. セッション情報の型定義を追加
export type ActiveSession = {
  id: string;
  table_id: string;
  session_token: string;
  guest_count: number;
  started_at: string;
  limit_minutes: number;
  staff: string | null;
  memo: string | null;
  reservation_id: string | null;
};

// 2. restaurant_tables のマッピング（滞在情報はセッション側から合体させるため基本値のみ）
const mapRowToTable = (row: any): TableItem => ({
  id: row.id,
  name: row.name,
  capacity: row.capacity,
  shape: row.shape,
  isVertical: row.is_vertical,
  x: row.x,
  y: row.y,
  status: row.status,
  seatedAt: null,
  limitMinutes: row.limit_minutes,
  guests: undefined,
  staff: undefined,
  memo: undefined,
});

// TableBoardProps に hallStaffList を追加
interface TableBoardProps {
  initialTables: TableItem[];
  initialSessionsMap: Record<string, ActiveSession>;
  hallStaffList: HallStaff[];
  currentUserName: string; // ← 追加
  isAdmin: boolean;
}

export function TableBoard({
  initialTables,
  initialSessionsMap,
  hallStaffList,
  currentUserName, // ← 追加
  isAdmin,
}: TableBoardProps) {
  const [rawTables, setRawTables] = useState<TableItem[]>(initialTables);
  const [sessionsByTableId, setSessionsByTableId] = useState<Record<string, ActiveSession>>(initialSessionsMap);

  // アクティブなセッション一覧を取得（新しいカラムも含めて取得）
  const fetchActiveSessions = async () => {
    const { data } = await supabase
      .from("table_sessions")
      .select("id, table_id, session_token, guest_count, started_at, limit_minutes, staff, memo, reservation_id")
      .eq("status", "active");

    if (data) {
      const map: Record<string, ActiveSession> = {};
      data.forEach((s) => {
        map[s.table_id] = s;
      });
      setSessionsByTableId(map);
    }
  };

  // DBから全テーブルを取得する関数
  const fetchTables = async () => {
    const { data } = await supabase
      .from("restaurant_tables")
      .select("*")
      .order("created_at", { ascending: true });
    if (data) setRawTables(data.map(mapRowToTable));
  };

  useEffect(() => {
    fetchTables();
    fetchActiveSessions();

    // restaurant_tables と table_sessions の両方をリアルタイム監視
    const channel = supabase
      .channel("tables-and-sessions-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "restaurant_tables" },
        () => fetchTables()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "table_sessions" },
        () => fetchActiveSessions()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // ★ rawTables と sessionsByTableId を合体させて画面用の tables を生成
  const tables: TableItem[] = rawTables.map((t) => {
    const session = sessionsByTableId[t.id];
    if (t.status === "occupied" && session) {
      return {
        ...t,
        seatedAt: new Date(session.started_at).getTime(),
        guests: session.guest_count,
        limitMinutes: session.limit_minutes ?? t.limitMinutes,
        staff: session.staff ?? undefined,
        memo: session.memo ?? undefined,
      };
    }
    return t;
  });

  const [isEditMode, setIsEditMode] = useState(false);
  // ↓ 初期値を Date.now() ではなく null にする
  const [now, setNow] = useState<number | null>(null);
  // ↓ モーダルで開いているテーブルIDを保持するstateを追加
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);

  useEffect(() => {
    // マウント直後に現在時刻をセット
    startTransition(() => {
      setNow(Date.now());
    });
    // 1秒ごとに更新
    const timer = setInterval(() => {
      startTransition(() => {
        setNow(Date.now());
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // 2. PCのマウス操作(PointerSensor)とスマホの指操作(TouchSensor)の両方を登録
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(TouchSensor, {
      // スマホでは「指を0.15秒（150ms）長押ししてから動かす」とドラッグ開始にする
      // （これにより、サッとスワイプする時は画面スクロール、長押しして動かすと席移動と区別できます）
      activationConstraint: {
        delay: 150,
        tolerance: 5,
      },
    })
  );

  // ドラッグ終了時に20pxグリッドに吸着させて座標更新
  // 1. ドラッグ移動のDB保存
  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, delta } = event;
    const target = tables.find((t) => t.id === active.id);
    if (!target) return;

    const newX = Math.round(Math.max(0, target.x + delta.x) / 20) * 20;
    const newY = Math.round(Math.max(0, target.y + delta.y) / 20) * 20;

    setRawTables((prev) => prev.map((t) => (t.id === target.id ? { ...t, x: newX, y: newY } : t)));
    await supabase.from("restaurant_tables").update({ x: newX, y: newY }).eq("id", target.id);
  };

  // 2. 新規テーブル追加のDB保存
  const handleAddTable = async (shape: TableShape) => {
    const count = tables.length + 1;
    const presets = {
      counter: { name: `C-${count}`, capacity: 1, limit_minutes: 60 },
      table2: { name: `T-${count}`, capacity: 2, limit_minutes: 90 },
      table4: { name: `T-${count}`, capacity: 4, limit_minutes: 120 },
    };
    const newRow = {
      id: `t-${Date.now()}`,
      name: presets[shape].name,
      capacity: presets[shape].capacity,
      shape,
      is_vertical: false,
      x: 20,
      y: 20,
      status: "available",
      limit_minutes: presets[shape].limit_minutes,
    };

    setRawTables((prev) => [...prev, mapRowToTable(newRow)]);
    await supabase.from("restaurant_tables").insert(newRow);
  };

  // 3. 回転・削除のDB保存
  const handleRotateTable = async (id: string) => {
    const target = tables.find((t) => t.id === id);
    if (!target) return;
    const nextVal = !target.isVertical;
    setRawTables((prev) => prev.map((t) => (t.id === id ? { ...t, isVertical: nextVal } : t)));
    await supabase.from("restaurant_tables").update({ is_vertical: nextVal }).eq("id", id);
  };

  const handleDeleteTable = async (id: string) => {
    setRawTables((prev) => prev.filter((t) => t.id !== id));
    await supabase.from("restaurant_tables").delete().eq("id", id);
  };

  // テーブルクリック時：編集モードでなければモーダルを開く
  const handleTableClick = (id: string) => {
    if (isEditMode) return;
    setSelectedTableId(id);
  };

  // 4. 着席確定のDB保存（ウォークイン予約も自動生成してタイムラインに連動）
  // 4. 着席確定のDB保存（後ろの予約重複チェック ＋ ウォークイン予約自動生成）
  const handleSeat = async (guests: number, limit: number, staff: string, memo: string) => {
    if (!selectedTableId) return;

    const todayDate = getTodayBusinessDate();

    // 1. 日本時間基準の現在時刻から start_minutes を計算
    const jstNow = new Date(
      new Date().toLocaleString("en-US", { timeZone: "Asia/Tokyo" })
    );
    const rawHour = jstNow.getHours();
    const adjustedHour = rawHour < START_HOUR ? rawHour + 24 : rawHour;
    const startMinutes = (adjustedHour - START_HOUR) * 60 + jstNow.getMinutes();
    const endMinutes = startMinutes + limit;

    // 2. このテーブルに入っている本日の有効な予約と時間が被らないかチェック
    const { data: existingReservations } = await supabase
      .from("reservations")
      .select("id, customer_name, start_minutes, duration_minutes")
      .eq("table_id", selectedTableId)
      .eq("reservation_date", todayDate)
      .in("status", ["confirmed", "seated"]);

    const conflict = (existingReservations ?? []).find((r) => {
      const rStart = r.start_minutes;
      const rEnd = r.start_minutes + r.duration_minutes;
      return startMinutes < rEnd && endMinutes > rStart;
    });

    if (conflict) {
      const availableMins = conflict.start_minutes - startMinutes;
      const timeText = formatBusinessTime(conflict.start_minutes);
      if (availableMins > 0) {
        toast.error(
          `${timeText}〜「${conflict.customer_name}」様の予約があるため案内できません（残り約${availableMins}分）`
        );
      } else {
        toast.error(
          `現在「${conflict.customer_name}」様の予約時間帯（${timeText}〜）のため案内できません`
        );
      }
      return;
    }

    const nowIso = new Date().toISOString();

    // 3. 既存の未終了セッションがあれば閉じる
    await supabase
      .from("table_sessions")
      .update({ status: "closed", closed_at: nowIso })
      .eq("table_id", selectedTableId)
      .neq("status", "closed");

    // 4. タイムライン表示用のウォークイン予約レコードを作成
    const { data: walkInRes } = await supabase
      .from("reservations")
      .insert({
        table_id: selectedTableId,
        customer_name: staff ? `ウォークイン（${staff}）` : "ウォークイン",
        party_size: guests,
        reservation_date: todayDate,
        start_minutes: startMinutes,
        duration_minutes: limit,
        status: "seated",
        staff: staff || null, // ← ここを追加！
        note: memo || null,
      })
      .select("id")
      .single();

    // 5. table_sessions に滞在情報・制限時間・担当者・メモ・reservation_id をまとめて保存
    const { data: newSession } = await supabase
      .from("table_sessions")
      .insert({
        table_id: selectedTableId,
        reservation_id: walkInRes?.id ?? null,
        guest_count: guests,
        limit_minutes: limit,
        staff: staff || null,
        memo: memo || null,
        started_at: nowIso,
        status: "active",
      })
      .select("id, table_id, session_token, guest_count, started_at, limit_minutes, staff, memo, reservation_id")
      .single();

    if (newSession) {
      setSessionsByTableId((prev) => ({
        ...prev,
        [selectedTableId]: newSession,
      }));
    }

    // 6. restaurant_tables はステータスのみ occupied に更新
    setRawTables((prev) =>
      prev.map((t) => (t.id === selectedTableId ? { ...t, status: "occupied" } : t))
    );
    await supabase
      .from("restaurant_tables")
      .update({ status: "occupied" })
      .eq("id", selectedTableId);
  };

  // 5. お会計のDB保存
  const handleCheckout = async () => {
    if (!selectedTableId) return;
    const activeSession = sessionsByTableId[selectedTableId];

    setRawTables((prev) =>
      prev.map((t) => (t.id === selectedTableId ? { ...t, status: "cleaning" } : t))
    );
    setSelectedTableId(null);

    await supabase
      .from("restaurant_tables")
      .update({ status: "cleaning" })
      .eq("id", selectedTableId);

    if (activeSession) {
      await supabase
        .from("table_sessions")
        .update({
          status: "closed",
          closed_at: new Date().toISOString(),
          is_calling: false,
        })
        .eq("id", activeSession.id);

      // もし予約と紐づいていたセッションなら、予約ステータスも 'paid' に更新
      if (activeSession.reservation_id) {
        await supabase
          .from("reservations")
          .update({ status: "paid" })
          .eq("id", activeSession.reservation_id);
      }

      setSessionsByTableId((prev) => {
        const next = { ...prev };
        delete next[selectedTableId];
        return next;
      });
    }
  };

  // 6. 片付け完了のDB保存
  const handleCleanComplete = async () => {
    if (!selectedTableId) return;

    setRawTables((prev) =>
      prev.map((t) => (t.id === selectedTableId ? { ...t, status: "available" } : t))
    );
    setSelectedTableId(null);

    await supabase
      .from("restaurant_tables")
      .update({ status: "available" })
      .eq("id", selectedTableId);
  };

  // 7. 時間延長・短縮のDB保存（table_sessions と reservations の両方を更新）
  // 7. 時間延長・短縮のDB保存（後ろの予約との重複チェック付き）
  const handleExtendTime = async (addMinutes: number) => {
    if (!selectedTableId) return;
    const activeSession = sessionsByTableId[selectedTableId];
    if (!activeSession) return;

    const nextLimit = Math.max(1, activeSession.limit_minutes + addMinutes);

    // 延長（addMinutes > 0）の場合は、同じ席の後ろの予約と重ならないかチェック
    if (addMinutes > 0) {
      const todayDate = getTodayBusinessDate();

      // セッション開始時刻から、現在の予約の開始分数（start_minutes）を算出
      const startedJst = new Date(
        new Date(activeSession.started_at).toLocaleString("en-US", {
          timeZone: "Asia/Tokyo",
        })
      );
      const rawHour = startedJst.getHours();
      const adjustedHour = rawHour < START_HOUR ? rawHour + 24 : rawHour;
      const currentStartMinutes =
        (adjustedHour - START_HOUR) * 60 + startedJst.getMinutes();
      const nextEndMinutes = currentStartMinutes + nextLimit;

      // 同じテーブルの本日予約（キャンセル済・会計済・自分自身を除く）を取得
      let query = supabase
        .from("reservations")
        .select("id, customer_name, start_minutes, duration_minutes")
        .eq("table_id", selectedTableId)
        .eq("reservation_date", todayDate)
        .in("status", ["confirmed", "seated"]);

      if (activeSession.reservation_id) {
        query = query.neq("id", activeSession.reservation_id);
      }

      const { data: otherReservations } = await query;

      const conflict = (otherReservations ?? []).find((r) => {
        const rStart = r.start_minutes;
        const rEnd = r.start_minutes + r.duration_minutes;
        return currentStartMinutes < rEnd && nextEndMinutes > rStart;
      });

      if (conflict) {
        const startH = Math.floor((START_HOUR * 60 + conflict.start_minutes) / 60) % 24;
        const startM = (START_HOUR * 60 + conflict.start_minutes) % 60;
        const timeText = `${String(startH).padStart(2, "0")}:${String(startM).padStart(2, "0")}`;

        toast.error(
          `${timeText}〜「${conflict.customer_name}」様の予約が入っているため延長できません`
        );
        return;
      }
    }

    // 重複がなければセッションと予約の滞在時間を更新
    setSessionsByTableId((prev) => ({
      ...prev,
      [selectedTableId]: { ...activeSession, limit_minutes: nextLimit },
    }));

    await supabase
      .from("table_sessions")
      .update({ limit_minutes: nextLimit })
      .eq("id", activeSession.id);

    if (activeSession.reservation_id) {
      await supabase
        .from("reservations")
        .update({ duration_minutes: nextLimit })
        .eq("id", activeSession.reservation_id);
    }
  };

  // 現在選択されているテーブルのデータを取得
  const selectedTable = tables.find((t) => t.id === selectedTableId) || null;

  // ▼ ここから追加：ダッシュボード用のリアルタイム集計
  const totalTables = tables.length;
  const availableCount = tables.filter((t) => t.status === "available").length;
  const occupiedTables = tables.filter((t) => t.status === "occupied");
  const cleaningCount = tables.filter((t) => t.status === "cleaning").length;

  // 現在の総来客数（食事中テーブルの guests を合計）
  const currentGuests = occupiedTables.reduce(
    (sum, t) => sum + (t.guests ?? t.capacity),
    0
  );

  // 稼働率（満席率 %）
  const occupancyRate =
    totalTables > 0 ? Math.round((occupiedTables.length / totalTables) * 100) : 0;
  // ▲ ここまで追加

  return (
    // ① Navbar・他ページとコンテナ幅・余白を完全統一
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* ヘッダー・モード切替 */}
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            フロア・テーブル管理
          </h1>
          <p className="text-sm text-muted-foreground">
            {isEditMode
              ? '席の追加・回転・削除、ドラッグでの配置変更ができます'
              : 'テーブルをクリックして案内・延長・お会計を操作します'}
          </p>
        </div>

        {/* ② 他ページのヘッダーボタンと高さを合わせるため size="sm" を指定 */}
        {isAdmin && (
          <Button
            size="sm"
            variant={isEditMode ? 'default' : 'outline'}
            onClick={() => setIsEditMode(!isEditMode)}
          >
            {isEditMode ? (
              <>
                <Check className="size-4 mr-1.5" />
                レイアウト編集を完了
              </>
            ) : (
              <>
                <Settings2 className="size-4 mr-1.5" />
                座席レイアウトを編集
              </>
            )}
          </Button>
        )}
      </div>

      {/* ヘッダーダッシュボード */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="shadow-xs">
          <CardContent className="p-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>空席（案内可能）</span>
              <Utensils className="size-3.5 text-emerald-600" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-2xl font-bold text-emerald-600">{availableCount}</span>
              <span className="text-xs text-muted-foreground">/ {totalTables} 卓</span>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardContent className="p-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>現在の在店人数</span>
              <Users className="size-3.5 text-sky-600" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-2xl font-bold text-sky-600">{currentGuests}</span>
              <span className="text-xs text-muted-foreground">名</span>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-xs">
          <CardContent className="p-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>テーブル稼働率</span>
              <PieChart className="size-3.5 text-muted-foreground" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span className="text-2xl font-bold text-foreground">{occupancyRate}</span>
              <span className="text-xs text-muted-foreground">%</span>
            </div>
          </CardContent>
        </Card>

        <Card
          className={`shadow-xs transition-colors ${cleaningCount > 0 ? 'bg-amber-50/70 border-amber-300' : ''
            }`}
        >
          <CardContent className="p-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>片付け待ち</span>
              <Sparkles
                className={`size-3.5 ${cleaningCount > 0 ? 'text-amber-600' : 'text-muted-foreground'
                  }`}
              />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span
                className={`text-2xl font-bold ${cleaningCount > 0 ? 'text-amber-600' : 'text-muted-foreground'
                  }`}
              >
                {cleaningCount}
              </span>
              <span className="text-xs text-muted-foreground">卓</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 編集モード時のみ表示される追加ツールバー（シフト表のパレットと統一） */}
      {isAdmin && isEditMode && (
        <div className="p-3.5 rounded-lg border border-border bg-muted/40 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground mr-1">
            席を追加する：
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleAddTable('counter')}
            className="bg-background"
          >
            <Plus className="size-3.5 mr-1" />
            カウンター (1名)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleAddTable('table2')}
            className="bg-background"
          >
            <Plus className="size-3.5 mr-1" />
            2名テーブル
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleAddTable('table4')}
            className="bg-background"
          >
            <Plus className="size-3.5 mr-1" />
            4名テーブル
          </Button>
        </div>
      )}

      {/* スマホ画面時のみ表示される横スクロール案内 */}
      <p className="text-xs text-muted-foreground sm:hidden flex items-center justify-end gap-1">
        <MoveHorizontal className="size-3.5" />
        <span>左右にスワイプしてフロア全体を見渡せます</span>
      </p>

      {/* ③ フロアマップ：PCではコンテナ幅いっぱいに広がり、スマホでは横スクロール */}
      <div
        className="w-full overflow-x-auto rounded-xl border border-border bg-card shadow-xs"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        <div
          className="relative w-full min-w-[900px]"
          style={{
            height: '560px',
            ...(isEditMode
              ? {
                backgroundImage:
                  'linear-gradient(to right, rgba(148, 163, 184, 0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.25) 1px, transparent 1px)',
                backgroundSize: '20px 20px',
              }
              : {}),
          }}
        >
          <DndContext
            id="table-dnd-context"
            sensors={sensors}
            onDragEnd={handleDragEnd}
          >
            {tables.map((table) => (
              <DraggableTable
                key={table.id}
                table={table}
                isEditMode={isAdmin && isEditMode}
                now={now}
                onClick={() => handleTableClick(table.id)}
                onRotate={() => handleRotateTable(table.id)}
                onDelete={() => handleDeleteTable(table.id)}
              />
            ))}
          </DndContext>
        </div>
      </div>

      {/* 操作・詳細モーダル */}
      {selectedTable && (
        <TableActionModal
          table={selectedTable}
          activeSession={selectedTable ? sessionsByTableId[selectedTable.id] ?? null : null}
          hallStaffList={hallStaffList}
          currentUserName={currentUserName} // ← 追加
          onClose={() => setSelectedTableId(null)}
          onSeat={handleSeat}
          onCheckout={handleCheckout}
          onCleanComplete={handleCleanComplete}
          onExtendTime={handleExtendTime}
        />
      )}
    </div>
  );
}

