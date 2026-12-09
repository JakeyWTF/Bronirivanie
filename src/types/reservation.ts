export type TableZone = 'main' | 'bar' | 'vip' | 'terrace';
export type TableShape = 'round' | 'rect' | 'booth' | 'bar_stool';

export type ReservationStatus =
  | 'pending'
  | 'confirmed'
  | 'seated'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export type ReservationSource = 'phone' | 'walk_in' | 'web' | 'vip_concierge';
export type WaitlistZone = 'any' | TableZone;
export type WaitlistStatus = 'waiting' | 'seated' | 'cancelled' | 'expired';

export interface Venue {
  id: string;
  ownerId: string;
  name: string;
  city: string;
  openHour: number;
  closeHour: number;
  defaultDurationMinutes: number;
  seeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DiningTable {
  id: string;
  ownerId: string;
  venueId: string;
  label: string;
  zone: TableZone;
  seats: number;
  shape: TableShape;
  x: number;
  y: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Reservation {
  id: string;
  ownerId: string;
  venueId: string;
  tableId: string;
  guestId: string;
  guestName: string;
  guestPhone: string;
  partySize: number;
  date: string;
  startTime: string;
  durationMinutes: number;
  status: ReservationStatus;
  source: ReservationSource;
  deposit: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Guest {
  id: string;
  ownerId: string;
  venueId: string;
  name: string;
  phone: string;
  vip: boolean;
  visitsCount: number;
  lastVisitDate: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WaitlistEntry {
  id: string;
  ownerId: string;
  venueId: string;
  guestName: string;
  guestPhone: string;
  partySize: number;
  preferredZone: WaitlistZone;
  quotedMinutes: number;
  date: string;
  status: WaitlistStatus;
  assignedTableId: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const FIELD_LIMITS = {
  idMax: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  venueNameMax: 100,
  cityMax: 80,
  tableLabelMax: 20,
  guestNameMax: 100,
  phoneMin: 3,
  phoneMax: 32,
  notesMax: 400,
  waitlistNotesMax: 300,
  datePattern: /^\d{4}-\d{2}-\d{2}$/,
  timePattern: /^\d{2}:\d{2}$/,
  minSeats: 1,
  maxSeats: 24,
  minParty: 1,
  maxParty: 30,
  minDuration: 30,
  maxDuration: 480,
} as const;

export const ZONE_LABELS: Record<TableZone, string> = {
  main: 'Основной зал',
  bar: 'Барная стойка',
  vip: 'VIP-лаунж',
  terrace: 'Терраса',
};

export const STATUS_LABELS: Record<ReservationStatus, string> = {
  pending: 'Ожидает подтверждения',
  confirmed: 'Подтверждена',
  seated: 'Гости за столом',
  completed: 'Завершена',
  cancelled: 'Отменена',
  no_show: 'Не пришли',
};

export const SOURCE_LABELS: Record<ReservationSource, string> = {
  phone: 'Телефон',
  walk_in: 'С порога',
  web: 'Онлайн',
  vip_concierge: 'Консьерж',
};
