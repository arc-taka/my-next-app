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
import { TableActionModal } from "./TableActionModal";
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

// DBの行データ(スネークケース)を画面用の型(キャメルケース)に変換する関数
const mapRowToTable = (row: any): TableItem => ({
  id: row.id,
  name: row.name,
  capacity: row.capacity,
  shape: row.shape,
  isVertical: row.is_vertical,
  x: row.x,
  y: row.y,
  status: row.status,
  seatedAt: row.seated_at ? Number(row.seated_at) : null,
  limitMinutes: row.limit_minutes,
  guests: row.guests ?? undefined,
  staff: row.staff ?? undefined,
  memo: row.memo ?? undefined,
});

export default function TableManagementPage() {
  const [tables, setTables] = useState<TableItem[]>([]);

  // ▼▼▼ ここから追加 ▼▼▼
  // 着席中テーブルのセッション情報（table_id をキーにして保持）
  const [sessionsByTableId, setSessionsByTableId] = useState<
    Record<string, { id: string; session_token: string }>
  >({});

  // アクティブなセッション一覧を取得
  const fetchActiveSessions = async () => {
    const { data } = await supabase
      .from("table_sessions")
      .select("id, table_id, session_token")
      .eq("status", "active");

    if (data) {
      const map: Record<string, { id: string; session_token: string }> = {};
      data.forEach((s) => {
        map[s.table_id] = { id: s.id, session_token: s.session_token };
      });
      setSessionsByTableId(map);
    }
  };
  // ▲▲▲ ここまで追加 ▲▲▲

  // DBから全テーブルを取得する関数
  const fetchTables = async () => {
    const { data } = await supabase
      .from("restaurant_tables")
      .select("*")
      .order("created_at", { ascending: true });
    if (data) setTables(data.map(mapRowToTable));
  };

  useEffect(() => {
    fetchTables();
    fetchActiveSessions(); // ← この1行を追加！

    // Supabaseのリアルタイム変更を監視して自動更新
    const channel = supabase
      .channel("tables-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "restaurant_tables" },
        () => fetchTables()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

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

    setTables((prev) => prev.map((t) => (t.id === target.id ? { ...t, x: newX, y: newY } : t)));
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

    setTables((prev) => [...prev, mapRowToTable(newRow)]);
    await supabase.from("restaurant_tables").insert(newRow);
  };

  // 3. 回転・削除のDB保存
  const handleRotateTable = async (id: string) => {
    const target = tables.find((t) => t.id === id);
    if (!target) return;
    const nextVal = !target.isVertical;
    setTables((prev) => prev.map((t) => (t.id === id ? { ...t, isVertical: nextVal } : t)));
    await supabase.from("restaurant_tables").update({ is_vertical: nextVal }).eq("id", id);
  };

  const handleDeleteTable = async (id: string) => {
    setTables((prev) => prev.filter((t) => t.id !== id));
    await supabase.from("restaurant_tables").delete().eq("id", id);
  };

  // テーブルクリック時：編集モードでなければモーダルを開く
  const handleTableClick = (id: string) => {
    if (isEditMode) return;
    setSelectedTableId(id);
  };

  // 4. 着席確定のDB保存
    const handleSeat = async (guests: number, limit: number, staff: string, memo: string) => {
    if (!selectedTableId) return
    const nowTime = Date.now()
    const updates = {
      status: "occupied",
      seated_at: nowTime,
      guests,
      limit_minutes: limit,
      staff,
      memo: memo || null,
    }

    // 1. 既存のテーブル状態更新
    setTables((prev) =>
      prev.map((t) =>
        t.id === selectedTableId
          ? { ...t, status: "occupied", seatedAt: nowTime, guests, limitMinutes: limit, staff, memo }
          : t
      )
    )
    await supabase.from("restaurant_tables").update(updates).eq("id", selectedTableId)

    // 2. ★追加：新しいテーブルセッション（QRトークン）を発行
    // （念のため古い未終了セッションがあれば閉じる）
    await supabase
      .from("table_sessions")
      .update({ status: "closed", closed_at: new Date().toISOString() })
      .eq("table_id", selectedTableId)
      .neq("status", "closed")

    const { data: newSession } = await supabase
      .from("table_sessions")
      .insert({
        table_id: selectedTableId,
        guest_count: guests,
        status: "active",
      })
      .select("id, table_id, session_token")
      .single()

    if (newSession) {
      setSessionsByTableId((prev) => ({
        ...prev,
        [selectedTableId]: { id: newSession.id, session_token: newSession.session_token },
      }))
    }
    // ※QRコードをすぐ見せたい場合は、ここで setSelectedTableId(null) を呼ばずモーダルを開いたままにするのも便利です！
    //setSelectedTableId(null);
  }

  // 5. お会計のDB保存
  const handleCheckout = async () => {
    if (!selectedTableId) return
    const activeSession = sessionsByTableId[selectedTableId]

    setTables((prev) =>
      prev.map((t) => (t.id === selectedTableId ? { ...t, status: "cleaning", seatedAt: null } : t))
    )
    setSelectedTableId(null)

    await supabase
      .from("restaurant_tables")
      .update({ status: "cleaning", seated_at: null })
      .eq("id", selectedTableId)

    // ★追加：セッションを終了し、過去のQRコードからの追加注文をブロック
    if (activeSession) {
      await supabase
        .from("table_sessions")
        .update({
          status: "closed",
          closed_at: new Date().toISOString(),
          is_calling: false,
        })
        .eq("id", activeSession.id)

      setSessionsByTableId((prev) => {
        const next = { ...prev }
        delete next[selectedTableId]
        return next
      })
    }
  }

  // 6. 片付け完了のDB保存（滞在制限時間も席タイプ別の初期値にリセット）
  const handleCleanComplete = async () => {
    if (!selectedTableId) return;

    const target = tables.find((t) => t.id === selectedTableId);
    const defaultLimits: Record<TableShape, number> = {
      counter: 60,
      table2: 60,
      table4: 60,
    };
    const defaultLimit = target ? defaultLimits[target.shape] : 90;

    setTables((prev) =>
      prev.map((t) =>
        t.id === selectedTableId
          ? {
              ...t,
              status: "available",
              seatedAt: null,
              limitMinutes: defaultLimit,
              guests: undefined,
              staff: undefined,
              memo: undefined,
            }
          : t
      )
    );
    setSelectedTableId(null);

    await supabase
      .from("restaurant_tables")
      .update({
        status: "available",
        seated_at: null,
        limit_minutes: defaultLimit,
        guests: null,
        staff: null,
        memo: null,
      })
      .eq("id", selectedTableId);
  };

  // 7. 時間延長・短縮のDB保存（モーダルは開いたまま）
  const handleExtendTime = async (addMinutes: number) => {
    const target = tables.find((t) => t.id === selectedTableId);
    if (!target) return;
    const nextLimit = Math.max(1, target.limitMinutes + addMinutes);

    setTables((prev) =>
      prev.map((t) => (t.id === target.id ? { ...t, limitMinutes: nextLimit } : t))
    );
    await supabase
      .from("restaurant_tables")
      .update({ limit_minutes: nextLimit })
      .eq("id", target.id);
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
          className={`shadow-xs transition-colors ${
            cleaningCount > 0 ? 'bg-amber-50/70 border-amber-300' : ''
          }`}
        >
          <CardContent className="p-3.5">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>片付け待ち</span>
              <Sparkles
                className={`size-3.5 ${
                  cleaningCount > 0 ? 'text-amber-600' : 'text-muted-foreground'
                }`}
              />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <span
                className={`text-2xl font-bold ${
                  cleaningCount > 0 ? 'text-amber-600' : 'text-muted-foreground'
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
      {isEditMode && (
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
          <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
            {tables.map((table) => (
              <DraggableTable
                key={table.id}
                table={table}
                isEditMode={isEditMode}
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

