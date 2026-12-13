import {searchItunes} from './generated/releases';
import type {Settings,Track,SourceFilter,SearchResponse,StreamResponse,ImportResponse,AudioQuality} from '../src/types';
import * as yandex from './generated/yandex';
import {fetchText,fetchJson} from './generated/utils';

const enc=encodeURIComponent;
let spotifyCooldown=0;
const scRoot='https://api-v2.soundcloud.com/';
let client='',pipedBase='',preview=false;
const streams=new Map<string,{until:number,result:Promise<StreamResponse>}>();
export function configureCatalog(s:Settings){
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
async function spotify(path:string){
 return parseSpotify(await fetchText('https://open.spotify.com/embed/'+path));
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
 const keys=source==='all'?Object.keys(searchers) as (keyof typeof searchers)[]:[source];
 const errors:SearchResponse['errors']={};
 const lists=await Promise.all(keys.map(id=>searchers[id](q).catch(e=>{errors[id]=String(e.message);return []})));
 let results=lists.flatMap((list,i)=>list.map((track,n)=>({track,rank:n*keys.length+i}))).sort((a,b)=>a.rank-b.rank).map(r=>r.track);
 if(source==='spotify'&&!results.length&&errors.spotify){
   results=await searchItunes(q).catch(()=>[]);
   if(results.length)errors.spotify='Spotify недоступен. Показаны совпадения Apple Music.';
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
  const item=await sc('resolve?url='+enc(url.href));
  const rows=item.tracks??[item], tracks:Track[]=[];
  for(let i=0;i<rows.length;i+=40){
   const part=rows.slice(i,i+40),ids=part.filter((x:any)=>!x.title).map((x:any)=>x.id);
   const more=ids.length?await sc('tracks?ids='+ids.join(',')):[];
   for(const row of part){
    const t=row.title?row:more.find((x:any)=>x.id===row.id);
    if(!t?.title)throw Error('В плейлисте есть недоступные треки');
    tracks.push(sound(t));
   }
   progress(tracks.length,rows.length);
  }
  if(!tracks.length||item.track_count>tracks.length)throw Error('SoundCloud вернул неполный плейлист');
  return {source:'soundcloud',name:item.title,tracks};
 }
 throw Error('Ссылка не поддерживается');
}
export function sameRecording(a:Track,b:Track){
 const norm=(s:string)=>s.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 return !!norm(a.artist)&&!!norm(a.title)&&(!a.duration||!b.duration||Math.abs(a.duration-b.duration)<9)&&
 ((norm(a.artist)===norm(b.artist)&&norm(a.title)===norm(b.title))||norm(a.artist+' '+a.title)===norm(b.title));
}
async function soundStream(track:Track,quality:AudioQuality='high',download=false):Promise<StreamResponse>{
 const match=track.id.startsWith('sc:')?track:(await scSearch(track.artist+' - '+track.title)).find(t=>sameRecording(track,t));
 if(!match)throw Error('Точное совпадение в SoundCloud не найдено');
 const item=await sc('tracks/'+enc(match.id.slice(3)));
 const choices=(item.media?.transcodings??[]).filter((x:any)=>!x.snipped&&['progressive','hls'].includes(x.format?.protocol)&&(!download||x.format.protocol==='progressive'));
 const score=(x:any)=>(x.quality==='hq'?(quality==='high'?4:-4):0)+(x.format.protocol==='progressive'?2:0);
 for(const choice of choices.sort((a:any,b:any)=>score(b)-score(a))){
   const result=await sc(choice.url).catch(()=>null);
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
async function resolveOnline(track:Track,quality:AudioQuality,download:boolean,priority:string):Promise<StreamResponse>{
 const sound=()=>soundStream(track,quality,download);
 const alternative=()=>piped(track,pipedBase,quality);
 const routes=pipedBase&&!download?(priority==='youtube'?[alternative,sound]:[sound,alternative]):[sound];
 let failure;
 for(const route of routes){
   try{return await route()}catch(error){failure=error}
 }
 if(preview&&!download){
   const data=await fetchJson('https://itunes.apple.com/search?entity=song&limit=10&term='+enc(track.artist+' '+track.title));
   const row=data.results?.find((x:any)=>x.previewUrl?.startsWith('https://')&&sameRecording(track,{...track,artist:x.artistName,title:x.trackName,duration:(x.trackTimeMillis||0)/1000}));
   if(row)return {url:row.previewUrl,via:'Фрагмент Apple Music',cached:false,alternates:[]};
 }
 throw failure||Error('Не найден доступный поток');
}
export function resolve(track:Track,quality:AudioQuality='high',download=false,priority='soundcloud',retry=false){
 const key=JSON.stringify([track.id,quality,download,priority]);
 const old=streams.get(key);
 if(!retry&&old&&old.until>Date.now())return old.result;
 const result=resolveOnline(track,quality,download,priority);
 if(streams.size>=12)streams.delete(streams.keys().next().value!);
 streams.set(key,{result,until:Date.now()+90000});
 void result.catch(()=>{if(streams.get(key)?.result===result)streams.delete(key)});
 return result;
}
