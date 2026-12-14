import {buildSync} from 'esbuild';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const req=createRequire(import.meta.url);
function bundle(file,initial=[],mock={}){
 const code=buildSync({entryPoints:[file],platform:'node',bundle:true,format:'cjs',packages:'external',
   jsx:'automatic',write:false,define:{'import.meta.env':'{}'},loader:{'.svg':'dataurl','.png':'dataurl'}}).outputFiles[0].text;
 let i=0;
 const mod={exports:{}};
 const react={...React,useState:value=>React.useState(i<initial.length?initial[i++]:value)};
 new Function('module','exports','require',code)(mod,mod.exports,key=>key==='react'?react:mock[key]??req(key));
 return mod.exports;
}
const {defaultData:data}=bundle('generated/defaults.ts');
assert.equal(data.profile.role,'user');
const page=(name,props,state=[])=>renderToStaticMarkup(React.createElement(bundle('../src/mobile/'+name+'.tsx',state)[name],props));
assert.equal(page('PhoneNav',{view:'home'}).match(/<button/g).length,4);
globalThis.window={lotusNative:{}};
const profile={data,settings:data.settings,storageInfo:{cache:{bytes:0}}};
for(const [id,title] of [['','Изменить'],['view','Скругление углов'],['mini','Свечение'],['custom','Пресеты'],['audio','Громкость'],['player','Пластинка'],['proxy','SOCKS5'],['general','Медиатека'],['tone','Темп трека'],['taste','Оттенки вкуса'],['gestures','Жесты плеера']]){
 const html=page('PhoneProfile',profile,[id]);
 if(id==='general')assert(!/client_id|Горячие клавиши|Сбросить сочетания/.test(html));
 if(id==='proxy')assert(html.includes('Встроенный прокси Tor')&&html.includes('Проверить'));
 if(id==='view')assert(!html.includes('Дополнительные настройки'));
 assert(!html.includes('Разработчик'));assert(html.includes(title),id+' missing '+title);
}
const sheet=page('PhoneSearch',{query:'',source:'yandex'},[true]);
for(const name of ['SoundCloud','Spotify','Яндекс Музыка','Apple Music','Альбомы','Артисты'])assert(sheet.includes(name));
const current={id:'local:1',artist:'Artist',title:'Title',duration:120,source:'local',artwork:''};
const player={current,queue:[current],progress:.5,currentTime:60,index:0,repeat:'off'};
const props={player,settings:data.settings};
assert(page('PhonePlayer',props).includes('ph-mini'));
const lyrics=bundle('../src/components/LyricsModal.tsx').parseLrc('[00:01]a\n[00:30]b\n[01:00]c\n[01:00]c');
assert.equal(lyrics.length,3);
const renderLyrics=lines=>page('PhonePlayer',props,['lyrics',false,{id:current.id,lines,plain:''}]);
assert.equal(renderLyrics(lyrics).match(/aria-current="true"/g).length,1);
assert(renderLyrics([]).includes('ph-art'));
assert(page('PhonePlayer',props,['queue']).includes('ph-queue'));
console.log('Phone UI, profile, settings, sheets, LRC, cover fallback and queue OK');
let calls=0;
const cap={registerPlugin:()=>({request:opts=>cap.CapacitorHttp.request(opts)}),CapacitorHttp:{async request({url}){
 calls++;
 if(url==='https://m.soundcloud.com/')return {status:200,data:JSON.stringify({client_id:'a'.repeat(32)})};
 if(url.startsWith('https://api-v2.soundcloud.com/'))assert.equal(new URL(url).searchParams.get('client_id'),'a'.repeat(32));
 const song={id:7,title:'Title',user:{username:'Artist'},duration:120000,media:{transcodings:[{format:{protocol:'hls'},url:'https://api-v2.soundcloud.com/hls'}]}};
 if(url.includes('search/tracks'))return {status:200,data:{collection:[song]}};
 if(url.includes('tracks/7'))return {status:200,data:song};
 if(url.includes('/hls'))return {status:200,data:{url:'https://example.org/track.m3u8'}};
 if(url.includes('/resolve'))return {status:200,data:{title:'Set',tracks:[song]}};
 if(url.includes('itunes.apple.com'))return {status:200,data:{results:[{trackId:7,artistName:'Artist',trackName:'Title',trackTimeMillis:120000}]}};
 throw Error('unexpected URL '+url);
}}};
const catalog=bundle('catalog.ts',[],{'@capacitor/core':cap});
catalog.configureCatalog({});
const apple=await catalog.search('Title','itunes');
assert.equal(apple.results[0].source,'itunes');
await assert.rejects(catalog.resolve(apple.results[0]));
const selected=(await catalog.search('Title','soundcloud')).results[0];
const [a,b]=await Promise.all([catalog.resolve(selected),catalog.resolve(selected)]);
assert.equal(a.url,b.url);assert.equal(calls,5);assert(a.hls);
const list=await catalog.importLink('https://soundcloud.com/artist/sets/test',()=>{});
assert.equal(list.tracks[0].id,'sc:7');
await assert.rejects(catalog.importLink('https://example.org/bad',()=>{}));
console.log('Catalog fixtures, exact matching, HLS, import and request coalescing OK');

for(const avatarShape of ['circle','squircle']){
 const html=page('PhoneProfile',{...profile,data:{...data,profile:{...data.profile,avatarShape}}});
 assert(html.includes('data-shape="'+avatarShape+'"'));
}

const visited=[];
cap.CapacitorHttp.request=async opts=>{visited.push(opts.url);throw Error('Network failed')};
const blocked=await catalog.search('Title','spotify');
assert.equal(blocked.results.length,0);
assert(visited.length===1&&visited[0].startsWith('https://open.spotify.com/'));
const routes=[];
const net=bundle('http.ts',[],{'@capacitor/core':{registerPlugin:()=>({route:r=>routes.push(r)})}});
await net.applyRoute({mode:'system'});
await net.applyRoute({mode:'system',embedded:false});
await net.applyRoute({mode:'socks5',host:'localhost',port:1234});
assert.deepEqual(routes.map(x=>x.mode),['embedded','system','socks5']);
console.log('Native proxy default, opt-out, manual override and no source substitution OK');
