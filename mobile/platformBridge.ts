import {Preferences} from '@capacitor/preferences';
import {Filesystem as files,Directory} from '@capacitor/filesystem';
import type {AppData,VibeApi,Track} from '../src/types';
import {defaultData} from './generated/defaults';
import {findLyrics} from './generated/lyrics';
import {similarForArtists} from './generated/similar';
import {freshReleases} from './generated/releases';
import {fetchJson} from './generated/utils';
import {applyRoute,testRoute} from './http';
import {resetNetwork,search,resolve,importLink,configureCatalog,sameRecording} from './catalog';

let database:Promise<IDBDatabase>|undefined;
function openLibrary(){
 return database??=new Promise<IDBDatabase>((ok,fail)=>{
 const req=indexedDB.open('LotusCloud',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('library');
 req.onsuccess=()=>ok(req.result);
 req.onerror=()=>fail(req.error);
 req.onblocked=()=>fail(Error('Открытие медиатеки заблокировано'));
 });
}
async function snapshot(data?:AppData){
 if(!window.indexedDB){
  if(data)localStorage.setItem('lotus.library',JSON.stringify(data));
  return data??JSON.parse(localStorage.getItem('lotus.library')||'null') as AppData|undefined;
 }
 const db=await openLibrary();
 return new Promise<AppData|undefined>((ok,fail)=>{
  const tx=db.transaction('library',data?'readwrite':'readonly');
  const store=tx.objectStore('library');
  const op=data?store.put(data,'current'):store.get('current');
  tx.oncomplete=()=>ok(data||op.result);
  tx.onabort=()=>fail(tx.error);
 });
}
export const playbackOptions={keep:true};
let offline:Track[]=[];
function configure(data:AppData){
 const saved=new Set(data.downloadedIds);
 offline=data.tracks.filter(t=>t.source==='local'||saved.has(t.id));
  playbackOptions.keep=data.settings.phoneKeepPlaying!==false;
  configureCatalog(data.settings);
}
async function getData(){
 const data=await readData();
 configure(data);
 if(data.settings.proxy)await applyRoute(data.settings.proxy);
 return data;
}
async function readData(){
 const saved=await snapshot();
 if(!saved){
  const settings=await Preferences.get({key:'startup'});
  let startup={};
  try{startup=JSON.parse(settings.value||'{}')}catch{ /* Keep the default theme if preferences were interrupted. */ }
  return {...defaultData,settings:{...defaultData.settings,...startup}};
 }
 return {...defaultData,...saved,profile:{...defaultData.profile,...saved.profile,role:'user' as const},
  settings:{...defaultData.settings,...saved.settings},stats:{...defaultData.stats,...saved.stats}};
}
let pending=Promise.resolve();
function setData(data:AppData){
 configure(data);
 const {theme,language,fontSize}=data.settings;
 pending=pending.catch(()=>{}).then(async()=>{
  await snapshot(data);
  await Preferences.set({key:'startup',value:JSON.stringify({theme,language,fontSize})});
 });
 return pending;
}
const pendingDownloads=new Map<string,Promise<boolean>>();
const file=(id:string)=>({directory:Directory.Cache,path:'songs/'+encodeURIComponent(id)+'.audio'});
const entries=async()=> (await files.readdir({directory:Directory.Cache,path:'songs'}).catch(()=>({files:[]}))).files;
async function info(){
 const list=await entries();
 return {files:list.length,bytes:list.reduce((n,f)=>n+f.size,0)};
}
function cache(track:Track){
 const existing=pendingDownloads.get(track.id);
 if(existing)return existing;
 const task=download(track).finally(()=>pendingDownloads.delete(track.id));
 pendingDownloads.set(track.id,task);
 return task;
}
async function download(track:Track){
 const dest=file(track.id);
 if(track.source==='local')return true;
 if(await files.stat(dest).catch(()=>null))return true;
 const {url}=await resolve(track,'high',true);
 const tmp={...dest,path:dest.path+'.part'};
 try{
  await files.downloadFile({...tmp,url,recursive:true});
  if(!(await files.stat(tmp)).size)throw Error('Пустой файл');
  await files.rename({directory:dest.directory,from:tmp.path,to:dest.path});
  return true;
 }finally{await files.deleteFile(tmp).catch(()=>{});}
}
function pick(accept:string){
 return new Promise<string|null>((ok,fail)=>{
  const input=document.createElement('input');input.type='file';input.accept=accept;
  input.oncancel=()=>ok(null);
  input.onchange=()=>{
   const f=input.files?.[0];if(!f)return ok(null);
   if(f.size>12*1024*1024)return fail(Error('Файл больше 12 МБ'));
   const reader=new FileReader();reader.onload=()=>ok(String(reader.result));reader.onerror=()=>fail(reader.error);reader.readAsDataURL(f);
  };input.click();
 });
}
let progress:Parameters<VibeApi['onImportProgress']>[0]|undefined;
const noop=async()=>{};
export const platformBridge:VibeApi={
 async importAudio(input){
  if(!input.size||(!input.type.startsWith('audio/')&&!/\.(mp3|wav|flac|m4a|aac|ogg|opus)$/i.test(input.name)))throw Error('Нужен аудиофайл');
  const id='local:'+crypto.randomUUID();
  const destination={directory:Directory.Data,path:'LotusCloud/'+encodeURIComponent(id)+'.audio'};
  try{
   for(let pos=0;pos<input.size;pos+=393216){
    const data=await new Promise<string>((ok,fail)=>{
      const r=new FileReader();
      r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=()=>fail(r.error);
      r.readAsDataURL(input.slice(pos,pos+393216));
    });
    if(pos===0)await files.writeFile({...destination,data,recursive:true});
    else await files.appendFile({...destination,data});
   }
   if((await files.stat(destination)).size!==input.size)throw Error('Ошибка копирования');
  }catch(error){await files.deleteFile(destination).catch(()=>{});throw error}
  const [first,...rest]=input.name.replace(/\.[^.]+$/,'').split(' - ');
  return {id,title:rest.length?rest.join(' - '):first,artist:rest.length?first:'На устройстве',source:'local',duration:0,artwork:'',addedAt:Date.now()};
 },
 applyRoute,async testRoute(route){resetNetwork();return testRoute(route)},getData,setData,saveOnExit:data=>{void setData(data);return true},
 async search(q,source){
  const local=source==='all'?offline.filter(t=>t.source==='local'&&(t.artist+' '+t.title).toLowerCase().includes(q.trim().toLowerCase())):[];
  const response=await search(q,source);
  return {...response,results:[...local,...response.results]};
 },importLink:url=>importLink(url,(done,total)=>progress?.({done,total})),
 onImportProgress:fn=>{progress=fn;return ()=>{progress=undefined}},
 async resolveStream(t,priority,quality,retry){
  const saved={directory:Directory.Data,path:'LotusCloud/'+encodeURIComponent(t.id)+'.audio'};
  const local=await files.stat(saved).catch(()=>files.stat(file(t.id)).catch(()=>null));
  if(!retry&&local?.size)return {url:local.uri,via:'Кэш',cached:true,alternates:[]};
  if(t.source==='local')throw Error('Локальный файл недоступен');
  if(!retry)for(const copy of offline){
   if(copy.id===t.id||!sameRecording(t,copy))continue;
   const stored=await files.stat({directory:Directory.Data,path:'LotusCloud/'+encodeURIComponent(copy.id)+'.audio'}).catch(()=>null);
   if(stored?.size)return {url:stored.uri,via:'На устройстве',cached:true,alternates:[]};
  }
  return resolve(t,quality,false,priority,retry);
 },
 getCacheInfo:info,cacheTrack:cache,
 async getCachedIds(ids){const names=new Set((await entries()).map(f=>f.name));return ids.filter(id=>names.has(file(id).path.slice(6)))},
 async clearCache(){await Promise.allSettled([...pendingDownloads.values()]);for(const f of await entries())await files.deleteFile({directory:Directory.Cache,path:'songs/'+f.name});return info()},
 async saveTrack(track){
  if(track.source==='local')return {saved:true};
  await cache(track);
  const path='LotusCloud/'+encodeURIComponent(track.id)+'.audio';
  await files.mkdir({directory:Directory.Data,path:'LotusCloud',recursive:true}).catch(()=>{});
  await files.copy({from:file(track.id).path,directory:Directory.Cache,to:path,toDirectory:Directory.Data});
  return {saved:true,path};
 },
 async getStorageInfo(){
  const cache=await info(),empty={files:0,bytes:0};
  const list=(await files.readdir({directory:Directory.Data,path:'LotusCloud'}).catch(()=>({files:[]}))).files;
  const downloads={files:list.length,bytes:list.reduce((n,f)=>n+f.size,0)};
  return {cache,downloads,other:empty,artwork:empty,total:cache.bytes+downloads.bytes,userData:'LotusCloud',cacheDir:'songs'};
 },
 getLyrics:findLyrics,getSimilarArtists:similarForArtists,getFreshReleases:freshReleases,
 async getArtistPhoto(name){const result=await fetchJson('https://api.deezer.com/search/artist?limit=1&q='+encodeURIComponent(name));return result.data?.[0]?.picture_medium||''},
 async cacheCover({artist,title}){
  if(!artist||!title)return null;
  const r=await fetchJson('https://itunes.apple.com/search?entity=song&limit=1&term='+encodeURIComponent(artist+' '+title));
  return r.results?.[0]?.artworkUrl100?.replace('100x100','500x500')||null;
 },
 pickImage:()=>pick('image/*'),pickFont:()=>pick('.ttf,.otf,.woff2'),setZoom:n=>{document.documentElement.style.fontSize=n*16+'px'},
 async openExternal(url){if(new URL(url).protocol==='https:')window.open(url,'_blank','noopener')},
 logAudioError:async e=>console.warn(e.message),onToast:()=>()=>{},onTrayToggle:()=>()=>{},
 applySystemSettings:noop,windowControl:noop,openAppFolder:noop,chooseCacheFolder:async()=>null,setCacheFolder:noop
};
