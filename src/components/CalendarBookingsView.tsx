import { useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  SOURCE_LABELS,
  STATUS_LABELS,
  ZONE_LABELS,
  type DiningTable,
  type Reservation,
  type ReservationStatus,
  type WaitlistEntry,
  type WaitlistZone,
} from '../types/reservation';
import {
  computeTableLiveState,
  formatEndTime,
  getCurrentRoundedTime,
  getTodayDateStr,
  timeToServiceMinutes,
} from '../lib/timeUtils';

interface CalendarBookingsViewProps {
  tables: DiningTable[];
  monthReservations: Reservation[];
  reservationsForDate: Reservation[];
  waitlistForDate: WaitlistEntry[];
  selectedDate: string;
  selectedTime: string;
  openHour: number;
  closeHour: number;
  onSelectDate: (dateStr: string) => void;
  onSelectReservation: (res: Reservation) => void;
  onStatusChange: (resId: string, status: ReservationStatus) => Promise<void>;
  onDeleteReservation: (resId: string) => Promise<void>;
  onAddWaitlist: (input: {
    guestName: string;
    guestPhone: string;
    partySize: number;
    preferredZone: WaitlistZone;
    quotedMinutes: number;
    date: string;
    notes: string;
  }) => Promise<void>;
  onSeatWaitlist: (entry: WaitlistEntry, table: DiningTable, startTime: string) => Promise<void>;
  onCancelWaitlist: (entryId: string) => Promise<void>;
  onOpenNewBooking: (tableId?: string, startTime?: string) => void;
}

const RU_MONTH_NAMES = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

const RU_WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const RU_WEEKDAYS_FULL = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export function CalendarBookingsView({
  tables,
  monthReservations,
  reservationsForDate,
  waitlistForDate,
  selectedDate,
  selectedTime,
  openHour,
  closeHour,
  onSelectDate,
  onSelectReservation,
  onStatusChange,
  onDeleteReservation,
  onAddWaitlist,
  onSeatWaitlist,
  onCancelWaitlist,
  onOpenNewBooking,
}: CalendarBookingsViewProps) {
  const [viewMode, setViewMode] = useState<'month' | 'day'>('month');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'seated' | 'history'>('all');
  const [showWaitlistForm, setShowWaitlistForm] = useState(false);
  const [wlName, setWlName] = useState('');
  const [wlPhone, setWlPhone] = useState('+7 ');
  const [wlParty, setWlParty] = useState(2);
  const [wlZone, setWlZone] = useState<WaitlistZone>('any');
  const [wlQuoted, setWlQuoted] = useState(20);
  const [wlNotes, setWlNotes] = useState('');
  const [submittingWl, setSubmittingWl] = useState(false);
  const [seatPickerId, setSeatPickerId] = useState<string | null>(null);

  const [selYear, selMonth] = selectedDate.split('-').map(Number);
  const todayStr = getTodayDateStr();

  const tableMap = useMemo(() => {
    const map = new Map<string, DiningTable>();
    for (const t of tables) map.set(t.id, t);
    return map;
  }, [tables]);

  const monthCells = useMemo(() => {
    const year = selYear || new Date().getFullYear();
    const monthIdx = (selMonth || new Date().getMonth() + 1) - 1;
    const firstDay = new Date(year, monthIdx, 1);
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
    // Convert JS getDay (0=Sun..6=Sat) to Mon-start index (0=Mon..6=Sun)
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{ dateStr: string; dayNum: number; isCurrentMonth: boolean }> = [];

    const prevMonthDays = new Date(year, monthIdx, 0).getDate();
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const dt = new Date(year, monthIdx - 1, d);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const day = String(dt.getDate()).padStart(2, '0');
      cells.push({ dateStr: `${y}-${m}-${day}`, dayNum: d, isCurrentMonth: false });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const m = String(monthIdx + 1).padStart(2, '0');
      const day = String(d).padStart(2, '0');
      cells.push({ dateStr: `${year}-${m}-${day}`, dayNum: d, isCurrentMonth: true });
    }

    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - (startOffset + daysInMonth) + 1;
      const dt = new Date(year, monthIdx + 1, nextDay);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const day = String(dt.getDate()).padStart(2, '0');
      cells.push({ dateStr: `${y}-${m}-${day}`, dayNum: nextDay, isCurrentMonth: false });
    }

    return cells;
  }, [selYear, selMonth]);

  const bookingsByDate = useMemo(() => {
    const map = new Map<string, Reservation[]>();
    for (const r of monthReservations) {
      if (r.status === 'cancelled' || r.status === 'no_show') continue;
      const arr = map.get(r.date) || [];
      arr.push(r);
      map.set(r.date, arr);
    }
    return map;
  }, [monthReservations]);

  const dayStats = useMemo(() => {
    const active = reservationsForDate.filter(
      (r) => r.status !== 'cancelled' && r.status !== 'no_show'
    );
    const totalGuests = active.reduce((acc, r) => acc + r.partySize, 0);
    const seatedCount = active.filter((r) => r.status === 'seated').length;
    const totalDeposit = active.reduce((acc, r) => acc + (r.deposit || 0), 0);
    const activeTablesCount = tables.filter((t) => t.isActive).length;

    let busyNow = 0;
    for (const t of tables) {
      if (!t.isActive) continue;
      const st = computeTableLiveState(t.id, reservationsForDate, selectedTime, openHour);
      if (st.kind !== 'free') busyNow += 1;
    }
    const occupancy =
      activeTablesCount > 0 ? Math.round((busyNow / activeTablesCount) * 100) : 0;

    return {
      totalBookings: active.length,
      totalGuests,
      seatedCount,
      totalDeposit,
      occupancy,
    };
  }, [reservationsForDate, tables, selectedTime, openHour]);

  const filteredDayReservations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reservationsForDate
      .filter((r) => {
        if (statusFilter === 'active') return r.status === 'pending' || r.status === 'confirmed';
        if (statusFilter === 'seated') return r.status === 'seated';
        if (statusFilter === 'history') {
          return r.status === 'completed' || r.status === 'cancelled' || r.status === 'no_show';
        }
        return true;
      })
      .filter((r) => {
        if (!q) return true;
        return (
          r.guestName.toLowerCase().includes(q) ||
          r.guestPhone.toLowerCase().includes(q) ||
          (tableMap.get(r.tableId)?.label.toLowerCase().includes(q) ?? false)
        );
      })
      .sort(
        (a, b) =>
          timeToServiceMinutes(a.startTime, openHour) -
          timeToServiceMinutes(b.startTime, openHour)
      );
  }, [reservationsForDate, statusFilter, search, tableMap, openHour]);

  const waitingEntries = useMemo(
    () => waitlistForDate.filter((w) => w.status === 'waiting'),
    [waitlistForDate]
  );

  const currentRoundTime = useMemo(
    () => getCurrentRoundedTime(openHour, closeHour),
    [openHour, closeHour]
  );

  const shiftMonth = (delta: number) => {
    const dt = new Date(selYear, selMonth - 1 + delta, 1);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    onSelectDate(`${y}-${m}-01`);
  };

  const selectedDayTitle = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return `${RU_WEEKDAYS_FULL[dt.getDay()]}, ${d} ${RU_MONTH_NAMES[m - 1].toLowerCase()}`;
  }, [selectedDate]);

  const handleCreateWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wlName.trim() || wlPhone.trim().length < 3) return;
    setSubmittingWl(true);
    try {
      await onAddWaitlist({
        guestName: wlName,
        guestPhone: wlPhone,
        partySize: wlParty,
        preferredZone: wlZone,
        quotedMinutes: wlQuoted,
        date: selectedDate,
        notes: wlNotes,
      });
      setWlName('');
      setWlPhone('+7 ');
      setWlParty(2);
      setWlNotes('');
      setShowWaitlistForm(false);
    } finally {
      setSubmittingWl(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Grid: Vibrant Royal Blue Summary Card + Waitlist Card on Desktop */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Vibrant Blue Hero Card matching Screenshot 4 */}
        <div className="xl:col-span-7 rounded-2xl p-5 sm:p-6 bg-gradient-to-br from-[#2B7FFF] via-[#1C64F2] to-[#1248C8] text-white flex flex-col justify-between space-y-5 shadow-lg shadow-[#1C64F2]/15">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
                Посадка на дату · {selectedDayTitle}
              </p>
              <div className="mt-1.5 flex items-baseline gap-2.5">
                <span className="text-3xl sm:text-4xl font-extrabold font-mono-num tracking-tight">
                  {dayStats.totalGuests} гостей
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/15 text-xs font-mono-num font-semibold">
                  {dayStats.totalBookings} броней
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenNewBooking(undefined, selectedTime)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Бронь
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <UserCheck className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="text-[11px] text-white/75">За столом</div>
                <div className="text-base font-bold font-mono-num">{dayStats.seatedCount}</div>
              </div>
            </div>

            <div className="rounded-xl bg-white/10 border border-white/15 px-3.5 py-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="text-[11px] text-white/75">Загрузка на {selectedTime}</div>
                <div className="text-base font-bold font-mono-num">{dayStats.occupancy}%</div>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
            <span>
              Депозиты за смену:{' '}
              <strong className="font-mono-num">
                {dayStats.totalDeposit.toLocaleString('ru-RU')} ₽
              </strong>
            </span>
            <span className="font-mono-num text-white/90">
              Очередь у входа: {waitingEntries.length}
            </span>
          </div>
        </div>

        {/* Walk-in Waitlist Panel */}
        <section className="xl:col-span-5 bg-[#141518] border border-white/[0.08] rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FF6B1A]/15 border border-[#FF6B1A]/35 text-[#FF6B1A] flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#F4F4F6]">Лист ожидания</h2>
                <p className="text-xs text-[#8E929B]">
                  Живая очередь: <span className="font-mono-num text-[#F4F4F6]">{waitingEntries.length}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowWaitlistForm((v) => !v)}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1E6BFF] text-white text-xs font-semibold hover:bg-[#3B82F6] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              В очередь
            </button>
          </div>

          {showWaitlistForm && (
            <form
              onSubmit={handleCreateWaitlist}
              className="p-4 border-b border-white/[0.08] bg-[#181A1F] space-y-2.5"
            >
              <input
                type="text"
                required
                maxLength={100}
                value={wlName}
                onChange={(e) => setWlName(e.target.value)}
                placeholder="Имя гостя"
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2 text-xs text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={32}
                  value={wlPhone}
                  onChange={(e) => setWlPhone(e.target.value)}
                  className="bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2 text-xs font-mono-num text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
                />
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={wlParty}
                  onChange={(e) => setWlParty(Number(e.target.value))}
                  className="bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2 text-xs font-mono-num text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={wlZone}
                  onChange={(e) => setWlZone(e.target.value as WaitlistZone)}
                  className="bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-2.5 py-2 text-xs text-[#F4F4F6]"
                >
                  <option value="any">Любая зона</option>
                  <option value="main">Основной зал</option>
                  <option value="bar">Барная стойка</option>
                  <option value="vip">VIP-лаунж</option>
                  <option value="terrace">Терраса</option>
                </select>
                <select
                  value={wlQuoted}
                  onChange={(e) => setWlQuoted(Number(e.target.value))}
                  className="bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-2.5 py-2 text-xs font-mono-num text-[#F4F4F6]"
                >
                  <option value={15}>~15 мин</option>
                  <option value={20}>~20 мин</option>
                  <option value={30}>~30 мин</option>
                  <option value={45}>~45 мин</option>
                </select>
              </div>
              <input
                type="text"
                maxLength={300}
                value={wlNotes}
                onChange={(e) => setWlNotes(e.target.value)}
                placeholder="Заметка (опционально)"
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2 text-xs text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowWaitlistForm(false)}
                  className="px-3 py-1.5 text-xs text-[#8E929B] hover:text-white"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={submittingWl}
                  className="px-4 py-1.5 rounded-xl bg-[#10B981] text-[#051811] text-xs font-bold hover:bg-[#34D399]"
                >
                  {submittingWl ? 'Добавляем...' : 'Добавить'}
                </button>
              </div>
            </form>
          )}

          <div className="flex-1 divide-y divide-white/[0.06] max-h-[260px] overflow-y-auto">
            {waitingEntries.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#8E929B]">
                Сейчас у входа нет ожидающих гостей.
              </div>
            ) : (
              waitingEntries.map((entry) => {
                const suitableFreeTables = tables.filter((t) => {
                  if (!t.isActive || t.seats < entry.partySize) return false;
                  if (entry.preferredZone !== 'any' && t.zone !== entry.preferredZone) return false;
                  const state = computeTableLiveState(
                    t.id,
                    reservationsForDate,
                    currentRoundTime,
                    openHour
                  );
                  return state.kind === 'free';
                });

                return (
                  <div key={entry.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[#F4F4F6]">
                          {entry.guestName}
                        </div>
                        <div className="text-xs text-[#8E929B] font-mono-num">
                          {entry.partySize} г. ·{' '}
                          {entry.preferredZone === 'any'
                            ? 'Любая зона'
                            : ZONE_LABELS[entry.preferredZone]}{' '}
                          · {entry.guestPhone}
                        </div>
                      </div>
                      <span className="text-xs font-mono-num font-semibold text-[#FF6B1A]">
                        ~{entry.quotedMinutes} м
                      </span>
                    </div>

                    {seatPickerId === entry.id ? (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex flex-wrap gap-1.5">
                          {suitableFreeTables.length === 0 ? (
                            <span className="text-xs text-[#F59E0B]">
                              Подходящих свободных столов нет.
                            </span>
                          ) : (
                            suitableFreeTables.map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={async () => {
                                  await onSeatWaitlist(entry, t, currentRoundTime);
                                  setSeatPickerId(null);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-[#10B981] text-[#051811] text-xs font-mono-num font-bold hover:bg-[#34D399]"
                              >
                                {t.label} ({t.seats} м.)
                              </button>
                            ))
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setSeatPickerId(null)}
                          className="text-[11px] text-[#8E929B] hover:text-white"
                        >
                          Скрыть
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => setSeatPickerId(entry.id)}
                          className="px-3 py-1.5 rounded-lg bg-[#10B981] text-[#051811] text-xs font-bold hover:bg-[#34D399]"
                        >
                          Посадить
                        </button>
                        <button
                          type="button"
                          onClick={() => onCancelWaitlist(entry.id)}
                          className="p-1.5 text-[#8E929B] hover:text-[#F87171]"
                          title="Убрать из очереди"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Mode Switcher matching Screenshot 2 & 3 */}
      <div className="bg-[#141518] border border-white/[0.08] rounded-2xl p-1.5 grid grid-cols-2 gap-1.5 max-w-md">
        <button
          type="button"
          onClick={() => setViewMode('month')}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            viewMode === 'month'
              ? 'bg-[#1E6BFF] text-white'
              : 'text-[#8E929B] hover:text-[#F4F4F6]'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          Сетка месяца
        </button>
        <button
          type="button"
          onClick={() => setViewMode('day')}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
            viewMode === 'day'
              ? 'bg-[#1E6BFF] text-white'
              : 'text-[#8E929B] hover:text-[#F4F4F6]'
          }`}
        >
          <Users className="w-4 h-4" />
          Список смены
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Month Calendar Card matching Screenshot 2 & 4 */}
        {viewMode === 'month' && (
          <section className="lg:col-span-6 bg-[#141518] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#F4F4F6]">
                <CalendarDays className="w-4 h-4 text-[#1E6BFF]" />
                <span>
                  {RU_MONTH_NAMES[(selMonth || 1) - 1]} {selYear}
                </span>
              </div>
              <div className="flex items-center gap-1 bg-[#1B1D22] border border-white/[0.08] rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="p-1.5 rounded-lg text-[#8E929B] hover:text-white"
                  aria-label="Предыдущий месяц"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-semibold text-[#F4F4F6]">
                  {RU_MONTH_NAMES[(selMonth || 1) - 1]}
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="p-1.5 rounded-lg text-[#8E929B] hover:text-white"
                  aria-label="Следующий месяц"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold">
              {RU_WEEKDAYS_SHORT.map((wd, idx) => (
                <div
                  key={wd}
                  className={`py-1 ${idx >= 5 ? 'text-[#F87171]' : 'text-[#8E929B]'}`}
                >
                  {wd}
                </div>
              ))}

              {monthCells.map((cell) => {
                const dayBookings = bookingsByDate.get(cell.dateStr) || [];
                const isSelected = cell.dateStr === selectedDate;
                const isToday = cell.dateStr === todayStr;
                const guestsSum = dayBookings.reduce((s, r) => s + r.partySize, 0);

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => onSelectDate(cell.dateStr)}
                    className={`min-h-[68px] p-2 rounded-xl border text-left flex flex-col justify-between transition-colors ${
                      isSelected
                        ? 'bg-[#1E6BFF] border-[#60A5FA] text-white'
                        : cell.isCurrentMonth
                          ? 'bg-[#181A1F] border-white/[0.07] text-[#F4F4F6] hover:border-white/25'
                          : 'bg-[#111216] border-white/[0.03] text-[#52555E]'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={`text-xs font-mono-num font-bold ${
                          isToday && !isSelected ? 'text-[#10B981]' : ''
                        }`}
                      >
                        {cell.dayNum}
                      </span>
                      {dayBookings.length > 0 && (
                        <span
                          className={`text-[10px] font-mono-num font-bold px-1.5 py-0.5 rounded-full ${
                            isSelected
                              ? 'bg-white/25 text-white'
                              : 'bg-[#1E6BFF]/25 text-[#93C5FD]'
                          }`}
                        >
                          {dayBookings.length}
                        </span>
                      )}
                    </div>

                    {dayBookings.length > 0 ? (
                      <div className="space-y-0.5 w-full">
                        <div
                          className={`text-[10px] font-mono-num truncate rounded px-1 py-0.5 ${
                            isSelected ? 'bg-white/20 text-white' : 'bg-[#0F1B36] text-[#93C5FD]'
                          }`}
                        >
                          {guestsSum} г.
                        </div>
                      </div>
                    ) : (
                      <span className="text-[10px] opacity-0">0</span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Selected Day Emerald Card & Bookings Ledger matching Screenshot 3 */}
        <section
          className={`${
            viewMode === 'month' ? 'lg:col-span-6' : 'lg:col-span-12'
          } rounded-2xl bg-[#0B1C16] border border-[#10B981]/30 p-4 sm:p-5 space-y-4`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#F4F4F6]">{selectedDayTitle}</h3>
              <p className="text-xs text-[#8BBAA8] font-mono-num">
                Броней: {filteredDayReservations.length} · Гостей: {dayStats.totalGuests}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewBooking(undefined, selectedTime)}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#1E6BFF] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#3B82F6] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Добавить
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#0B0B0D]/70 border border-white/[0.08] rounded-xl">
              {(
                [
                  ['all', 'Все'],
                  ['active', 'Ожидаются'],
                  ['seated', 'За столом'],
                  ['history', 'Архив'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setStatusFilter(k)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    statusFilter === k
                      ? 'bg-[#1E6BFF] text-white'
                      : 'text-[#8E929B] hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-w-[170px]">
              <Search className="w-3.5 h-3.5 text-[#7D818B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Имя, телефон, стол..."
                className="w-full bg-[#0B0B0D]/80 border border-white/[0.1] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#F4F4F6] placeholder:text-[#686C75] focus:outline-none focus:border-[#1E6BFF]"
              />
            </div>
          </div>

          {filteredDayReservations.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#0B0B0D]/50 border border-white/[0.06] text-center space-y-2">
              <p className="text-sm font-semibold text-[#F4F4F6]">На этот день броней нет</p>
              <p className="text-xs text-[#8E929B]">
                Нажмите «Добавить», чтобы записать гостей на стол.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredDayReservations.map((r) => {
                const table = tableMap.get(r.tableId);
                const cardTone =
                  r.status === 'seated'
                    ? 'bg-[#24150B]/90 border-[#FF6B1A]/40'
                    : r.status === 'completed'
                      ? 'bg-[#141518]/80 border-white/[0.08]'
                      : 'bg-[#0F1B36]/90 border-[#1E6BFF]/35';

                const statusTextColor =
                  r.status === 'seated'
                    ? 'text-[#FF8A47]'
                    : r.status === 'confirmed'
                      ? 'text-[#60A5FA]'
                      : r.status === 'pending'
                        ? 'text-[#FBBF24]'
                        : r.status === 'completed'
                          ? 'text-[#34D399]'
                          : 'text-[#F87171]';

                return (
                  <div
                    key={r.id}
                    onClick={() => onSelectReservation(r)}
                    className={`p-3.5 rounded-xl border ${cardTone} cursor-pointer hover:brightness-110 transition-all flex flex-wrap items-center justify-between gap-3`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-white/10 flex flex-col items-center justify-center shrink-0 font-mono-num">
                        <span className="text-xs font-bold text-white leading-none">
                          {table?.label || '—'}
                        </span>
                        <span className="text-[10px] text-white/70 mt-0.5">{r.partySize} г.</span>
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#F4F4F6] truncate">
                          {r.guestName}
                        </div>
                        <div className="text-xs text-[#989CA6] font-mono-num truncate">
                          {r.startTime}–{formatEndTime(r.startTime, r.durationMinutes, openHour)} ·{' '}
                          {r.guestPhone} · {SOURCE_LABELS[r.source]}
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className={`text-xs font-semibold ${statusTextColor}`}>
                        {STATUS_LABELS[r.status]}
                      </span>

                      {(r.status === 'pending' || r.status === 'confirmed') && (
                        <button
                          type="button"
                          onClick={() => onStatusChange(r.id, 'seated')}
                          className="px-2.5 py-1.5 rounded-lg bg-[#10B981] text-[#051811] text-xs font-bold hover:bg-[#34D399]"
                        >
                          Посадить
                        </button>
                      )}
                      {r.status === 'seated' && (
                        <button
                          type="button"
                          onClick={() => onStatusChange(r.id, 'completed')}
                          className="px-2.5 py-1.5 rounded-lg bg-white/15 text-white text-xs font-semibold hover:bg-white/25 inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Закрыть
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteReservation(r.id)}
                        className="p-1.5 rounded-lg text-[#8E929B] hover:text-[#F87171]"
                        title="Удалить бронь"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
