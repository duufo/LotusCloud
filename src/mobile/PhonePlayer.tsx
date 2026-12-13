import {WaveProgress} from '../components/WaveProgress';
import {Snowfall} from '../components/Snowfall';
import {useLayoutEffect,useEffect,useRef,useState} from 'react';
import {parseLrc,findActiveLine} from '../components/LyricsModal';
import {TrackCover} from '../components/TrackCover';
import {PlatformIcon} from '../components/PlatformIcon';
import {DislikeIcon,ChevronDownIcon,PlayIcon,PauseIcon,RepeatIcon,PrevIcon,NextIcon,ShuffleIcon,HeartIcon,MoreIcon,MicIcon,QueueIcon} from '../components/icons';
import type {PlayerApi} from '../hooks/usePlayer';
import type {PlayerAction} from '../components/FullPlayer';
import type {Track,Settings} from '../types';
import {formatTime} from '../utils';

type Props={player:PlayerApi;settings:Settings;liked:boolean;action:(id:PlayerAction,t:Track)=>void};
export function PhonePlayer({player:p,liked,settings:s,action}:Props){
 const [mode,setMode]=useState<'mini'|'art'|'lyrics'|'queue'>('mini'),[menu,show]=useState(false);
 const [lyrics,update]=useState<{id:string;lines:ReturnType<typeof parseLrc>;plain:string}>();
 const core=useRef<HTMLButtonElement>(null);
 const previous=useRef<DOMRect|null>(null);
 const compact=mode==='mini';
 function set(next:typeof mode){
   if(compact!==(next==='mini'))previous.current=core.current?.getBoundingClientRect()??null;
   setMode(next);
 }
 useLayoutEffect(()=>{
   const el=core.current;
   if(!el)return;
   const start=previous.current;
   previous.current=null;
   const end=el.getBoundingClientRect();
   const parent=el.parentElement!;
   const motion=start&&s.animations!=='none'&&!matchMedia('(prefers-reduced-motion: reduce)').matches
     ? el.animate([{transform:'translate('+(start.left-end.left)+'px,'+(start.top-end.top)+'px)'},{transform:'none'}],{duration:480,easing:'cubic-bezier(.2,.8,.2,1)'}) : null;
   if(motion){
     parent.classList.add('core-moving');
     motion.onfinish=()=>parent.classList.remove('core-moving');
   }
   return ()=>{parent.classList.remove('core-moving');motion?.cancel()};
 },[compact]);
 const gesture=useRef<{x:number;y:number}|null>(null);
 const swipe={
   onTouchStart:(e:React.TouchEvent)=>{
     const t=e.touches[0];
     gesture.current=s.phoneSwipe!==false&&e.touches.length===1&&!(e.target as Element).closest('input,select,.ph-lyrics,.ph-queue')?{x:t.clientX,y:t.clientY}:null;
   },
   onTouchEnd:(e:React.TouchEvent)=>{
     const from=gesture.current;gesture.current=null;
     if(!from||e.touches.length)return;
     const t=e.changedTouches[0],x=t.clientX-from.x,y=t.clientY-from.y;
     if(Math.abs(x)>62&&Math.abs(x)>Math.abs(y)*1.6){if(x<0)void p.next();else void p.previous()}
     else if(Math.abs(y)>64&&Math.abs(y)>Math.abs(x)*1.6)set(y>0?'mini':'art');
   }
 };
 const t=p.current,active=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
   if(!t||mode!=='lyrics'||lyrics?.id===t.id)return;
   let live=true;
   window.api.getLyrics(t).then(r=>{if(live)update({id:t.id,lines:parseLrc(r.synced||''),plain:r.plain||''})})
    .catch(()=>{if(live)update({id:t.id,lines:[],plain:''})});
   return ()=>{live=false};
 },[t?.id,mode,lyrics?.id]);
 const current=lyrics?.id===t?.id?lyrics:undefined;
 const index=findActiveLine(current?.lines??[],p.currentTime);
 useEffect(()=>{if(mode==='lyrics')active.current?.scrollIntoView({block:'center',behavior:s.animations==='none'?'instant':'smooth'})},[index,mode,t?.id]);
 if(!t)return null;
 const cover=s.customCoverEnabled&&s.customCover?s.customCover:t.artwork;
 const label=<span><b>{t.title}</b><small>{s.showPlatforms&&<PlatformIcon source={t.source} size={13}/>}{p.via==='Фрагмент Apple Music'?'Фрагмент · ':''}{t.artist}</small></span>;
 const more=<button aria-label="Меню трека" onClick={()=>show(true)}><MoreIcon size={24}/></button>;
 const play=<button aria-label={p.isPlaying?'Пауза':'Играть'} className="ph-play" onClick={()=>void p.toggle()}>{p.isPlaying?<PauseIcon size={25}/>:<PlayIcon size={25}/>}</button>;
 const duration=p.duration||t.duration;
 const heart=<button aria-label="Любимые" aria-pressed={liked} onClick={()=>action('like',t)}><HeartIcon filled={liked} size={22}/></button>;
 const dislike=<button aria-label="Не рекомендовать" onClick={()=>action('hide',t)}><DislikeIcon size={20}/></button>;
 const small=<TrackCover src={cover} className="h-10 w-10 shrink-0 rounded-xl"/>;
 return <>
 {mode==='mini'?<div {...swipe} className="ph-mini" data-running={p.isPlaying} data-round={s.miniRound} data-fill={s.miniFill} style={{height:Math.min(86,s.miniHeight??68),borderRadius:s.miniRadius}} data-layout={s.miniLayout}>
 <button ref={core} aria-label="Развернуть плеер" onClick={()=>set('art')}>{small}{label}</button>{s.miniFill==='blur'&&cover&&<img className="mini-mist" src={cover} alt=""/>}{s.miniProgress&&<em style={{width:p.progress*100+'%'}}/>}<time>{formatTime(p.currentTime)}</time>{s.miniButtons?.dislike&&dislike}{s.miniButtons?.like!==false&&heart}{play}{s.miniButtons?.next!==false&&<button aria-label="Следующий трек" onClick={()=>void p.next()}><NextIcon size={20}/></button>}{s.miniButtons?.queue&&<button aria-label="Сейчас играет" onClick={()=>set("queue")}><QueueIcon size={19}/></button>}{more}<i style={{width:p.progress*100+'%'}}/></div>:
 <section {...swipe} className="ph-full" data-mode={mode} data-running={p.isPlaying} data-style={s.phoneStyle??(s.deck==='record'?'vinyl':s.deck==='big'?'large':'standard')} data-background={s.phoneBackground||'tint'} data-title={s.phoneTitle??s.titleAlign} data-play={s.phonePlay}>
 {s.particleEffect!=='off'&&s.animations!=='none'&&<Snowfall effect={s.particleEffect} density={s.particleDensity} speed={s.particleSpeed}/>}
 <img src={s.phoneImage||cover||undefined} alt="" className="ph-blur"/>
 <header><button aria-label="Свернуть" onClick={()=>set('mini')}><ChevronDownIcon size={24}/></button>
 <button ref={core} onClick={()=>set(mode==='art'?'lyrics':'art')}>{s.showSmallCover!==false&&small}{label}</button>{more}</header>
 {mode==='queue'?<div className="ph-queue" data-size={s.phoneQueue}>{p.queue.map((track,i)=>
 <button className="ph-item" aria-current={p.index===i?'true':undefined} key={i} onClick={()=>void p.playAt(i)}><TrackCover src={track.artwork} className="h-10 w-10 rounded-xl"/><span><b>{track.title}</b><small>{track.artist}</small></span>{formatTime(track.duration)}</button>)}</div>:
 mode==='lyrics'&&(!current||current.lines.length||current.plain)?<div className="ph-lyrics">
 <b aria-hidden="true">•••</b>{!current?'Ищем текст…':current.lines.length?current.lines.map((line,i)=>
 <button key={i} style={{filter:"blur("+Math.min(3,Math.max(0,Math.abs(i-index)-1)*.86)+"px)"}} ref={i===index?active:null} aria-current={i===index?'true':undefined} onClick={()=>duration&&p.seek(line.time/duration)}>{line.text}</button>):<p>{current.plain}</p>}</div>:
 <div className="ph-art"><button className="lotus-art-button" aria-label="Открыть текст песни" onClick={()=>set(mode==="art"?"lyrics":"art")}><TrackCover key={t.id} src={cover} title={t.title} artist={t.artist} className="ph-cover"/></button>{label}{mode==='lyrics'&&<small>Текст пока недоступен</small>}</div>}
 <footer><div className="ph-tools">{dislike}{heart}<button aria-label="Караоке" aria-pressed={mode==='lyrics'} onClick={()=>set(mode==='lyrics'?'art':'lyrics')}><MicIcon size={20}/></button><button aria-label="Очередь" aria-pressed={mode==='queue'} onClick={()=>set(mode==='queue'?'art':'queue')}><QueueIcon size={21}/></button></div>
 {!s.customSliderThumbEnabled?<WaveProgress progress={p.progress} playing={p.isPlaying} onSeek={p.seek} variant={mode==='lyrics'?s.karaokeProgress??'line':s.progressStyle}/>:<input data-progress={s.progressStyle} style={{backgroundSize:(p.progress*100)+'% 100%'}} type="range" min="0" max="1" step=".001" value={p.progress} aria-label="Перемотка" onChange={e=>p.seek(+e.target.value)}/>}
 <div className="ph-times"><time>{formatTime(p.currentTime)}</time><time>{formatTime(duration)}</time></div>
 <div className="ph-controls">
 <button aria-pressed={p.repeat!=='off'} aria-label="Повтор" onClick={p.cycleRepeat}><RepeatIcon/>{p.repeat==='one'&&'1'}</button>
 <button aria-label="Назад" onClick={()=>void p.previous()}><PrevIcon/></button>{play}
 <button aria-label="Далее" onClick={()=>void p.next()}><NextIcon/></button>
 <button aria-label="Перемешать" aria-pressed={p.shuffle} onClick={p.toggleShuffle}><ShuffleIcon/></button></div><label className="mobile-volume">−<input aria-label="Громкость" type="range" min="0" max="1" step=".01" value={p.muted?0:p.volume} onChange={e=>p.setVolume(+e.target.value)} style={{backgroundSize:(p.muted?0:p.volume*100)+'% 100%'}}/>+</label></footer>
 </section>}
 {menu&&<div className="ph-shade" onClick={()=>show(false)}><div className="ph-sheet" role="dialog"><div>
 <button className="ph-item" onClick={()=>set('lyrics')}>Текст песни</button>
 <button className="ph-item" onClick={()=>set('queue')}>Сейчас играет</button>
 {([['wave','Волна по треку'],['hide','Не рекомендовать'],['playlist','В плейлист'],['download','Сохранить на устройстве'],['share','Скопировать ссылку'],['source','Открыть источник']] as const).map(([id,name])=><button key={id} className="ph-item" onClick={()=>{if(id==='playlist')set('mini');action(id,t)}}>{name}</button>)}
 <label className="ph-item" onClick={e=>e.stopPropagation()}>Таймер сна<select value={p.sleepMode} onChange={e=>p.setSleepMode(e.target.value as typeof p.sleepMode)}>{['off','15','30','60','track'].map((m,i)=><option key={m} value={m}>{['Выкл.','15 мин','30 мин','60 мин','До конца трека'][i]}</option>)}</select></label>
 </div></div></div>}
 </>;
}