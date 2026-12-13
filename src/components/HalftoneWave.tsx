import { useEffect, useRef } from 'react';

/* ---- Компактный 2D simplex noise (Gustavson), детерминированный ---- */
const GRAD = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const PERM = new Uint8Array(512);
{
  const base = new Uint8Array(256);
  for (let index = 0; index < 256; index += 1) base[index] = index;
  let seed = 1337;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let index = 255; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [base[index], base[swap]] = [base[swap]!, base[index]!];
  }
  for (let index = 0; index < 512; index += 1) PERM[index] = base[index & 255]!;
}
const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

function noise2(x: number, y: number): number {
  const skew = (x + y) * F2;
  const i = Math.floor(x + skew);
  const j = Math.floor(y + skew);
  const unskew = (i + j) * G2;
  const x0 = x - (i - unskew);
  const y0 = y - (j - unskew);
  const i1 = x0 > y0 ? 1 : 0;
  const j1 = x0 > y0 ? 0 : 1;
  const x1 = x0 - i1 + G2;
  const y1 = y0 - j1 + G2;
  const x2 = x0 - 1 + 2 * G2;
  const y2 = y0 - 1 + 2 * G2;
  const ii = i & 255;
  const jj = j & 255;

  const corner = (gx: number, gy: number, dx: number, dy: number): number => {
    const attenuation = 0.5 - dx * dx - dy * dy;
    if (attenuation <= 0) return 0;
    const gradient = GRAD[PERM[gx + PERM[gy]]! % 8]!;
    return attenuation * attenuation * attenuation * (gradient[0] * dx + gradient[1] * dy);
  };

  return 70 * (
    corner(ii, jj, x0, y0)
    + corner(ii + i1, jj + j1, x1, y1)
    + corner(ii + 1, jj + 1, x2, y2)
  );
}

function fbm(x: number, y: number, time: number): number {
  return noise2(x + time * 0.35, y - time * 0.22) * 0.65
    + noise2(x * 2.1 - time * 0.28, y * 2.1 + time * 0.31) * 0.35;
}

/**
 * Полутоновая матрица точек: органический «блоб» из белых точек разного диаметра,
 * живущий на шуме. Реагирует на воспроизведение и на позицию курсора (параллакс с инерцией).
 */
export function HalftoneWave({
  artwork, getAnalyser,
  active,
  animate = true,
  pointerRef,
  className,
}: {
  artwork?:string;
  getAnalyser?:()=>AnalyserNode|null;
  active: boolean;
  animate?: boolean;
  pointerRef: { current: { x: number; y: number } };
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const photo=useRef<Uint8ClampedArray|null>(null);
  useEffect(()=>{
    photo.current=null;
    if(!artwork)return;
    const image=new Image();
    image.crossOrigin='anonymous';
    image.onload=()=>{
      const sampler=document.createElement('canvas');
      sampler.width=sampler.height=64;
      const ctx=sampler.getContext('2d');
      if(!ctx)return;
      try{
        const side=Math.min(image.width,image.height);
        ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,64,64);
        photo.current=ctx.getImageData(0,0,64,64).data;
      }catch{photo.current=null}
    };
    image.src=artwork;
    return ()=>{image.onload=null};
  },[artwork]);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let width = 0;
    let height = 0;
    let frame = 0;

    const side=64, count=side*side;
    let elapsed=0, time=0, cycle=-1, last=performance.now();
    let offsetX=0,offsetY=0;
    const clamp=(n:number)=>Math.max(0,Math.min(1,n));
    const smooth=(n:number)=>clamp(n)**2*(3-2*clamp(n));
    // Each dot has a permanent position on the disk, a flight path and a destination.
    const dots=Array.from({length:count},(_,i)=>{
      const x=((i%side)+.5)/side*2-1,y=(Math.floor(i/side)+.5)/side*2-1;
      const u=x*Math.sqrt(1-y*y*.5),v=y*Math.sqrt(1-x*x*.5);
      const seed=Math.sin(i*37.77)*9753;
      return {u,v,r:Math.hypot(u,v),delay:(seed-Math.floor(seed))*.65,
        bend:Math.sin(i*4.793)*.21,x:0,y:0,tone:1};
    });
    const levels=new Float32Array(17);
    let bins=new Uint8Array(0),beat=0;
    const designs=['notes','bars','record','headphones','heart','cassette','ribbon','speaker'] as const;
    let shape:typeof designs[number]|'art'='notes';
    let nextShape=0;
    function assign(seq:number){
      const pixels=seq%3===2?photo.current:null;
      shape=pixels?'art':designs[nextShape++%designs.length];
      if(pixels){
        // Stretch the luminance range and sharpen edges before halftoning.
        const grey=new Float32Array(count);
        for(let i=0;i<count;i++){
          const k=4*i;
          grey[i]=(.213*pixels[k]+.715*pixels[k+1]+.072*pixels[k+2])*pixels[k+3]/255;
        }
        const sorted=grey.slice().sort(),low=sorted[60],range=Math.max(32,sorted[count-61]-low);
        dots.forEach((dot,i)=>{
          const x=i%side,y=Math.floor(i/side),c=grey[i];
          const local=((x?grey[i-1]:c)+(x<side-1?grey[i+1]:c)+(grey[i-side]??c)+(grey[i+side]??c))/4;
          dot.x=(x+.5)/side*2-1;dot.y=(y+.5)/side*2-1;
          dot.tone=.025+.975*clamp((c+.85*(c-local)-low)/range);
        });
        return;
      }
      const points:Array<[number,number,number]>=[];

      for(let j=-96;j<=96;j++)for(let i=-144;i<=144;i++){
        const a=i/96,b=j/96,r=Math.hypot(a,b);
        let tone=0;
        if(shape==='notes'){
          const top=-.74-a*.18;
          const note=Math.min(Math.hypot((a+.5)*.8,b-.65),Math.hypot((a-.36)*.8,b-.45));
          const beam=a>=-.37&&a<=.58&&b>top&&b<top+.23;
          const stem=(Math.abs(a+.31)<.063||Math.abs(a-.52)<.063)&&b>top&&b<.48-.23*a;
          if(beam||stem||note<.24)tone=1;
        }else if(shape==='bars'){
          const k=Math.round(a*6);
          if(Math.abs(k)<=8&&Math.abs(a*6-k)<.34&&Math.abs(b)<.89)tone=1-.33*Math.abs(b);
        }else if(shape==='headphones'){
          const cup=Math.hypot((Math.abs(a)-.77)*1.7,b-.34);
          if((b<.12&&r>.78&&r<.93)||cup<.39||(Math.abs(a)>.49&&Math.abs(a)<.6&&b>.02&&b<.69))tone=1;
        }else if(shape==='heart'){
          const x=a*1.14,y=-b*1.35+.17;
          const f=(x*x+y*y-1)**3-x*x*y*y*y;
          if(f<=0)tone=.4+.6*Math.exp(f*8);
        }else if(shape==='cassette'){
          const reel=Math.hypot(Math.abs(a)-.56,b+.08);
          const edge=Math.max(Math.abs(a)/1.23,Math.abs(b)/.77);
          if(edge<1&&(edge>.91||Math.abs(reel-.23)<.048||
             (Math.abs(a)<.24&&Math.abs(b+.08)<.14)||(b>.42&&Math.abs(a)<.61+b*.25)))tone=.88;
        }else if(shape==='ribbon'){
          if(Math.abs(a)<1.43&&Math.abs(b)<.28)tone=1-Math.abs(b)*2;
        }else if(shape==='speaker'){
          const cone=Math.hypot(a,b-.26),tweeter=Math.hypot(a,b+.56);
          const border=Math.max(Math.abs(a)/.67,Math.abs(b)/.95);
          if((border<1&&border>.91)||Math.abs(cone-.48)<.065||cone<.195||Math.abs(tweeter-.16)<.045)tone=1;
        }else if(r<1&&r>.08){
          tone=r<.31?1:.18+.43*Math.cos(r*42)**2+.38*Math.cos(Math.atan2(b,a)+.6)**8;
        }
        if(tone)points.push([a,b,tone]);
      }
      dots.forEach((dot,i)=>{
        const k=Math.floor((i+.5)*points.length/count);
        [dot.x,dot.y,dot.tone]=points[k];
      });
    }
    function resize(){
      width=canvas!.clientWidth;height=canvas!.clientHeight;
      canvas!.width=Math.round(width*dpr);canvas!.height=Math.round(height*dpr);
      context!.setTransform(dpr,0,0,dpr,0,0);
      if(!animate)draw();
    }
    function draw(){
      if(animate)frame=requestAnimationFrame(draw);
      const now=performance.now();
      if(animate&&now-last<1000/48)return;
      const dt=Math.min(.12,(now-last)/1000);
      last=now;elapsed+=dt;time+=dt*(activeRef.current?1.05:.62);
      const seq=Math.floor(elapsed/8),phase=elapsed%8;
      if(seq!==cycle){cycle=seq;assign(seq)}
      const ease=1-Math.exp(-5*dt);
      offsetX+=(pointerRef.current.x*25-offsetX)*ease;
      offsetY+=(pointerRef.current.y*13-offsetY)*ease;
      const cx=width*.53+offsetX,cy=height/2+offsetY;
      const unit=Math.min(height*.427,width*.265),size=unit/side;
      const node=activeRef.current?getAnalyser?.():null;
      if(node){
        if(bins.length!==node.frequencyBinCount)bins=new Uint8Array(node.frequencyBinCount);
        node.getByteFrequencyData(bins);
      }
      let bass=0;
      for(let k=0;k<levels.length;k++){
        let peak=0;
        if(node){
          const low=Math.floor(2*Math.pow(300,k/17)),high=Math.ceil(2*Math.pow(300,(k+1)/17));
          for(let n=low;n<Math.min(high,bins.length);n++)peak=Math.max(peak,bins[n]/255);
        }
        const drift=.5+.24*Math.cos(k*1.72+elapsed*4)+.21*Math.sin(k*.7-elapsed*6);
        const value=node?.context.state==='running'?peak*.85+drift*.15:drift;
        levels[k]+=(value-levels[k])*(1-Math.exp(-dt*(value>levels[k]?28:7)));
        if(k<4)bass+=levels[k]/4;
      }
      beat=bass;
      const angle=elapsed*1.85,cos=Math.cos(angle),sin=Math.sin(angle);
      const ctx=context!;
      ctx.clearRect(0,0,width,height);ctx.fillStyle='#fff';
      if(!size)return;
      for(const dot of dots){
        const {u,v,r,delay}=dot;
        const t=animate?smooth((phase-1.25-delay)/1.65)*smooth((8-phase-delay)/1.65):0;
        const d=Math.max(.4,r);
        const edge=.93+.32*fbm(u/d*.87,v/d*.87,time);
        const sx=u*edge*(1.46+.12*Math.cos(time)),sy=v*edge;
        const a=dot.x,b=dot.y;
        let tx=a,ty=b,lightTarget=dot.tone;
        if(t>0){
          switch(shape){
            case 'record':
              tx=a*cos-b*sin;ty=a*sin+b*cos;
              break;
            case 'bars':
              ty=b*(.13+.92*levels[Math.round(a*6)+8]);
              break;
            case 'notes':
              ty+=.092*Math.sin(elapsed*4+2*a);tx+=.045*Math.sin(elapsed*3+b);
              break;
            case 'headphones':
              tx*=1+(.022*Math.sin(elapsed*6)+beat*.05)*smooth(b+.6);
              ty+=.035*Math.sin(elapsed*3);
              break;
            case 'heart': {
              const pulse=.88+.09*beat+.045*Math.cos(elapsed*7);
              tx*=pulse;ty*=pulse;break;
            }
            case 'cassette': {
              const hub=Math.sign(a)*.56,rx=a-hub,ry=b+.08;
              if(Math.hypot(rx,ry)<.3){
                tx=hub+rx*cos-ry*sin;ty=ry*cos+rx*sin-.08;
                lightTarget*=.66+.34*Math.cos(6*Math.atan2(ry,rx));
              }
              break;
            }
            case 'ribbon':
              ty+=.44*Math.sin(a*4+elapsed*3)+.19*Math.sin(a*7-elapsed*4);
              break;
            case 'speaker':
              if(Math.hypot(a,b-.26)<.56){
                const scale=.87+.23*beat+.04*Math.sin(elapsed*9);
                tx*=scale;ty=.26+(b-.26)*scale;
              }
              break;
            case 'art':
              tx+=.014*Math.sin(elapsed*2+b*3);
              ty+=.012*Math.cos(elapsed*2+a*3);
          }
          // Keep the entire field floating, even at full assembly or in silence.
          tx+=.028*Math.sin(elapsed*2.1);
          ty+=.023*Math.cos(elapsed*1.7);
        }
        const dx=tx-sx,dy=ty-sy;
        const bend=4*t*(1-t)*dot.bend;
        const x=cx+unit*(sx+dx*t-bend*dy),y=cy+unit*(sy+dy*t+bend*dx);
        const light=(1-t)*(.03+.97*smooth((1-r)/.55))+t*lightTarget;
        ctx.globalAlpha=.16+.84*Math.sqrt(light);
        ctx.beginPath();
        ctx.arc(x,y,size*(1.05-.12*t)*Math.sqrt(light),0,Math.PI*2);
        ctx.fill();
      }
    }
    resize();
    const observer=new ResizeObserver(resize);observer.observe(canvas);
    if(animate)draw();
    return ()=>{observer.disconnect();cancelAnimationFrame(frame)};
  },[pointerRef,animate,getAnalyser]);
  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
