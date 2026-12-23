import { START_HOUR } from '@/types/reservation';

// フォーム入力("01:30") -> 営業開始からの経過分数 (8:00開始の場合、01:30は翌日扱いで 1050分)
export function timeStringToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  const adjustedHours = hours < START_HOUR ? hours + 24 : hours;
  return (adjustedHours - START_HOUR) * 60 + minutes;
}

// 経過分数 -> <input type="time"> 用の "00:00"〜"23:59" 形式
export function minutesToTimeString(startMinutes: number): string {
  const totalMins = START_HOUR * 60 + startMinutes;
  const h = Math.floor(totalMins / 60) % 24;
  const m = totalMins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// 画面表示用の時刻フォーマット（例: 8:00 -> "08:00", 24:30 -> "翌0:30"）
export function formatBusinessTime(startMinutes: number): string {
  const totalMins = START_HOUR * 60 + startMinutes;
  const rawHour = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  const minStr = String(m).padStart(2, '0');

  if (rawHour >= 24) {
    return `翌${rawHour - 24}:${minStr}`;
  }
  return `${String(rawHour).padStart(2, '0')}:${minStr}`;
}

// 時間軸ヘッダー用の時刻フォーマット（例: 8 -> "08:00", 24 -> "翌0:00"）
export function formatHourLabel(hour: number): string {
  if (hour >= 24) {
    return `翌${hour - 24}:00`;
  }
  return `${String(hour).padStart(2, '0')}:00`;
}

// 営業日基準の「今日」を 'YYYY-MM-DD' で取得（日本時間固定・START_HOUR未満は前日営業扱い）
export function getTodayBusinessDate(): string {
  const shifted = new Date(Date.now() - START_HOUR * 60 * 60 * 1000);
  return shifted
    .toLocaleDateString('ja-JP', {
      timeZone: 'Asia/Tokyo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    .replaceAll('/', '-');
}
