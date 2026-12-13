import {PhoneGallery,PhoneSources} from './PhoneExtras';
import {useState,type ComponentProps} from 'react';
import {SettingsView} from '../views/SettingsView';
import {Avatar,nicknameClass} from '../components/ProfileCard';
import {AccentPicker} from '../components/AccentPicker';
import {GlobeIcon,SparklesIcon,ClockIcon,SettingsIcon,VolumeIcon,SlidersIcon,DownloadIcon,InfoIcon,EditIcon,ChevronLeftIcon,PlayIcon,ImageIcon,DiscIcon,CheckIcon} from '../components/icons';
import type {Settings} from '../types';

const sections=[
 ['Профиль',[['taste','Вкус',SparklesIcon],['stats','Статистика',ClockIcon]]],
 ['Приложение',[['general','Основные',SettingsIcon],['audio','Аудио',VolumeIcon],['storage','Кэш',DownloadIcon],['proxy','Прокси',GlobeIcon],['language','Язык',GlobeIcon]]],
 ['Интерфейс',[['view','Вид',SlidersIcon],['player','Плеер',PlayIcon],['mini','Мини-плеер',DiscIcon],['gestures','Жесты',SlidersIcon],['custom','Кастомизация',ImageIcon]]],
 ['Прочее',[['about','О приложении',InfoIcon]]]
] as const;
const palettes=[['Трек','#b7c9f0'],['Нейтральная','#ffffff'],['AMOLED','#fafafa'],['Небо','#65a2ff'],['Мята','#4ad8aa'],['Фиолетовая','#b682fa'],['Цветочная','#fc7c9f'],['Песочная','#ffc352'],['Аква','#45dcd2'],['Закат','#ff8a45'],['Графит','#899bb0'],['Лайм','#D4FF33']];
type Page=typeof sections[number][1][number][0]|'appearance'|'profile'|'';
export function PhoneProfile(props:ComponentProps<typeof SettingsView>&{stats:()=>void}){
 const [page,go]=useState<Page>('');
 const [find,search]=useState('');
 const matches=(name:string)=>name.toLowerCase().includes(find.trim().toLowerCase());
 const {data:{profile:p},settings:s,onChange:update}=props;
 const toggle=(key:'miniRound'|'miniProgress'|'phoneSwipe'|'phoneKeepPlaying'|'showSmallCover'|'showPlatforms'|'autoplay'|'crossfade'|'gapless'|'normalizeVolume',label:string)=>
  <button className="ph-item" role="switch" aria-checked={s[key]??['phoneSwipe','phoneKeepPlaying','showSmallCover'].includes(key)} onClick={()=>update({[key]:!(s[key]??['phoneSwipe','phoneKeepPlaying','showSmallCover'].includes(key))})}>{label}<i/></button>;
 function choices<K extends keyof Settings>(key:K,title:string,values:readonly (readonly [Settings[K],string])[]){
   return <><h3>{title}</h3><div className="ph-group">{values.map(([value,name],i)=><button className="ph-item" key={name} aria-pressed={(s[key]??values[0][0])===value} onClick={()=>update({[key]:value})}><i className={'ph-sample sample-'+i}/>{name}{(s[key]??values[0][0])===value&&<CheckIcon className="ml-auto"/>}</button>)}</div></>
 }
 if(!page)return <div className="ph-profile ph-scroll">
  <article style={p.banner?{backgroundImage:'linear-gradient(#0009,#000b),url("'+p.banner+'")',backgroundSize:'cover',color:'white'}:{}}>
   <div><Avatar profile={p} size={66}/><div className="min-w-0"><b className={nicknameClass(p)}>{p.nickname}</b> <p>@{p.username||p.nickname}</p><small>{new Date(p.createdAt).toLocaleDateString('ru-RU',{dateStyle:'long'})}</small></div></div>
   {p.status&&<p>{p.status}</p>}{p.bio&&<p>{p.bio}</p>}
   <button className="ph-primary" onClick={()=>go('profile')}><EditIcon size={20}/>Изменить</button>
  </article>
  <input className="lotus-find" type="search" placeholder="Поиск настроек" aria-label="Поиск настроек" value={find} onChange={e=>search(e.target.value)}/>
  {sections.map(([title,items])=>items.some(([,name])=>matches(name))&&<section key={title}><h3>{title}</h3><div className="ph-group">{items.map(([id,name,Icon])=>matches(name)&&
   <button className="ph-item" key={id} onClick={()=>id==='stats'?props.stats():go(id)}><Icon size={21}/>{name}<ChevronLeftIcon className="ml-auto rotate-180" size={18}/></button>)}</div></section>)}
 </div>;
 const heading=page==='profile'?'Профиль':page==='appearance'?'Дополнительно':sections.flatMap(([,items])=>[...items] as Array<readonly [string,string,unknown]>).find(([id])=>id===page)?.[1];
 return <section className="ph-profile ph-detail ph-scroll" key={page}>
  <header className="ph-line"><button className="ph-circle" aria-label="Назад" onClick={()=>go('')}><ChevronLeftIcon/></button><b>{heading}</b></header>
  {page==='view'?<>
  <h3>Режим темы</h3><div className="ph-grid">{(['system','dark','light'] as const).map((theme,i)=><button key={theme} aria-pressed={s.theme===theme} onClick={()=>update({theme})}><i data-theme={theme}/>{['Системная','Тёмная','Светлая'][i]}</button>)}</div>
  <h3>Тема</h3><div className="ph-grid">{palettes.map(([name,color],i)=><button key={name} aria-pressed={(s.phonePalette??'Лайм')===name} onClick={()=>update({phonePalette:name,accentColor:color,colorPreset:i===0?'track':i===1?'neutral':i===2?'amoled':'custom',background:i===2?'oled':'classic'})}><i style={{color,background:i===2?'black':undefined}}/>{name}</button>)}</div>
  <div className="ph-group">
  <button className="ph-item" onClick={()=>update({phoneTabs:s.phoneTabs==='flat'?'floating':'flat'})}>Стиль вкладок <small>{s.phoneTabs==='flat'?'Панель':'Капсула'}</small></button>
  {toggle('showPlatforms','Показывать площадки')}
  <label className="ph-item">Шрифт<select value={s.fontFamily} onChange={e=>update({fontFamily:e.target.value as Settings['fontFamily']})}>{['google','serif','mono','roboto','inter','custom'].map(f=><option key={f} value={f}>{f==='google'?'Google Sans Flex':f}</option>)}</select></label>
  <button className="ph-item" onClick={async()=>{const f=await window.api.pickFont();if(f)update({fontFamily:'custom',customFont:f})}}>Загрузить свой шрифт</button>
  <label className="ph-item">Размер шрифта<input type="range" min="14" max="20" value={s.fontSize} onChange={e=>update({fontSize:+e.target.value})}/>{s.fontSize}</label>
  <button className="ph-item" onClick={()=>go('appearance')}>Дополнительные настройки ›</button></div>
  <h3>Цвет акцента</h3><AccentPicker value={s.accentColor} onChange={accentColor=>update({accentColor,colorPreset:'custom',phonePalette:'custom'})}/>
  </>:page==='player'?<>
  {choices('phoneStyle','Стиль плеера',[['standard','Стандартный'],['vinyl','Пластинка'],['large','Большой']])}
  {choices('progressStyle','Перемотка',[['wave','Волна'],['line','Линия'],['dots','Точки'],['segments','Штрихи'],['slim','Тонкая'],['neon','Неон']])}
  {choices('rail','Громкость',[['thin','Тонкая'],['pill','Капсула'],['steps','Деления']])}
  {choices('phoneBackground','Фон плеера',[['tint','Оттенок'],['none','Нет'],['combined','Объединённый'],['artwork','Обложка'],['color','Цвет']])}
  <div className="ph-group">{toggle('showSmallCover','Маленькая обложка')}
  {([['phoneQueue','Очередь','compact','normal'],['phoneTitle','Заголовок','left','center'],['phonePlay','Кнопка воспроизведения','circle','plain']] as const).map(([k,name,a,b])=><button key={k} className="ph-item" onClick={()=>update({[k]:s[k]===a?b:a})}>{name}<small>{s[k]===a?({phoneQueue:'Компактная',phoneTitle:'Слева',phonePlay:'Круглая'})[k]:'Стандарт'}</small></button>)}</div>
  </>:page==='mini'?<>{choices('miniLayout','Вид мини-плеера',[['classic','Классический'],['island','Остров'],['vinyl','Винил'],['studio','Студия'],['capsule','Капсула']])}
  <h3>Быстрые действия</h3><div className="ph-group">{([['like','Нравится'],['dislike','Дизлайк'],['next','Следующий трек'],['queue','Сейчас играет']] as const).map(([id,name])=>{
    const checked=s.miniButtons?.[id]??(id==='like'||id==='next');
    return <button key={id} role="switch" aria-checked={checked} className="ph-item" onClick={()=>update({miniButtons:{...s.miniButtons,[id]:!checked}})}>{name}<i/></button>
  })}</div>
  {choices('miniFill','Фон',[['theme','Тема'],['color','Цвет обложки'],['blur','Размытая обложка'],['empty','Прозрачный']])}
  <div className="ph-group">{toggle('miniRound','Круглая обложка')}{toggle('miniProgress','Прогресс фоном')}
  <label className="ph-item">Высота<input type="range" min="60" max="86" value={s.miniHeight??68} onChange={e=>update({miniHeight:+e.target.value})}/></label>
  <label className="ph-item">Скругление<input type="range" min="0" max="42" value={s.miniRadius??22} onChange={e=>update({miniRadius:+e.target.value})}/></label></div><h3>Свечение</h3><div className="ph-group"><button className="ph-item" role="switch" aria-checked={s.glow} onClick={()=>update({glow:!s.glow})}>Свечение<i/></button><label className="ph-item">Цвет<select value={s.glowSource??'accent'} onChange={e=>update({glowSource:e.target.value as Settings['glowSource']})}><option value="accent">Акцент</option><option value="artwork">Обложка</option><option value="custom">Свой</option></select></label>{s.glowSource==='custom'&&<label className="ph-item">Свой цвет<input type="color" value={s.glowColor||s.accentColor} onChange={e=>update({glowColor:e.target.value})}/></label>}<label className="ph-item">Сила<input type="range" min={0} max={100} value={s.glowIntensity} onChange={e=>update({glowIntensity:+e.target.value})}/></label></div></>:
  page==='custom'?<PhoneGallery s={s} update={update}/>:
  page==='language'?choices('language','Язык основных экранов',[['ru','Русский'],['en','English']]):
  page==='gestures'?<><div className="ph-group">{toggle('phoneSwipe','Жесты плеера')}</div><h3>Смахните влево или вправо, чтобы сменить трек. Потяните мини-плеер вверх, чтобы развернуть. Смахните обложку вниз, чтобы свернуть.</h3></>:
  page==='general'?<><div className="ph-group">{toggle('autoplay','Автовоспроизведение')}</div><PhoneSources s={s} update={update}/></>:
  page==='audio'?<>
  <h3>Качество звука</h3><div className="ph-quality">{(['low','medium','high'] as const).map((quality,i)=>
    <button className="ph-item" key={quality} aria-pressed={s.audioQuality===quality} onClick={()=>update({audioQuality:quality})}>
     <DiscIcon/><span>{['Низкое','Среднее','Высокое'][i]}<small className="block">{['Экономия трафика','Баланс','Лучшее доступное'][i]}</small></span>{s.audioQuality===quality&&<CheckIcon className="ml-auto"/>}
    </button>)}</div>
  <h3>Темп трека</h3><div className="ph-group"><label className="ph-item"><input type="range" min=".5" max="2" step=".05" aria-label="Темп" value={s.tempo??1} onChange={e=>update({tempo:+e.target.value})}/><b>{(s.tempo??1).toFixed(2)}×</b></label><button className="ph-item" onClick={()=>update({tempo:1})}>Вернуть обычную скорость</button></div>
  <h3>Переход между треками</h3><div className="ph-group">{toggle('gapless','Предзагрузка следующего трека')}{toggle('crossfade','Плавное затухание')}</div>
  <h3>Громкость и фон</h3><div className="ph-group">{toggle('normalizeVolume','Нормализация громкости')}{toggle('phoneKeepPlaying','Музыка после закрытия')}</div></>:
  page==='storage'?<div className="ph-group"><button className="ph-item" onClick={props.onRefreshStorage}>Обновить<small>{(props.storageInfo.cache.bytes/1048576).toFixed(1)} МБ</small></button><button className="ph-item" onClick={props.onClearCache}>Очистить кэш</button></div>:
  <SettingsView {...props} initialCategory={page} onClose={()=>go('')}/>}
 </section>
}