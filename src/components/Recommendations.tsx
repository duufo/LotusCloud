import { SourceBadge } from './SourceBadge';
import { useEffect, useRef, useState } from 'react';
import type { AppData, Track } from '../types';
import { useT } from '../i18n';
import { songKey, tasteClusters, defaultWaveTags, discoverShelves, newWaveSeed, type WaveTags } from '../wave';
import { PlayIcon, RefreshIcon } from './icons';
import { TrackCover } from './TrackCover';

export function Recommendations({
  data,
  tags = defaultWaveTags,
  onPlayList,
}: {
  data: AppData;
  tags?: WaveTags;
  onPlayList: (tracks: Track[], index: number) => void;
}) {
  const { t, lang } = useT();
  const dataRef = useRef(data);
  dataRef.current = data;
  const [similar, setSimilar] = useState<Track[]>([]);
  const [releases, setReleases] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [seed,refreshSeed]=useState(newWaveSeed);
  const [expanded,expand]=useState<number|null>(null);

  const signature = `${data.tracks.length}|${data.likedIds.length}|${data.recentIds.slice(0, 5).join(',')}|${tags.vibe}|${tags.language}`;

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const shelves = await discoverShelves(dataRef.current, tags, seed);
        if (cancelled) return;
        setSimilar(shelves.similar);
        setReleases(shelves.releases);
      } catch {
        if (!cancelled) { setSimilar([]); setReleases([]); }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => { cancelled = true; };
  }, [signature, tags.vibe, tags.language, seed]);
  const refresh = () => refreshSeed(newWaveSeed());

  const local = [...new Map([...data.tracks,...(data.recentTracks??[])].map(track=>[track.id,track])).values()];
  const liked = new Set(data.likedIds);
  const favorite = local.filter(track=>liked.has(track.id));
  const discovery = local.filter(track=>!data.stats.trackPlays[track.id]);
  const seedTrack=data.recentTracks?.[0]??favorite[0]??local[0];
  const related=seedTrack?[...similar,...local].filter(t=>t.id!==seedTrack.id&&(t.artist===seedTrack.artist||!!t.genre&&t.genre===seedTrack.genre)):[];
  const {classify}=tasteClusters(data);
  const allowed=(t:Track)=>!data.settings.hiddenWave?.[songKey(t)]&&data.settings.shadeLevels?.[classify(t)]!==0;
  const cards = [
    {title:lang==='ru'?'Для вас':'For you',list:similar.length?similar:favorite.length?favorite:local},
    {title:lang==='ru'?'Вкус по треку':'Track mix',list:related.length?[...new Map(related.map(t=>[t.id,t])).values()]:discovery.length?discovery:similar.slice().reverse()},
    {title:releases.length?(lang==='ru'?'Свежие релизы':'New releases'):(lang==='ru'?'Любимые':'Liked songs'),list:releases.length?releases:favorite}
  ].map(card=>({...card,list:card.list.filter(allowed)}));
  return <section className="mixes-v2">
    {cards.map(({title,list},i)=>{
      const names=[...new Set(list.map(track=>track.artist))];
      return <div className="mix-card" key={i}><button className="block w-full" aria-label={title} disabled={!list.length} onClick={()=>onPlayList(list,0)}>
        <span className="mix-art" data-mix={i}>
          {list[0]?.artwork && <TrackCover src={list[0].artwork} className="mix-texture"/>}
          <svg aria-hidden="true" viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice">
            {Array.from({length:34},(_,n)=> i===0?
              <ellipse key={n} cx={188-n*1.3} cy={68+n*.6} rx={26+n*3.4} ry={13+n*1.55} transform={'rotate('+(-38+n*1.85)+' 158 75)'}/>:
              i===1?<path key={n} d={'M-15 '+(40+n*3)+' Q55 '+(200-n*2)+' 142 '+(70-n*1.9)+' T326 '+(80+n*3)}/>:
              <circle key={n} cx={207+Math.cos(n*.11)*28} cy={70+Math.sin(n*.13)*30} r={8+n*3.6} strokeDasharray="1 4"/>)}
          </svg>
          <span className="mix-play"><PlayIcon size={16}/></span>
        </span>
        </button>
        <button className="block w-full text-left" aria-expanded={expanded===i} disabled={!list.length} onClick={()=>expand(expanded===i?null:i)}>
        <b className="inline-flex items-center gap-2">{i===2 && list[0]?.source==="itunes" && <SourceBadge source="itunes" compact/>}{title} {list.length>0 && (expanded===i?'⌃':'›')}</b>
        <small>{names.length ? names.slice(0,3).join(', ') + (names.length>3?' +'+(names.length-3):'') : loading?t('common.loading'):t('stats.noData')}</small>
      </button></div>;
    })}
    <button className="mix-refresh" disabled={loading} title={t('home.rec.refresh')} aria-label={t('home.rec.refresh')} onClick={refresh}><RefreshIcon size={17} className={loading?'spin-slow':''}/></button>
    {expanded!==null && cards[expanded].list.length>0 && <div className="mix-details">
      {cards[expanded].list.map((track,index)=><button key={track.id+index} onClick={()=>onPlayList(cards[expanded].list,index)}>
        <TrackCover src={track.artwork} className="h-10 w-10 shrink-0 rounded-xl"/>
        <span className="min-w-0"><b className="block truncate">{track.title}</b><small className="block truncate text-dim">{track.artist}</small></span><SourceBadge source={track.source} compact/>
      </button>)}
    </div>}
  </section>;
}
