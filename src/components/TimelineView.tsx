import { useMemo, useState } from 'react';
import {
  STATUS_LABELS,
  ZONE_LABELS,
  type DiningTable,
  type Reservation,
  type TableZone,
} from '../types/reservation';
import { formatEndTime, timeToServiceMinutes } from '../lib/timeUtils';

interface TimelineViewProps {
  tables: DiningTable[];
  reservationsForDate: Reservation[];
  openHour: number;
  closeHour: number;
  onSelectReservation: (res: Reservation) => void;
  onCreateAtSlot: (tableId: string, startTime: string) => void;
}

export function TimelineView({
  tables,
  reservationsForDate,
  openHour,
  closeHour,
  onSelectReservation,
  onCreateAtSlot,
}: TimelineViewProps) {
  const [zoneFilter, setZoneFilter] = useState<'all' | TableZone>('all');

  const hours = useMemo(() => {
    const list: number[] = [];
    for (let h = openHour; h < closeHour; h++) {
      list.push(h);
    }
    return list;
  }, [openHour, closeHour]);

  const totalMinutes = (closeHour - openHour) * 60;
  const hourWidthPx = 92;
  const trackWidthPx = hours.length * hourWidthPx;

  const activeTables = useMemo(
    () =>
      tables
        .filter((t) => t.isActive)
        .filter((t) => (zoneFilter === 'all' ? true : t.zone === zoneFilter)),
    [tables, zoneFilter]
  );

  const visibleBookings = useMemo(
    () => reservationsForDate.filter((r) => r.status !== 'cancelled' && r.status !== 'no_show'),
    [reservationsForDate]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#141518] border border-white/[0.08] rounded-2xl overflow-x-auto">
          {(['all', 'main', 'bar', 'vip', 'terrace'] as const).map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => setZoneFilter(z)}
              className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                zoneFilter === z
                  ? 'bg-[#1E6BFF] text-white'
                  : 'text-[#8E929B] hover:text-[#F4F4F6]'
              }`}
            >
              {z === 'all' ? 'Все зоны' : ZONE_LABELS[z]}
            </button>
          ))}
        </div>

        <p className="text-xs text-[#8E929B]">
          Нажмите на свободный слот в сетке, чтобы добавить бронь
        </p>
      </div>

      <div className="bg-[#141518] border border-white/[0.08] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <div style={{ minWidth: `${180 + trackWidthPx}px` }}>
            <div className="flex border-b border-white/[0.08] bg-[#181A1F]">
              <div className="w-[180px] shrink-0 px-4 py-3 text-xs font-bold text-[#8E929B] border-r border-white/[0.08] sticky left-0 bg-[#181A1F] z-10">
                Стол · Места
              </div>
              <div className="flex" style={{ width: `${trackWidthPx}px` }}>
                {hours.map((h) => (
                  <div
                    key={h}
                    style={{ width: `${hourWidthPx}px` }}
                    className="shrink-0 px-2 py-3 text-xs font-mono-num text-[#8E929B] border-r border-white/[0.05]"
                  >
                    {String(h % 24).padStart(2, '0')}:00
                  </div>
                ))}
              </div>
            </div>

            {activeTables.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#8E929B]">
                Нет активных столов в выбранной зоне.
              </div>
            ) : (
              activeTables.map((table) => {
                const rowBookings = visibleBookings.filter((b) => b.tableId === table.id);
                return (
                  <div
                    key={table.id}
                    className="flex border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.015]"
                  >
                    <div className="w-[180px] shrink-0 px-4 py-3 border-r border-white/[0.08] sticky left-0 bg-[#141518] z-10 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono-num text-sm font-bold text-[#F4F4F6] truncate">
                          {table.label}
                        </div>
                        <div className="text-[11px] text-[#737780] truncate">
                          {ZONE_LABELS[table.zone]}
                        </div>
                      </div>
                      <span className="font-mono-num text-xs text-[#8E929B] shrink-0">
                        {table.seats} м.
                      </span>
                    </div>

                    <div className="relative h-14 flex" style={{ width: `${trackWidthPx}px` }}>
                      {hours.map((h) => {
                        const hh = String(h % 24).padStart(2, '0');
                        return (
                          <button
                            key={h}
                            type="button"
                            onClick={() => onCreateAtSlot(table.id, `${hh}:00`)}
                            style={{ width: `${hourWidthPx}px` }}
                            title={`Забронировать ${table.label} на ${hh}:00`}
                            className="h-full shrink-0 border-r border-white/[0.04] hover:bg-[#1E6BFF]/10 transition-colors text-left"
                          />
                        );
                      })}

                      {rowBookings.map((booking) => {
                        const startOffset =
                          timeToServiceMinutes(booking.startTime, openHour) - openHour * 60;
                        const leftPct = Math.max(0, (startOffset / totalMinutes) * 100);
                        const widthPct = Math.min(
                          100 - leftPct,
                          (booking.durationMinutes / totalMinutes) * 100
                        );

                        const blockColors =
                          booking.status === 'seated'
                            ? 'bg-[#24150B] border-[#FF6B1A] text-[#F4F4F6]'
                            : booking.status === 'completed'
                              ? 'bg-[#1D2026] border-white/15 text-[#8E929B]'
                              : booking.status === 'pending'
                                ? 'bg-[#241C0B] border-[#F59E0B]/70 text-[#FDE68A]'
                                : 'bg-[#0F1B36] border-[#1E6BFF] text-[#DBEAFE]';

                        return (
                          <button
                            key={booking.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectReservation(booking);
                            }}
                            style={{
                              left: `${leftPct}%`,
                              width: `calc(${widthPct}% - 4px)`,
                            }}
                            title={`${booking.guestName} · ${booking.partySize} гост. · ${STATUS_LABELS[booking.status]}`}
                            className={`absolute top-1.5 bottom-1.5 ml-0.5 px-2.5 rounded-xl border ${blockColors} flex flex-col justify-center text-left overflow-hidden hover:brightness-115 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E6BFF]`}
                          >
                            <div className="flex items-center justify-between gap-1.5 text-xs font-bold truncate">
                              <span className="truncate">{booking.guestName}</span>
                              <span className="font-mono-num text-[11px] opacity-85 shrink-0">
                                {booking.partySize} г.
                              </span>
                            </div>
                            <div className="font-mono-num text-[10px] opacity-80 truncate">
                              {booking.startTime}–
                              {formatEndTime(booking.startTime, booking.durationMinutes, openHour)}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
