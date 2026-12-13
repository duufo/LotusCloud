import type {InputHTMLAttributes} from 'react';

export function Rail({min=0,max=100,value,style,...rest}:InputHTMLAttributes<HTMLInputElement>){
  const percent=100*(Number(value)-Number(min))/(Number(max)-Number(min));
  return <input {...rest} type="range" min={min} max={max} value={value}
    style={{...style,backgroundSize:Math.min(100,Math.max(0,percent))+'% 100%'}}/>;
}
