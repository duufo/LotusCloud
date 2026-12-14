import {searchItunes} from './generated/releases';
import type {Settings,Track,SourceFilter,SearchResponse,StreamResponse,ImportResponse,AudioQuality} from '../src/types';
import * as yandex from './generated/yandex';
import {fetchText,fetchJson} from './generated/utils';

const enc=encodeURIComponent;
let spotifyCooldown=0;
let automatic=true,networkKey='';
const failures=new Map<string,number>();
const lastProvider=new Map<string,string>();
function available(key:string){return (failures.get(key)??0)<=Date.now()}
function cool(key:string,error:unknown){
 if(/HTTP (429|451|5\d\d)|timeout|network|соединени|fetch failed|время ожидания/i.test(String(error)))
   failures.set(key,Date.now()+45000);
}
export function resetNetwork(){failures.clear();lastProvider.clear();streams.clear();spotifyCooldown=0}

const scRoot='https://api-v2.soundcloud.com/';
let client='',pipedBase='',preview=false;
const streams=new Map<string,{until:number,result:Promise<StreamResponse>}>();
export function configureCatalog(s:Settings){
 const routeKey=JSON.stringify([s.proxy,s.phoneAutoRoute,s.phonePiped]);
 if(routeKey!==networkKey){networkKey=routeKey;resetNetwork()}
 automatic=s.phoneAutoRoute!==false;
 const next=s.phoneClient?.trim()||import.meta.env.VITE_SOUNDCLOUD_CLIENT_ID||'';
 const root=s.phonePiped?.trim()||import.meta.env.VITE_PIPED_API||'';
 if(next!==client||root!==pipedBase||preview!==!!s.phonePreview)streams.clear();
 client=next;pipedBase=root;preview=!!s.phonePreview;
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
  if(!automatic||path.startsWith('track/'))throw error;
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
 const preferred:(keyof typeof searchers)[]=['yandex','itunes','soundcloud','spotify'];
 const keys:(keyof typeof searchers)[]=source==='all'?(automatic&&preferred.some(available)?preferred.filter(available):preferred):[source];
 const errors:SearchResponse['errors']={};
 async function lookup(id:keyof typeof searchers):Promise<Track[]>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
   const list=await Promise.race([searchers[id](q),new Promise<never>((_,reject)=>{
    timer=setTimeout(()=>reject(Error('Истекло время ожидания')),automatic?6500:18000);
   })]);
   failures.delete(id);
   return list;
  }catch(e){cool(id,e);errors[id]='Нет ответа от площадки';return []}
  finally{clearTimeout(timer)}
 }
 const lists=await Promise.all(keys.map(id=>automatic&&source!=='all'&&!available(id)?[]:lookup(id)));
 let results=lists.flatMap((list,i)=>list.map((track,n)=>({track,rank:n*keys.length+i}))).sort((a,b)=>a.rank-b.rank).map(r=>r.track);
 if(automatic&&source!=='all'&&!results.length){
   for(const id of preferred){
    if(id===source||!available(id))continue;
    results=await lookup(id);
    if(results.length){errors[source]='Показаны совпадения с другой площадки';break}
   }
 }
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
   if(!automatic)throw error;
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
export function sameRecording(a:Track,b:Track){
 const norm=(s:string)=>s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 return !!norm(a.artist)&&!!norm(a.title)&&(!a.duration||!b.duration||Math.abs(a.duration-b.duration)<9)&&
 ((norm(a.artist)===norm(b.artist)&&norm(a.title)===norm(b.title))||norm(a.artist+' '+a.title)===norm(b.title));
}
async function soundStream(track:Track,quality:AudioQuality='high',download=false,retry=false):Promise<StreamResponse>{
 const match=track.id.startsWith('sc:')?track:(await scSearch(track.artist+' - '+track.title)).find(t=>sameRecording(track,t));
 if(!match)throw Error('Точное совпадение в SoundCloud не найдено');
 const item=await sc('tracks/'+enc(match.id.slice(3)));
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
async function piped(track:Track,root:string,quality:AudioQuality):Promise<StreamResponse>{
 const base=new URL(root);
 if(base.protocol!=='https:')throw Error('Для Piped требуется HTTPS');
 const result=await fetchJson(base.origin+'/search?filter=music_songs&q='+enc(track.artist+' - '+track.title));
 const item=result.items?.find((x:any)=>sameRecording(track,{...track,title:x.title,artist:String(x.uploaderName||'').replace(/ - Topic$/,''),duration:x.duration}));
 if(!item)throw Error('Точная запись не найдена');
 const video=new URL(item.url,base).searchParams.get('v');
 if(!video)throw Error('Нет идентификатора записи');
 const info=await fetchJson(base.origin+'/streams/'+enc(video));
 const urls=info.audioStreams.filter((x:any)=>x.url?.startsWith('https://')&&!x.videoOnly)
 .sort((a:any,b:any)=>quality==='low'?a.bitrate-b.bitrate:b.bitrate-a.bitrate).map((x:any)=>x.url);
 if(!urls.length)throw Error('Нет доступного аудиопотока');
 return {url:urls[0],alternates:urls.slice(1),via:'Piped',cached:false};
}
async function audius(track:Track):Promise<StreamResponse>{
 const base='https://api.audius.co/v1/tracks/';
 const rows=await fetchJson(base+'search?app_name=Lotus&limit=12&query='+enc(track.artist+' '+track.title),5500);
 const hit=rows.data?.find((row:any)=>row.id&&!row.is_stream_gated&&row.is_streamable!==false&&
  sameRecording(track,{...track,title:row.title||'',artist:row.user?.name||'',duration:Number(row.duration)||0}));
 if(!hit)throw Error('Нет совпадения в Audius');
 return {url:base+enc(hit.id)+'/stream?app_name=Lotus',via:'Audius',cached:false,alternates:[]};
}
async function resolveOnline(track:Track,quality:AudioQuality,download:boolean,priority:string,retry:boolean):Promise<StreamResponse>{
 const sound={key:'soundcloud',run:()=>soundStream(track,quality,download,retry)};
 const mirrors=pipedBase.split(/\s+/).filter(Boolean).slice(0,automatic?3:1)
  .map(root=>({key:root,run:()=>piped(track,root,quality)}));
 const backup=automatic?[...mirrors,{key:'audius',run:()=>audius(track)}]:mirrors;
 const failed=retry?lastProvider.get(track.id):undefined;
 const routes=download?[sound]:priority==='youtube'?[...backup,sound]:[sound,...backup];
 const rank=(key:string)=>key===failed?2:available(key)?0:1;
 if(automatic)routes.sort((a,b)=>rank(a.key)-rank(b.key));
 let failure;
 for(const route of routes){
   if(automatic&&!retry&&!available(route.key)&&routes.some(x=>available(x.key)))continue;
   try{
    const stream=await route.run();
    failures.delete(route.key);
    if(!download){
     if(lastProvider.size>=24)lastProvider.delete(lastProvider.keys().next().value!);
     lastProvider.set(track.id,route.key);
    }
    return stream;
   }
   catch(error){failure=error;cool(route.key,error)}
 }
 if(preview&&!download){
   const data=await fetchJson('https://itunes.apple.com/search?entity=song&limit=10&term='+enc(track.artist+' '+track.title));
   const row=data.results?.find((x:any)=>x.previewUrl?.startsWith('https://')&&sameRecording(track,{...track,artist:x.artistName,title:x.trackName,duration:(x.trackTimeMillis||0)/1000}));
   if(row)return {url:row.previewUrl,via:'Фрагмент Apple Music',cached:false,alternates:[]};
 }
 throw Error(failure?'Доступная полная запись не найдена. Проверьте раздел «Сеть / Обход».':'Нет доступных источников');
}
export function resolve(track:Track,quality:AudioQuality='high',download=false,priority='soundcloud',retry=false){
 const key=JSON.stringify([track.id,quality,download,priority]);
 const old=streams.get(key);
 if(!retry&&old&&old.until>Date.now())return old.result;
 if(retry)for(const k of streams.keys())if(JSON.parse(k)[0]===track.id)streams.delete(k);
 const result=resolveOnline(track,quality,download,priority,retry);
 if(streams.size>=12)streams.delete(streams.keys().next().value!);
 streams.set(key,{result,until:Date.now()+90000});
 void result.catch(()=>{if(streams.get(key)?.result===result)streams.delete(key)});
 return result;
}
