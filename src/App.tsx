import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  CalendarClock,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  LogOut,
  Plus,
  Settings,
  Sparkles,
  Store,
  Users,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { BookingModal } from './components/BookingModal';
import { CalendarBookingsView } from './components/CalendarBookingsView';
import { ChasPikLogo } from './components/ChasPikLogo';
import { FloorPlanView } from './components/FloorPlanView';
import { GuestsView } from './components/GuestsView';
import { InspectorDrawer } from './components/InspectorDrawer';
import { TimelineView } from './components/TimelineView';
import { VenueSettingsView } from './components/VenueSettingsView';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import {
  createGuest,
  createReservation,
  createTable,
  createWaitlistEntry,
  ensureUserVenue,
  moveTablePosition,
  removeGuest,
  removeReservation,
  removeTable,
  seatWaitlistEntry,
  seedSampleHospitalityData,
  updateGuestDetails,
  updateReservationDetails,
  updateReservationStatus,
  updateTableDetails,
  updateVenueSettings,
  updateWaitlistStatus,
} from './lib/reservationService';
import {
  computeTableLiveState,
  formatRussianDate,
  getCurrentRoundedTime,
  getTodayDateStr,
  shiftDateStr,
} from './lib/timeUtils';
import type {
  DiningTable,
  Guest,
  Reservation,
  ReservationSource,
  ReservationStatus,
  TableShape,
  TableZone,
  Venue,
  WaitlistEntry,
} from './types/reservation';

type WorkspaceTab = 'calendar' | 'floor' | 'timeline' | 'guests' | 'settings';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [venue, setVenue] = useState<Venue | null>(null);
  const [venueLoading, setVenueLoading] = useState(false);

  const [tables, setTables] = useState<DiningTable[]>([]);
  const [allReservations, setAllReservations] = useState<Reservation[]>([]);
  const [guests, setGuests] = useState<Guest[]>([]);
  const [allWaitlist, setAllWaitlist] = useState<WaitlistEntry[]>([]);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('calendar');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateStr);
  const [selectedTime, setSelectedTime] = useState<string>('19:30');
  const [seedingSample, setSeedingSample] = useState(false);

  const [inspectedTable, setInspectedTable] = useState<DiningTable | null>(null);
  const [inspectedReservation, setInspectedReservation] = useState<Reservation | null>(null);

  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [editingReservation, setEditingReservation] = useState<Reservation | null>(null);
  const [modalPrefillTableId, setModalPrefillTableId] = useState<string | undefined>();
  const [modalPrefillTime, setModalPrefillTime] = useState<string | undefined>();
  const [modalPrefillGuest, setModalPrefillGuest] = useState<Guest | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setVenue(null);
        setTables([]);
        setAllReservations([]);
        setGuests([]);
        setAllWaitlist([]);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user?.uid) return;
    let cancelled = false;
    setVenueLoading(true);
    ensureUserVenue(user.uid)
      .then((v) => {
        if (!cancelled) {
          setVenue(v);
          setSelectedTime(getCurrentRoundedTime(v.openHour, v.closeHour));
        }
      })
      .finally(() => {
        if (!cancelled) setVenueLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user?.uid]);

  useEffect(() => {
    if (!authReady || !user?.uid || !venue?.id) return;
    const uid = user.uid;
    const venueId = venue.id;

    const venueUnsub = onSnapshot(
      query(collection(db, 'venues'), where('ownerId', '==', uid), limit(1)),
      (snap) => {
        if (!snap.empty) {
          const d = snap.docs[0];
          setVenue({ id: d.id, ...(d.data() as Omit<Venue, 'id'>) });
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'venues')
    );

    const tablesPath = `venues/${venueId}/tables`;
    const tablesUnsub = onSnapshot(
      query(collection(db, tablesPath), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<DiningTable, 'id'>) }))
          .sort((a, b) => a.label.localeCompare(b.label, 'ru'));
        setTables(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, tablesPath)
    );

    const resPath = `venues/${venueId}/reservations`;
    const resUnsub = onSnapshot(
      query(collection(db, resPath), where('ownerId', '==', uid), limit(300)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Reservation, 'id'>),
        }));
        setAllReservations(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, resPath)
    );

    const guestsPath = `venues/${venueId}/guests`;
    const guestsUnsub = onSnapshot(
      query(collection(db, guestsPath), where('ownerId', '==', uid), limit(200)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Guest, 'id'>) }));
        setGuests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, guestsPath)
    );

    const wlPath = `venues/${venueId}/waitlist`;
    const wlUnsub = onSnapshot(
      query(collection(db, wlPath), where('ownerId', '==', uid), limit(150)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WaitlistEntry, 'id'>),
        }));
        setAllWaitlist(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, wlPath)
    );

    return () => {
      venueUnsub();
      tablesUnsub();
      resUnsub();
      guestsUnsub();
      wlUnsub();
    };
  }, [authReady, user?.uid, venue?.id]);

  const reservationsForDate = useMemo(
    () => allReservations.filter((r) => r.date === selectedDate),
    [allReservations, selectedDate]
  );

  const waitlistForDate = useMemo(
    () => allWaitlist.filter((w) => w.date === selectedDate),
    [allWaitlist, selectedDate]
  );

  const syncedInspectedReservation = useMemo(() => {
    if (!inspectedReservation) return null;
    return allReservations.find((r) => r.id === inspectedReservation.id) || null;
  }, [inspectedReservation, allReservations]);

  const syncedInspectedTable = useMemo(() => {
    if (!inspectedTable) return null;
    return tables.find((t) => t.id === inspectedTable.id) || null;
  }, [inspectedTable, tables]);

  const openNewBookingModal = (
    prefillTableId?: string,
    prefillTime?: string,
    prefillGuest?: Guest | null
  ) => {
    setEditingReservation(null);
    setModalPrefillTableId(prefillTableId);
    setModalPrefillTime(prefillTime);
    setModalPrefillGuest(prefillGuest || null);
    setBookingModalOpen(true);
  };

  const handleSaveBooking = async (payload: {
    id?: string;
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
  }) => {
    if (!venue || !user) return;
    if (payload.id) {
      await updateReservationDetails(venue.id, payload.id, payload);
    } else {
      await createReservation(venue.id, user.uid, payload);
    }
    if (payload.date !== selectedDate) {
      setSelectedDate(payload.date);
    }
  };

  const handleSeedDemo = async () => {
    if (!venue || !user) return;
    setSeedingSample(true);
    try {
      await seedSampleHospitalityData(venue.id, user.uid, selectedDate);
    } finally {
      setSeedingSample(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B0B0D] text-[#F4F4F6] flex items-center justify-center">
        <div className="text-sm text-[#8E929B]">Загрузка рабочей среды...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  if (venueLoading || !venue) {
    return (
      <div className="min-h-screen bg-[#0B0B0D] text-[#F4F4F6] flex items-center justify-center">
        <div className="text-sm text-[#8E929B]">Подготовка зала и расписания...</div>
      </div>
    );
  }

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    shortLabel: string;
    icon: typeof LayoutGrid;
  }> = [
    { id: 'calendar', label: 'Календарь и брони', shortLabel: 'Календарь', icon: CalendarDays },
    { id: 'floor', label: 'План зала', shortLabel: 'Зал', icon: LayoutGrid },
    { id: 'timeline', label: 'Таймлайн смены', shortLabel: 'Таймлайн', icon: CalendarClock },
    { id: 'guests', label: 'Гости и VIP', shortLabel: 'Гости', icon: Users },
    { id: 'settings', label: 'Точка и столы', shortLabel: 'Точка', icon: Settings },
  ];

  const firstName = (user.displayName || user.email || 'Хостес').split(' ')[0];

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F4F4F6] flex flex-col lg:flex-row pb-16 lg:pb-0">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex w-[240px] shrink-0 flex-col bg-[#111216] border-r border-white/[0.08]">
        <div className="px-5 py-4 border-b border-white/[0.08]">
          <ChasPikLogo size="md" />
        </div>

        <nav className="flex-1 p-3 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1E6BFF] text-white'
                    : 'text-[#8E929B] hover:text-[#F4F4F6] hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/[0.08] space-y-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#F4F4F6] truncate">
              {user.displayName || 'Управляющий'}
            </div>
            <div className="text-[11px] text-[#737780] truncate">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-white/[0.1] text-xs font-medium text-[#8E929B] hover:text-white hover:bg-white/[0.04] transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Выйти
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* ChasPik Top Bar matching Screenshots 1–4 */}
        <header className="sticky top-0 z-30 px-4 sm:px-6 lg:px-8 h-14 sm:h-16 border-b border-white/[0.08] bg-[#0B0B0D]/95 backdrop-blur-md flex items-center justify-between gap-3 sm:gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden">
              <ChasPikLogo size="sm" />
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0D2821] border border-[#10B981]/35 text-[#34D399] text-xs font-semibold hover:bg-[#10B981]/20 transition-colors max-w-[175px] sm:max-w-[260px]"
            >
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{venue.name}</span>
            </button>
          </div>

          <div className="hidden md:flex items-center gap-1 bg-[#141518] border border-white/[0.08] rounded-xl p-1">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDateStr(d, -1))}
              className="p-1.5 rounded-lg text-[#8E929B] hover:text-white"
              aria-label="Предыдущий день"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-semibold text-[#F4F4F6] whitespace-nowrap font-mono-num">
              {formatRussianDate(selectedDate)}
            </span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              aria-label="Выбрать дату"
              className="bg-transparent text-xs font-mono-num text-[#8E929B] w-6 cursor-pointer focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDateStr(d, 1))}
              className="p-1.5 rounded-lg text-[#8E929B] hover:text-white"
              aria-label="Следующий день"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openNewBookingModal(undefined, selectedTime)}
              disabled={tables.filter((t) => t.isActive).length === 0}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#1E6BFF] text-white text-xs font-bold hover:bg-[#3B82F6] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Бронь
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              title="Настройки профиля и точки"
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#181A1F] border border-white/[0.08] text-xs font-semibold text-[#F4F4F6] hover:border-white/25 whitespace-nowrap"
            >
              <span className="max-w-[90px] truncate">{firstName}</span>
              <Settings className="w-3.5 h-3.5 text-[#8E929B]" />
            </button>
          </div>
        </header>

        {/* Mobile compact date bar */}
        <div className="md:hidden px-4 py-2 border-b border-white/[0.06] bg-[#111216] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDateStr(d, -1))}
            className="p-2 rounded-lg text-[#8E929B] hover:text-white"
            aria-label="Предыдущий день"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold font-mono-num text-[#F4F4F6]">
            {formatRussianDate(selectedDate)}
          </span>
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDateStr(d, 1))}
            className="p-2 rounded-lg text-[#8E929B] hover:text-white"
            aria-label="Следующий день"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {!venue.seeded && tables.length === 0 && activeTab !== 'settings' && (
            <div className="mb-5 p-4 rounded-2xl bg-[#0D211B] border border-[#10B981]/35 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#F4F4F6]">
                  Быстрый старт зала «{venue.name}»
                </p>
                <p className="text-xs text-[#8BBAA8]">
                  Загрузите готовый макет на 12 столов (зал, бар, VIP, терраса) с примерами броней
                  на сегодня.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSeedDemo}
                disabled={seedingSample}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#10B981] text-[#051811] text-xs font-bold hover:bg-[#34D399] disabled:opacity-60 whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                {seedingSample ? 'Загружаем макет...' : 'Загрузить демо-зал'}
              </button>
            </div>
          )}

          {activeTab === 'calendar' && (
            <CalendarBookingsView
              tables={tables}
              monthReservations={allReservations}
              reservationsForDate={reservationsForDate}
              waitlistForDate={waitlistForDate}
              selectedDate={selectedDate}
              selectedTime={selectedTime}
              openHour={venue.openHour}
              closeHour={venue.closeHour}
              onSelectDate={setSelectedDate}
              onSelectReservation={(r) => {
                setInspectedReservation(r);
                setInspectedTable(tables.find((t) => t.id === r.tableId) || null);
              }}
              onStatusChange={(rId: string, status: ReservationStatus) =>
                updateReservationStatus(venue.id, rId, status)
              }
              onDeleteReservation={(rId) => removeReservation(venue.id, rId)}
              onAddWaitlist={async (input) => {
                await createWaitlistEntry(venue.id, user.uid, input);
              }}
              onSeatWaitlist={(entry, table, startTime) =>
                seatWaitlistEntry(
                  venue.id,
                  user.uid,
                  entry,
                  table,
                  startTime,
                  venue.defaultDurationMinutes
                )
              }
              onCancelWaitlist={(entryId) =>
                updateWaitlistStatus(venue.id, entryId, 'cancelled')
              }
              onOpenNewBooking={(tId, tTime) => openNewBookingModal(tId, tTime)}
            />
          )}

          {activeTab === 'floor' && (
            <FloorPlanView
              tables={tables}
              reservationsForDate={reservationsForDate}
              openHour={venue.openHour}
              closeHour={venue.closeHour}
              selectedTime={selectedTime}
              onSelectTime={setSelectedTime}
              selectedTableId={syncedInspectedTable?.id || null}
              onSelectTable={(t) => {
                setInspectedTable(t);
                const live = computeTableLiveState(
                  t.id,
                  reservationsForDate,
                  selectedTime,
                  venue.openHour
                );
                setInspectedReservation(live.activeBooking || live.nextBooking || null);
              }}
              onMoveTable={(tableId, x, y) => moveTablePosition(venue.id, tableId, x, y)}
              onCreateTable={async (input) => {
                await createTable(venue.id, user.uid, input);
              }}
              onDeleteTable={async (tableId) => {
                await removeTable(venue.id, tableId);
                if (inspectedTable?.id === tableId) {
                  setInspectedTable(null);
                  setInspectedReservation(null);
                }
              }}
              onOpenNewBooking={(tId, tTime) => openNewBookingModal(tId, tTime)}
              onGoToSettings={() => setActiveTab('settings')}
            />
          )}

          {activeTab === 'timeline' && (
            <TimelineView
              tables={tables}
              reservationsForDate={reservationsForDate}
              openHour={venue.openHour}
              closeHour={venue.closeHour}
              onSelectReservation={(r) => {
                setInspectedReservation(r);
                setInspectedTable(tables.find((t) => t.id === r.tableId) || null);
              }}
              onCreateAtSlot={(tId, tTime) => openNewBookingModal(tId, tTime)}
            />
          )}

          {activeTab === 'guests' && (
            <GuestsView
              guests={guests}
              onCreateGuest={async (input) => {
                await createGuest(venue.id, user.uid, input);
              }}
              onUpdateGuest={(gId, input) => updateGuestDetails(venue.id, gId, input)}
              onDeleteGuest={(gId) => removeGuest(venue.id, gId)}
              onBookForGuest={(g) => openNewBookingModal(undefined, selectedTime, g)}
            />
          )}

          {activeTab === 'settings' && (
            <div className="space-y-4">
              <VenueSettingsView
                venue={venue}
                tables={tables}
                onSaveVenue={(updates) => updateVenueSettings(venue.id, updates)}
                onCreateTable={async (input: {
                  label: string;
                  zone: TableZone;
                  seats: number;
                  shape: TableShape;
                  x: number;
                  y: number;
                }) => {
                  await createTable(venue.id, user.uid, input);
                }}
                onUpdateTable={(tId, input) => updateTableDetails(venue.id, tId, input)}
                onDeleteTable={(tId) => removeTable(venue.id, tId)}
                onSeedSampleData={handleSeedDemo}
              />

              <div className="lg:hidden pt-2">
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#141518] border border-white/[0.08] text-xs font-semibold text-[#8E929B] hover:text-white"
                >
                  <LogOut className="w-4 h-4" />
                  Выйти из аккаунта ({user.email})
                </button>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar matching Screenshots 1–4 */}
      <nav
        aria-label="Основная навигация"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#111216]/95 backdrop-blur-md border-t border-white/[0.08] grid grid-cols-5 items-center"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`h-full min-h-[44px] flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                active ? 'text-[#1E6BFF]' : 'text-[#8E929B]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-1">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Right Slide-Over Inspector */}
      <InspectorDrawer
        table={syncedInspectedTable}
        reservation={syncedInspectedReservation}
        reservationsForDate={reservationsForDate}
        openHour={venue.openHour}
        onClose={() => {
          setInspectedTable(null);
          setInspectedReservation(null);
        }}
        onSelectReservation={(r) => {
          setInspectedReservation(r);
          setInspectedTable(tables.find((t) => t.id === r.tableId) || null);
        }}
        onEditReservation={(r) => {
          setEditingReservation(r);
          setBookingModalOpen(true);
        }}
        onStatusChange={(rId, status) => updateReservationStatus(venue.id, rId, status)}
        onDeleteReservation={async (rId) => {
          await removeReservation(venue.id, rId);
          setInspectedReservation(null);
        }}
        onDeleteTable={async (tId) => {
          await removeTable(venue.id, tId);
          setInspectedTable(null);
          setInspectedReservation(null);
        }}
        onNewBookingForTable={(tId) => openNewBookingModal(tId, selectedTime)}
      />

      {/* Booking Modal */}
      {bookingModalOpen && (
        <BookingModal
          tables={tables}
          guests={guests}
          allReservations={allReservations}
          openHour={venue.openHour}
          closeHour={venue.closeHour}
          defaultDuration={venue.defaultDurationMinutes}
          initialDate={selectedDate}
          initialTableId={modalPrefillTableId}
          initialTime={modalPrefillTime}
          initialGuest={modalPrefillGuest}
          editingReservation={editingReservation}
          onClose={() => {
            setBookingModalOpen(false);
            setEditingReservation(null);
            setModalPrefillGuest(null);
          }}
          onSave={handleSaveBooking}
        />
      )}
    </div>
  );
}
