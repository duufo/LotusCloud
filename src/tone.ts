export const hz=[32,64,125,250,500,1000,2000,4000,8000,16000];
export function levels(s:{eqBands?:number[];eqBass:number;eqVocal:number;eqTreble:number}) {
  return hz.map((_,i)=>Math.min(12,Math.max(-12,Number(s.eqBands?.[i]??(i<3?s.eqBass:i<7?s.eqVocal:s.eqTreble))||0)));
}
export const speed=(v?:number)=>Math.min(2,Math.max(.5,Number(v)||1));
