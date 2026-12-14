import {CapacitorHttp,registerPlugin} from '@capacitor/core';

import type {MusicRoute} from '../src/types';
const network=registerPlugin<{
  route:(route:MusicRoute)=>Promise<void>;
  request:(options:Record<string,unknown>)=>Promise<{data:string;status:number}>;
}>('LotusAudio');
let custom=false;
export async function applyRoute(route:MusicRoute){
  await network.route(route);
  custom=route.mode!=='system';
}
export async function testRoute(route:MusicRoute){
  return Promise.all(['api.music.yandex.net','open.spotify.com','api-v2.soundcloud.com','itunes.apple.com','api.audius.co'].map(async host=>{
    const start=Date.now();
    const status=await network.request({...route,test:true,method:'HEAD',url:'https://'+host+'/'}).then(r=>r.status,()=>0);
    return {host,status,ms:Date.now()-start};
  }));
}
export const logger={info:()=>{},warn:()=>{},debug:()=>{},error:()=>{}} as Record<string,(...a:unknown[])=>void>;
export async function nativeFetch(url:string, options:RequestInit={}){
  if(new URL(url).protocol!=='https:')throw Error('Требуется HTTPS');
  const headers=new Headers(options.headers);
  if(options.body instanceof URLSearchParams)headers.set('Content-Type','application/x-www-form-urlencoded');
  const request={url,method:options.method??'GET',headers:Object.fromEntries(headers),
    data:options.body?.toString(),responseType:'text' as const,connectTimeout:4500,readTimeout:8500};
  const signal=options.signal;
 if(signal?.aborted)throw Error('Истекло время ожидания');
 const pending=custom||options.body instanceof URLSearchParams?network.request(request):CapacitorHttp.request(request);
 let stop:()=>void=()=>{};
 const response=await Promise.race([pending,new Promise<never>((_,reject)=>{
   stop=()=>reject(Error('Истекло время ожидания'));
   signal?.addEventListener('abort',stop,{once:true});
 })]).finally(()=>signal?.removeEventListener('abort',stop));
  return new Response([204,205,304].includes(response.status)?null:typeof response.data==='string'?response.data:JSON.stringify(response.data),{status:response.status});
}