import type { Track } from '../../src/types';
import { logger, nativeFetch as fetch } from '../http';
import { fetchJson, trackId } from './utils.js';

const TAG = 'SIMILAR';

interface DeezerArtist {
  id: number;
  name: string;
}

interface DeezerTrack {
  id: number;
  title: string;
  artist?: { name?: string };
  album?: { cover_medium?: string; cover_big?: string };
  duration?: number;
}

function mapTrack(item: DeezerTrack): Track | null {
  if (!item?.id || !item.title) return null;
  return {
    id: trackId('dz', String(item.id)),
    title: String(item.title),
    artist: String(item.artist?.name ?? 'Неизвестный артист'),
    artwork: String(item.album?.cover_big ?? item.album?.cover_medium ?? ''),
    duration: Math.max(1, Math.round(Number(item.duration) || 0)),
    source: 'soundcloud',
    sourceUrl: `https://www.deezer.com/track/${item.id}`,
    addedAt: Date.now(),
  };
}

/**
 * Похожие артисты через публичный Deezer API (Related Artists) + их топ-треки.
 * Работает из main-процесса, поэтому CORS и блокировки браузера не мешают.
 */
export async function similarForArtists(names: string[]): Promise<{ artists: string[]; tracks: Track[] }> {
  const clean = [...new Set(names.map((name) => String(name ?? '').trim()).filter(Boolean))].slice(0, 4);
  if (!clean.length) return { artists: [], tracks: [] };

  const artists = new Set<string>();
  const tracks: Track[] = [];
  const seenTracks = new Set<string>();

  await Promise.allSettled(clean.map(async (name) => {
    try {
      const search = await fetchJson<{ data?: DeezerArtist[] }>(
        `https://api.deezer.com/search/artist?q=${encodeURIComponent(name)}&limit=2`,
        12000,
      );
      const artist = search?.data?.[0];
      if (!artist?.id) return;

      let related: DeezerArtist[] = [];
      try {
        const response = await fetchJson<{ data?: DeezerArtist[] }>(
          `https://api.deezer.com/artist/${artist.id}/related?limit=8`,
          12000,
        );
        related = response?.data ?? [];
      } catch {
        /* related может быть пустым у редких артистов */
      }

      for (const item of related.slice(0, 6)) {
        if (item.name) artists.add(item.name);
      }

      const tops = await Promise.allSettled(
        [...related.slice(0, 6), artist].map(async (item) => {
          const response = await fetchJson<{ data?: DeezerTrack[] }>(
            `https://api.deezer.com/artist/${item.id}/top?limit=10`,
            12000,
          );
          return response?.data ?? [];
        }),
      );
      for (const top of tops) {
        if (top.status !== 'fulfilled') continue;
        for (const raw of top.value) {
          const track = mapTrack(raw);
          if (!track) continue;
          const key = `${track.artist.toLowerCase()}|${track.title.toLowerCase()}`;
          if (seenTracks.has(key)) continue;
          seenTracks.add(key);
          tracks.push({...track,relatedTo:name});
        }
      }
    } catch (error) {
      logger.debug(TAG, `похожие для "${name}" недоступны: ${error instanceof Error ? error.message : String(error)}`);
    }
  }));

  logger.info(TAG, `найдено ${artists.size} похожих артистов и ${tracks.length} треков`);
  return { artists: [...artists], tracks };
}
