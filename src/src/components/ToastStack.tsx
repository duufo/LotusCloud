import type { ToastMessage } from '../types';
import { cn } from '../utils';
import { AlertIcon, CheckIcon, CloseIcon } from './icons';

export interface ToastItem extends ToastMessage {
  id: number;
}

export function ToastStack({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: number) => void }) {
  return (
    <div className="pointer-events-none fixed right-6 top-5 z-[100] flex w-[360px] max-w-[90vw] flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'pointer-events-auto flex items-start gap-3 rounded-2xl border bg-[#232327]/95 p-3.5 shadow-card backdrop-blur-xl fade-up',
            toast.type === 'error' ? 'border-red-400/30' : toast.type === 'success' ? 'border-lime/30' : 'border-white/10',
          )}
        >
          <span className={cn('mt-0.5 shrink-0', toast.type === 'error' ? 'text-red-400' : toast.type === 'success' ? 'text-accent' : 'text-white/70')}>
            {toast.type === 'error' ? <AlertIcon size={18} /> : <CheckIcon size={18} />}
          </span>
          <p className="flex-1 text-[12px] leading-relaxed text-white/90">{toast.text}</p>
          <button onClick={() => onDismiss(toast.id)} className="shrink-0 text-dim hover:text-white" aria-label="Закрыть уведомление">
            <CloseIcon size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
