import type {Settings} from '../types';
import {hz,levels,speed} from '../tone';
import {Rail} from './Rail';

const curves:Record<string,number[]>={
 'Ровный':hz.map(()=>0),'Бас':[6,5,4,2,0,-1,0,1,1,0],'Вокал':[-3,-2,-1,0,2,4,4,2,0,-1],
 'Ночь':[-5,-4,-3,0,1,2,1,-1,-3,-5],'Рок':[4,3,1,-2,-1,1,3,4,3,2],'Электро':[5,4,2,0,-2,-1,1,3,4,5]
};
export function TonePanel({settings,onChange}:{settings:Settings;onChange:(patch:Partial<Settings>)=>void}){
 const bands=levels(settings), tempo=speed(settings.tempo);
 const apply=(eqBands:number[])=>onChange({eqBands,eqPreset:eqBands.some(Boolean)?'custom':'flat',eqBass:eqBands[1],eqVocal:eqBands[5],eqTreble:eqBands[8]});
 return <div className="tone-panel">
  <header><strong>Эквалайзер</strong><small>±12 дБ</small></header>
  <div className="tone-presets">{Object.entries(curves).map(([name,curve])=>
    <button key={name} aria-pressed={curve.every((v,i)=>bands[i]===v)} onClick={()=>apply(curve)}>{name}</button>)}</div>
  <div className="tone-bands">{hz.map((f,i)=><label key={f}>
    <span>{bands[i]>0?'+':''}{bands[i]}</span>
    <input type="range" min={-12} max={12} step={1} value={bands[i]} aria-label={f+' Гц'} aria-valuetext={bands[i]+' дБ'} onDoubleClick={()=>apply(bands.map((v,j)=>j===i?0:v))} onChange={e=>apply(bands.map((v,j)=>j===i?+e.target.value:v))}/>
    <span>{f>=1000?f/1000+'k':f}</span>
  </label>)}</div>
  <header><strong>Темп трека</strong><button title="Сбросить темп" onClick={()=>onChange({tempo:1})}>{tempo.toFixed(2)}×</button></header>
  <Rail aria-label="Темп трека" className="w-full" min={.5} max={2} step={.01} value={tempo} onChange={e=>onChange({tempo:+e.target.value})}/>
  <div className="tone-presets">{[.5,.75,1,1.25,1.5,2].map(v=><button key={v} aria-pressed={tempo===v} onClick={()=>onChange({tempo:v})}>{v}×</button>)}</div>
 </div>
}
