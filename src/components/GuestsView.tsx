import { useMemo, useState } from 'react';
import { CalendarPlus, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react';
import type { Guest } from '../types/reservation';

interface GuestsViewProps {
  guests: Guest[];
  onCreateGuest: (input: {
    name: string;
    phone: string;
    vip: boolean;
    notes: string;
  }) => Promise<void>;
  onUpdateGuest: (
    guestId: string,
    input: { name: string; phone: string; vip: boolean; notes: string }
  ) => Promise<void>;
  onDeleteGuest: (guestId: string) => Promise<void>;
  onBookForGuest: (guest: Guest) => void;
}

export function GuestsView({
  guests,
  onCreateGuest,
  onUpdateGuest,
  onDeleteGuest,
  onBookForGuest,
}: GuestsViewProps) {
  const [search, setSearch] = useState('');
  const [onlyVip, setOnlyVip] = useState(false);
  const [editingGuest, setEditingGuest] = useState<Guest | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+7 ');
  const [vip, setVip] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests
      .filter((g) => (onlyVip ? g.vip : true))
      .filter((g) => {
        if (!q) return true;
        return (
          g.name.toLowerCase().includes(q) ||
          g.phone.toLowerCase().includes(q) ||
          g.notes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(b.vip) - Number(a.vip) || b.visitsCount - a.visitsCount);
  }, [guests, onlyVip, search]);

  const openCreate = () => {
    setEditingGuest(null);
    setName('');
    setPhone('+7 ');
    setVip(false);
    setNotes('');
    setShowForm(true);
  };

  const openEdit = (g: Guest) => {
    setEditingGuest(g);
    setName(g.name);
    setPhone(g.phone);
    setVip(g.vip);
    setNotes(g.notes);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || phone.trim().length < 3) return;
    setSaving(true);
    try {
      if (editingGuest) {
        await onUpdateGuest(editingGuest.id, { name, phone, vip, notes });
      } else {
        await onCreateGuest({ name, phone, vip, notes });
      }
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative min-w-[230px]">
            <Search className="w-3.5 h-3.5 text-[#737780] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по имени, телефону..."
              className="w-full bg-[#141518] border border-white/[0.1] rounded-xl pl-8 pr-3 py-2 text-xs text-[#F4F4F6] placeholder:text-[#686C75] focus:outline-none focus:border-[#1E6BFF]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#141518] border border-white/[0.08] rounded-2xl">
            <button
              type="button"
              onClick={() => setOnlyVip(false)}
              className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
                !onlyVip ? 'bg-[#1E6BFF] text-white' : 'text-[#8E929B] hover:text-[#F4F4F6]'
              }`}
            >
              Все гости ({guests.length})
            </button>
            <button
              type="button"
              onClick={() => setOnlyVip(true)}
              className={`min-h-[36px] px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
                onlyVip ? 'bg-[#FF6B1A] text-white' : 'text-[#8E929B] hover:text-[#F4F4F6]'
              }`}
            >
              VIP-гости
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E6BFF] text-white text-xs font-bold hover:bg-[#3B82F6] transition-colors whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Добавить гостя
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-[#141518] border border-white/[0.12] rounded-2xl p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-[#F4F4F6]">
            {editingGuest ? 'Редактировать карточку гостя' : 'Новый гость в базе'}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Имя и фамилия"
              className="bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
            />
            <input
              type="text"
              required
              minLength={3}
              maxLength={32}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+7 900 000-00-00"
              className="bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs font-mono-num text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
            />
            <label className="flex items-center gap-2.5 text-xs text-[#F4F4F6] cursor-pointer px-3 py-2.5 bg-[#0B0B0D] border border-white/[0.12] rounded-xl">
              <input
                type="checkbox"
                checked={vip}
                onChange={(e) => setVip(e.target.checked)}
                className="accent-[#FF6B1A] w-4 h-4"
              />
              <span>Статус VIP</span>
            </label>
          </div>
          <input
            type="text"
            maxLength={400}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Предпочтения по столу, напиткам, аллергии..."
            className="w-full bg-[#0B0B0D] border border-white/[0.12] rounded-xl px-3 py-2.5 text-xs text-[#F4F4F6] focus:outline-none focus:border-[#1E6BFF]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3.5 py-2 text-xs text-[#8E929B] hover:text-white"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-xl bg-[#10B981] text-[#051811] text-xs font-bold hover:bg-[#34D399] disabled:opacity-60"
            >
              {saving ? 'Сохраняем...' : 'Сохранить'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-[#141518] border border-white/[0.08] rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-[#F4F4F6]">Список гостей пуст</p>
            <p className="text-xs text-[#8E929B]">
              Добавьте постоянных гостей, чтобы быстро подставлять их контакты и предпочтения в
              бронь.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] font-semibold text-[#737780]">
                  <th className="py-3 px-4">Гость</th>
                  <th className="py-3 px-4">Телефон</th>
                  <th className="py-3 px-4">Заметки и предпочтения</th>
                  <th className="py-3 px-4 text-right">Визитов</th>
                  <th className="py-3 px-4 text-right">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {filtered.map((g) => (
                  <tr key={g.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#F4F4F6] whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span>{g.name}</span>
                        {g.vip && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#FF6B1A] font-bold">
                            <Star className="w-3 h-3 fill-[#FF6B1A]" />
                            VIP
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono-num text-[#A2A6B0] whitespace-nowrap">
                      {g.phone}
                    </td>
                    <td className="py-3 px-4 text-[#8E929B] max-w-md truncate">
                      {g.notes || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num text-[#F4F4F6]">
                      {g.visitsCount}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onBookForGuest(g)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1E6BFF] text-white font-semibold hover:bg-[#3B82F6]"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          Бронь
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(g)}
                          title="Редактировать"
                          className="p-1.5 rounded-lg text-[#8E929B] hover:text-white hover:bg-white/[0.06]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteGuest(g.id)}
                          title="Удалить"
                          className="p-1.5 rounded-lg text-[#8E929B] hover:text-[#F87171] hover:bg-white/[0.06]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
