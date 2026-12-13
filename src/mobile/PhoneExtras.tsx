import {useState} from 'react';
import {CheckIcon,PlusIcon,CloseIcon} from '../components/icons';
import type {Settings} from '../types';

type Props={s:Settings;update:(patch:Partial<Settings>)=>void};
const targets=[['backgroundImage','Фон приложения'],['phoneImage','Фон плеера'],['customCover','Обложка'],['customSliderThumb','Ползунок']] as const;

export function PhoneGallery({s,update}:Props){
 const [target,select]=useState<typeof targets[number][0]>('phoneImage');
 const [name,set]=useState(''),[error,fail]=useState('');
 const gallery=s.phoneGallery??[], presets=s.phonePresets??{};
 function apply(value:string,key=target){
   update({[key]:value,...(key==='backgroundImage'?{background:value?'image':'classic'}:key==='customCover'?{customCoverEnabled:!!value}:key==='customSliderThumb'?{customSliderThumbEnabled:!!value}:{phoneBackground:value?'artwork':'tint'})});
 }
 async function add(){
  try{
   fail('');
   const image=await window.api.pickImage();
   if(!image)return;
   update({phoneGallery:[image,...gallery.filter(i=>i!==image)]});
   apply(image);
  }catch(e){fail(e instanceof Error?e.message:'Ошибка чтения')}
 }
 function save(){
   const key=name.trim();if(!key)return;
   const preset:Partial<Settings>={};
   for(const k of ['backgroundImage','phoneImage','customCover','customSliderThumb','customCoverEnabled','customSliderThumbEnabled','background','phoneStyle','phoneBackground','phonePalette','colorPreset','theme','accentColor','particleEffect','miniFill','miniRound','miniProgress','miniLayout','miniHeight','miniRadius','phoneTitle','phonePlay','phoneQueue','progressStyle','rail','glow','glowSource','glowIntensity','glowColor','phoneTabs','fontSize','fontFamily','customFont','showPlatforms','showSmallCover'] as const)Object.assign(preset,{[k]:s[k]});
   update({phonePresets:{...presets,[key]:preset}});set('');
 }
 return <>
  <h3>Активно</h3><div className="ph-group">{targets.map(([key,title])=>
    <div key={key} className="ph-item" data-selected={target===key}>
     <button className="text-left flex-1" onClick={()=>select(key)}>{title}<small className="block">{s[key]?'Используется':'Не используется'}</small></button>
     {target===key&&<CheckIcon size={18}/>}
     <button aria-label={s[key]?'Сбросить':'Добавить'} onClick={async()=>{
       if(s[key])return apply('',key);
       select(key);
       try{const img=await window.api.pickImage();if(img){update({phoneGallery:[img,...gallery.filter(i=>i!==img)]});apply(img,key)}}catch{fail('Не удалось открыть изображение')}
     }}>{s[key]?<CloseIcon/>:<PlusIcon/>}</button>
    </div>)}
    <button className="ph-item" role="switch" aria-checked={s.particleEffect==='snow'} onClick={()=>update({particleEffect:s.particleEffect==='snow'?'off':'snow'})}>Снег<i/></button>
  </div>
  <h3>Библиотека</h3>
  <div className="ph-group ph-gallery">
   <button onClick={()=>void add()}><PlusIcon/>{gallery.length?'Добавить':'Добавить изображение'}</button>
   {gallery.map((image,i)=><div key={i}>
    <button aria-label="Применить" onClick={()=>apply(image)}><img alt="" src={image}/></button>
    <button aria-label="Удалить из библиотеки" onClick={()=>update({phoneGallery:gallery.filter(v=>v!==image)})}><CloseIcon size={16}/></button></div>)}
   {error&&<p role="status">{error}</p>}
  </div>
  <h3>Пресеты</h3><div className="ph-group">
   <div className="ph-item"><input placeholder="Название пресета" maxLength={40} value={name} onChange={e=>set(e.target.value)}/><button disabled={!name.trim()} onClick={save}>Сохранить</button></div>
   {Object.entries(presets).map(([key,preset])=><div className="ph-item" key={key}><button className="flex-1 truncate text-left" onClick={()=>update(preset)}>{key}</button><button aria-label="Удалить пресет" onClick={()=>{const next={...presets};delete next[key];update({phonePresets:next})}}><CloseIcon/></button></div>)}
  </div>
 </>;
}
export function PhoneSources({s,update}:Props){
 const [client,setClient]=useState(s.phoneClient??''),[api,setApi]=useState(s.phonePiped??''),[msg,report]=useState('');
 function save(){
   try{
    const url=api.trim()?new URL(api.trim()):null;
    if(url&&(url.protocol!=='https:'||url.password||url.username))throw Error();
    update({phoneClient:client.trim(),phonePiped:url?.origin??''});report('Сохранено на этом устройстве');
   }catch{report('Нужен адрес HTTPS без логина и пароля')}
 }
 return <><h3>Источники звука</h3><div className="ph-group ph-sources">
   <label>SoundCloud · публичный client_id<input autoComplete="off" placeholder="Автоматически" value={client} onChange={e=>setClient(e.target.value)}/></label>
   <label>Piped · сервер API<input type="url" placeholder="https://…" value={api} onChange={e=>setApi(e.target.value)}/></label>
   <small>Для полных записей нужен доступный источник. Поиск совпадений учитывает исполнителя, название и длительность.</small>
   <button className="ph-primary" onClick={save}>Сохранить</button><small role="status">{msg}</small>
  </div>
  <h3>Если нет полной версии</h3><div className="ph-group"><button className="ph-item" role="switch" aria-checked={!!s.phonePreview} onClick={()=>update({phonePreview:!s.phonePreview})}>Слушать фрагмент Apple Music<i/></button></div>
 </>;
}
