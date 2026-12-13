/** Local calendar key, including days that cross a DST boundary. */
export function dayKey(date = new Date()): string {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}

export function currentStreak(stats: {lastListenDate:string; streakDays:number}, today=new Date()) {
  const yesterday=new Date(today);
  yesterday.setDate(today.getDate()-1);
  return [dayKey(today),dayKey(yesterday)].includes(stats.lastListenDate) ? stats.streakDays : 0;
}

export function addListening<T extends {secondsListened:number; artistSeconds:Record<string,number>}>(stats:T, elapsed:Map<string,number>):T {
  const next={...stats,artistSeconds:{...stats.artistSeconds}};
  for (const [artist,time] of elapsed) {
    const seconds=Math.floor(time);
    if(seconds<1) continue;
    next.secondsListened+=seconds;
    const previous=next.artistSeconds[artist];
    next.artistSeconds[artist]=(typeof previous==='number'?previous:0)+seconds;
  }
  return next;
}
