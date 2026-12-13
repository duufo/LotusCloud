import { cn } from '../utils';

/**
 * Фирменный бейдж роли. «Разработчик» выдаётся только на уровне данных/БД,
 * в интерфейсе настроек его включить нельзя.
 */
export function ProfileBadge({ role, withLabel = false, className }: { role?: string; withLabel?: boolean; className?: string }) {
  if (role !== 'developer') return null;
  return (
    <span
      title="Создатель LotusCloud"
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border border-lime/45 bg-lime/15 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-accent shadow-[0_0_12px_rgba(212,255,51,0.35)]',
        className,
      )}
    >
      <span className="font-mono text-[10px] leading-none">&lt;/&gt;</span>
      {withLabel && 'Разработчик'}
    </span>
  );
}
