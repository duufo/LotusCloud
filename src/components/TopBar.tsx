import { CloseIcon, MinusIcon, SquareIcon } from './icons';

export function TopBar({ title, subtitle }: { title: string; subtitle?: string }) {
  const control = (action: 'minimize' | 'maximize' | 'close') => () => void window.api.windowControl(action);

  return (
    <header className="drag-region relative z-20 flex h-[58px] shrink-0 items-center justify-between border-b border-white/[0.04] px-7">
      <div className="flex min-w-0 items-baseline gap-3">
        <span className="truncate text-[13px] font-extrabold uppercase tracking-[0.18em] text-white/90">{title}</span>
        {subtitle && <span className="truncate text-[11px] text-dim">{subtitle}</span>}
      </div>
      <div className="no-drag flex items-center gap-1">
        <button onClick={control('minimize')} className="flex h-9 w-9 items-center justify-center rounded-lg text-dim hover:bg-white/10 hover:text-white" aria-label="Свернуть">
          <MinusIcon size={16} />
        </button>
        <button onClick={control('maximize')} className="flex h-9 w-9 items-center justify-center rounded-lg text-dim hover:bg-white/10 hover:text-white" aria-label="Развернуть">
          <SquareIcon size={14} />
        </button>
        <button onClick={control('close')} className="flex h-9 w-9 items-center justify-center rounded-lg text-dim hover:bg-red-500/80 hover:text-white" aria-label="Закрыть">
          <CloseIcon size={16} />
        </button>
      </div>
    </header>
  );
}
