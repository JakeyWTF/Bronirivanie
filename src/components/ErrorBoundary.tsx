import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Непредвиденная ошибка' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0B0D] text-[#F4F4F6] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#141518] border border-white/10 rounded-3xl p-8 space-y-5">
            <div className="flex items-center gap-3 text-[#F87171]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-xl font-bold text-[#F4F4F6]">
                Ошибка подключения к базе данных
              </h1>
            </div>
            <p className="text-sm text-[#989CA6] leading-relaxed">
              Не удалось выполнить операцию в системе. Проверьте права доступа или обновите
              страницу.
            </p>
            <pre className="text-xs font-mono-num bg-[#0B0B0D] border border-white/10 rounded-xl p-3 overflow-x-auto text-[#989CA6] max-h-40">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E6BFF] text-white text-sm font-semibold hover:bg-[#3B82F6] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Перезагрузить
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
