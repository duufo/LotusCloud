import {searchItunes} from './generated/releases';
import type {Settings,Track,SourceFilter,SearchResponse,StreamResponse,ImportResponse,AudioQuality} from '../src/types';
import * as yandex from './generated/yandex';
import {fetchText,fetchJson} from './generated/utils';

const enc=encodeURIComponent;
let spotifyCooldown=0;
let networkKey='';
const failures=new Map<string,number>();

function available(key:string){return (failures.get(key)??0)<=Date.now()}
function cool(key:string,error:unknown){
 if(/HTTP (429|451|5\d\d)|timeout|network|соединени|fetch failed|время ожидания/i.test(String(error)))
   failures.set(key,Date.now()+45000);
}
export function resetNetwork(){failures.clear();streams.clear();spotifyCooldown=0}

const scRoot='https://api-v2.soundcloud.com/';
let client='',preview=false;
const streams=new Map<string,{until:number,result:Promise<StreamResponse>}>();
export function configureCatalog(s:Settings){
 const routeKey=JSON.stringify([s.proxy,s.phoneAutoRoute]);
 if(routeKey!==networkKey){networkKey=routeKey;resetNetwork()}

 const next=s.phoneClient?.trim()||import.meta.env.VITE_SOUNDCLOUD_CLIENT_ID||'';
 if(next!==client||preview!==!!s.phonePreview)streams.clear();
 client=next;preview=!!s.phonePreview;
}
let publicId='',expires=0,loading:Promise<string>|undefined;
async function discoverClient(){
 for(const page of ['https://m.soundcloud.com/','https://soundcloud.com/']){
  const html=await fetchText(page).catch(()=>'');
  const match=html.match(/\bclient_?id\b["']?\s*[:=]\s*["']?([a-z0-9]{32})\b/i);
  if(match){
   publicId=match[1];
   expires=Date.now()+3600000;
   return publicId;
  }
 }
 throw Error('SoundCloud не вернул публичный client_id');
}
function autoClient(){
 if(publicId&&Date.now()<expires)return Promise.resolve(publicId);
 return loading??=discoverClient().finally(()=>{loading=undefined});
}
async function sc(path:string){
 const url=new URL(path,scRoot);
 if(url.origin!==new URL(scRoot).origin)throw Error('Недопустимый адрес потока');
 const manual=client;
 const id=manual||await autoClient();
 url.searchParams.set('client_id',id);
 try{return await fetchJson(url.href)}
 catch(error){
  if(manual||!/^HTTP (401|403):/.test(String((error as Error).message)))throw error;
  if(publicId===id)expires=0;
  const fresh=await autoClient();
  if(fresh===id)throw error;
  url.searchParams.set('client_id',fresh);
  return fetchJson(url.href);
 }
}
function sound(item:any):Track{
 return {id:'sc:'+item.id,source:'soundcloud',sourceUrl:item.permalink_url,
 artist:item.publisher_metadata?.artist||item.user?.username||'',title:item.title,
 artwork:(item.artwork_url||item.user?.avatar_url||'').replace('-large.','-t500x500.'),
 duration:Math.round(item.duration/1000),addedAt:Date.now(),genre:item.genre,album:item.publisher_metadata?.album_title};
}
async function scSearch(q:string):Promise<Track[]>{
 const data=await sc('search/tracks?q='+enc(q)+'&limit=35');
 return data.collection.filter((t:any)=>t.title&&t.streamable!==false).map(sound);
}
export function parseSpotify(html:string):ImportResponse{
 const doc=new DOMParser().parseFromString(html,'text/html');
 const block=doc.querySelector('#__NEXT_DATA__')?.textContent;
 if(!block)throw Error('Spotify не отдал публичные метаданные');
 const entity=JSON.parse(block).props?.pageProps?.state?.data?.entity;
 const rows=entity?.trackList??[entity];
 const cover=entity?.coverArt?.sources?.[0]?.url??entity?.visualIdentity?.image?.[0]?.url??'';
 const tracks:Track[]=rows.filter((x:any)=>x?.title||x?.name).map((x:any)=>{
  const id=x.uri?.split(':').pop()||x.id;
  return {id:'sp:'+id,title:x.title||x.name,artist:x.subtitle||x.artists?.map((a:any)=>a.name).join(', ')||'',
   source:'spotify',sourceUrl:'https://open.spotify.com/track/'+id,album:entity.type==='album'?entity.name:x.album?.name,
   artwork:x.coverArt?.sources?.[0]?.url||cover,duration:Math.round((x.duration||x.durationMs||0)/1000),addedAt:Date.now()};
 });
 if(!tracks.length||tracks.some(t=>t.id==='sp:undefined'))throw Error('Spotify не вернул треки');
 return {tracks,source:'spotify',name:entity.name||entity.title,cover,warning:entity.trackList?'Импортированы доступные в публичном плеере треки. Сверьте количество.':undefined};
}
async function spotify(path:string):Promise<ImportResponse>{
 try{return parseSpotify(await fetchText('https://open.spotify.com/embed/'+path,7500))}
 catch(error){
  if(path.startsWith('track/'))throw error;
  const html=await fetchText('https://open.spotify.com/'+path,7500);
  const links=Array.from(html.matchAll(/<meta[^>]+(?:music:song|music:album:track)[^>]+content=["']https:\/\/open\.spotify\.com\/track\/([A-Za-z0-9]{22})["']/gi),m=>m[1]);
  if(!links.length)throw error;
  const tracks:Track[]=[];
  for(let i=0;i<Math.min(links.length,50);i+=4){
   const rows=await Promise.all(links.slice(i,Math.min(i+4,50)).map(id=>spotify('track/'+id).then(x=>x.tracks).catch(()=>[])));
   tracks.push(...rows.flat());
   if(!tracks.length)break;
  }
  if(!tracks.length)throw error;
  const name=new DOMParser().parseFromString(html,'text/html').title||'Spotify';
  return {source:'spotify' as const,name,tracks,warning:'Импортированы доступные публичные записи, до 50 треков. Сверьте количество.'};
 }
}
async function spotifySearch(q:string){
 if(Date.now()<spotifyCooldown)throw Error('Spotify временно ограничил запросы');
 const html=await fetchText('https://open.spotify.com/search/'+enc(q)+'/tracks').catch(error=>{
  if(String(error).includes('429'))spotifyCooldown=Date.now()+60000;
  throw error;
 });
 const ids=[...new Set(Array.from(html.matchAll(/\/track\/([A-Za-z0-9]{22})/g),m=>m[1]))].slice(0,10);
 const rows=await Promise.all(ids.map(id=>spotify('track/'+id).then(r=>r.tracks).catch(()=>[])));
 if(!rows.flat().length)throw Error('Публичная выдача Spotify недоступна. Вставьте ссылку на трек или плейлист.');
 return rows.flat();
}
const searchers={itunes:searchItunes,soundcloud:scSearch,spotify:spotifySearch,yandex:yandex.search};
export async function search(q:string,source:SourceFilter):Promise<SearchResponse>{
 const preferred:(keyof typeof searchers)[]=['soundcloud','yandex','itunes','spotify'];
 const keys:(keyof typeof searchers)[]=source==='all'?(preferred.some(available)?preferred.filter(available):preferred):[source];
 const errors:SearchResponse['errors']={};
 async function lookup(id:keyof typeof searchers):Promise<Track[]>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
   const list=await Promise.race([searchers[id](q),new Promise<never>((_,reject)=>{
    timer=setTimeout(()=>reject(Error('Истекло время ожидания')),65000);
   })]);
   failures.delete(id);
   return list;
  }catch(e){cool(id,e);errors[id]=String(e).includes('Tor')?'Нет соединения с Tor':'Нет ответа от площадки';return []}
  finally{clearTimeout(timer)}
 }
 const lists=await Promise.all(keys.map(lookup));
 let results=lists.flatMap((list,i)=>list.map((track,n)=>({track,rank:n*keys.length+i}))).sort((a,b)=>a.rank-b.rank).map(r=>r.track);
 const seen=new Set<string>();
 return {results:results.filter(t=>{if(seen.has(t.id))return false;seen.add(t.id);return true}),errors};
}
export async function importLink(raw:string,progress:(done:number,total:number)=>void):Promise<ImportResponse>{
 const url=new URL(raw);
 if(url.protocol!=='https:'||url.username||url.password)throw Error('Нужна публичная HTTPS-ссылка');
 if(/^music\.yandex\.(ru|com)$/.test(url.hostname))return {...await yandex.importLink(url.href,progress),source:'yandex'};
 if(url.hostname==='open.spotify.com'){
  const path=url.pathname.match(/(?:^|\/)((?:album|playlist|track)\/[a-zA-Z0-9]{22})/);
  if(path)return spotify(path[1]);
 }
 if(/^(?:www\.|m\.)?soundcloud\.com$/.test(url.hostname)){
  const item=await sc('resolve?url='+enc(url.href)).catch(async error=>{

   const page=await fetchText(url.href,7500);
   const payload=page.match(/window\.__sc_hydration\s*=\s*(\[[\s\S]*?\])\s*;/)?.[1];
   const row=payload&&JSON.parse(payload).find((row:any)=>['playlist','sound'].includes(row.hydratable))?.data;
   if(!row?.title)throw error;
   return row;
  });
  const rows=item.tracks??[item], tracks:Track[]=[];
  for(let i=0;i<rows.length;i+=40){
   const part=rows.slice(i,i+40),ids=part.filter((x:any)=>!x.title).map((x:any)=>x.id);
   const more=ids.length?await sc('tracks?ids='+ids.join(',')).catch(()=>[]):[];
   for(const row of part){
    const t=row.title?row:more.find((x:any)=>x.id===row.id);
    if(!t?.title)continue;
    tracks.push(sound(t));
   }
   progress(tracks.length,rows.length);
  }
  if(!tracks.length)throw Error('SoundCloud вернул неполный плейлист');
  return {source:'soundcloud',name:item.title,tracks,warning:tracks.length<Math.max(rows.length,item.track_count||0)?'Импортированы только доступные записи':undefined};
 }
 throw Error('Ссылка не поддерживается');
}
async function soundStream(track:Track,quality:AudioQuality='high',download=false,retry=false):Promise<StreamResponse>{
 const item=await sc('tracks/'+enc(track.id.slice(3)));
 const choices=(item.media?.transcodings??[]).filter((x:any)=>!x.snipped&&['progressive','hls'].includes(x.format?.protocol)&&(!download||x.format.protocol==='progressive'));
 const score=(x:any)=>(x.quality==='hq'?(quality==='high'?4:-4):0)+(x.format.protocol==='progressive'?2:0);
 choices.sort((a:any,b:any)=>score(b)-score(a));
 if(retry&&choices.length>1)choices.push(choices.shift());
 for(const choice of choices){
   const endpoint=new URL(choice.url);
   if(item.track_authorization)endpoint.searchParams.set('track_authorization',item.track_authorization);
   const result=await sc(endpoint.href).catch(()=>null);
   if(result?.url?.startsWith('https://'))return {url:result.url,hls:choice.format.protocol==='hls',cached:false,via:'SoundCloud',alternates:[]};
 }
 throw Error(download?'Нет прямого файла для кэша':'Нет доступного потока');
}
async function resolveOnline(track:Track,quality:AudioQuality,download:boolean,retry:boolean):Promise<StreamResponse>{
 if(track.source==='soundcloud'&&/^sc:\d+$/.test(track.id))return soundStream(track,quality,download,retry);
 if(track.source==='itunes'&&preview&&!download&&/^it:\d+$/.test(track.id)){
   const id=track.id.slice(3);
   const data=await fetchJson('https://itunes.apple.com/lookup?id='+id);
   const row=data.results?.find((x:any)=>String(x.trackId)===id&&x.previewUrl?.startsWith('https://'));
   if(row)return {url:row.previewUrl,via:'Фрагмент Apple Music',cached:false,alternates:[]};
 }
 throw Error('У этой площадки доступен только каталог. Для прослушивания нужен её авторизованный плеер.');
}
export function resolve(track:Track,quality:AudioQuality='high',download=false,priority='soundcloud',retry=false){
 const key=JSON.stringify([track.id,quality,download,priority]);
 const old=streams.get(key);
 if(!retry&&old&&old.until>Date.now())return old.result;
 if(retry)for(const k of streams.keys())if(JSON.parse(k)[0]===track.id)streams.delete(k);
 const result=resolveOnline(track,quality,download,retry);
 if(streams.size>=12)streams.delete(streams.keys().next().value!);
 streams.set(key,{result,until:Date.now()+90000});
 void result.catch(()=>{if(streams.get(key)?.result===result)streams.delete(key)});
 return result;
}
