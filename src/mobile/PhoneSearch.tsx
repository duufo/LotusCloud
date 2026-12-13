import {useEffect,useState} from 'react';
import {PlatformIcon} from '../components/PlatformIcon';
import {SearchIcon,CloseIcon,CheckIcon,PlusIcon,GlobeIcon,ChevronLeftIcon} from '../components/icons';
import {TrackCover} from '../components/TrackCover';
import {formatTime} from '../utils';
import type {SourceFilter,Track} from '../types';

const platforms={all:'Все площадки',itunes:'Apple Music',soundcloud:'SoundCloud',spotify:'Spotify',yandex:'Яндекс Музыка'};
function Logo({id}:{id:SourceFilter}){return id==='all'?<GlobeIcon size={24}/>:<PlatformIcon source={id} size={26}/>}

export function PhoneSearch({play,add,importUrl,query,setQuery,source,setSource}:{
 play:(tracks:Track[],index:number)=>void;add:(track:Track)=>void;importUrl:(url:string)=>void;
 query:string;setQuery:(q:string)=>void;source:SourceFilter;setSource:(s:SourceFilter)=>void
}){
 const [sheet,show]=useState(false),[filter,select]=useState(0),[detail,open]=useState('');
 const [list,set]=useState<Track[]>([]),[busy,loading]=useState(false),[error,fail]=useState('');
 const q=query.trim(),link=/^https:\/\//i.test(q);
 useEffect(()=>{
   let live=true;
   open('');set([]);fail('');loading(!!q&&!link);
   if(!q||link)return;
   const timer=setTimeout(()=>window.api.search(q,source).then(({results,errors})=>{
    if(live){set(results);if(results.length&&source==='spotify'&&errors.spotify)fail(errors.spotify);else if(!results.length)fail(Object.values(errors).join(' · ')||'Ничего не найдено')}
   }).catch(()=>{if(live)fail('Не удалось выполнить поиск')}).finally(()=>{if(live)loading(false)}),400);
   return ()=>{live=false;clearTimeout(timer)};
 },[q,source]);
 const group=(t:Track)=>filter===2?(t.album?t.album+' · '+t.artist:''):t.artist;
 const groups=filter>1&&!detail;
 const rows=groups?[...new Map(list.filter(group).map(t=>[group(t),t])).values()]:detail?list.filter(t=>group(t)===detail):list;
 return <section className="ph-search ph-scroll">
   <div className="ph-line"><label><SearchIcon size={22}/><input aria-label="Поиск" type="text" enterKeyHint="search" placeholder="Поиск" value={query} onChange={e=>setQuery(e.target.value)}/>
   {query&&<button aria-label="Очистить" onClick={()=>setQuery('')}><CloseIcon size={20}/></button>}</label>
   <button className="ph-circle" aria-label="Площадка" onClick={()=>show(true)}><Logo id={source}/></button></div>
   <div className="ph-filters">{['Всё','Треки','Альбомы','Артисты'].map((name,i)=><button key={i} aria-pressed={i===filter} onClick={()=>{select(i);open('')}}>{name}</button>)}</div>
   {link?<button className="ph-primary" onClick={()=>importUrl(q)}>Импортировать по ссылке</button>:(!q||busy)?<div className={'ph-placeholder '+(busy?'busy':'')}>
    <div>{[1,2,3,4,5].map(i=><i key={i}/>)}</div><b>{busy?'Ищем музыку…':'Найдите музыку'}</b><p>Треки, артисты, альбомы и ссылки на плейлисты</p></div>:
    <>{!!rows.length&&error&&<p role="status">{error}</p>}{detail&&<button data-phone-detail className="ph-item" onClick={()=>open('')}><ChevronLeftIcon/>{detail}</button>}
    {rows.map((t,i)=><div className="ph-track" key={t.id+i}>
     <button onClick={()=>groups?open(group(t)):play(rows,i)}><TrackCover src={t.artwork} className="h-12 w-12 shrink-0 rounded-xl"/>
     <span><b>{groups?group(t):t.title}</b><small>{groups?list.filter(x=>group(x)===group(t)).length+' тр.':t.artist}</small></span></button>
     <PlatformIcon source={t.source}/>{!groups&&<><small>{formatTime(t.duration)}</small><button aria-label="В медиатеку" onClick={()=>add(t)}><PlusIcon size={20}/></button></>}</div>)}
     {!rows.length&&<p role="status">{error||'Нет данных для этого фильтра'}</p>}</>}
   {sheet&&<div className="ph-shade" onClick={()=>show(false)}><div className="ph-sheet" role="dialog" aria-label="Площадки" onClick={e=>e.stopPropagation()}>
     <div>{(Object.keys(platforms) as SourceFilter[]).map(id=><button className="ph-item" key={id} aria-pressed={source===id} onClick={()=>{setSource(id);show(false)}}><Logo id={id}/>{platforms[id]}{source===id&&<CheckIcon className="ml-auto"/>}</button>)}</div>
   </div></div>}
 </section>
}