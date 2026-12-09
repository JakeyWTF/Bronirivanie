import { useState } from 'react';
import { ArrowRight, CalendarDays, LayoutGrid, LogIn, Users } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { ChasPikLogo } from './ChasPikLogo';

export function AuthGate() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Не удалось выполнить вход';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg('Окно входа было закрыто. Попробуйте снова.');
      } else {
        setErrorMsg('Ошибка авторизации. Проверьте настройки браузера и повторите.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F4F4F6] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 py-4 flex items-center justify-between gap-6 border-b border-white/[0.08]">
        <ChasPikLogo size="md" />
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1E6BFF] text-white text-sm font-semibold hover:bg-[#3B82F6] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          {loading ? 'Вход...' : 'Войти'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 sm:px-8 py-8 lg:py-14 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Main ChasPik Welcome Card matching screenshot 5 */}
          <div className="lg:col-span-7 bg-[#141518] border border-white/[0.08] rounded-3xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <ChasPikLogo size="lg" />
                <span className="text-xs font-medium text-[#8E929B]">
                  Учёт столов · Бары и рестораны
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-[#F4F4F6] leading-tight [text-wrap:balance]">
                Управление посадкой, календарём броней и залом без накладок
              </h1>

              <p className="text-sm text-[#989CA6] leading-relaxed">
                Личный рабочий инструмент хостес и управляющих: календарь загруженности по дням,
                интерактивная схема столов, лист ожидания и база постоянных гостей.
              </p>
            </div>

            <div className="space-y-3">
              {/* Primary Orange Action Card */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full text-left p-4 rounded-2xl bg-[#24150B] border border-[#FF6B1A]/40 hover:border-[#FF6B1A] transition-colors flex items-center gap-4 group min-h-[76px]"
              >
                <div className="w-12 h-12 rounded-xl bg-[#FF6B1A] text-white flex items-center justify-center shrink-0">
                  <LogIn className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-base font-bold text-[#F4F4F6]">
                    {loading ? 'Подключаем профиль...' : 'Войти через Google и открыть зал'}
                  </div>
                  <div className="text-xs text-[#C4A693] mt-0.5">
                    Синхронизация броней, столов и гостей в облаке между сменами
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-[#FF6B1A] group-hover:translate-x-0.5 transition-transform shrink-0" />
              </button>

              {errorMsg && (
                <p className="text-xs text-[#F87171] px-1" role="alert">
                  {errorMsg}
                </p>
              )}

              {/* Feature Cards matching Emerald & Blue tinted blocks */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="p-4 rounded-2xl bg-[#0D211B] border border-[#10B981]/30 flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#10B981] text-white flex items-center justify-center shrink-0">
                    <LayoutGrid className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#F4F4F6]">Схема зала и зоны</div>
                    <div className="text-xs text-[#8BBAA8] mt-0.5">
                      Перетаскивание столов, бар, VIP и терраса
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#0F1B36] border border-[#1E6BFF]/35 flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#1E6BFF] text-white flex items-center justify-center shrink-0">
                    <CalendarDays className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#F4F4F6]">Календарь и таймлайн</div>
                    <div className="text-xs text-[#9AB6EB] mt-0.5">
                      Сетка месяца, лист ожидания и контроль пересечений
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Preview Column */}
          <div className="lg:col-span-5 bg-[#141518] border border-white/[0.08] rounded-3xl p-6 sm:p-7 flex flex-col justify-between space-y-5">
            <div className="rounded-2xl p-5 bg-gradient-to-br from-[#2B7FFF] via-[#1C64F2] to-[#1248C8] text-white space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-white/85">
                <span>ВЕЧЕРНЯЯ СМЕНА</span>
                <span className="font-mono-num">19:30 – 02:00</span>
              </div>
              <div className="text-3xl font-extrabold font-mono-num">48 гостей</div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-white/15 rounded-xl px-3 py-2.5">
                  <div className="text-[11px] text-white/75">За столом</div>
                  <div className="text-base font-bold font-mono-num mt-0.5">9 столов</div>
                </div>
                <div className="bg-white/15 rounded-xl px-3 py-2.5">
                  <div className="text-[11px] text-white/75">Лист ожидания</div>
                  <div className="text-base font-bold font-mono-num mt-0.5">2 стола</div>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-[#181A1F] border border-white/[0.07] flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#F4F4F6]">Профили гостей и VIP</div>
                  <div className="text-xs text-[#8E929B] mt-0.5">
                    Предпочтения по столам, заметки и история визитов
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#181A1F] border border-white/[0.07] flex items-center justify-between text-xs text-[#8E929B]">
                <span>Нажмите «Войти через Google», чтобы начать смену</span>
                <span className="font-mono-num text-[#10B981] font-semibold">Готово к работе</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
