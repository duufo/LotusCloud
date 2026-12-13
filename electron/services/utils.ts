import { musicFetch as fetch } from './network.js';
import { createHash } from 'node:crypto';

export const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

export function hash(input: string): string {
  return createHash('sha1').update(input).digest('hex');
}

export function trackId(source: string, externalId: string): string {
  return `${source}:${externalId}`;
}

export function clampNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback;
}

export async function fetchText(url: string, timeoutMs = 15000, headers: Record<string, string> = {}): Promise<string> {
  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, 'accept-language': 'ru,en;q=0.9', ...headers },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  return response.text();
}

export async function fetchJson<T = any>(url: string, timeoutMs = 15000, headers: Record<string, string> = {}): Promise<T> {
  const text = await fetchText(url, timeoutMs, { accept: 'application/json', ...headers });
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('Сервис вернул некорректный ответ');
  }
}

export function safeMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message || 'Неизвестная ошибка' : String(error);
  if (/HTTP 403|Forbidden/i.test(raw)) return 'Сервис ограничил публичный запрос (HTTP 403)';
  if (/HTTP 400/i.test(raw)) return 'Сервис отклонил запрос (HTTP 400)';
  if (/fetch failed|ENOTFOUND|ETIMEDOUT|UND_ERR_/i.test(raw)) return 'Нет соединения с сервисом (проверьте интернет)';
  if (/HTTP \d{3}/i.test(raw)) return `Ошибка сервиса (${raw.match(/HTTP \d{3}/)?.[0]})`;
  return raw.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim() || 'Неизвестная ошибка';
}

export function placeholderCover(title: string, from: string, to: string): string {
  const short = title.replace(/[<>&"]/g, '').slice(0, 22);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>
  <rect width="600" height="600" fill="url(#g)"/>
  <circle cx="300" cy="248" r="116" fill="none" stroke="rgba(255,255,255,.5)" stroke-width="6"/>
  <circle cx="300" cy="248" r="72" fill="rgba(255,255,255,.18)"/>
  <path d="M84 452h432" stroke="rgba(0,0,0,.35)" stroke-width="10" stroke-linecap="round"/>
  <text x="300" y="536" font-family="Arial,sans-serif" font-size="40" font-weight="700" fill="#fff" text-anchor="middle">${short}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function todayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}
