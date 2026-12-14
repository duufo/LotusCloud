import '@fontsource/caveat/400.css';
import '@fontsource/permanent-marker/400.css';
import '@fontsource/creepster/400.css';
import '@fontsource/bungee/400.css';
import '@fontsource/russo-one/400.css';
import '@fontsource/monoton/400.css';
import '@fontsource/pacifico/400.css';
import '@fontsource/orbitron/400.css';
import '@fontsource/amatic-sc/400.css';
import '@fontsource/lobster/400.css';
import {App} from '@capacitor/app';
import {registerPlugin,type PluginListenerHandle} from '@capacitor/core';
import '@fontsource-variable/inter';
import './redesign.css';
import './lotus.css';
import '@fontsource/press-start-2p/400.css';
import {platformBridge,playbackOptions} from './platformBridge';
import type {Track} from '../src/types';

type State={event:string;position:number;duration:number;id:string};
const service=registerPlugin<{
 control:(params:Record<string,unknown>)=>Promise<void>;
 addListener:(name:string,cb:(s:State)=>void)=>Promise<PluginListenerHandle>;
}>('LotusAudio');
let metadata:Track|undefined,hls=false,normalize=false;
class NativeAudio extends EventTarget{
 preload='';paused=true;duration=NaN;seeking=false;crossOrigin=null;error:{code:number;message:string}|null=null;
 rate=1;
 bands:number[]=[];
 set equalizer(values:number[]){
  this.bands=values;
  if(!this.fresh)void service.control({command:'eq',bands:values});
 }
 get playbackRate(){return this.rate}
 set playbackRate(v:number){this.rate=v;if(!this.fresh)void service.control({command:'tempo',value:v})}
 epoch=0;position=0;source='';gain=1;fresh=true;
 get src(){return this.source}
 set src(value:string){this.epoch++;this.error=null;this.source=value;this.fresh=true;this.position=0;this.paused=true;this.duration=NaN}
 get volume(){return this.gain}
 set volume(value:number){this.gain=value;if(!this.fresh)void service.control({command:'volume',value})}
 get currentTime(){return this.position}
 set currentTime(value:number){this.position=value;void service.control({command:'seek',value})}
 removeAttribute(name:string){if(name==='src')this.src=''}
 load(){}
 async play(){
  if(!this.source||!metadata)return;
  const epoch=this.epoch;
  await service.control({command:this.fresh?'load':'play',url:this.source,id:metadata.id,title:metadata.title,artist:metadata.artist,keep:playbackOptions.keep,hls,normalize,bands:this.bands,tempo:this.rate,value:this.gain});
  if(this.epoch===epoch)this.fresh=false;
 }
 pause(){if(!this.fresh)void service.control({command:'pause'})}
}
let audio:NativeAudio;
window.api=platformBridge;
window.lotusNative={
 minimize:()=>void App.minimizeApp(),
 audio:()=>{audio=new NativeAudio();return audio as unknown as HTMLAudioElement},
 configure:(track,stream,level)=>{metadata=track;hls=stream;normalize=level}
};
void App.addListener('appStateChange',({isActive})=>{if(isActive&&audio?.src)void service.control({command:'sync'})});
void App.addListener('backButton',()=>window.dispatchEvent(new Event('lotus-back')));
void service.addListener('state',state=>{
 if(!audio||!audio.source||state.id!==metadata?.id)return;
 if(['prev','next'].includes(state.event)){window.dispatchEvent(new Event('lotus-'+state.event));return}
 audio.position=state.position/1000;
 if(state.duration>0&&state.duration/1000!==audio.duration){audio.duration=state.duration/1000;audio.dispatchEvent(new Event('durationchange'))}
 if(state.event==='playing'){audio.paused=false;audio.error=null}
 if(state.event==='error')audio.error={code:2,message:'Ошибка загрузки потока'};
 if(['pause','ended','error'].includes(state.event))audio.paused=true;
 audio.dispatchEvent(new Event(state.event));
});
void import('../src/main').catch(window.lotusError);
