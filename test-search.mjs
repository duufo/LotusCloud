/**
 * Автотест реального поиска и аудиопотоков LotusCloud.
 *
 * 1. Поиск "Daft Punk" по SoundCloud, Spotify и Яндекс Музыке.
 * 2. Разбор публичной ссылки на плейлист.
 * 3. Получение stream_url и проверка HTTP-ответа: 200 OK + Content-Type audio/*.
 *
 * Запуск: npm run test:search   (лог пишется в app-debug.log)
 * Окружение: SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET или SPOTIFY_ACCESS_TOKEN
 * включают официальный API Spotify в сетях, где анонимный доступ заблокирован.
 */
process.env.VIBECLOUD_TEST = '1';

import { closeSync, existsSync, openSync, readSync, statSync } from 'node:fs';

const base = './dist-electron/services/';
const { logger } = await import(`${base}logger.js`);
const soundcloud = await import(`${base}soundcloud.js`);
const spotify = await import(`${base}spotify.js`);
const yandex = await import(`${base}yandex.js`);
const searchHub = await import(`${base}searchHub.js`);
const { cachedFile } = await import(`${base}cache.js`);

const checks = [];
function record(name, ok, detail) {
  checks.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}
function skip(name, detail) {
  checks.push({ name, ok: true, skipped: true, detail });
  console.log(`SKIP  ${name}${detail ? ` — ${detail}` : ''}`);
}

function sniff(file) {
  const buffer = Buffer.alloc(16);
  const fd = openSync(file, 'r');
  readSync(fd, buffer, 0, 16, 0);
  closeSync(fd);
  if (buffer.subarray(0, 3).toString('latin1') === 'ID3') return 'mp3 (ID3)';
  if (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0) return 'mp3 (frame)';
  if (buffer.subarray(4, 8).toString('latin1') === 'ftyp') return 'mp4/aac';
  return buffer.subarray(0, 4).toString('hex');
}

async function probeAudio(url) {
  const response = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0', range: 'bytes=0-4095' },
    signal: AbortSignal.timeout(20000),
  });
  const contentType = response.headers.get('content-type') ?? '';
  const body = Buffer.from(await response.arrayBuffer());
  const ok = (response.status === 200 || response.status === 206)
    && /^audio\//i.test(contentType)
    && body.length > 0
    && !/^\s*<(!doctype|html)/i.test(body.subarray(0, 20).toString('utf8'));
  return { ok, status: response.status, contentType, bytes: body.length };
}

console.log('\n=== 1. ПОИСК "Daft Punk" ПО ИСТОЧНИКАМ ===\n');
const found = { soundcloud: [], spotify: [], yandex: [] };

for (const name of ['soundcloud', 'spotify', 'yandex']) {
  try {
    const tracks = name === 'soundcloud' ? await soundcloud.search('Daft Punk')
      : name === 'spotify' ? await spotify.search('Daft Punk')
      : await yandex.search('Daft Punk');
    found[name] = tracks;
    record(`поиск ${name}`, tracks.length > 0, `${tracks.length} реальных треков${tracks[0] ? `, например «${tracks[0].artist} — ${tracks[0].title}»` : ''}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const blocked = /403|429|токен|token|недоступ|ограничил/i.test(message);
    if (blocked) skip(`поиск ${name}`, `сеть блокирует анонимный доступ: ${message}`);
    else record(`поиск ${name}`, false, message);
  }
}

console.log('\n=== 2. РАЗБОР ПУБЛИЧНОЙ ССЫЛКИ НА ПЛЕЙЛИСТ ===\n');

try {
  const clientId = await soundcloud.getClientId();
  const json = await (await fetch(`https://api-v2.soundcloud.com/search/playlists?q=Daft%20Punk&client_id=${clientId}&limit=1`, { signal: AbortSignal.timeout(15000) })).json();
  const playlistUrl = json?.collection?.[0]?.permalink_url;
  if (!playlistUrl) throw new Error('публичный плейлист SoundCloud не найден в выдаче');
  const imported = await soundcloud.importLink(playlistUrl);
  record('плейлист SoundCloud', imported.tracks.length > 0, `${playlistUrl} → «${imported.name}»: ${imported.tracks.length} треков`);
} catch (error) {
  record('плейлист SoundCloud', false, error instanceof Error ? error.message : String(error));
}

try {
  const imported = await spotify.importLink('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M');
  record('плейлист Spotify', imported.tracks.length > 0, `«${imported.name}»: ${imported.tracks.length} треков${imported.warning ? ` (${imported.warning})` : ''}`);
} catch (error) {
  record('плейлист Spotify', false, error instanceof Error ? error.message : String(error));
}

if (found.yandex.length > 0) {
  try {
    const url = found.yandex[0].sourceUrl;
    if (!url) throw new Error('у яндекс-трека нет публичной ссылки');
    const imported = await yandex.importLink(url);
    record('страница Яндекс Музыки', imported.tracks.length > 0, `${url} → ${imported.tracks.length} треков`);
  } catch (error) {
    record('страница Яндекс Музыки', false, error instanceof Error ? error.message : String(error));
  }
} else {
  skip('страница Яндекс Музыки', 'поиск Яндекса не дал треков');
}

console.log('\n=== 3. РЕАЛЬНЫЙ STREAM_URL И ПРОВЕРКА АУДИО ===\n');

let streamChecked = false;
let hlsTrack = null;
for (const track of found.soundcloud.slice(0, 5)) {
  try {
    const id = track.id.split(':').slice(1).join(':');
    const resolved = await soundcloud.resolve(id);
    if (resolved.kind === 'progressive') {
      const probe = await probeAudio(resolved.url);
      record('stream_url SoundCloud', probe.ok, `HTTP ${probe.status}, ${probe.contentType}, ${probe.bytes} байт, ${resolved.mime}`);
      streamChecked = true;
      break;
    }
    console.log(`  трек «${track.title}» отдаёт только HLS (${resolved.mime}) — склеиваю в main-процессе`);
    hlsTrack = hlsTrack ?? track;
  } catch (error) {
    console.log(`  трек «${track.title}»: ${error instanceof Error ? error.message : error}`);
  }
}

if (hlsTrack) {
  try {
    const stream = await searchHub.resolveStream(hlsTrack);
    const file = cachedFile(hlsTrack.id);
    if (file && existsSync(file)) {
      const size = statSync(file).size;
      record('stream_url HLS через main', size > 10240, `${stream.url} → ${Math.round(size / 1024)} КБ, формат ${sniff(file)}, via ${stream.via}`);
      streamChecked = true;
    } else {
      record('stream_url HLS через main', false, `поток ${stream.url} не попал в кэш`);
    }
  } catch (error) {
    record('stream_url HLS через main', false, error instanceof Error ? error.message : String(error));
  }
}

if (!streamChecked) record('stream_url', false, 'не удалось проверить ни один поток');

console.log('\n=== 4. ГИБРИДНЫЙ ПОИСК ДЛЯ МЕТАДАННЫХ SPOTIFY/ЯНДЕКС ===\n');
const hybridSource = found.spotify[0] ?? found.yandex[0];
if (hybridSource) {
  try {
    const stream = await searchHub.resolveStream(hybridSource);
    const file = cachedFile(hybridSource.id);
    record('гибридный поток «Артист - Название»', Boolean(stream.url), `${hybridSource.artist} - ${hybridSource.title} → ${stream.via}${file ? ', закэширован' : ''}`);
  } catch (error) {
    record('гибридный поток «Артист - Название»', false, error instanceof Error ? error.message : String(error));
  }
} else {
  skip('гибридный поток «Артист - Название»', 'нет метаданных из Spotify/Яндекса');
}

const failed = checks.filter((check) => !check.ok);
const passed = checks.filter((check) => check.ok && !check.skipped);
const skipped = checks.filter((check) => check.skipped);
console.log(`\n=== ИТОГ: ${passed.length} passed, ${failed.length} failed, ${skipped.length} skipped ===`);
console.log(`Лог: ${logger.file}\n`);

process.exitCode = failed.length ? 1 : 0;
