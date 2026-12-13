import type { Track } from '../../src/types';
import { logger, nativeFetch as fetch } from '../http';
import { fetchJson, trackId } from './utils.js';

const TAG = 'RELEASES';

interface ItunesSong {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  primaryGenreName?:string;
  artworkUrl100?: string;
  trackTimeMillis?: number;
  releaseDate?: string;
}

const normalize = (value: string): string => value.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, ' ').trim();

/**
 * Свежие релизы любимых артистов через публичный iTunes Search API.
 * Для каждого артиста берутся самые новые песни, затем результаты
 * чередуются по кругу, чтобы лента не залипала на одном исполнителе.
 */
export async function freshReleases(artists: string[]): Promise<Track[]> {
  const seeds = [...new Set(artists.map((artist) => String(artist ?? '').trim()).filter(Boolean))].slice(0, 6);
  if (!seeds.length) return [];

  const perArtist: Track[][] = [];
  await Promise.all(seeds.map(async (seed) => {
    const list: Track[] = [];
    try {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(seed)}&entity=song&limit=50&country=us`;
      const json = await fetchJson<{ results?: ItunesSong[] }>(url, 15000);
      const seedKey = normalize(seed).split(' ')[0] ?? '';
      const songs = (json.results ?? [])
        .filter((item) => item.trackId && item.trackName && item.artistName)
        .filter((item) => seedKey.length > 1 && normalize(item.artistName ?? '').includes(seedKey))
        .sort((a, b) => Date.parse(b.releaseDate ?? '') - Date.parse(a.releaseDate ?? ''))
        .slice(0, 3);
      for (const item of songs) {
        list.push({
          id: trackId('it', String(item.trackId)),
          title: item.trackName!,
          artist: item.artistName!,
          artwork: (item.artworkUrl100 ?? '').replace(/100x100bb/, '400x400bb'),
          duration: Math.max(1, Math.round((item.trackTimeMillis ?? 0) / 1000)),
          album:item.collectionName, genre:item.primaryGenreName, source: 'itunes',
          sourceUrl: `https://music.apple.com/song/${item.trackId}`,
          addedAt: Date.now(),
        });
      }
    } catch (error) {
      logger.debug(TAG, `iTunes недоступен для "${seed}": ${error instanceof Error ? error.message : String(error)}`);
    }
    perArtist.push(list);
  }));

  // Чередование артистов: по одному треку от каждого по кругу.
  const result: Track[] = [];
  const seen = new Set<string>();
  for (let round = 0; round < 3; round += 1) {
    for (const list of perArtist) {
      const track = list[round];
      if (!track || seen.has(track.id)) continue;
      seen.add(track.id);
      result.push(track);
    }
  }
  logger.info(TAG, `свежие релизы: ${result.length} треков от ${perArtist.filter((list) => list.length).length} артистов`);
  return result;
}

export async function searchItunes(clean:string):Promise<Track[]>{
  const results:Track[]=[];
  const data=await fetchJson('https://itunes.apple.com/search?entity=song&limit=20&term='+encodeURIComponent(clean),8000);
  for(const row of data.results??[]){
    if(!row.trackId||!row.artistName||!row.trackName)continue;
    results.push({id:'it:'+row.trackId,source:'itunes',title:row.trackName,artist:row.artistName,
      artwork:row.artworkUrl100?.replace('100x100','500x500')||'',genre:row.primaryGenreName,album:row.collectionName,
      duration:Math.round((row.trackTimeMillis||0)/1000),sourceUrl:row.trackViewUrl,addedAt:Date.now()});
  }
  return results;
}
