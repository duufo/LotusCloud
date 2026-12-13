import { currentStreak, dayKey } from '../listening';
import type { Stats, Track } from '../types';
import { useT } from '../i18n';
import { TrackCover } from './TrackCover';
import { ArtistAvatar } from './ArtistAvatar';

function formatDuration(seconds:number) {
  return Math.floor(seconds/3600)+' ч '+Math.floor(seconds%3600/60)+' мин';
}

export function Activity({stats}:{stats:Stats}) {
  const days = Array.from({length:14},(_,i)=>{
    const day=new Date(); day.setDate(day.getDate()-13+i);
    const date=dayKey(day);
    return {date,value:stats.dailyPlays?.[date]??0};
  });
  const max=Math.max(1,...days.map(d=>d.value));
  return <section className="activity-grid mt-6">
    <article className="bento rounded-card"><span>Время прослушивания</span>
      <strong>{formatDuration(stats.secondsListened)}</strong>
      <small>{stats.totalPlays} запусков · {stats.tracksTransferred} импортировано</small>
    </article>
    <article className="bento rounded-card"><span>Серия прослушиваний</span>
      <strong>{currentStreak(stats)} дн.</strong><small>Дней подряд</small>
    </article>
    <article className="bento rounded-card"><span>Запуски за 14 дней</span>
      <div className="mt-4 flex h-16 items-end gap-1">{days.map(d=><span key={d.date} title={d.date+' · '+d.value}
        className="flex-1 rounded-full bg-lime" style={{height:Math.max(4,d.value/max*100)+'%',opacity:d.value ? .87 : .13}}/>)}</div>
    </article>
  </section>;
}

export function TopTracks({ stats, tracks, limit = 5 }: { stats: Stats; tracks: Track[]; limit?: number }) {
  const { t } = useT();
  const rows = Object.entries(stats.trackPlays ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id, count]) => {
      const meta = stats.trackMeta?.[id] ?? tracks.find((track) => track.id === id);
      return { id, count, title: meta?.title ?? '?', artist: meta?.artist ?? '', artwork: meta?.artwork ?? '' };
    });

  return (
    <div className="bento rounded-card p-5">
      <h3 className="text-sm font-extrabold text-white">{t('stats.topTracks')}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-[11px] text-dim">{t('stats.noData')}</p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {rows.map((row, index) => (
            <div key={row.id} className="flex items-center gap-3">
              <span className="w-5 shrink-0 font-pixel text-[8px] text-dim">{String(index + 1).padStart(2, '0')}</span>
              <TrackCover src={row.artwork} className="h-9 w-9 shrink-0 rounded-lg" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-bold text-white">{row.title}</span>
                <span className="block truncate text-[10px] text-dim">{row.artist}</span>
              </span>
              <span className="shrink-0 font-pixel text-[9px] text-accent">{t('stats.times', { count: row.count })}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function TopArtists({ stats, limit = 5 }: { stats: Stats; limit?: number }) {
  const { t } = useT();
  const rows = Object.entries(stats.artistSeconds ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
  const max = rows[0]?.[1] ?? 1;

  return (
    <div className="bento rounded-card p-5">
      <h3 className="text-sm font-extrabold text-white">{t('stats.favoriteArtists')}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-[11px] text-dim">{t('stats.noData')}</p>
      ) : (
        <div className="mt-3 space-y-3">
          {rows.map(([artist, seconds], index) => (
            <div key={artist}>
              <div className="flex items-center gap-2">
                <span className="w-5 shrink-0 font-pixel text-[8px] text-dim">{String(index + 1).padStart(2, '0')}</span>
                <ArtistAvatar name={artist} size={20} />
                <span className="min-w-0 flex-1 truncate text-[12px] font-bold text-white">{artist}</span>
                <span className="shrink-0 font-pixel text-[9px] text-accent">{formatDuration(seconds)}</span>
              </div>
              <div className="ml-7 mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-lime" style={{ width: `${Math.max(4, (seconds / max) * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
