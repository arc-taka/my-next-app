export type ReservationStatus = 'confirmed' | 'seated' | 'paid' | 'canceled';

export interface Table {
  id: string;
  name: string;
  capacity: number;
  limitMinutes?: number; // restaurant_tables.limit_minutes 用
}

export interface Reservation {
  id: string;
  tableId: string | null;   // nullの場合は未配席
  customerName: string;
  customerPhone?: string;
  partySize: number;
  startMinutes: number;     // 営業開始からの経過分数（例: 17:00開始で18:30なら 90）
  actualStartMinutes?: number; // ★ 追加：実際の来店開始分数（table_sessions.started_at から算出）
  durationMinutes: number;  // 滞在予定分数（例: 120）
  status: ReservationStatus;
  staff?: string;           // ← 追加（担当者名）
  hasBirthday?: boolean;
  hasAllergy?: boolean;
  note?: string;
}

// タイムラインのスケール設定（15分 = 24px の場合）
export const SLOT_MINUTES = 15;
export const SLOT_WIDTH_PX = 24;
export const START_HOUR = 8; // 8:00
export const END_HOUR = 32;   // 翌8:00 (12時間 = 48スロット)
export const TOTAL_SLOTS = ((END_HOUR - START_HOUR) * 60) / SLOT_MINUTES;
