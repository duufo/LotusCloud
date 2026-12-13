import lotusArtwork from '../assets/lotus.png';
import { useEffect, useRef, useState } from 'react';
import { cn } from '../utils';

/** Заглушка с фирменным лотосом для битых или отсутствующих обложек. */
export const FALLBACK_COVER = lotusArtwork;

/**
 * Обложка трека с каскадом фолбэков: исходный URL → локально закэшированная
 * копия (или умный поиск по «Артист - Трек») → заглушка с логотипом.
 * Битый значок картинки не показывается никогда.
 */
export function TrackCover({
  src,
  artist,
  title,
  alt = '',
  className,
}: {
  src?: string;
  artist?: string;
  title?: string;
  alt?: string;
  className?: string;
}) {
  const [current, setCurrent] = useState(src || '');
  const stageRef = useRef(0); // 0 = оригинал, 1 = кэш/поиск, 2 = заглушка

  useEffect(() => {
    stageRef.current = 0;
    setCurrent(src || '');
    // Если обложки нет вовсе, но известен артист — ищем её по «Артист - Трек».
    if (!src && artist) {
      stageRef.current = 1;
      let cancelled = false;
      window.api.cacheCover({ artist, title })
        .then((cached) => { if (!cancelled && cached) setCurrent(cached); })
        .catch(() => { /* остаёмся на заглушке */ });
      return () => { cancelled = true; };
    }
    return undefined;
  }, [src, artist, title]);

  const handleError = () => {
    if (stageRef.current >= 2) return;
    if (stageRef.current === 1) {
      stageRef.current = 2;
      setCurrent(FALLBACK_COVER);
      return;
    }
    stageRef.current = 1;
    window.api.cacheCover({ url: src, artist, title })
      .then((cached) => {
        if (cached && cached !== src) setCurrent(cached);
        else { stageRef.current = 2; setCurrent(FALLBACK_COVER); }
      })
      .catch(() => { stageRef.current = 2; setCurrent(FALLBACK_COVER); });
  };

  return (
    <img
      key={current}
      src={current || FALLBACK_COVER}
      alt={alt}
      draggable={false}
      loading="lazy"
      onError={handleError}
      className={cn('cover-arrive object-cover', className)}
    />
  );
}
