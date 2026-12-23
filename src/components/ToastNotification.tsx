import { CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  title: string;
  description: string;
  tone?: 'accent' | 'fresh';
}

interface ToastNotificationProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function ToastNotification({ toast, onDismiss }: ToastNotificationProps) {
  if (!toast) return null;

  const isFresh = toast.tone === 'fresh';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-20 left-4 right-4 sm:left-auto sm:right-6 z-50 sm:max-w-sm animate-toast-in"
    >
      <div className="rounded-2xl bg-[#1C1917] dark:bg-[#25211E] text-[#FAF8F5] shadow-xl border border-white/10 dark:border-white/15 p-4 flex items-start gap-3.5">
        <span
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
            isFresh ? 'bg-[#15803D] text-white' : 'bg-[#EA580C] text-white'
          }`}
          aria-hidden="true"
        >
          {isFresh ? <CheckCircle2 className="w-4.5 h-4.5" /> : <Info className="w-4.5 h-4.5" />}
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[#FAF8F5] leading-snug">
            {toast.title}
          </p>
          <p className="mt-1 text-xs text-[#FAF8F5]/75 leading-relaxed">
            {toast.description}
          </p>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="w-8 h-8 -mr-1 -mt-1 rounded-lg text-[#FAF8F5]/70 hover:text-white hover:bg-white/10 flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
