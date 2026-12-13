import {useEffect,useRef} from 'react';

type Props={styleMode?:string;playing:boolean;getAnalyser:()=>AnalyserNode|null;height:number;className?:string};

export function WaveVisualizer({styleMode,playing,getAnalyser,height,className=''}:Props){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current,ctx=canvas?.getContext('2d');
  if(!canvas||!ctx)return;
  let width=0,frame=0,last=0;
  let bins=new Uint8Array(0),levels=new Float32Array(0),peaks=new Float32Array(0);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches||!!canvas.closest('[data-motion="none"]');
  function resize(){
   const scale=Math.min(2,window.devicePixelRatio||1);
   width=canvas!.clientWidth;
   canvas!.width=Math.round(width*scale);
   canvas!.height=Math.round(height*scale);
   ctx!.setTransform(scale,0,0,scale,0,0);
   levels=new Float32Array(Math.max(18,Math.min(126,Math.floor(width/7))));
   peaks=new Float32Array(levels.length);
   if(!playing)draw(performance.now());
  }
  function draw(now:number){
   if(playing)frame=requestAnimationFrame(draw);
   if(!width||playing&&now-last<(reduce?125:22))return;
   const dt=Math.min(.15,(now-last)/1000);
   last=now;
   const node=playing?getAnalyser():null;
   if(node){
    if(bins.length!==node.frequencyBinCount)bins=new Uint8Array(node.frequencyBinCount);
    node.getByteFrequencyData(bins);
   }
   const c=ctx!, count=levels.length,step=width/count,w=step*.64;
   const hz=node?node.context.sampleRate/node.fftSize:1;
   const edge=(i:number)=>Math.max(1,Math.floor(42*Math.pow(340,i/count)/hz));
   c.clearRect(0,0,width,height);
   const mode=styleMode??canvas!.closest<HTMLElement>('.lotus-window')?.dataset.spectrum;
   if(mode==='off')return;
   c.fillStyle=c.strokeStyle='#fafafa';
   if(mode==='curve'){c.beginPath();c.globalAlpha=.9;c.lineWidth=2;c.lineJoin='round'}
   for(let i=0;i<count;i++){
    let power=0;
    const start=edge(i),stop=Math.min(bins.length,Math.max(start+1,edge(i+1)));
    if(node)for(let k=start;k<stop;k++)power+=bins[k]**2;
    const rms=Math.sqrt(power/Math.max(1,stop-start))/255;
    const target=Math.min(1,Math.pow(rms,1.45)*(1+i/count*.55));
    levels[i]+=(target-levels[i])*(1-Math.exp(-dt*(target>levels[i]?38:9)));
    peaks[i]=Math.max(levels[i],peaks[i]-dt*.62);
    const x=(i+.18)*step, h=2+levels[i]*(height-9);
    if(mode==='curve'){
     c.lineTo(x,height-h-2);if(i===count-1)c.stroke();continue;
    }
    if(mode==='mirror'){
     c.globalAlpha=.85;c.beginPath();c.roundRect(x,(height-h)/2,w,h,w/2);c.fill();continue;
    }
    if(mode==='dots'){
     c.globalAlpha=.85;for(let j=0;j<h;j+=5){c.beginPath();c.arc(x+w/2,height-3-j,Math.min(w/2,1.8),0,2*Math.PI);c.fill()}continue;
    }
    c.globalAlpha=.25+.7*levels[i];
    c.beginPath();c.roundRect(x,height-h-2,w,h,Math.min(3,w/2));c.fill();
    if(!styleMode&&peaks[i]>.06){
     c.globalAlpha=.88;
     c.fillRect(x,height-7-peaks[i]*(height-9),w,1.4);
    }
   }
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  if(playing)frame=requestAnimationFrame(draw);
  return ()=>{observer.disconnect();cancelAnimationFrame(frame)};
 },[playing,getAnalyser,height,styleMode]);
 return <canvas aria-hidden="true" ref={ref} className={'spectrum '+className} style={{height}}/>;
}