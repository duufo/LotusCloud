import {createPortal} from 'react-dom';
import { useEffect, useMemo, useState } from 'react';
import type { AppData, Track } from '../types';
import { TrackRow, type RowAction } from '../components/TrackRow';
import { TrackCover } from '../components/TrackCover';
import { ArtistAvatar } from '../components/ArtistAvatar';
import { DownloadIcon, HeartIcon, ImportIcon, PlayIcon, PlusIcon, ShuffleIcon, TrashIcon, EditIcon, QueueIcon, ChevronLeftIcon, SearchIcon } from '../components/icons';

type Props = {
  data: AppData;
  onPlayList: (tracks:Track[],index:number)=>void;
  onShufflePlay: (tracks:Track[])=>void;
  onQueue: (tracks:Track[])=>void;
  onRowAction: (action:RowAction,track:Track)=>void;
  onImport: ()=>void;
  onLocal?: (track:Track)=>void;
  onCreatePlaylist: ()=>void;
  onDeletePlaylist: (id:string)=>void;
  onRename: (id:string,name:string)=>void;
  currentId:string|null;
  isPlaying:boolean;
};
type Shelf = { id:string; name:string; hint:string; tracks:Track[]; cover?:string; custom?:boolean; artist?:boolean };
const tabs=['Все','Плейлисты','Альбомы','Исполнители'];
function count(n:number) {
  return n+' '+(n%100>=11 && n%100<=14?'треков':n%10===1?'трек':n%10>=2 && n%10<=4?'трека':'треков');
}
function Cover({item}:{item:Shelf}) {
  const first=item.tracks[0];
  return <div className="collection-cover" data-kind={item.id==='likes'?'likes':undefined}>
    {item.id==='likes'?<HeartIcon size={56} filled/>:item.id==='downloads'?<DownloadIcon size={52}/>:
      item.artist?<ArtistAvatar name={item.name} size={136}/>:
      item.cover || first ? <TrackCover src={item.cover || first?.artwork || ''} alt={item.name} className="h-full w-full"/>:
      <span className="text-5xl font-black">{item.name.slice(0,1)}</span>}
  </div>;
}

export function LibraryView({data,onLocal,onImport,onPlayList,onShufflePlay,onQueue,onCreatePlaylist,onRename,onDeletePlaylist,onRowAction,currentId,isPlaying}:Props) {
  const [tab,setTab]=useState(0);
  const [selected,select]=useState('');
  const [query,filter]=useState('');
  const [sort,order]=useState('');
  const [cached,setCached]=useState<string[]>([]);
  const [editing,edit]=useState(false);
  const [status,setStatus]=useState('');
  const [busy,setBusy]=useState(false);
  const all=useMemo(()=>[...new Map([...(data.recentTracks??[]),...data.tracks].map(t=>[t.id,t])).values()],[data.tracks,data.recentTracks]);
  useEffect(()=>{
    let live=true;
    window.api.getCachedIds(all.map(t=>t.id)).then(ids=>{if(live)setCached(ids)}).catch(()=>{});
    return ()=>{live=false};
  },[all]);
  const byId=new Map(all.map(t=>[t.id,t]));
  const resolve=(ids:string[])=>ids.map(id=>{
    const meta=data.stats.trackMeta?.[id];
    return byId.get(id) ?? (meta ? {...meta,id,source:id.startsWith('ya:')?'yandex' as const:id.startsWith('sp:')?'spotify' as const:'soundcloud' as const,duration:0,addedAt:0}:null);
  }).filter((t):t is Track=>!!t);
  const offline=new Set([...cached,...(data.downloadedIds??[])]);
  const shelves:Shelf[]=[
    {id:'likes',name:'Любимые',hint:'Лайкнутые треки',tracks:resolve(data.likedIds)},
    {id:'downloads',name:'Скачанные',hint:'Кэш и локальное',tracks:all.filter(t=>offline.has(t.id))},
    ...data.playlists.map(p=>({id:p.id,name:p.name,cover:p.artwork,hint:p.source??'Мой плейлист',tracks:resolve(p.trackIds),custom:true})),
  ];
  const grouped=(artist:boolean)=>{
    const groups=new Map<string,Shelf>();
    for(const t of data.tracks){
      const name=artist?t.artist:t.album;
      if(!name)continue;
      const id=(artist?'artist:':'album:'+t.artist+':')+name;
      if(!groups.has(id))groups.set(id,{name,id,tracks:[],hint:artist?'Исполнитель':t.artist,artist});
      groups.get(id)!.tracks.push(t);
    }
    return [...groups.values()];
  };
  const collections=tab===2?grouped(false):tab===3?grouped(true):shelves;
  const active=collections.find(c=>c.id===selected);
  const open=(id:string)=>{select(id);filter('');order('');edit(false);if(!busy)setStatus('')};
  const list=(active?.tracks??data.tracks).filter(t=>(t.title+' '+t.artist).toLowerCase().includes(query.trim().toLowerCase()));
  if(sort==='title'||sort==='artist')list.sort((a,b)=>a[sort].localeCompare(b[sort]));
  if(sort==='new')list.sort((a,b)=>b.addedAt-a.addedAt);
  async function download(){
    setBusy(true);
    let ok=0;
    for (const [i,t] of list.entries()){
      setStatus('Загрузка '+(i+1)+' / '+list.length);
      try { if(await window.api.cacheTrack(t)){ok++;setCached(ids=>[...new Set([...ids,t.id])])} } catch { /* report failures in total */ }
    }
    setStatus('В кэше '+ok+' из '+list.length);setBusy(false);
  }
  const filters=<div className="ml-auto flex items-center gap-3 text-xs text-dim">
    <select value={sort} aria-label="Сортировка" onChange={e=>order(e.target.value)} className="rounded-full bg-panel px-3 py-2">
      <option value="">По порядку</option><option value="title">Название</option><option value="artist">Исполнитель</option><option value="new">Новые</option>
    </select>
    <label className="flex items-center gap-2 rounded-full bg-panel px-3 py-2"><SearchIcon size={15}/><input type="search" value={query} onChange={e=>filter(e.target.value)} placeholder="Найти" className="w-28 bg-transparent text-white outline-none"/></label>
  </div>;
  const phoneRoot=typeof document==='undefined'?null:document.querySelector('.lotus-window[data-phone]');
  const choices=tabs.map((name,i)=><button key={name} aria-pressed={i===tab} onClick={()=>{setTab(i);open('')}} className={'text-2xl font-extrabold tracking-tight '+(i===tab?'text-white':'text-dim hover:text-white')}>{name}</button>);
  return <div key={selected+tab} className="library-screen anim-fade h-full overflow-y-auto px-6 pb-44">
    {!active ? <>
      <nav className="flex flex-wrap items-center gap-5">
        {phoneRoot?<><strong className="lotus-lib-title">Медиатека</strong>{createPortal(<nav className="lotus-lib-switch" aria-label="Разделы медиатеки">{choices}</nav>,phoneRoot)}</>:choices}
        <button className="lib-tool" title="Создать плейлист" onClick={onCreatePlaylist}><PlusIcon size={21}/></button>
        <button className="lib-tool" title="Импорт по ссылке" onClick={onImport}><ImportIcon size={19}/></button>
        {onLocal&&<label className="lib-tool">С телефона<input type="file" hidden accept="audio/*" multiple onChange={async event=>{
          const input=event.currentTarget, files=Array.from(input.files??[]);input.value='';
          for(const [index,file] of files.entries()){
            setStatus('Импорт '+(index+1)+' / '+files.length);
            try{onLocal(await window.api.importAudio!(file))}
            catch{setStatus('Не удалось добавить '+file.name);return}
          }
          setStatus('Добавлено: '+files.length);
        }}/></label>}
      </nav>
      {!tab&&status&&<p role="status">{status}</p>}
      <button className="mb-4 mt-9 text-xl font-extrabold" onClick={()=>setTab(tab||1)}>{tabs[tab||1]} {tab===0?'›':''}</button>
      <div className="collection-grid">
        {collections.map(item=><button key={item.id} className="min-w-0 text-left" onClick={()=>open(item.id)}>
          <Cover item={item}/><b className="mt-3 block truncate text-sm">{item.name}</b>
          <span className="block truncate text-xs text-dim">{item.hint}</span><span className="text-xs text-dim">{count(item.tracks.length)}</span>
        </button>)}
      </div>
      {!collections.length && <p className="text-sm text-dim">Здесь появятся данные из тегов добавленных треков.</p>}
      {!tab && <div className="mb-3 mt-9 flex items-center"><h2 className="text-xl font-bold">Все треки</h2>{filters}</div>}
    </> : <>
      <button className="mb-3 flex items-center gap-1 text-xs text-dim" onClick={()=>open('')}><ChevronLeftIcon size={15}/>Медиатека</button>
      <div className="flex items-center gap-7">
        <div className="w-40 shrink-0"><Cover item={active}/></div>
        <div className="min-w-0">{editing?<form onSubmit={e=>{e.preventDefault();const name=String(new FormData(e.currentTarget).get('name')).trim();if(name){onRename(active.id,name);edit(false)}}}>
          <input autoFocus className="rounded-xl bg-panel p-3" name="name" defaultValue={active.name} required/><button className="p-3 text-accent">Сохранить</button></form>:
          <h1 className="truncate text-[44px] font-black tracking-tight">{active.name}</h1>}
          <p className="text-sm text-dim">{active.hint}</p><p className="mt-1 text-sm text-dim">{count(active.tracks.length)}</p>
        </div>
      </div>
      <div className="my-5 flex flex-wrap items-center gap-2">
        <button disabled={!list.length} onClick={()=>onPlayList(list,0)} className="flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-black disabled:opacity-40"><PlayIcon size={15}/>Слушать</button>
        <button disabled={!list.length} className="lib-tool" title="Перемешать" onClick={()=>onShufflePlay(list)}><ShuffleIcon size={16}/></button>
        <button disabled={!list.length} className="lib-tool" onClick={()=>onQueue(list)}><QueueIcon size={16}/>В очередь</button>
        <button className="lib-tool" disabled={busy||!list.length} title="Скачать в кэш" onClick={()=>void download()}><DownloadIcon size={16}/></button>
        {active.custom && <><button className="lib-tool" title="Переименовать" onClick={()=>edit(!editing)}><EditIcon size={15}/></button>
          <button className="lib-tool" title="Удалить плейлист" onClick={()=>{if(confirm('Удалить плейлист «'+active.name+'»?')){onDeletePlaylist(active.id);open('')}}}><TrashIcon size={15}/></button></>}
        {filters}
      </div>
    </>}
    {(!!tab||active) && status && <p className="mb-2 text-xs text-accent">{status}</p>}
    {(active||tab===0) && <div className="lib-rows">
      {list.map((track,index)=><TrackRow key={track.id+':'+index} track={track} active={currentId===track.id} playing={isPlaying} liked={data.likedIds.includes(track.id)} onPlay={()=>onPlayList(list,index)} onAction={onRowAction}/>)}
      {!list.length && <p className="py-8 text-sm text-dim">{query?'Ничего не найдено':'Здесь пока нет треков'}</p>}
    </div>}
  </div>;
}
