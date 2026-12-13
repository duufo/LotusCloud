import type { Track } from '../../src/types';
import { logger, nativeFetch as fetch } from '../http';
import { fetchJson, fetchText, USER_AGENT } from './utils.js';

const TAG = 'LYRICS';

export interface LyricsResult {
  synced: string | null;
  plain: string | null;
  source: string;
}

const NOISE = /(official|audio|video|lyric|remix|feat|ft\.|prod|cover|live|hd|hq|visualizer|clip|explicit|full album|mix|edit|radio)/i;

/** Убирает мусор в скобках, из-за которого API не находят песню. */
export function cleanLyricsQuery(title: string): string {
  let result = String(title ?? '');
  result = result.replace(/\s*[\[(][^\])]*(?:official|audio|video|lyric|remix|feat|ft\.|prod|cover|live|hd|hq|visualizer|clip|explicit|full album|mix|edit)[^\])]*[\])]/gi, '');
  result = result.replace(/\s*[-–—:]\s*(?:official\s*)?(?:audio|video|lyrics?|hd|hq|remix|visualizer|clip)\s*$/i, '');
  result = result.replace(/\s+/g, ' ').trim();
  return result || String(title ?? '').trim();
}

function cleanArtist(artist: string): string {
  return String(artist ?? '').replace(/\s+(?:feat|ft|&)\.?\s+.*$/i, '').trim();
}

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCodePoint(Number(code)));
}

function htmlToPlain(html: string): string {
  return decodeEntities(html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ''))
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line && line.length < 200 && !NOISE.test(line))
    .join('\n');
}

/** Надёжно вытаскивает содержимое <div data-lyrics-container="true"> с вложенными div. */
function geniusContainers(html: string): string {
  const marker = /<div\b[^>]*data-lyrics-container="true"[^>]*>/gi;
  const chunks: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = marker.exec(html))) {
    let depth = 1;
    const tag = /<\/?div\b[^>]*>/gi;
    tag.lastIndex = marker.lastIndex;
    let end = marker.lastIndex;
    let item: RegExpExecArray | null;
    while ((item = tag.exec(html))) {
      depth += /^<\/div/i.test(item[0]) ? -1 : 1;
      if (depth === 0) {
        end = item.index;
        marker.lastIndex = tag.lastIndex;
        break;
      }
    }
    chunks.push(html.slice(match.index === 0 ? marker.lastIndex - match[0].length : match.index + match[0].length, end));
  }
  return htmlToPlain(chunks.join('\n'));
}

async function fromLrclib(artist: string, title: string, duration: number): Promise<LyricsResult | null> {
  const headers = { 'user-agent': 'LotusCloud/1.0 (music player)' };
  try {
    const query = new URLSearchParams({ track_name: title, artist_name: artist });
    if (duration > 0) query.set('duration', String(duration));
    const single = await fetchJson<{ syncedLyrics?: string | null; plainLyrics?: string | null }>(
      `https://lrclib.net/api/get?${query.toString()}`, 15000, headers,
    );
    if (single?.syncedLyrics || single?.plainLyrics) {
      return { synced: single.syncedLyrics ?? null, plain: single.plainLyrics ?? null, source: 'LRCLIB' };
    }
  } catch {
    /* /api/get часто возвращает 404 — пробуем /api/search */
  }
  const list = await fetchJson<Array<{
    trackName?: string;
    artistName?: string;
    duration?: number;
    syncedLyrics?: string | null;
    plainLyrics?: string | null;
  }>>(`https://lrclib.net/api/search?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`, 15000, headers);
  const items = Array.isArray(list) ? list : [];
  const scored = items
    .filter((item) => item.syncedLyrics || item.plainLyrics)
    .sort((a, b) => {
      const distance = (item: typeof a) => Math.abs((Number(item.duration) || duration || 0) - duration);
      return distance(a) - distance(b);
    });
  const best = scored.find((item) => item.syncedLyrics) ?? scored[0];
  if (!best) return null;
  return { synced: best.syncedLyrics ?? null, plain: best.plainLyrics ?? null, source: 'LRCLIB' };
}

async function fromNetease(artist: string, title: string): Promise<LyricsResult | null> {
  const headers = { 'user-agent': USER_AGENT, referer: 'https://music.163.com/', cookie: 'appver=2.0.2' };
  const found = await fetchJson<{ result?: { songs?: Array<{ id?: number }> } }>(
    `https://music.163.com/api/search/get/web?s=${encodeURIComponent(`${artist} ${title}`)}&type=1&offset=0&limit=5`,
    12000, headers,
  );
  const id = found?.result?.songs?.[0]?.id;
  if (!id) return null;
  const lyric = await fetchJson<{ lrc?: { lyric?: string }; tlyric?: { lyric?: string } }>(
    `https://music.163.com/api/song/lyric?id=${id}&lv=1&kv=1&tv=-1`, 12000, headers,
  );
  const lrc = lyric?.lrc?.lyric;
  if (!lrc || !/\[\d{1,2}:\d{2}/.test(lrc)) return null;
  return { synced: lrc, plain: null, source: 'Netease' };
}

async function fromMegalobiz(artist: string, title: string): Promise<LyricsResult | null> {
  const response = await fetchJson<Array<{ artist_name?: string; song_name?: string; lyrics?: string }>>(
    `https://megalobiz.com/api/all?q=${encodeURIComponent(`${artist} ${title}`)}`, 12000,
    { 'user-agent': USER_AGENT, referer: 'https://megalobiz.com/' },
  );
  const list = Array.isArray(response) ? response : [];
  const best = list.find((item) => typeof item?.lyrics === 'string' && item.lyrics.trim());
  if (!best?.lyrics) return null;
  const plain = htmlToPlain(best.lyrics);
  return plain ? { synced: null, plain, source: 'Megalobiz' } : null;
}

async function fromLyricsOvh(artist: string, title: string): Promise<LyricsResult | null> {
  const response = await fetchJson<{ lyrics?: string }>(
    `https://api.lyrics.ovh/v1/${encodeURIComponent(artist)}/${encodeURIComponent(title)}`, 12000,
    { 'user-agent': 'LotusCloud/1.0' },
  );
  const plain = typeof response?.lyrics === 'string' ? response.lyrics.replace(/\r/g, '').trim() : '';
  return plain ? { synced: null, plain, source: 'Lyrics.ovh' } : null;
}

async function fromGenius(artist: string, title: string): Promise<LyricsResult | null> {
  const search = await fetchJson<{
    response?: { sections?: Array<{ hits?: Array<{ result?: { url?: string; title?: string; artist_names?: string } }> }> };
  }>(`https://genius.com/api/search/multi?q=${encodeURIComponent(`${artist} ${title}`)}`, 12000, { 'user-agent': USER_AGENT });
  const hits = search?.response?.sections?.flatMap((section) => section.hits ?? []) ?? [];
  const url = hits.map((hit) => hit.result?.url).find((value): value is string => typeof value === 'string' && /genius\.com\//.test(value));
  if (!url) return null;
  const html = await fetchText(url, 15000, { 'user-agent': USER_AGENT });
  const plain = geniusContainers(html);
  return plain ? { synced: null, plain, source: 'Genius' } : null;
}

/**
 * Каскадный поиск: очищенный заголовок → LRCLIB (get/search) → синхронизированный
 * текст Netease → обычный текст Megalobiz / Genius / Lyrics.ovh.
 */
export async function findLyrics(track: Track): Promise<LyricsResult> {
  const title = cleanLyricsQuery(track.title);
  const artist = cleanArtist(track.artist);
  const duration = Math.max(0, Math.round(Number(track.duration) || 0));

  const steps: Array<() => Promise<LyricsResult | null>> = [
    () => fromLrclib(artist, title, duration),
    () => fromNetease(artist, title),
    () => fromMegalobiz(artist, title),
    () => fromGenius(artist, title),
    () => fromLyricsOvh(artist, title),
  ];

  for (const step of steps) {
    try {
      const result = await step();
      if (result?.synced || result?.plain) {
        logger.info(TAG, `${result.source}: ${result.synced ? 'синхронизированный' : 'обычный'} текст для ${artist} — ${title}`);
        return result;
      }
    } catch (error) {
      logger.warn(TAG, `источник недоступен: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  logger.info(TAG, `текст не найден: ${artist} — ${title}`);
  return { synced: null, plain: null, source: '' };
}
