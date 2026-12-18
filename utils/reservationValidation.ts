import { Reservation, Table } from '@/types/reservation';

export interface ValidationResult {
  isValid: boolean;
  errorType?: 'OVERLAP' | 'OUT_OF_HOURS';
  message?: string;
  isOverCapacity?: boolean;
}

/**
 * 予約の配置・時間変更が有効かチェックする関数
 */
export function validateReservationPlacement({
  targetReservationId,
  targetTableId,
  newStartMinutes,
  newDurationMinutes,
  partySize,
  allReservations,
  tables,
  maxMinutes = 7 * 60, // 17:00〜24:00 (420分) の場合
}: {
  targetReservationId: string;
  targetTableId: string;
  newStartMinutes: number;
  newDurationMinutes: number;
  partySize: number;
  allReservations: Reservation[];
  tables: Table[];
  maxMinutes?: number;
}): ValidationResult {
  const newEndMinutes = newStartMinutes + newDurationMinutes;

  // 1. 営業時間外チェック
  if (newStartMinutes < 0 || newEndMinutes > maxMinutes) {
    return {
      isValid: false,
      errorType: 'OUT_OF_HOURS',
      message: '営業時間外には配置できません。',
    };
  }

  // 2. ダブルブッキング（時間重複）チェック
  // 同じテーブルの「自分自身」と「キャンセル済み」以外の予約と比較
  const sameTableReservations = allReservations.filter(
    (r) =>
      r.tableId === targetTableId &&
      r.id !== targetReservationId &&
      r.status !== 'canceled'
  );

  const overlappingReservation = sameTableReservations.find((existing) => {
    const existingStart = existing.startMinutes;
    const existingEnd = existing.startMinutes + existing.durationMinutes;
    // 区間の重複判定: (開始A < 終了B) かつ (終了A > 開始B)
    // ※ 19:00終了 と 19:00開始 はちょうど入れ替わりなので重複とみなさない
    return newStartMinutes < existingEnd && newEndMinutes > existingStart;
  });

  if (overlappingReservation) {
    return {
      isValid: false,
      errorType: 'OVERLAP',
      message: `同じ時間帯に「${overlappingReservation.customerName}」の予約が入っています。`,
    };
  }

  // 3. 定員オーバーチェック（警告レベル：配置自体は許可する）
  const targetTable = tables.find((t) => t.id === targetTableId);
  const isOverCapacity = targetTable ? partySize > targetTable.capacity : false;

  return {
    isValid: true,
    isOverCapacity,
    message: isOverCapacity
      ? `注意：${targetTable?.name}の定員（${targetTable?.capacity}名）を${
          partySize - (targetTable?.capacity ?? 0)
        }名オーバーしています。`
      : undefined,
  };
}
