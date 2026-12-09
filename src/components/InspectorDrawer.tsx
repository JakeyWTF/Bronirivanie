import { Check, Pencil, Plus, Trash2, UserCheck, UserX, X, XCircle } from 'lucide-react';
import {
  SOURCE_LABELS,
  STATUS_LABELS,
  ZONE_LABELS,
  type DiningTable,
  type Reservation,
  type ReservationStatus,
} from '../types/reservation';
import { formatEndTime, timeToServiceMinutes } from '../lib/timeUtils';

interface InspectorDrawerProps {
  table: DiningTable | null;
  reservation: Reservation | null;
  reservationsForDate: Reservation[];
  openHour: number;
  onClose: () => void;
  onSelectReservation: (res: Reservation) => void;
  onEditReservation: (res: Reservation) => void;
  onStatusChange: (resId: string, status: ReservationStatus) => Promise<void>;
  onDeleteReservation: (resId: string) => Promise<void>;
  onDeleteTable?: (tableId: string) => Promise<void>;
  onNewBookingForTable: (tableId: string) => void;
}

export function InspectorDrawer({
  table,
  reservation,
  reservationsForDate,
  openHour,
  onClose,
  onSelectReservation,
  onEditReservation,
  onStatusChange,
  onDeleteReservation,
  onDeleteTable,
  onNewBookingForTable,
}: InspectorDrawerProps) {
  if (!table && !reservation) return null;

  const targetTableId = reservation?.tableId || table?.id || '';
  const tableBookings = reservationsForDate
    .filter((r) => r.tableId === targetTableId)
    .sort(
      (a, b) =>
        timeToServiceMinutes(a.startTime, openHour) -
        timeToServiceMinutes(b.startTime, openHour)
    );

  const isTerminal =
    reservation &&
    (reservation.status === 'completed' ||
      reservation.status === 'cancelled' ||
      reservation.status === 'no_show');

  return (
    <aside className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-[#141518] border-l border-white/[0.1] shadow-2xl flex flex-col">
      <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#10B981]">
            {table ? `${ZONE_LABELS[table.zone]} · ${table.seats} мест` : 'Карточка брони'}
          </p>
          <h2 className="text-xl font-bold text-[#F4F4F6]">
            {table ? `Стол ${table.label}` : reservation?.guestName}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl text-[#8E929B] hover:text-white hover:bg-white/[0.06]"
          aria-label="Закрыть панель"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {reservation ? (
          <div className="space-y-5">
            <div className="bg-[#0B0B0D] border border-white/[0.08] rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#F4F4F6]">
                    {reservation.guestName}
                  </h3>
                  <p className="text-xs font-mono-num text-[#8E929B] mt-0.5">
                    {reservation.guestPhone}
                  </p>
                </div>
                <span className="text-xs font-bold text-[#1E6BFF]">
                  {STATUS_LABELS[reservation.status]}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/[0.06] text-xs">
                <div>
                  <span className="text-[#737780] block">Время</span>
                  <span className="font-mono-num font-semibold text-[#F4F4F6]">
                    {reservation.startTime}–
                    {formatEndTime(reservation.startTime, reservation.durationMinutes, openHour)}
                  </span>
                </div>
                <div>
                  <span className="text-[#737780] block">Персон</span>
                  <span className="font-mono-num font-semibold text-[#F4F4F6]">
                    {reservation.partySize}
                  </span>
                </div>
                <div>
                  <span className="text-[#737780] block">Источник</span>
                  <span className="text-[#F4F4F6]">{SOURCE_LABELS[reservation.source]}</span>
                </div>
                <div>
                  <span className="text-[#737780] block">Депозит</span>
                  <span className="font-mono-num font-semibold text-[#F4F4F6]">
                    {reservation.deposit > 0 ? `${reservation.deposit} ₽` : 'Без депозита'}
                  </span>
                </div>
              </div>

              {reservation.notes && (
                <div className="pt-2 border-t border-white/[0.06]">
                  <span className="text-[11px] text-[#737780] block">Заметка</span>
                  <p className="text-xs text-[#D1D5DB] mt-0.5 leading-relaxed">
                    {reservation.notes}
                  </p>
                </div>
              )}
            </div>

            {!isTerminal && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#8E929B]">Управление посадкой</p>
                <div className="grid grid-cols-2 gap-2">
                  {reservation.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => onStatusChange(reservation.id, 'confirmed')}
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F1B36] border border-[#1E6BFF]/50 text-[#93C5FD] text-xs font-semibold hover:bg-[#1E6BFF]/25"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Подтвердить
                    </button>
                  )}
                  {(reservation.status === 'pending' || reservation.status === 'confirmed') && (
                    <button
                      type="button"
                      onClick={() => onStatusChange(reservation.id, 'seated')}
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#10B981] text-[#051811] text-xs font-bold hover:bg-[#34D399]"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      Посадить гостей
                    </button>
                  )}
                  {reservation.status === 'seated' && (
                    <button
                      type="button"
                      onClick={() => onStatusChange(reservation.id, 'completed')}
                      className="col-span-2 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0D2821] border border-[#10B981]/50 text-[#34D399] text-xs font-bold hover:bg-[#10B981]/20"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Освободить стол (завершить)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onStatusChange(reservation.id, 'no_show')}
                    className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-white/[0.1] text-xs text-[#FBBF24] hover:bg-white/[0.04]"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    Не пришли
                  </button>
                  <button
                    type="button"
                    onClick={() => onStatusChange(reservation.id, 'cancelled')}
                    className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-white/[0.1] text-xs text-[#F87171] hover:bg-white/[0.04]"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Отменить
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
              {!isTerminal ? (
                <button
                  type="button"
                  onClick={() => onEditReservation(reservation)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E6BFF] hover:text-[#60A5FA]"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Изменить параметры
                </button>
              ) : (
                <span className="text-xs text-[#737780]">Запись закрыта</span>
              )}

              <button
                type="button"
                onClick={() => onDeleteReservation(reservation.id)}
                className="inline-flex items-center gap-1 text-xs text-[#8E929B] hover:text-[#F87171]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Удалить
              </button>
            </div>
          </div>
        ) : null}

        {targetTableId && (
          <div className="space-y-3 pt-2 border-t border-white/[0.08]">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-[#8E929B]">
                Брони на столе за смену ({tableBookings.length})
              </h3>
              <button
                type="button"
                onClick={() => onNewBookingForTable(targetTableId)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E6BFF] hover:text-[#60A5FA]"
              >
                <Plus className="w-3.5 h-3.5" />
                Забронировать
              </button>
            </div>

            {tableBookings.length === 0 ? (
              <p className="text-xs text-[#737780]">На выбранную дату стол свободен всю смену.</p>
            ) : (
              <div className="space-y-2">
                {tableBookings.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onSelectReservation(b)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors ${
                      reservation?.id === b.id
                        ? 'bg-[#0F1B36] border-[#1E6BFF]'
                        : 'bg-[#0B0B0D] border-white/[0.08] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-num font-bold text-[#F4F4F6]">
                        {b.startTime}–{formatEndTime(b.startTime, b.durationMinutes, openHour)}
                      </span>
                      <span className="text-[#8E929B]">{STATUS_LABELS[b.status]}</span>
                    </div>
                    <div className="text-xs text-[#D1D5DB] mt-1">
                      {b.guestName} · <span className="font-mono-num">{b.partySize} г.</span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {table && onDeleteTable && (
              <div className="pt-3 border-t border-white/[0.08] flex justify-end">
                <button
                  type="button"
                  onClick={() => onDeleteTable(table.id)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#8E929B] hover:text-[#F87171] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Удалить стол {table.label}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
