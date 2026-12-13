import { useEffect, useState } from 'react';
import { cn } from '../utils';

// Кэш на уровне модуля: один запрос на артиста за сессию, повторные рендеры бесплатны.
const photoCache = new Map<string, Promise<string>>();

function loadPhoto(name: string): Promise<string> {
  const key = name.trim().toLowerCase();
  if (!photoCache.has(key)) {
    photoCache.set(key, window.api.getArtistPhoto(name).catch(() => ''));
  }
  return photoCache.get(key)!;
}

/** Маленький круглый аватар исполнителя (Deezer), с фолбэком-инициалом. */
export function ArtistAvatar({ name, size = 18, className }: { name: string; size?: number; className?: string }) {
  const [photo, setPhoto] = useState('');

  useEffect(() => {
    let cancelled = false;
    setPhoto('');
    if (!name.trim()) return undefined;
    void loadPhoto(name).then((url) => { if (!cancelled) setPhoto(url); });
    return () => { cancelled = true; };
  }, [name]);

  const style = { width: size, height: size, fontSize: Math.max(8, Math.round(size * 0.5)) };

  if (photo) {
    return (
      <img
        src={photo}
        alt=""
        style={style}
        loading="lazy"
        draggable={false}
        onError={() => setPhoto('')}
        className={cn('shrink-0 rounded-full bg-white/10 object-cover', className)}
      />
    );
  }
  return (
    <span
      style={style}
      aria-hidden="true"
      className={cn('flex shrink-0 items-center justify-center rounded-full bg-white/[0.1] font-extrabold uppercase text-accent', className)}
    >
      {name.trim().slice(0, 1) || '?'}
    </span>
  );
}
