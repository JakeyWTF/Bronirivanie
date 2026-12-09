import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  FIELD_LIMITS,
  type DiningTable,
  type Guest,
  type Reservation,
  type ReservationSource,
  type ReservationStatus,
  type TableShape,
  type TableZone,
  type Venue,
  type WaitlistEntry,
  type WaitlistStatus,
  type WaitlistZone,
} from '../types/reservation';
import { db, handleFirestoreError, OperationType } from './firebase';
import { clampStr } from './timeUtils';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export async function ensureUserVenue(uid: string): Promise<Venue> {
  const venuesPath = 'venues';
  try {
    const q = query(collection(db, venuesPath), where('ownerId', '==', uid), limit(1));
    const snap = await getDocs(q);
    if (!snap.empty) {
      const docSnap = snap.docs[0];
      return { id: docSnap.id, ...(docSnap.data() as Omit<Venue, 'id'>) };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, venuesPath);
  }

  const venueId = `venue_${uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'main'}`;
  const docPath = `venues/${venueId}`;
  const payload = {
    ownerId: uid,
    name: 'Час Пик · Гастробар',
    city: 'Москва',
    openHour: 12,
    closeHour: 26,
    defaultDurationMinutes: 120,
    seeded: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'venues', venueId), payload);
    return {
      id: venueId,
      ownerId: uid,
      name: payload.name,
      city: payload.city,
      openHour: payload.openHour,
      closeHour: payload.closeHour,
      defaultDurationMinutes: payload.defaultDurationMinutes,
      seeded: false,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, docPath);
  }
}

export async function updateVenueSettings(
  venueId: string,
  updates: {
    name: string;
    city: string;
    openHour: number;
    closeHour: number;
    defaultDurationMinutes: number;
  }
): Promise<void> {
  const path = `venues/${venueId}`;
  try {
    await updateDoc(doc(db, 'venues', venueId), {
      name: clampStr(updates.name, FIELD_LIMITS.venueNameMax) || 'Час Пик',
      city: clampStr(updates.city, FIELD_LIMITS.cityMax),
      openHour: Math.max(0, Math.min(23, Math.round(updates.openHour))),
      closeHour: Math.max(
        Math.round(updates.openHour) + 1,
        Math.min(28, Math.round(updates.closeHour))
      ),
      defaultDurationMinutes: Math.max(
        30,
        Math.min(240, Math.round(updates.defaultDurationMinutes))
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createTable(
  venueId: string,
  ownerId: string,
  input: {
    label: string;
    zone: TableZone;
    seats: number;
    shape: TableShape;
    x: number;
    y: number;
  }
): Promise<string> {
  const tableId = makeId('tbl');
  const path = `venues/${venueId}/tables/${tableId}`;
  try {
    await setDoc(doc(db, 'venues', venueId, 'tables', tableId), {
      ownerId,
      venueId,
      label: clampStr(input.label, FIELD_LIMITS.tableLabelMax) || 'С-1',
      zone: input.zone,
      seats: Math.max(FIELD_LIMITS.minSeats, Math.min(FIELD_LIMITS.maxSeats, Math.round(input.seats))),
      shape: input.shape,
      x: Math.max(4, Math.min(96, Number(input.x.toFixed(1)))),
      y: Math.max(5, Math.min(95, Number(input.y.toFixed(1)))),
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return tableId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateTableDetails(
  venueId: string,
  tableId: string,
  input: {
    label: string;
    zone: TableZone;
    seats: number;
    shape: TableShape;
    isActive: boolean;
  }
): Promise<void> {
  const path = `venues/${venueId}/tables/${tableId}`;
  try {
    await updateDoc(doc(db, 'venues', venueId, 'tables', tableId), {
      label: clampStr(input.label, FIELD_LIMITS.tableLabelMax) || 'С-1',
      zone: input.zone,
      seats: Math.max(FIELD_LIMITS.minSeats, Math.min(FIELD_LIMITS.maxSeats, Math.round(input.seats))),
      shape: input.shape,
      isActive: Boolean(input.isActive),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function moveTablePosition(
  venueId: string,
  tableId: string,
  x: number,
  y: number
): Promise<void> {
  const path = `venues/${venueId}/tables/${tableId}`;
  try {
    await updateDoc(doc(db, 'venues', venueId, 'tables', tableId), {
      x: Math.max(4, Math.min(96, Number(x.toFixed(1)))),
      y: Math.max(5, Math.min(95, Number(y.toFixed(1)))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeTable(venueId: string, tableId: string): Promise<void> {
  const path = `venues/${venueId}/tables/${tableId}`;
  try {
    await deleteDoc(doc(db, 'venues', venueId, 'tables', tableId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createReservation(
  venueId: string,
  ownerId: string,
  input: {
    tableId: string;
    guestId?: string;
    guestName: string;
    guestPhone: string;
    partySize: number;
    date: string;
    startTime: string;
    durationMinutes: number;
    status?: ReservationStatus;
    source: ReservationSource;
    deposit: number;
    notes: string;
  }
): Promise<string> {
  const reservationId = makeId('res');
  const path = `venues/${venueId}/reservations/${reservationId}`;
  try {
    await setDoc(doc(db, 'venues', venueId, 'reservations', reservationId), {
      ownerId,
      venueId,
      tableId: input.tableId,
      guestId: input.guestId || '',
      guestName: clampStr(input.guestName, FIELD_LIMITS.guestNameMax) || 'Гость',
      guestPhone: clampStr(input.guestPhone, FIELD_LIMITS.phoneMax) || '+7 900 000-00-00',
      partySize: Math.max(FIELD_LIMITS.minParty, Math.min(FIELD_LIMITS.maxParty, Math.round(input.partySize))),
      date: input.date,
      startTime: input.startTime,
      durationMinutes: Math.max(
        FIELD_LIMITS.minDuration,
        Math.min(FIELD_LIMITS.maxDuration, Math.round(input.durationMinutes))
      ),
      status: input.status || 'confirmed',
      source: input.source,
      deposit: Math.max(0, Math.min(1000000, Number(input.deposit) || 0)),
      notes: clampStr(input.notes, FIELD_LIMITS.notesMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return reservationId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateReservationDetails(
  venueId: string,
  reservationId: string,
  input: {
    tableId: string;
    guestId: string;
    guestName: string;
    guestPhone: string;
    partySize: number;
    date: string;
    startTime: string;
    durationMinutes: number;
    source: ReservationSource;
    deposit: number;
    notes: string;
  }
): Promise<void> {
  const path = `venues/${venueId}/reservations/${reservationId}`;
  try {
    await updateDoc(doc(db, 'venues', venueId, 'reservations', reservationId), {
      tableId: input.tableId,
      guestId: input.guestId || '',
      guestName: clampStr(input.guestName, FIELD_LIMITS.guestNameMax) || 'Гость',
      guestPhone: clampStr(input.guestPhone, FIELD_LIMITS.phoneMax) || '+7 900 000-00-00',
      partySize: Math.max(FIELD_LIMITS.minParty, Math.min(FIELD_LIMITS.maxParty, Math.round(input.partySize))),
      date: input.date,
      startTime: input.startTime,
      durationMinutes: Math.max(
        FIELD_LIMITS.minDuration,
        Math.min(FIELD_LIMITS.maxDuration, Math.round(input.durationMinutes))
      ),
      source: input.source,
      deposit: Math.max(0, Math.min(1000000, Number(input.deposit) || 0)),
      notes: clampStr(input.notes, FIELD_LIMITS.notesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateReservationStatus(
  venueId: string,
  reservationId: string,
  status: ReservationStatus,
  tableId?: string
): Promise<void> {
  const path = `venues/${venueId}/reservations/${reservationId}`;
  const payload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (tableId) {
    payload.tableId = tableId;
  }
  try {
    await updateDoc(doc(db, 'venues', venueId, 'reservations', reservationId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeReservation(venueId: string, reservationId: string): Promise<void> {
  const path = `venues/${venueId}/reservations/${reservationId}`;
  try {
    await deleteDoc(doc(db, 'venues', venueId, 'reservations', reservationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createGuest(
  venueId: string,
  ownerId: string,
  input: {
    name: string;
    phone: string;
    vip: boolean;
    notes: string;
    visitsCount?: number;
    lastVisitDate?: string;
  }
): Promise<string> {
  const guestId = makeId('gst');
  const path = `venues/${venueId}/guests/${guestId}`;
  try {
    await setDoc(doc(db, 'venues', venueId, 'guests', guestId), {
      ownerId,
      venueId,
      name: clampStr(input.name, FIELD_LIMITS.guestNameMax) || 'Гость',
      phone: clampStr(input.phone, FIELD_LIMITS.phoneMax) || '+7 900 000-00-00',
      vip: Boolean(input.vip),
      visitsCount: Math.max(0, Math.min(10000, Math.round(input.visitsCount ?? 1))),
      lastVisitDate: input.lastVisitDate || '',
      notes: clampStr(input.notes, FIELD_LIMITS.notesMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return guestId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateGuestDetails(
  venueId: string,
  guestId: string,
  input: {
    name: string;
    phone: string;
    vip: boolean;
    notes: string;
  }
): Promise<void> {
  const path = `venues/${venueId}/guests/${guestId}`;
  try {
    await updateDoc(doc(db, 'venues', venueId, 'guests', guestId), {
      name: clampStr(input.name, FIELD_LIMITS.guestNameMax) || 'Гость',
      phone: clampStr(input.phone, FIELD_LIMITS.phoneMax) || '+7 900 000-00-00',
      vip: Boolean(input.vip),
      notes: clampStr(input.notes, FIELD_LIMITS.notesMax),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeGuest(venueId: string, guestId: string): Promise<void> {
  const path = `venues/${venueId}/guests/${guestId}`;
  try {
    await deleteDoc(doc(db, 'venues', venueId, 'guests', guestId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createWaitlistEntry(
  venueId: string,
  ownerId: string,
  input: {
    guestName: string;
    guestPhone: string;
    partySize: number;
    preferredZone: WaitlistZone;
    quotedMinutes: number;
    date: string;
    notes: string;
  }
): Promise<string> {
  const waitlistId = makeId('wlt');
  const path = `venues/${venueId}/waitlist/${waitlistId}`;
  try {
    await setDoc(doc(db, 'venues', venueId, 'waitlist', waitlistId), {
      ownerId,
      venueId,
      guestName: clampStr(input.guestName, FIELD_LIMITS.guestNameMax) || 'Гость',
      guestPhone: clampStr(input.guestPhone, FIELD_LIMITS.phoneMax) || '+7 900 000-00-00',
      partySize: Math.max(FIELD_LIMITS.minParty, Math.min(FIELD_LIMITS.maxParty, Math.round(input.partySize))),
      preferredZone: input.preferredZone,
      quotedMinutes: Math.max(5, Math.min(240, Math.round(input.quotedMinutes))),
      date: input.date,
      status: 'waiting',
      assignedTableId: '',
      notes: clampStr(input.notes, FIELD_LIMITS.waitlistNotesMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return waitlistId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateWaitlistStatus(
  venueId: string,
  waitlistId: string,
  status: WaitlistStatus,
  assignedTableId = ''
): Promise<void> {
  const path = `venues/${venueId}/waitlist/${waitlistId}`;
  try {
    await updateDoc(doc(db, 'venues', venueId, 'waitlist', waitlistId), {
      status,
      assignedTableId,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function seatWaitlistEntry(
  venueId: string,
  ownerId: string,
  entry: WaitlistEntry,
  table: DiningTable,
  startTime: string,
  durationMinutes: number
): Promise<void> {
  await createReservation(venueId, ownerId, {
    tableId: table.id,
    guestId: '',
    guestName: entry.guestName,
    guestPhone: entry.guestPhone,
    partySize: entry.partySize,
    date: entry.date,
    startTime,
    durationMinutes,
    status: 'seated',
    source: 'walk_in',
    deposit: 0,
    notes: entry.notes ? `Лист ожидания: ${entry.notes}` : 'Посадка из листа ожидания',
  });
  await updateWaitlistStatus(venueId, entry.id, 'seated', table.id);
}

export async function seedSampleHospitalityData(
  venueId: string,
  ownerId: string,
  dateStr: string
): Promise<void> {
  const sampleTables: Array<{
    id: string;
    label: string;
    zone: TableZone;
    seats: number;
    shape: TableShape;
    x: number;
    y: number;
  }> = [
    { id: 'tbl_m1', label: 'С-01', zone: 'main', seats: 2, shape: 'round', x: 14, y: 24 },
    { id: 'tbl_m2', label: 'С-02', zone: 'main', seats: 2, shape: 'round', x: 14, y: 54 },
    { id: 'tbl_m3', label: 'С-03', zone: 'main', seats: 4, shape: 'rect', x: 32, y: 24 },
    { id: 'tbl_m4', label: 'С-04', zone: 'main', seats: 4, shape: 'rect', x: 32, y: 54 },
    { id: 'tbl_m5', label: 'С-05', zone: 'main', seats: 6, shape: 'booth', x: 52, y: 38 },
    { id: 'tbl_b1', label: 'Б-01', zone: 'bar', seats: 2, shape: 'bar_stool', x: 74, y: 18 },
    { id: 'tbl_b2', label: 'Б-02', zone: 'bar', seats: 2, shape: 'bar_stool', x: 86, y: 18 },
    { id: 'tbl_b3', label: 'Б-03', zone: 'bar', seats: 2, shape: 'bar_stool', x: 74, y: 36 },
    { id: 'tbl_v1', label: 'VIP-1', zone: 'vip', seats: 8, shape: 'booth', x: 78, y: 70 },
    { id: 'tbl_v2', label: 'VIP-2', zone: 'vip', seats: 6, shape: 'rect', x: 54, y: 74 },
    { id: 'tbl_t1', label: 'Т-01', zone: 'terrace', seats: 4, shape: 'round', x: 18, y: 82 },
    { id: 'tbl_t2', label: 'Т-02', zone: 'terrace', seats: 4, shape: 'round', x: 36, y: 82 },
  ];

  const [existingTablesSnap, existingGuestsSnap, existingResSnap, existingWlSnap] =
    await Promise.all([
      getDocs(
        query(
          collection(db, 'venues', venueId, 'tables'),
          where('ownerId', '==', ownerId),
          limit(100)
        )
      ),
      getDocs(
        query(
          collection(db, 'venues', venueId, 'guests'),
          where('ownerId', '==', ownerId),
          limit(100)
        )
      ),
      getDocs(
        query(
          collection(db, 'venues', venueId, 'reservations'),
          where('ownerId', '==', ownerId),
          limit(100)
        )
      ),
      getDocs(
        query(
          collection(db, 'venues', venueId, 'waitlist'),
          where('ownerId', '==', ownerId),
          limit(100)
        )
      ),
    ]);

  const existingTableIds = new Set(existingTablesSnap.docs.map((d) => d.id));
  const existingGuestIds = new Set(existingGuestsSnap.docs.map((d) => d.id));
  const existingResIds = new Set(existingResSnap.docs.map((d) => d.id));
  const existingWlIds = new Set(existingWlSnap.docs.map((d) => d.id));

  // Batch 1: commit tables & guests first so tableExists() passes for reservations
  const batch1 = writeBatch(db);
  let batch1Count = 0;

  for (const t of sampleTables) {
    if (existingTableIds.has(t.id)) continue;
    batch1.set(doc(db, 'venues', venueId, 'tables', t.id), {
      ownerId,
      venueId,
      label: t.label,
      zone: t.zone,
      seats: t.seats,
      shape: t.shape,
      x: t.x,
      y: t.y,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch1Count += 1;
  }

  const sampleGuests: Array<{
    id: string;
    name: string;
    phone: string;
    vip: boolean;
    visitsCount: number;
    notes: string;
  }> = [
    {
      id: 'gst_1',
      name: 'Артём Волков',
      phone: '+7 916 482-19-04',
      vip: true,
      visitsCount: 14,
      notes: 'Предпочитает стол у окна или VIP-1, без льда в негрони',
    },
    {
      id: 'gst_2',
      name: 'Екатерина Соколова',
      phone: '+7 926 701-55-32',
      vip: true,
      visitsCount: 9,
      notes: 'Аллергия на орехи, любит игристое брют',
    },
    {
      id: 'gst_3',
      name: 'Дмитрий Кравцов',
      phone: '+7 903 219-88-10',
      vip: false,
      visitsCount: 5,
      notes: 'Деловые ужины, тихая зона',
    },
    {
      id: 'gst_4',
      name: 'Алина Морозова',
      phone: '+7 985 640-12-77',
      vip: false,
      visitsCount: 3,
      notes: 'День рождения в пятницу',
    },
  ];

  for (const g of sampleGuests) {
    if (existingGuestIds.has(g.id)) continue;
    batch1.set(doc(db, 'venues', venueId, 'guests', g.id), {
      ownerId,
      venueId,
      name: g.name,
      phone: g.phone,
      vip: g.vip,
      visitsCount: g.visitsCount,
      lastVisitDate: dateStr,
      notes: g.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch1Count += 1;
  }

  if (batch1Count > 0) {
    try {
      await batch1.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `venues/${venueId}/tables`);
    }
  }

  // Batch 2: reservations + waitlist + mark venue seeded
  const batch2 = writeBatch(db);
  const sampleReservations: Array<Omit<Reservation, 'ownerId' | 'venueId' | 'createdAt' | 'updatedAt'>> = [
    {
      id: 'res_s1',
      tableId: 'tbl_m3',
      guestId: 'gst_3',
      guestName: 'Дмитрий Кравцов',
      guestPhone: '+7 903 219-88-10',
      partySize: 3,
      date: dateStr,
      startTime: '18:30',
      durationMinutes: 120,
      status: 'seated',
      source: 'phone',
      deposit: 0,
      notes: 'Деловой ужин, тихий стол',
    },
    {
      id: 'res_s2',
      tableId: 'tbl_m5',
      guestId: 'gst_2',
      guestName: 'Екатерина Соколова',
      guestPhone: '+7 926 701-55-32',
      partySize: 5,
      date: dateStr,
      startTime: '19:30',
      durationMinutes: 150,
      status: 'confirmed',
      source: 'vip_concierge',
      deposit: 5000,
      notes: 'Аллергия на орехи, подготовить комплимент',
    },
    {
      id: 'res_s3',
      tableId: 'tbl_v1',
      guestId: 'gst_1',
      guestName: 'Артём Волков',
      guestPhone: '+7 916 482-19-04',
      partySize: 7,
      date: dateStr,
      startTime: '20:30',
      durationMinutes: 180,
      status: 'confirmed',
      source: 'vip_concierge',
      deposit: 15000,
      notes: 'Юбилей, торт принесут к 21:30',
    },
    {
      id: 'res_s4',
      tableId: 'tbl_b1',
      guestId: '',
      guestName: 'Игорь Лебедев',
      guestPhone: '+7 905 334-18-90',
      partySize: 2,
      date: dateStr,
      startTime: '19:00',
      durationMinutes: 90,
      status: 'seated',
      source: 'walk_in',
      deposit: 0,
      notes: 'У барной стойки',
    },
    {
      id: 'res_s5',
      tableId: 'tbl_m1',
      guestId: 'gst_4',
      guestName: 'Алина Морозова',
      guestPhone: '+7 985 640-12-77',
      partySize: 2,
      date: dateStr,
      startTime: '20:00',
      durationMinutes: 120,
      status: 'pending',
      source: 'web',
      deposit: 0,
      notes: 'Перезвонить за 1 час',
    },
    {
      id: 'res_s6',
      tableId: 'tbl_m4',
      guestId: '',
      guestName: 'Максим Орлов',
      guestPhone: '+7 910 882-41-12',
      partySize: 4,
      date: dateStr,
      startTime: '21:30',
      durationMinutes: 120,
      status: 'confirmed',
      source: 'phone',
      deposit: 0,
      notes: '',
    },
    {
      id: 'res_s7',
      tableId: 'tbl_m2',
      guestId: '',
      guestName: 'Наталья Ким',
      guestPhone: '+7 925 119-04-66',
      partySize: 2,
      date: dateStr,
      startTime: '16:00',
      durationMinutes: 90,
      status: 'completed',
      source: 'web',
      deposit: 0,
      notes: '',
    },
  ];

  for (const r of sampleReservations) {
    if (existingResIds.has(r.id)) continue;
    const { id: resId, ...resFields } = r;
    batch2.set(doc(db, 'venues', venueId, 'reservations', resId), {
      ...resFields,
      ownerId,
      venueId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (!existingWlIds.has('wlt_s1')) {
    batch2.set(doc(db, 'venues', venueId, 'waitlist', 'wlt_s1'), {
      ownerId,
      venueId,
      guestName: 'Роман Белов',
      guestPhone: '+7 916 512-09-33',
      partySize: 2,
      preferredZone: 'bar',
      quotedMinutes: 20,
      date: dateStr,
      status: 'waiting',
      assignedTableId: '',
      notes: 'Ждут у входа, готовы к стойке',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (!existingWlIds.has('wlt_s2')) {
    batch2.set(doc(db, 'venues', venueId, 'waitlist', 'wlt_s2'), {
      ownerId,
      venueId,
      guestName: 'Ольга Смирнова',
      guestPhone: '+7 909 441-72-18',
      partySize: 4,
      preferredZone: 'main',
      quotedMinutes: 35,
      date: dateStr,
      status: 'waiting',
      assignedTableId: '',
      notes: 'Нужен столик потише',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  batch2.update(doc(db, 'venues', venueId), {
    seeded: true,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch2.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `venues/${venueId}/reservations`);
  }
}
