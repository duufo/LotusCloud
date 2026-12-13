import type {View} from '../types';
import {HomeIcon,LibraryIcon,SearchIcon,SettingsIcon} from '../components/icons';
const tabs=[['home','Главная',HomeIcon],['library','Медиатека',LibraryIcon],['search','Поиск',SearchIcon],['profile','Профиль',SettingsIcon]] as const;
export function PhoneNav({view,go}:{view:View;go:(v:View)=>void}){
 const selected=tabs.findIndex(([id])=>id===(view==='stats'?'profile':view));
 return <nav className="ph-nav" aria-label="Разделы">
  <i aria-hidden="true" style={{transform:'translateX('+Math.max(0,selected)*100+'%)'}}/>
  {tabs.map(([id,label,Icon],index)=><button key={id} aria-label={label} aria-current={selected===index?'page':undefined} onClick={()=>go(id)}>
   <Icon size={21}/><small>{label}</small>
  </button>)}
 </nav>
}
