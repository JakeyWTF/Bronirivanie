import { useState } from 'react';
import { Plus, Sparkles, Store, Trash2 } from 'lucide-react';
import {
  ZONE_LABELS,
  type DiningTable,
  type TableShape,
  type TableZone,
  type Venue,
} from '../types/reservation';

interface VenueSettingsViewProps {
  venue: Venue;
  tables: DiningTable[];
  onSaveVenue: (updates: {
    name: string;
    city: string;
    openHour: number;
    closeHour: number;
    defaultDurationMinutes: number;
  }) => Promise<void>;
  onCreateTable: (input: {
    label: string;
    zone: TableZone;
    seats: number;
    shape: TableShape;
    x: number;
    y: number;
  }) => Promise<void>;
  onUpdateTable: (
    tableId: string,
    input: {
      label: string;
      zone: TableZone;
      seats: number;
      shape: TableShape;
      isActive: boolean;
    }
  ) => Promise<void>;
  onDeleteTable: (tableId: string) => Promise<void>;
  onSeedSampleData: () => Promise<void>;
}

const SHAPE_LABELS: Record<TableShape, string> = {
  round: 'Круглый',
  rect: 'Прямоугольный',
  booth: 'Диван / Ложа',
  bar_stool: 'Барная стойка',
};

export function VenueSettingsView({
  venue,
  tables,
  onSaveVenue,
  onCreateTable,
  onUpdateTable,
  onDeleteTable,
  onSeedSampleData,
}: VenueSettingsViewProps) {
  const [name, setName] = useState(venue.name);
  const [city, setCity] = useState(venue.city);
  const [openHour, setOpenHour] = useState(venue.openHour);
  const [closeHour, setCloseHour] = useState(venue.closeHour);
  const [defaultDuration, setDefaultDuration] = useState(venue.defaultDurationMinutes);
  const [savingVenue, setSavingVenue] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const [newLabel, setNewLabel] = useState('');
  const [newZone, setNewZone] = useState<TableZone>('main');
  const [newSeats, setNewSeats] = useState(4);
  const [newShape, setNewShape] = useState<TableShape>('rect');
  const [addingTable, setAddingTable] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const handleSaveVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingVenue(true);
    try {
      await onSaveVenue({
        name,
        city,
        openHour,
        closeHour,
        defaultDurationMinutes: defaultDuration,
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } finally {
      setSavingVenue(false);
    }
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    setAddingTable(true);
    try {
      const idx = tables.length;
      const col = idx % 5;
      const row = Math.floor(idx / 5) % 4;
      await onCreateTable({
        label: newLabel,
        zone: newZone,
        seats: newSeats,
        shape: newShape,
        x: 15 + col * 17,
        y: 22 + row * 22,
      });
      setNewLabel('');
      setNewSeats(4);
    } finally {
      setAddingTable(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedSampleData();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveVenue}
          className="lg:col-span-5 bg-[#141518] border border-white/[0.08] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#0D2821] border border-[#10B981]/35 text-[#34D399] flex items-center justify-center">
                <Store className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold text-[#F4F4F6]">Параметры точки</h2>
            </div>
            {savedToast && <span className="text-xs font-semibold text-[#10B981]">Сохранено</span>}
          </div>

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs text-[#8E929B]">Название заведения</span>
              <input
                type="text"
                required
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-[#8E929B]">Город</span>
              <input
                type="text"
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-[#8E929B]">Открытие (час)</span>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={openHour}
                  onChange={(e) => setOpenHour(Number(e.target.value))}
                  className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs font-mono-num text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-[#8E929B]">Закрытие (26 = 02:00)</span>
                <input
                  type="number"
                  min={openHour + 1}
                  max={28}
                  value={closeHour}
                  onChange={(e) => setCloseHour(Number(e.target.value))}
                  className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs font-mono-num text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-[#8E929B]">Длительность брони по умолчанию</span>
              <select
                value={defaultDuration}
                onChange={(e) => setDefaultDuration(Number(e.target.value))}
                className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs font-mono-num text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              >
                <option value={60}>60 мин</option>
                <option value={90}>90 мин</option>
                <option value={120}>120 мин</option>
                <option value={150}>150 мин</option>
                <option value={180}>180 мин</option>
              </select>
            </label>
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            {!venue.seeded && tables.length === 0 ? (
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0D2821] border border-[#10B981]/35 text-[#34D399] text-xs font-semibold hover:bg-[#10B981]/20 disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {seeding ? 'Загружаем...' : 'Демо-зал (12 столов)'}
              </button>
            ) : (
              <span />
            )}
            <button
              type="submit"
              disabled={savingVenue}
              className="px-4 py-2.5 rounded-xl bg-[#1E6BFF] text-white text-xs font-bold hover:bg-[#3B82F6] disabled:opacity-60"
            >
              {savingVenue ? 'Сохранение...' : 'Сохранить'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-7 bg-[#141518] border border-white/[0.08] rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-white/[0.08] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#F4F4F6]">Столы зала ({tables.length})</h2>
              {!venue.seeded && tables.length === 0 && (
                <button
                  type="button"
                  onClick={handleSeed}
                  disabled={seeding}
                  className="text-xs font-semibold text-[#10B981] hover:text-[#34D399]"
                >
                  Загрузить пример
                </button>
              )}
            </div>

            <form onSubmit={handleAddTable} className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <input
                type="text"
                required
                maxLength={20}
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Номер (С-06)"
                className="bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2 text-xs font-mono-num text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
              />
              <select
                value={newZone}
                onChange={(e) => setNewZone(e.target.value as TableZone)}
                className="bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-2.5 py-2 text-xs text-[#F4F4F6]"
              >
                {(['main', 'bar', 'vip', 'terrace'] as const).map((z) => (
                  <option key={z} value={z}>
                    {ZONE_LABELS[z]}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={24}
                value={newSeats}
                onChange={(e) => setNewSeats(Number(e.target.value))}
                placeholder="Мест"
                className="bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2 text-xs font-mono-num text-[#F4F4F6]"
              />
              <select
                value={newShape}
                onChange={(e) => setNewShape(e.target.value as TableShape)}
                className="bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-2.5 py-2 text-xs text-[#F4F4F6]"
              >
                {(['rect', 'round', 'booth', 'bar_stool'] as const).map((s) => (
                  <option key={s} value={s}>
                    {SHAPE_LABELS[s]}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={addingTable}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-[#10B981] text-[#051811] text-xs font-bold hover:bg-[#34D399] disabled:opacity-60 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Добавить
              </button>
            </form>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] font-semibold text-[#737780]">
                  <th className="py-2.5 px-4">Стол</th>
                  <th className="py-2.5 px-4">Зона</th>
                  <th className="py-2.5 px-4">Форма</th>
                  <th className="py-2.5 px-4 text-right">Мест</th>
                  <th className="py-2.5 px-4">Статус</th>
                  <th className="py-2.5 px-4 text-right">Удалить</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {tables.map((t) => (
                  <tr key={t.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-4 font-mono-num font-bold text-[#F4F4F6]">
                      {t.label}
                    </td>
                    <td className="py-2.5 px-4 text-[#A2A6B0]">{ZONE_LABELS[t.zone]}</td>
                    <td className="py-2.5 px-4 text-[#8E929B]">{SHAPE_LABELS[t.shape]}</td>
                    <td className="py-2.5 px-4 text-right font-mono-num text-[#F4F4F6]">
                      {t.seats}
                    </td>
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTable(t.id, {
                            label: t.label,
                            zone: t.zone,
                            seats: t.seats,
                            shape: t.shape,
                            isActive: !t.isActive,
                          })
                        }
                        className={`text-xs font-semibold ${
                          t.isActive ? 'text-[#10B981]' : 'text-[#737780]'
                        }`}
                      >
                        {t.isActive ? 'Активен' : 'Скрыт'}
                      </button>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onDeleteTable(t.id)}
                        className="p-1.5 rounded-lg text-[#8E929B] hover:text-[#F87171] hover:bg-white/[0.06]"
                        title="Удалить стол"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
