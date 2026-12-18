import { Reservation, ReservationStatus } from '@/types/reservation';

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
  has_birthday: boolean;
  has_allergy: boolean;
  note: string | null;
}

export function mapRowToReservation(row: ReservationRow): Reservation {
  return {
    id: row.id,
    tableId: row.table_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone ?? undefined, // ← 追加
    partySize: row.party_size,
    startMinutes: row.start_minutes,
    durationMinutes: row.duration_minutes,
    status: row.status,
    hasBirthday: row.has_birthday,
    hasAllergy: row.has_allergy,
    note: row.note ?? undefined,
  };
}
