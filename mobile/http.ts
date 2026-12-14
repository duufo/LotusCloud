import {registerPlugin} from '@capacitor/core';

import type {MusicRoute} from '../src/types';
const network=registerPlugin<{
  cacheAudio:(options:{url:string;name:string})=>Promise<void>;
  proxyStatus:()=>Promise<{state:string}>;
  route:(route:MusicRoute|{mode:'embedded'})=>Promise<void>;
  request:(options:Record<string,unknown>)=>Promise<{data:string;status:number}>;
}>('LotusAudio');
export const proxyStatus=()=>network.proxyStatus();
export const cacheAudio=(url:string,name:string)=>network.cacheAudio({url,name});
function nativeRoute(route:MusicRoute){
 return route.mode==='system'&&route.embedded!==false?{mode:'embedded' as const}:route;
}
export async function applyRoute(route:MusicRoute){
 await network.route(nativeRoute(route));
}
export async function testRoute(route:MusicRoute){
  return Promise.all(['api.music.yandex.net','open.spotify.com','api-v2.soundcloud.com','itunes.apple.com'].map(async host=>{
    const start=Date.now();
    const status=await network.request({...nativeRoute(route),test:true,method:'HEAD',url:'https://'+host+'/'}).then(r=>r.status,()=>0);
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
  if(options.signal?.aborted)throw Error('Запрос отменён');
 // Native calls bound their own duration, including the first Tor circuit.
 const response=await network.request(request);
 return new Response([204,205,304].includes(response.status)?null:typeof response.data==='string'?response.data:JSON.stringify(response.data),{status:response.status});
}