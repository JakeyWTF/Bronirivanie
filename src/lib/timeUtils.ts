import type { Reservation } from '../types/reservation';

export function getTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

const RU_MONTHS = [
  'янв', 'фев', 'мар', 'апр', 'май', 'июн',
  'июл', 'авг', 'сен', 'окт', 'ноя', 'дек',
];

const RU_WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export function formatRussianDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(y, m - 1, d);
  const today = getTodayDateStr();
  const label = `${RU_WEEKDAYS[dt.getDay()]}, ${d} ${RU_MONTHS[m - 1]}`;
  if (dateStr === today) return `Сегодня · ${label}`;
  return label;
}

export function timeToServiceMinutes(hhmm: string, openHour: number): number {
  const [hh, mm] = hhmm.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return openHour * 60;
  let adjustedHour = hh;
  if (adjustedHour < openHour) {
    adjustedHour += 24;
  }
  return adjustedHour * 60 + mm;
}

export function minutesToTimeStr(totalMinutes: number): string {
  const norm = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
  const hh = Math.floor(norm / 60);
  const mm = norm % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function formatEndTime(startTime: string, durationMinutes: number, openHour: number): string {
  const start = timeToServiceMinutes(startTime, openHour);
  return minutesToTimeStr(start + durationMinutes);
}

export function hasTimeOverlap(
  aStart: string,
  aDur: number,
  bStart: string,
  bDur: number,
  openHour: number
): boolean {
  const a0 = timeToServiceMinutes(aStart, openHour);
  const a1 = a0 + aDur;
  const b0 = timeToServiceMinutes(bStart, openHour);
  const b1 = b0 + bDur;
  return a0 < b1 && b0 < a1;
}

export function getCurrentRoundedTime(openHour: number, closeHour: number): string {
  const now = new Date();
  let h = now.getHours();
  const m = now.getMinutes() >= 30 ? 30 : 0;
  const adj = h < openHour ? h + 24 : h;
  if (adj < openHour || adj >= closeHour) {
    return '19:30';
  }
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface TableLiveState {
  kind: 'free' | 'seated' | 'reserved' | 'soon';
  label: string;
  activeBooking: Reservation | null;
  nextBooking: Reservation | null;
}

export function computeTableLiveState(
  tableId: string,
  reservationsForDate: Reservation[],
  targetTime: string,
  openHour: number
): TableLiveState {
  const activeStatuses = new Set(['pending', 'confirmed', 'seated']);
  const tableBookings = reservationsForDate
    .filter((r) => r.tableId === tableId && activeStatuses.has(r.status))
    .sort(
      (a, b) =>
        timeToServiceMinutes(a.startTime, openHour) -
        timeToServiceMinutes(b.startTime, openHour)
    );

  const targetMin = timeToServiceMinutes(targetTime, openHour);

  const seatedNow = tableBookings.find(
    (r) =>
      r.status === 'seated' &&
      targetMin >= timeToServiceMinutes(r.startTime, openHour) - 30 &&
      targetMin < timeToServiceMinutes(r.startTime, openHour) + r.durationMinutes + 30
  ) || tableBookings.find((r) => r.status === 'seated');

  if (seatedNow) {
    const nextAfter = tableBookings.find(
      (r) => r.id !== seatedNow.id && timeToServiceMinutes(r.startTime, openHour) > targetMin
    ) || null;
    return {
      kind: 'seated',
      label: `Занят · ${seatedNow.guestName}`,
      activeBooking: seatedNow,
      nextBooking: nextAfter,
    };
  }

  const covering = tableBookings.find((r) => {
    const s = timeToServiceMinutes(r.startTime, openHour);
    return targetMin >= s && targetMin < s + r.durationMinutes;
  });

  if (covering) {
    return {
      kind: 'reserved',
      label: `Бронь ${covering.startTime}`,
      activeBooking: covering,
      nextBooking:
        tableBookings.find(
          (r) => r.id !== covering.id && timeToServiceMinutes(r.startTime, openHour) > targetMin
        ) || null,
    };
  }

  const upcomingSoon = tableBookings.find((r) => {
    const s = timeToServiceMinutes(r.startTime, openHour);
    return s > targetMin && s - targetMin <= 60;
  });

  if (upcomingSoon) {
    return {
      kind: 'soon',
      label: `Скоро · ${upcomingSoon.startTime}`,
      activeBooking: null,
      nextBooking: upcomingSoon,
    };
  }

  const nextLater =
    tableBookings.find((r) => timeToServiceMinutes(r.startTime, openHour) > targetMin) || null;

  return {
    kind: 'free',
    label: nextLater ? `Свободен до ${nextLater.startTime}` : 'Свободен',
    activeBooking: null,
    nextBooking: nextLater,
  };
}

export function clampStr(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export function buildShiftTimeSlots(openHour: number, closeHour: number): string[] {
  const slots: string[] = [];
  for (let h = openHour; h < closeHour; h++) {
    const hh = String(h % 24).padStart(2, '0');
    slots.push(`${hh}:00`);
    slots.push(`${hh}:30`);
  }
  return slots;
}
