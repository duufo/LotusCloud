import {useState,useEffect} from 'react';
import {GlobeIcon,CheckIcon} from './icons';
import type {MusicRoute} from '../types';

export function ProxyPanel({route,onApply}:{route?:MusicRoute;onApply:(value:MusicRoute)=>void}){
 const [draft,set]=useState<MusicRoute>(route??{mode:'system',host:'',port:8080});
 const [message,report]=useState('');
 const [busy,wait]=useState(false);
 const [tests,show]=useState<{host:string;ms:number;status:number}[]>([]);
 const [service,setService]=useState('');
 async function checkService(start:boolean){
  if(!window.api.zapret)return;
  wait(true);
  try{
   const status=await window.api.zapret(start);
   setService(status);
   if(status==='Служба запущена')await run(true);
  }catch{setService('Не удалось проверить службу')}
  finally{wait(false)}
 }
 const phone=typeof window!=='undefined'&&!!window.lotusNative;
 const embedded=phone&&draft.mode==='system'&&draft.embedded!==false;
 const [state,status]=useState('idle');
 useEffect(()=>{
   if(!embedded||!window.api?.proxyStatus)return;
   let live=true;
   const refresh=()=>void window.api.proxyStatus?.().then(r=>{if(live)status(r.state)}).catch(()=>{});
   refresh();
   const timer=setInterval(refresh,2500);
   return ()=>{live=false;clearInterval(timer)};
 },[embedded]);
 const manual=draft.mode==='http'||draft.mode==='socks5';
 const change=(patch:Partial<MusicRoute>)=>{set({...draft,...patch});show([]);report('')};
 async function run(test:boolean){
  wait(true);report('');
  try{
   if(test&&window.api.testRoute){
     show(await window.api.testRoute(draft));report('Проверено соединение с сервисами. Код HTTP показывает ответ сервера.');
   }else if(!test&&window.api.applyRoute){
     await window.api.applyRoute(draft);onApply(draft);report('Настройки подключения применены');
   }else report('Настройки подключения доступны в версии для Windows');
  }catch{report('Проверьте адрес сервера и порт от 1 до 65535.')}
  finally{wait(false)}
 }
 return <fieldset disabled={busy} className="route-panel">
  {phone&&<><button type="button" className="ph-item" role="switch" aria-checked={embedded} onClick={async()=>{
    const next:MusicRoute={...draft,mode:'system',embedded:!embedded};
    wait(true);
    try{await window.api.applyRoute?.(next);change(next);onApply(next)}
    catch{report('Не удалось изменить маршрут')}finally{wait(false)}
  }}><span>Встроенный прокси Tor<small>{embedded?({ready:'Соединение установлено',connecting:'Подключение…',failed:'Нет соединения с Tor',idle:'Запустится при первом запросе'} as Record<string,string>)[state]:'Выключен'}</small></span><i/></button>
  <p>Поиск, импорт и аудио через Tor. Первый запуск может занять до 35 секунд. Настройки телефона не меняются.</p></>}
  <p>{phone?'Другой маршрут · выберите и нажмите «Применить»':'Подключение для поиска и музыки'}</p>
  {([['system','Как в системе','Использовать системные настройки'],['direct','Без прокси','Прямое соединение'],['http','HTTP','Прокси с поддержкой HTTPS CONNECT'],['socks5','SOCKS5','Сервер без авторизации']] as const).map(([mode,name,hint])=>
   <button type="button" key={mode} onClick={()=>change({mode,embedded:false})} aria-pressed={!embedded&&draft.mode===mode}><GlobeIcon size={20}/><span>{name}<small>{hint}</small></span>{!embedded&&draft.mode===mode&&<CheckIcon size={18}/>}</button>)}
  {typeof window!=="undefined"&&window.api?.zapret&&<section className="my-4 rounded-2xl bg-white/5 p-4 text-xs">
    <strong>Zapret · Windows</strong>
    <p className="my-2 text-dim">Использует установленную службу Flowseal. Запуск влияет на всю систему. Доступ к Spotify зависит от настроенного списка доменов и сети.</p>
    <button className="rounded-full bg-white/10 px-4 py-2" onClick={()=>void checkService(false)}>Проверить службу</button>
    {service==='Служба остановлена'&&<button className="ml-2 rounded-full bg-white/10 px-4 py-2" onClick={()=>void checkService(true)}>Запустить службу</button>}
    <p role="status">{service}</p>
  </section>}
  {manual&&<div className="route-fields"><label>Адрес<input placeholder="proxy.example.org" autoComplete="off" value={draft.host} onChange={e=>change({host:e.target.value.trim()})}/></label>
  <label>Порт<input type="number" min={1} max={65535} value={draft.port||''} onChange={e=>change({port:Number(e.target.value)})}/></label></div>}
  {manual&&<p>Укажите свой сервер без логина и пароля. Смена подключения может прервать текущий поток.</p>}
  <div className="flex gap-2 mt-4">
    <button className="rounded-full bg-white/10 px-4 py-3 text-xs font-bold" onClick={()=>void run(true)}>Проверить</button>
    <button className="rounded-full bg-lime px-5 py-3 text-xs font-bold text-ink" onClick={()=>void run(false)}>Применить</button>
  </div>
  <p role="status">{busy?'Подключение…':message}</p>
  {tests.map(r=><div key={r.host} className="flex flex-wrap justify-between py-2 text-xs"><b><span style={{color:!r.status?'#f68a88':r.status<400?'#66dca4':'#eab66e'}}>● </span>{r.host}</b><span>{r.status?(r.status<400?'Доступен':r.status===403||r.status===451?'Ограничен':'Ответ')+' · HTTP '+r.status+' · '+r.ms+' мс':'Нет ответа'}</span></div>)}
 </fieldset>
}