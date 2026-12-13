import type {View} from '../types';
const tabs=[
 ['home','Главная','M3 11Q2.6 8.5 5.3 6.7L10 3.5Q12 2.2 14 3.5L18.7 6.7Q21.4 8.5 21 11L19.8 18Q19.3 21 16 21H8Q4.7 21 4.2 18Z'],
 ['library','Медиатека','M2.5 9V7A4 4 0 0 1 6.5 3H9Q10 3 11.6 5T15 7H18Q21.5 7 21.5 11H2.5V17Q2.5 21 6.5 21H17.5Q21.5 21 21.5 17V11'],
 ['search','Поиск','M6.5 3.6A8.3 8.3 0 1 1 3.6 6.5M16.6 16.6 22 22'],
 ['profile','Профиль','M4 17Q2 16 2 13V9Q2 6 5 5L10 2.5Q12 1.5 14 2.5L19 5Q22 6.5 22 9V14Q22 17 19 18.5L14 21.5Q12 22.5 10 21.5L7 20M16 12A4 4 0 1 1 8 12A4 4 0 1 1 16 12']
] as const;
export function PhoneNav({view,go}:{view:View;go:(v:View)=>void}){
 return <nav className="ph-nav" aria-label="Разделы">{tabs.map(([id,label,d])=>{
  const active=view===id||view==='stats'&&id==='profile';
  return <button key={id} aria-label={label} aria-current={active?'page':undefined} onClick={()=>go(id)}>
   <svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} fill={active?'currentColor':'none'} fillRule="evenodd"/>
    {id==='home'&&<path d="M9 17.5H15" stroke={active?'var(--tile)':'currentColor'}/>}
    {id==='library'&&active&&<path d="M2 10H22" stroke="var(--tile)"/>}
   </svg><small>{label}</small>
  </button>
 })}</nav>;
}
