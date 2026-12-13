import { musicFetch as fetch } from './network.js';
import type { Track } from '../types.js';
import { logger } from './logger.js';
import { clampNumber, fetchJson, fetchText, placeholderCover, trackId, USER_AGENT } from './utils.js';

const TAG = 'YANDEX';

const BROWSER_HEADERS = {
  'user-agent': USER_AGENT,
  'accept-language': 'ru-RU,ru;q=0.9,en;q=0.8',
  referer: 'https://music.yandex.ru/',
  origin: 'https://music.yandex.ru',
};

/**
 * coverUri приходит без схемы и с шаблоном размера: avatars.yandex.net/.../%%.
 * Корректный адрес — https:// + подставленный размер (400x400).
 */
function cover(url: unknown, title: string): string {
  if (typeof url === 'string' && url.trim()) {
    let value = url.trim().replace(/^\/\//, '').replace(/%%/g, '400x400');
    if (/^https?:\/\//i.test(value)) return value;
    // Любой хост Яндекса (avatars.yandex.net, music-avatars.music.yandex.net и т.п.).
    if (/^[\w.-]+\.[a-z]{2,}\//i.test(value)) return `https://${value}`;
    return `https://avatars.mds.yandex.net/get-music-cdn-mobile/${value}`;
  }
  return placeholderCover(title, '#3B2A8C', '#0E1426');
}

function mapYandex(item: any): Track | null {
  if (!item?.id || !item?.title) return null;
  const firstArtist = Array.isArray(item.artists) ? item.artists[0] : item.artist;
  const artist = typeof firstArtist === 'string'
    ? firstArtist
    : String(firstArtist?.name ?? '') || 'Неизвестный артист';
  return {
    id: trackId('ya', String(item.id)),
    title: String(item.title),
    album: item.albums?.[0]?.title,
    genre: item.albums?.[0]?.genre ?? item.genre,
    artist: artist || 'Неизвестный артист',
    artwork: cover(item.coverUri, String(item.title)),
    duration: Math.max(1, Math.round(clampNumber(item.durationMs, clampNumber(item.duration, 0) * 1000) / 1000)),
    source: 'yandex',
    sourceUrl: `https://music.yandex.ru/album/${item.albums?.[0]?.id ?? 0}/track/${item.id}`,
    addedAt: Date.now(),
  };
}

/** Собирает треки из любого вложенного JSON (NEXT_DATA, state patch, handler-ответ). */
function collectTracks(value: any, found: any[] = [], depth = 0): any[] {
  if (!value || typeof value !== 'object' || depth > 15) return found;
  if (Array.isArray(value)) {
    for (const item of value) collectTracks(item, found, depth + 1);
    return found;
  }
  if ((value.title || value.name) && (value.artists || value.artist) && ('durationMs' in value || 'duration' in value || value.type === 'track')) {
    found.push({ ...value, title: value.title ?? value.name });
    return found; // не спускаемся в albums/artists — там нет треков
  }
  if (value.type === 'track' && value.data?.title) {
    found.push(value.data);
    return found;
  }
  for (const key of Object.keys(value)) {
    if (key === 'coverUri' || key === 'artwork' || key === 'path') continue;
    collectTracks(value[key], found, depth + 1);
  }
  return found;
}

function dedupeTracks(raw: any[]): any[] {
  const seen = new Set<string>();
  return raw.filter((item) => {
    const key = String(item?.id ?? `${item?.title}|${item?.artists?.[0]?.name ?? item?.artist?.name}`);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function searchFromPage(query: string): Promise<Track[]> {
  const html = await fetchText(`https://music.yandex.ru/search?text=${encodeURIComponent(query)}`, 20000, BROWSER_HEADERS);
  const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)]
    .map((match) => match[1] ?? '')
    .filter((script) => script.includes('"type":"track"') && script.includes('__STATE_PATCHES__'));

  for (const script of scripts) {
    const jsonPart = script.match(/\.push\((\[[\s\S]*?\])\);/)?.[1];
    if (!jsonPart) continue;
    try {
      const patches = JSON.parse(jsonPart);
      const tracks = dedupeTracks(collectTracks(patches)).map(mapYandex).filter(Boolean) as Track[];
      if (tracks.length) return tracks.slice(0, 20);
    } catch {
      /* пробуем следующий script */
    }
  }
  return [];
}

export async function search(query: string): Promise<Track[]> {
  logger.info(TAG, `поиск: "${query}"`);
  try {
    const url = `https://api.music.yandex.net/search?text=${encodeURIComponent(query)}&type=tracks&page=0`;
    const json = await fetchJson<any>(url, 15000);
    const list = Array.isArray(json?.result?.tracks) ? json.result.tracks : [];
    if (list.length) {
      logger.info(TAG, `API вернул ${list.length} треков`);
      return list.map(mapYandex).filter(Boolean) as Track[];
    }
  } catch {
    logger.debug(TAG, 'API недоступен, парсим публичную страницу выдачи');
  }
  const tracks = await searchFromPage(query);
  logger.info(TAG, `страница выдачи: ${tracks.length} треков`);
  return tracks;
}

function meta(html: string, property: string): string {
  const match = html.match(new RegExp(`<meta[^>]+property="${property}"[^>]+content="([^"]+)"`, 'i'))
    ?? html.match(new RegExp(`<meta[^>]+content="([^"]+)"[^>]+property="${property}"`, 'i'));
  return match?.[1]?.replace(/&quot;/g, '"').replace(/&amp;/g, '&') ?? '';
}

export interface YandexInfo {
  kind: 'track' | 'playlist' | 'album';
  id: string;
  owner?: string;
}

export function extractInfo(url: string): YandexInfo | null {
  const track = url.match(/music\.yandex\.(?:ru|com)\/(?:album\/\d+\/)?track\/(\d+)/i);
  if (track) return { kind: 'track', id: track[1]! };
  const album = url.match(/music\.yandex\.(?:ru|com)\/(?:users\/[^/]+\/)?album\/(\d+)/i);
  if (album) return { kind: 'album', id: album[1]! };
  const playlist = url.match(/music\.yandex\.(?:ru|com)\/users\/([^/]+)\/playlists\/(\d+)/i);
  if (playlist) return { kind: 'playlist', id: playlist[2]!, owner: playlist[1]! };
  const uuid = url.match(/music\.yandex\.(?:ru|com)\/playlists\/([a-z0-9-]+)/i);
  if (uuid) return {kind:'playlist', id:uuid[1]!};
  return null;
}

/** Публичный API Яндекса: полный состав альбома/плейлиста. */
async function fromApi(info: YandexInfo): Promise<{ title: string; cover: string; tracks: Track[] } | null> {
  let url = '';
  if (info.kind === 'album') url = `https://api.music.yandex.net/albums/${info.id}/with-tracks`;
  else if (info.kind === 'playlist' && info.owner) url = `https://api.music.yandex.net/playlists/${encodeURIComponent(info.owner)}/${info.id}`;
  if (!url) return null;

  const json = await fetchJson<any>(url, 20000, BROWSER_HEADERS);
  const container = json?.result;
  if (!container || container.error) return null;
  const tracks = dedupeTracks(collectTracks(container.volumes ?? container.tracks ?? container)).map(mapYandex).filter(Boolean) as Track[];
  if (!tracks.length) return null;
  const title = String(container.title ?? container.name ?? '');
  const coverUrl = cover(container.coverUri ?? container.cover?.uri, title || tracks[0]!.title);
  logger.info(TAG, `API ${info.kind}: ${tracks.length} треков`);
  return { title, cover: coverUrl, tracks };
}

/** Резервный путь: публичный handler Яндекса. */
async function fromHandler(info: YandexInfo): Promise<{ title: string; cover: string; tracks: Track[] } | null> {
  const params = new URLSearchParams({ lang: 'ru', externalDomain: 'yandex.ru' });
  if (info.kind === 'playlist') {
    params.set('owner', info.owner ?? '');
    params.set('kinds', info.id);
    params.set('light', 'true');
  } else {
    params.set('albumId', info.id);
  }
  const url = `https://music.yandex.ru/handlers/${info.kind}.jsx?${params.toString()}`;
  const json = await fetchJson<any>(url, 20000, BROWSER_HEADERS);
  const container = json?.playlist ?? json?.album ?? json;
  const raw = dedupeTracks(collectTracks(container));
  const tracks = raw.map(mapYandex).filter(Boolean) as Track[];
  logger.info(TAG, `handler ${info.kind}: ${tracks.length} треков`);
  if (!tracks.length) return null;
  const title = String(container?.title ?? container?.name ?? '');
  const coverUrl = cover(container?.coverUri, title || tracks[0]!.title);
  return { title, cover: coverUrl, tracks };
}

/** Разбор встроенного состояния страницы (__NEXT_DATA__ / __STATE_PATCHES__). */
export function fromPage(html: string): { title: string; cover: string; tracks: Track[] } | null {
  const blocks: any[] = [];
  const nextData = html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
  if (nextData?.[1]) {
    try { blocks.push(JSON.parse(nextData[1])); } catch { /* ignore */ }
  }
  for (const script of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) {
    const body = script[1] ?? '';
    if (!/__STATE_PATCHES__|__PAGE_STATE_PATCHES__/.test(body)) continue;
    for (const match of body.matchAll(/\.push\((\[[\s\S]*?\])\);/g)) {
      try { blocks.push(JSON.parse(match[1]!)); } catch { /* ignore */ }
    }
  }
  const tracks = dedupeTracks(collectTracks(blocks)).map(mapYandex).filter(Boolean) as Track[];
  if (!tracks.length) return null;
  const title = meta(html, 'og:title') || meta(html, 'twitter:title') || '';
  const image = meta(html, 'og:image');
  return { title, cover: image || tracks[0]!.artwork, tracks };
}

type Progress = (done: number, total: number) => void;

function itemId(value: any): string {
  const raw = value?.track?.id ?? value?.trackId ?? value?.id ?? value;
  return String(raw).split(':')[0]!.match(/^\d+$/)?.[0] ?? '';
}

export async function importPlaylist(info: YandexInfo, html: string, progress: Progress) {
  let verified = false;
  let ids: string[] = [], expected = 0, title = '', image = '';
  const metadata = new Map<string, Track>();
  function absorb(value: any) {
    for (const raw of collectTracks(value)) {
      const track = mapYandex(raw);
      if (track) metadata.set(itemId(raw), track);
    }
  }
  function inspect(value: any, depth = 0) {
    if (!value || typeof value !== 'object' || depth > 24) return;
    if (Array.isArray(value)) { for (const v of value) inspect(v, depth + 1); return; }
    if (typeof value.kind === 'number' && info.owner && String(value.kind) !== info.id) return;
    const list = value.trackIds ?? value.trackIdsList ?? value.tracks;
    if (Array.isArray(list) || value.trackCount != null) {
      if (value.trackIds?.length || value.trackIdsList?.length || Number(value.trackCount)>0) verified=true;
      expected = Math.max(expected, Number(value.trackCount) || 0);
      if (Array.isArray(list)) {
        const keys = list.map(itemId).filter(Boolean);
        expected = Math.max(expected, list.length);
        if (keys.length > ids.length) {
          ids = keys;
          title = value.title ?? value.name ?? title;
          image = value.coverUri ?? value.cover?.uri ?? image;
        }
      }
    }
    for (const [k,v] of Object.entries(value)) {
      if (!['tracks','trackIds','similarPlaylists','recommendations','albums','artists'].includes(k)) inspect(v,depth+1);
    }
  }
  for (const match of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const body = match[2]!;
    const blocks = match[1]!.includes('__NEXT_DATA__') ? [body] :
      [...body.matchAll(/\.push\((\[[\s\S]*?\])\);/g)].map(m=>m[1]!);
    for (const block of blocks) {
      try { const state=JSON.parse(block); inspect(state); absorb(state); } catch { /* not JSON */ }
    }
  }
  const owner = encodeURIComponent(info.owner ?? '');
  const sources = [
    info.owner ? 'https://api.music.yandex.net/users/'+owner+'/playlists/'+info.id :
      'https://api.music.yandex.net/playlist/'+info.id,
    'https://music.yandex.ru/handlers/playlist.jsx?lang=ru&externalDomain=yandex.ru&light=false&owner='+owner+'&kinds='+info.id,
    ...(info.owner ? ['https://api.music.yandex.net/playlists/'+owner+'/'+info.id] : []),
  ];
  for (const url of sources) {
    try {
      const json = await fetchJson<any>(url,20000,BROWSER_HEADERS);
      const playlist = json?.result ?? json?.playlist ?? json;
      inspect(playlist); absorb(playlist);
      if (ids.length && ids.length >= expected && Number(playlist?.trackCount) === ids.length) break;
    } catch { /* try next public representation */ }
  }
  if (!verified) throw new Error('Яндекс отдал только предпросмотр без списка ID или числа треков. Неполный импорт отменён.');
  if (!ids.length || ids.length < expected) throw new Error('Яндекс вернул '+ids.length+' из '+(expected || '?')+' идентификаторов. Проверьте доступность плейлиста.');
  const report = () => progress(ids.filter(id => metadata.has(id)).length, ids.length);
  report();
  const missing = [...new Set(ids.filter(id => !metadata.has(id)))];
  for (let i=0; i<missing.length; i+=80) {
    const batch = missing.slice(i,i+80);
    for (let attempt=0; attempt<3; attempt++) {
      const rest = batch.filter(id => !metadata.has(id));
      if (!rest.length) break;
      try {
        if (attempt === 1) {
          const url = 'https://music.yandex.ru/handlers/tracks.jsx?lang=ru&externalDomain=yandex.ru&tracks='+rest.join(',');
          absorb(await fetchJson<any>(url,20000,BROWSER_HEADERS));
        } else {
          const res = await fetch('https://api.music.yandex.net/tracks', {
            method:'POST', headers:BROWSER_HEADERS, signal:AbortSignal.timeout(20000),
            body:new URLSearchParams({'track-ids':rest.join(','),'with-positions':'false'}),
          });
          if (res.ok) absorb(await res.json());
        }
      } catch { /* retry only absent IDs */ }
      report();
    }
  }
  const tracks = ids.map(id=>metadata.get(id)).filter((t):t is Track=>!!t);
  if (tracks.length !== ids.length) throw new Error('Получено '+tracks.length+' из '+ids.length+' треков. Неполный плейлист не сохранён. Повторите импорт.');
  return { name:title || meta(html,'og:title') || 'Яндекс Музыка', tracks,
    cover:image ? cover(image,title) : meta(html,'og:image') || tracks[0]!.artwork };
}

export async function importLink(url: string, progress: Progress = () => {}): Promise<{ name: string; tracks: Track[]; cover?: string; warning?: string }> {
  const info = extractInfo(url);
  if (!info) throw new Error('Это не публичная ссылка Яндекс Музыки');

  const html = await fetchText(url, 20000, BROWSER_HEADERS).catch(() => '');
  if (info.kind === 'playlist') return importPlaylist(info, html, progress);
  let result: { title: string; cover: string; tracks: Track[] } | null = null;
  if (info.kind !== 'track') {
    try { result = await fromApi(info); } catch { /* пробуем страницу */ }
    if (!result) result = fromPage(html);
    if (!result) {
      try {
        result = await fromHandler(info);
      } catch (error) {
        logger.warn(TAG, `handler недоступен: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  const title = result?.title || meta(html, 'og:title') || meta(html, 'twitter:title') || 'Плейлист Яндекс Музыки';
  const image = meta(html, 'og:image');
  const artist = meta(html, 'og:description').split(' — ')[0] || 'Яндекс Музыка';
  const tracks = result?.tracks ?? [];

  logger.info(TAG, `импорт ${info.kind}: найдено ${tracks.length} треков`);
  if (!tracks.length) {
    return {
      name: title,
      tracks: [{
        id: trackId('ya', info.id),
        title,
        artist,
        artwork: image ? cover(image, title) : placeholderCover(title, '#3B2A8C', '#0E1426'),
        duration: 0,
        source: 'yandex',
        sourceUrl: url,
        addedAt: Date.now(),
      }],
      warning: 'Яндекс Музыка скрыла состав: импортирован только основной трек',
    };
  }

  return {
    name: title,
    tracks,
    cover: result?.cover || image || tracks[tracks.length - 1]!.artwork,
  };
}
