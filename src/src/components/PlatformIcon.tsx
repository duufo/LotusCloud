import itunesIcon from '../assets/icons/itunes.svg';
import soundcloudIcon from '../assets/icons/soundcloud.svg';
import spotifyIcon from '../assets/icons/spotify.svg';
import yandexIcon from '../assets/icons/yandex.svg';
import type { Source } from '../types';
import { cn } from '../utils';

/** Оригинальные логотипы платформ без белого фона (чистые SVG). */
export const PLATFORM_ICONS: Partial<Record<Source, string>> = {
  soundcloud: soundcloudIcon,
  itunes: itunesIcon,
  spotify: spotifyIcon,
  yandex: yandexIcon,
};

export function PlatformIcon({ source, size = 18, className }: { source: Source; size?: number; className?: string }) {
  const icon = PLATFORM_ICONS[source];
  if (!icon) return null;
  return (
    <img
      src={icon}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={cn('shrink-0 object-contain', className)}
    />
  );
}
