import { Reservation, ReservationStatus, START_HOUR } from '@/types/reservation';

export interface ReservationRow {
  id: string;
  table_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  party_size: number;
  reservation_date: string;
  start_minutes: number;
  duration_minutes: number;
  status: ReservationStatus;
  staff: string | null;
  has_birthday: boolean;
  has_allergy: boolean;
  note: string | null;
  // Supabase のリレーション取得または結合用
  table_sessions?: { started_at: string; status: string }[] | null;
}

// ISO文字列(started_at)を営業開始からの経過分数に変換するヘルパー
export function isoToBusinessMinutes(isoString: string): number {
  const jst = new Date(
    new Date(isoString).toLocaleString('en-US', { timeZone: 'Asia/Tokyo' })
  );
  const rawHour = jst.getHours();
  const adjustedHour = rawHour < START_HOUR ? rawHour + 24 : rawHour;
  return (adjustedHour - START_HOUR) * 60 + jst.getMinutes();
}

export function mapRowToReservation(row: ReservationRow): Reservation {
  // 紐づくセッションのうち最新のものを取得（closed でないもの優先、なければ先頭）
  const sessions = row.table_sessions ?? [];
  const targetSession =
    sessions.find((s) => s.status !== 'closed') ?? sessions[0];

  const actualStartMinutes =
    (row.status === 'seated' || row.status === 'paid') && targetSession?.started_at
      ? isoToBusinessMinutes(targetSession.started_at)
      : undefined;

  return {
    id: row.id,
    tableId: row.table_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone ?? undefined,
    partySize: row.party_size,
    startMinutes: row.start_minutes,
    actualStartMinutes,
    durationMinutes: row.duration_minutes,
    status: row.status,
    staff: row.staff ?? undefined,
    hasBirthday: row.has_birthday,
    hasAllergy: row.has_allergy,
    note: row.note ?? undefined,
  };
}
