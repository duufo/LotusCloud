import { useState } from 'react';
import type { AppData, Track } from '../types';
import { ArtistAvatar } from '../components/ArtistAvatar';
import { TrackCover } from '../components/TrackCover';
import { PlayIcon, ClockIcon, HeartIcon, FlameIcon } from '../components/icons';
import { useT } from '../i18n';
import { ProfileBadge } from '../components/ProfileBadge';
import { currentStreak, dayKey } from '../listening';

type Props = { data:AppData; onPlayList:(tracks:Track[], index:number)=>void };

export function StatisticsView({data,onPlayList}:Props) {
  const {lang,t}=useT();
  const ru=lang==='ru';
  const [period,setPeriod]=useState(14);
  const [focus,setFocus]=useState<number|null>(null);
  const {stats}=data;
  const days=Array.from({length:period},(_,i)=>{
    const date=new Date();
    date.setDate(date.getDate()+1-period+i);
    return {key:dayKey(date),label:date.toLocaleDateString(ru?'ru-RU':'en-GB',{day:'numeric',month:'short'}),count:stats.dailyPlays?.[dayKey(date)]??0};
  });
  const activeDays=days.filter(day=>day.count>0).length;
  const best=days.reduce((a,b)=>a.count>b.count?a:b);
  const peak=Math.max(1,...days.map(d=>d.count));
  const selected=focus===null?best:days[focus]!;
  const total=days.reduce((n,d)=>n+d.count,0);
  const byId=new Map([...(data.recentTracks??[]),...data.tracks].map(track=>[track.id,track]));
  const top=Object.entries(stats.trackPlays).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const artists=Object.entries(stats.artistSeconds).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const duration=(seconds:number)=>seconds<60?Math.floor(seconds)+(ru?' с':' s'):Math.floor(seconds/3600)+(ru?' ч ':' h ')+Math.floor(seconds%3600/60)+(ru?' мин':' min');
  const empty=<p className="stats-empty">{t('stats.noData')}</p>;
  const playable=top.flatMap(([id])=>byId.get(id)??[]);
  return <div className="stats-view h-full overflow-y-auto">
    <div className="stats-wrap">
      <div className="flex items-center justify-between gap-4">
        <h1>{t('title.stats')}</h1>
        <div className="flex min-w-0 items-center gap-2"><span className="truncate text-sm text-dim">{data.profile.nickname}</span><ProfileBadge role={data.profile.role} withLabel/></div>
      </div>
      <section className="numbers-v2">
        {[
          [<ClockIcon size={18}/>,ru?'Время прослушивания':'Listening time',duration(stats.secondsListened)],
          [<PlayIcon size={16}/>,ru?'Запуски':'Plays',stats.totalPlays],
          [<HeartIcon size={17}/>,ru?'Любимые':'Liked songs',data.likedIds.length],
          [<FlameIcon size={18}/>,ru?'Дней подряд':'Day streak',currentStreak(stats)]
        ].map(([icon,label,value],i)=><article key={i} className="rounded-card">
          <span>{icon}{label}</span><strong>{value}</strong>
        </article>)}
      </section>
      <section className="chart-v2 rounded-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2>{ru?'Активность':'Activity'} <small>{total} {ru?'за период':'in period'}</small></h2>
          <div className="period-tabs">{[7,14,30].map(n=>
            <button key={n} aria-pressed={period===n} onClick={()=>{setFocus(null);setPeriod(n)}}>{n} {ru?'дней':'days'}</button>)}</div>
        </div>
        <div className="chart-caption">
          <span aria-live="polite">{focus===null && total>0 && (ru?'Пик · ':'Peak · ')}{selected.label} · {ru?'запусков':'plays'} <b>{selected.count}</b></span>
          <span>{ru?'Активных дней':'Active days'} <b>{activeDays} / {period}</b></span>
        </div>
        <div className="bars-v2" key={period} onMouseLeave={()=>setFocus(null)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocus(null)}}>
          {days.map((day,i)=><button key={day.key} aria-label={day.label+' · '+day.count} aria-pressed={day===selected}
            onMouseEnter={()=>setFocus(i)} onFocus={()=>setFocus(i)} onClick={()=>setFocus(i)}>
            <i style={{animationDelay:i*12+"ms",height:day.count?Math.max(4,day.count/peak*100)+"%":"3px", opacity:day.count?1:.14}}/>
            
          </button>)}
        </div>
        <div className="mt-2 flex justify-between text-xs text-dim">{[0,Math.floor(period/2),period-1].map(i=><span key={i}>{days[i].label}</span>)}</div>
      </section>
      <h2 className="mb-4 mt-7">{ru?'За всё время':'All time'}</h2>
      <div className="stats-ranks">
        <section className="rounded-card"><h3>{t('stats.topTracks')}</h3>
          {!top.length&&empty}
          {top.map(([id,n],i)=>{
            const track=byId.get(id);
            const meta=track??stats.trackMeta[id];
            return <button className="rank-row" key={id} disabled={!track} onClick={()=>onPlayList(playable,playable.findIndex(s=>s.id===id))}>
              <small>0{i+1}</small><TrackCover src={meta?.artwork??''} className="h-11 w-11 shrink-0 rounded-xl"/>
              <span className="min-w-0 flex-1"><b className="block truncate">{meta?.title??id}</b><span className="block truncate text-xs text-dim">{meta?.artist}</span></span>
              <strong>{n} ×</strong></button>
          })}
        </section>
        <section className="rounded-card"><h3>{t('stats.favoriteArtists')}</h3>
          {!artists.length&&empty}
          {artists.map(([name,seconds],i)=>{
            const tracks=[...byId.values()].filter(track=>track.artist===name);
            return <button className="rank-row" key={name} disabled={!tracks.length} onClick={()=>onPlayList(tracks,0)}>
              <small>0{i+1}</small><ArtistAvatar name={name} size={44}/>
              <span className="min-w-0 flex-1"><b className="block truncate">{name}</b>
                <span className="mt-2 block h-1 rounded-full bg-white/10"><i className="block h-full rounded-full bg-lime" style={{width:100*seconds/Math.max(1,artists[0][1])+'%'}}/></span>
              </span><strong>{duration(seconds)}</strong>
            </button>
          })}
        </section>
      </div>
    </div>
  </div>;
}
