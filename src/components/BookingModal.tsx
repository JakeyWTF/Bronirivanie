import { useMemo, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import {
  SOURCE_LABELS,
  ZONE_LABELS,
  type DiningTable,
  type Guest,
  type Reservation,
  type ReservationSource,
} from '../types/reservation';
import { buildShiftTimeSlots, formatEndTime, hasTimeOverlap } from '../lib/timeUtils';

interface BookingModalProps {
  tables: DiningTable[];
  guests: Guest[];
  allReservations: Reservation[];
  openHour: number;
  closeHour: number;
  defaultDuration: number;
  initialDate: string;
  initialTableId?: string;
  initialTime?: string;
  initialGuest?: Guest | null;
  editingReservation?: Reservation | null;
  onClose: () => void;
  onSave: (payload: {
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
  }) => Promise<void>;
}

export function BookingModal({
  tables,
  guests,
  allReservations,
  openHour,
  closeHour,
  defaultDuration,
  initialDate,
  initialTableId,
  initialTime,
  initialGuest,
  editingReservation,
  onClose,
  onSave,
}: BookingModalProps) {
  const activeTables = useMemo(() => tables.filter((t) => t.isActive), [tables]);
  const timeSlots = useMemo(() => buildShiftTimeSlots(openHour, closeHour), [openHour, closeHour]);

  const [tableId, setTableId] = useState(
    editingReservation?.tableId || initialTableId || activeTables[0]?.id || ''
  );
  const [guestId, setGuestId] = useState(
    editingReservation?.guestId || initialGuest?.id || ''
  );
  const [guestName, setGuestName] = useState(
    editingReservation?.guestName || initialGuest?.name || ''
  );
  const [guestPhone, setGuestPhone] = useState(
    editingReservation?.guestPhone || initialGuest?.phone || '+7 '
  );
  const [partySize, setPartySize] = useState(editingReservation?.partySize || 2);
  const [date, setDate] = useState(editingReservation?.date || initialDate);
  const [startTime, setStartTime] = useState(
    editingReservation?.startTime || initialTime || '19:30'
  );
  const [durationMinutes, setDurationMinutes] = useState(
    editingReservation?.durationMinutes || defaultDuration
  );
  const [source, setSource] = useState<ReservationSource>(
    editingReservation?.source || 'phone'
  );
  const [deposit, setDeposit] = useState(editingReservation?.deposit || 0);
  const [notes, setNotes] = useState(
    editingReservation?.notes || initialGuest?.notes || ''
  );
  const [saving, setSaving] = useState(false);

  const conflicts = useMemo(() => {
    const activeStatuses = new Set(['pending', 'confirmed', 'seated']);
    return allReservations.filter(
      (r) =>
        r.id !== editingReservation?.id &&
        r.date === date &&
        r.tableId === tableId &&
        activeStatuses.has(r.status) &&
        hasTimeOverlap(startTime, durationMinutes, r.startTime, r.durationMinutes, openHour)
    );
  }, [allReservations, editingReservation?.id, date, tableId, startTime, durationMinutes, openHour]);

  const freeAlternativeTables = useMemo(() => {
    const activeStatuses = new Set(['pending', 'confirmed', 'seated']);
    return activeTables.filter((t) => {
      if (t.id === tableId || t.seats < partySize) return false;
      const busy = allReservations.some(
        (r) =>
          r.id !== editingReservation?.id &&
          r.date === date &&
          r.tableId === t.id &&
          activeStatuses.has(r.status) &&
          hasTimeOverlap(startTime, durationMinutes, r.startTime, r.durationMinutes, openHour)
      );
      return !busy;
    });
  }, [activeTables, tableId, partySize, allReservations, editingReservation?.id, date, startTime, durationMinutes, openHour]);

  const handleSelectKnownGuest = (selectedId: string) => {
    setGuestId(selectedId);
    const found = guests.find((g) => g.id === selectedId);
    if (found) {
      setGuestName(found.name);
      setGuestPhone(found.phone);
      if (!notes && found.notes) setNotes(found.notes);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableId || !guestName.trim() || guestPhone.trim().length < 3) return;
    setSaving(true);
    try {
      await onSave({
        id: editingReservation?.id,
        tableId,
        guestId,
        guestName,
        guestPhone,
        partySize,
        date,
        startTime,
        durationMinutes,
        source,
        deposit,
        notes,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#141518] border border-white/[0.12] rounded-3xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#F4F4F6]">
            {editingReservation ? 'Редактировать бронь' : 'Новое бронирование'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#8E929B] hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {guests.length > 0 && !editingReservation && (
            <label className="block space-y-1">
              <span className="text-xs text-[#8E929B]">Выбрать из базы гостей (опционально)</span>
              <select
                value={guestId}
                onChange={(e) => handleSelectKnownGuest(e.target.value)}
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              >
                <option value="">Новый или разовый гость</option>
                {guests.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.phone}){g.vip ? ' · VIP' : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-[#8E929B]">Имя гостя</span>
              <input
                type="text"
                required
                maxLength={100}
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Например, Алексей"
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#8E929B]">Телефон</span>
              <input
                type="text"
                required
                minLength={3}
                maxLength={32}
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs font-mono-num text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-[#8E929B]">Дата</span>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-2.5 py-2.5 text-xs font-mono-num text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#8E929B]">Начало</span>
              <select
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-2.5 py-2.5 text-xs font-mono-num text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              >
                {timeSlots.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#8E929B]">Длительность</span>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-2.5 py-2.5 text-xs font-mono-num text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              >
                <option value={60}>1 ч</option>
                <option value={90}>1.5 ч</option>
                <option value={120}>2 ч</option>
                <option value={150}>2.5 ч</option>
                <option value={180}>3 ч</option>
                <option value={240}>4 ч</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#8E929B]">Персон</span>
              <input
                type="number"
                min={1}
                max={30}
                value={partySize}
                onChange={(e) => setPartySize(Number(e.target.value))}
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs font-mono-num text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-[#8E929B]">Стол</span>
              <select
                required
                value={tableId}
                onChange={(e) => setTableId(e.target.value)}
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              >
                {activeTables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label} · {ZONE_LABELS[t.zone]} ({t.seats} м.)
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#8E929B]">Источник</span>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as ReservationSource)}
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              >
                {(['phone', 'walk_in', 'web', 'vip_concierge'] as const).map((s) => (
                  <option key={s} value={s}>
                    {SOURCE_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#8E929B]">Депозит (₽)</span>
              <input
                type="number"
                min={0}
                max={1000000}
                step={500}
                value={deposit}
                onChange={(e) => setDeposit(Number(e.target.value))}
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs font-mono-num text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              />
            </label>
          </div>

          {conflicts.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/40 space-y-2">
              <div className="flex items-start gap-2 text-xs text-[#FCA5A5]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Пересечение по времени:</span> стол уже занят
                  бронью {conflicts[0].guestName} ({conflicts[0].startTime}–
                  {formatEndTime(conflicts[0].startTime, conflicts[0].durationMinutes, openHour)}).
                </div>
              </div>
              {freeAlternativeTables.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pl-6">
                  <span className="text-[11px] text-[#8E929B]">Свободные на это время:</span>
                  {freeAlternativeTables.slice(0, 5).map((alt) => (
                    <button
                      key={alt.id}
                      type="button"
                      onClick={() => setTableId(alt.id)}
                      className="px-2.5 py-1 rounded-lg bg-[#0B0B0D] border border-white/15 text-[11px] font-mono-num text-[#F4F4F6] hover:border-[#10B981]"
                    >
                      {alt.label} ({alt.seats} м.)
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <label className="block space-y-1">
            <span className="text-xs text-[#8E929B]">Пожелания и заметки</span>
            <textarea
              rows={2}
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Аллергии, повод, предпочтения по подаче..."
              className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
            />
          </label>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs text-[#8E929B] hover:text-white"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving || conflicts.length > 0 || !tableId}
              className="px-5 py-2.5 rounded-xl bg-[#1E6BFF] text-white text-xs font-bold hover:bg-[#3B82F6] disabled:opacity-50"
            >
              {saving ? 'Сохраняем...' : editingReservation ? 'Сохранить' : 'Создать бронь'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
