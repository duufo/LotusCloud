import type { AppData, Track } from './types';

export type WaveVibe = 'flow' | 'relax' | 'drive' | 'night' | 'focus' | 'melancholy' | 'energy' | 'favorite' | 'underground';
export type WaveLanguage = 'any' | 'ru' | 'foreign';

export interface WaveTags {
  vibe: WaveVibe;
  language: WaveLanguage;
}

export const defaultWaveTags: WaveTags = { vibe: 'flow', language: 'any' };
export const WAVE_VIBES: WaveVibe[] = ['flow', 'relax', 'drive', 'night', 'focus', 'melancholy', 'energy', 'favorite', 'underground'];

const VIBE_QUERY: Record<WaveVibe, string> = {
  flow: '',
  relax: 'chill',
  drive: 'drive',
  night: 'night',
  focus: 'instrumental',
  melancholy: 'sad',
  energy: 'energetic dance', favorite: 'best songs',
  underground: 'underground',
};

/** Свежий seed для «Обновить» и для каждого нового запуска приложения. */
export function newWaveSeed(): number {
  return (Math.floor(Math.random() * 0x7fffffff) ^ Date.now()) >>> 0;
}

function rng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function shuffle<T>(items: T[], seed: number): T[] {
  const copy = [...items];
  const random = rng(seed);
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [copy[index], copy[target]] = [copy[target]!, copy[index]!];
  }
  return copy;
}

const GENRE_HINTS: Array<{ tag: string; pattern: RegExp }> = [
  { tag: 'hip hop', pattern: /\b(hip\s?hop|rap|trap|drill|фрэestyle)\b/i },
  { tag: 'rock', pattern: /\b(rock|alternative|indie|grunge|metal|панк)\b/i },
  { tag: 'electronic', pattern: /\b(electronic|edm|house|techno|dance|synth|электро)\b/i },
  { tag: 'lofi', pattern: /\b(lofi|lo-fi|chill|beats|study)\b/i },
  { tag: 'pop', pattern: /\b(pop|dance pop|синти)\b/i },
  { tag: 'jazz', pattern: /\b(jazz|blues|soul|funk|джаз)\b/i },
  { tag: 'classical', pattern: /\b(classical|piano|instrumental|оркестр)\b/i },
];

export function trackLanguage(track: Track): 'ru' | 'foreign' {
  return /[а-яё]/i.test(`${track.title} ${track.artist}`) ? 'ru' : 'foreign';
}

function matchesLanguage(track: Track, language: WaveLanguage): boolean {
  return language === 'any' || trackLanguage(track) === language;
}

function trackTags(track: Track): string[] {
  const value = `${track.title} ${track.artist}`;
  if (track.genre) return [...new Set(track.genre.toLowerCase().split(/[,;|]+/).map(x=>x.trim()).filter(Boolean))];
  return GENRE_HINTS.filter((hint) => hint.pattern.test(value)).map((hint) => hint.tag);
}

export function artistKey(name:string){
  return name.normalize('NFKC').trim().toLowerCase().split(/\s+(?:feat\.?|ft\.?|&)\s+|,\s+/i)[0].replace(/\s+/g,' ');
}
export function songKey(t:Pick<Track,'title'|'artist'>){
  const title=t.title.toLowerCase().normalize('NFKC')
    .replace(/[\[(](?:feat|ft|(?:\d{4} )?remaster|official|radio edit|explicit|original mix).*?[\])]|[-–—]\s*(?:\d{4} )?remaster.*$/gi,'')
    .replace(/[^\p{L}\p{N}]+/gu,'');
  return artistKey(t.artist)+'|'+title;
}
export function period(hour=new Date().getHours()){
  return hour<6?'Ночь':hour<12?'Утро':hour<18?'День':hour<23?'Вечер':'Ночь';
}
export function learn(data:AppData,track:Track,signal:2|4|-3):AppData{
  const scores={...data.waveScores};
  const add=(key:string)=>{scores[key]=(scores[key]??0)+signal};
  add('artist:'+track.artist);add('track:'+track.id);
  for(const tag of trackTags(track))add('genre:'+tag);
  for(const key of [artistKey(track.artist),...trackTags(track)])add('time:'+period()+':'+key);
  const cooldown={...data.waveCooldown};
  if(signal<0)cooldown[artistKey(track.artist)]=data.stats.totalPlays+5;
  return {...data,waveScores:scores,waveCooldown:cooldown};
}
export function played(last:AppData['waveLast'],track:Track,now=Date.now()){
  const fresh=Object.entries(last??{}).filter(([,at])=>now-at<14*86400000);
  return {...Object.fromEntries(fresh),[songKey(track)]:now};
}

const themes:[string,RegExp][]=[
  ['Хип-хоп',/hip.?hop|rap|trap|drill|рэп|хип.хоп/i],
  ['Гитары',/rock|punk|metal|grunge|indie|alternative|рок|панк/i],
  ['Электроника',/electro|house|edm|dance|techno|phonk|synth|электро/i],
  ['Тихая волна',/ambient|lo.?fi|chill|acoustic|piano|classical|инструмент/i],
  ['Соул и джаз',/jazz|blues|soul|funk|r&b|джаз/i],
  ['Поп',/pop|поп/i],
];
function theme(t:Track){
  const tags=trackTags(t).join(' ');
  return themes.find(([,re])=>re.test(tags))?.[0] || tags || '';
}
function archive(data:AppData){
  const map=new Map([...data.tracks,...(data.recentTracks??[])].map(t=>[t.id,t]));
  for(const [id,m] of Object.entries(data.stats.trackMeta??{})){
    if(!map.has(id)&&data.stats.trackPlays[id])map.set(id,{...m,id,source:'soundcloud',duration:0,addedAt:0});
  }
  return map;
}
export function tasteClusters(data:AppData){
  const tracks=[...archive(data).values()].filter(t=>!data.settings?.hiddenWave?.[songKey(t)]);
  const known=new Map<string,string>();
  for(const t of tracks)if(theme(t))known.set(artistKey(t.artist),theme(t));
  const base=(t:Track)=>theme(t)||known.get(artistKey(t.artist))||'artist:'+artistKey(t.artist);
  const likes=new Set(data.likedIds);
  const groups=new Map<string,Track[]>();
  for(const t of tracks){
    const id=base(t);
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id)!.push(t);
  }
  // Split a broad genre into artist circles only when there are too few themes.
  const split=new Map<string,string>();
  while(groups.size<3){
    const group=[...groups].filter(([,ts])=>new Set(ts.map(t=>artistKey(t.artist))).size>1).sort((a,b)=>b[1].length-a[1].length)[0];
    if(!group)break;
    const [key,ts]=group,artist=artistKey(ts[0].artist),id=key+'|'+artist;
    split.set(id,id);
    groups.set(id,ts.filter(t=>artistKey(t.artist)===artist));
    groups.set(key,ts.filter(t=>artistKey(t.artist)!==artist));
  }
  const score=(t:Track)=>1+(likes.has(t.id)?5:0)+Math.log2(1+(data.stats.trackPlays[t.id]??0));
  const ranked=[...groups].map(([id,items])=>({id,items,weight:items.reduce((sum,t)=>sum+score(t),0)})).sort((a,b)=>b.weight-a.weight);
  const primary=new Set(ranked.slice(0,ranked.length>5?4:5).map(g=>g.id));
  const rest=ranked.filter(g=>!primary.has(g.id));
  const display=ranked.filter(g=>primary.has(g.id));
  if(rest.length)display.push({id:'other',items:rest.flatMap(g=>g.items),weight:rest.reduce((n,g)=>n+g.weight,0)});
  const total=display.reduce((n,g)=>n+g.weight,0)||1;
  let cumulative=0;
  const shades=display.map(({id,items,weight})=>{
    const start=Math.round(100*cumulative/total);
    cumulative+=weight;
    const label=id==='other'?'Другие направления':id.startsWith('artist:')||id.includes('|')?'Вокруг '+items[0].artist:id;
    return {id,label,items,percent:Math.round(100*cumulative/total)-start};
  });
  function classify(t:Track){
    const linked=t.relatedTo&&!theme(t)?artistKey(t.relatedTo):artistKey(t.artist);
    const key=theme(t)||known.get(artistKey(t.artist))||known.get(linked)||'artist:'+linked;
    const id=split.get(key+'|'+linked)??key;
    return primary.has(id)?id:rest.length&&groups.has(id)?'other':id;
  }
  return {shades,classify};
}
export interface TasteProfile {
  artists: Array<{ name: string; weight: number }>;
  tags: Array<{ name: string; weight: number }>;
  seeds: Track[];
  scores: Map<string,number>;
}

// Лайки и плейлисты вычисляются из текущей библиотеки, чтобы отмена не оставляла лишних весов.
export function tasteProfile(data: AppData, boosts: Record<string, number> = {}): TasteProfile {
  const weights = new Map<string, number>();
  const tagWeights = new Map<string, number>();
  const seedMap = new Map<string, Track>();

  const entries=archive(data);
  const resolve=(id:string)=>entries.get(id);
  const labels=new Map<string,string>();
  const bump = (artist: string, amount: number) => {
    const key = artistKey(artist);
    if(!labels.has(key))labels.set(key,artist.trim());
    if (!key || !Number.isFinite(amount) || amount === 0) return;
    weights.set(key, (weights.get(key) ?? 0) + amount);
  };
  const bumpTags = (track: Track, amount: number) => {
    for (const tag of trackTags(track)) tagWeights.set(tag, (tagWeights.get(tag) ?? 0) + amount);
  };
  const addSeed = (track: Track) => {
    if (!seedMap.has(track.id)) seedMap.set(track.id, track);
  };

  for (const id of data.likedIds ?? []) {
    const track = resolve(id);
    if (!track) continue;
    bump(track.artist, 5);
    bumpTags(track, 3);
    addSeed(track);
  }

  for(const list of data.playlists??[])for(const id of new Set(list.trackIds)){
    const track=resolve(id);
    if(track)bump(track.artist,4);
  }
  for(const t of Object.values(data.settings?.hiddenWave??{}))bump(t.artist,-10);
  for (const [key,score] of Object.entries(data.waveScores ?? {})) {
    if (key.startsWith('artist:')) bump(key.slice(7), score);
    if (key.startsWith('genre:')) tagWeights.set(key.slice(6), (tagWeights.get(key.slice(6)) ?? 0) + score);
  }
  for (const track of data.recentTracks ?? []) {
    if (!weights.has(artistKey(track.artist))) bump(track.artist,.2);
    addSeed(track);
  }
  if (!weights.size) for (const track of data.tracks) bump(track.artist,.05);
  // Отрицательные значения («Реже» / «Нет») уменьшают вес артиста,
  // а не отбрасываются: итог фильтруется по weight > 0 ниже.
  for (const [artist, boost] of Object.entries(boosts ?? {})) {
    if (Number.isFinite(boost) && boost !== 0) bump(artist, boost);
  }

  const artists = [...weights.entries()]
    .filter(([, weight]) => weight > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([name, weight]) => ({ name:labels.get(name)??name, weight }));
  const tags = [...tagWeights.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, weight]) => ({ name, weight }));
  const seeds = [...seedMap.values()].slice(0, 12);
  return { artists, tags, seeds, scores:weights };
}

function dedupeTracks(tracks: Track[]): Track[] {
  const seen = new Set<string>();
  const ids=new Set<string>();
  return tracks.filter((track) => {
    const key = songKey(track);
    if (seen.has(key)||ids.has(track.id)) return false;
    ids.add(track.id);
    seen.add(key);
    return true;
  });
}

/** 70% потока — новые треки похожих исполнителей (Last.fm / Deezer / поисковые миксы). */
export async function externalPool(data: AppData, tags: WaveTags, exclude: Set<string>, boosts: Record<string, number>, seed: number): Promise<Track[]> {
  const profile = tasteProfile(data, boosts);
  const names = profile.artists.slice(0, 4).map((artist) => artist.name);
  if (!names.length) return [];

  const suffix = VIBE_QUERY[tags.vibe];
  const collected: Track[] = [];

  // Публичный API похожих артистов (Deezer, при необходимости Last.fm) живёт в main-процессе.
  try {
    const similar = await window.api.getSimilarArtists(names);
    collected.push(...(similar.tracks ?? []));
    if (collected.length<12 && similar.artists?.length) {
      const rotated = shuffle(similar.artists, seed).slice(0, 5);
      const queries = rotated.map((name) => `${name} ${suffix}`.trim());
      const responses = await Promise.allSettled(queries.map((query) => window.api.search(query, globalThis.window?.lotusNative?'soundcloud':'all')));
      for (const response of responses) {
        if (response.status === 'fulfilled') collected.push(...response.value.results);
      }
    }
  } catch {
    // сеть/API недоступны — ниже остаётся запасной путь через поиск
  }

  if (!collected.length) {
    const queries = [
      ...names.slice(0, 3).map((name) => `radio ${name} ${suffix}`.trim()),
      ...profile.tags.slice(0, 2).map((tag) => `${tag.name} mix ${suffix}`.trim()),
    ];
    const responses = await Promise.allSettled(queries.map((query) => window.api.search(query, globalThis.window?.lotusNative?'soundcloud':'all')));
    for (const response of responses) {
      if (response.status === 'fulfilled') collected.push(...response.value.results);
    }
  }

  const seen = new Set<string>();
  return shuffle(dedupeTracks(collected), seed + 17).filter((track) => {
    if (exclude.has(track.id) || seen.has(track.id) || !matchesLanguage(track, tags.language)) return false;
    seen.add(track.id);
    return true;
  });
}

/** 20% — непрослушанные треки любимых артистов, 10% — лайки и плейлисты. */
export function knownPool(data: AppData, tags: WaveTags, exclude: Set<string>, boosts: Record<string, number>, seed: number): { unheard: Track[]; personal: Track[] } {
  const profile = tasteProfile(data, boosts);
  const names = new Set(profile.artists.map((artist) => artist.name));
  const recent = new Set(data.recentIds ?? []);
  const liked = new Set(data.likedIds ?? []);

  const tracks = dedupeTracks(data.tracks ?? []);
  const librarySeen = new Set<string>();
  const byFavorite = tracks.filter((track) => {
    librarySeen.add(track.id);
    return names.has(track.artist) && !liked.has(track.id) && !recent.has(track.id) && !exclude.has(track.id) && matchesLanguage(track, tags.language);
  });

  const personalIds = [...liked, ...(data.playlists ?? []).flatMap((playlist) => playlist.trackIds)];
  const personal = dedupeTracks(personalIds.map((id) => tracks.find((track) => track.id === id)).filter((track): track is Track => Boolean(track)))
    .filter((track) => !exclude.has(track.id) && matchesLanguage(track, tags.language));

  return {
    unheard: shuffle(byFavorite, seed + 101),
    personal: shuffle(personal, seed + 202),
  };
}

/** Чередует артистов по кругу, чтобы лента не залипала на одном исполнителе. */
function interleaveByArtist(tracks: Track[]): Track[] {
  const groups = new Map<string, Track[]>();
  for (const track of tracks) {
    const key = artistKey(track.artist);
    const list = groups.get(key) ?? [];
    if (!list.some((item) => item.id === track.id)) list.push(track);
    groups.set(key, list);
  }
  const lists = [...groups.values()];
  const result: Track[] = [];
  for (let round = 0; round < 8; round += 1) {
    for (const list of lists) {
      const track = list[round];
      if (track) result.push(track);
    }
  }
  return result;
}

/** Уже есть в медиатеке: тот же трек того же артиста. */
function isKnownRelease(track: Track, library: Track[]): boolean {
  const title = track.title.trim().toLowerCase();
  const artist = artistKey(track.artist);
  return library.some((item) => item.title.trim().toLowerCase() === title && artistKey(item.artist) === artist);
}

/** Запрет на два одинаковых артиста подряд. */
function avoidConsecutiveArtists(tracks: Track[]): Track[] {
  const result = [...tracks];
  for (let index = 1; index < result.length; index += 1) {
    const current = artistKey(result[index]!.artist);
    const previous = artistKey(result[index - 1]!.artist);
    if (!current || current !== previous) continue;
    const swap = result.findIndex((track, position) => position > index && artistKey(track.artist) !== current);
    if (swap < 0) break;
    [result[index], result[swap]] = [result[swap]!, result[index]!];
  }
  return result;
}

export interface Direction { focus?:Track; avoid?:Track }
export function instantWave(data:AppData,tags:WaveTags,history:Track[],direction:Direction){
  const pool=recentPool;
  return rankWave(data,tags,history.slice(-120).map(t=>t.id),data.settings.tasteBoosts,newWaveSeed(),history,pool,direction);
}
let recentPool: Track[]=[];
const poolCache=new Map<string,{until:number;promise:Promise<Track[]>}>();
function candidates(data:AppData,tags:WaveTags,boosts:Record<string,number>,seed:number){
  const key=JSON.stringify([tags,tasteProfile(data,boosts).artists.slice(0,4).map(a=>a.name)]);
  const cached=poolCache.get(key);
  if(cached&&cached.until>Date.now())return cached.promise;
  if(poolCache.size>=8)poolCache.delete(poolCache.keys().next().value!);
  const promise=externalPool(data,tags,new Set(),boosts,seed);
  poolCache.set(key,{promise,until:Date.now()+180000});
  void promise.then(list=>{
    const item=poolCache.get(key);
    if(!list.length&&item?.promise===promise)item.until=Date.now()+30000;
  },()=>poolCache.delete(key));
  return promise;
}
export function rankWave(data:AppData,tags:WaveTags,excludeIds:string[],boosts:Record<string,number>,seed:number,history:Track[],external:Track[],direction:Direction={},limit=3){
  const profile=tasteProfile(data,boosts);
  const weights=profile.scores;
  const genres=new Map(profile.tags.map(g=>[g.name,g.weight]));
  const liked=new Set(data.likedIds);
  const likeOrder=new Map(data.likedIds.map((id,i)=>[id,i]));
  const library=archive(data);
  const seen=new Set(history.slice(-120).map(songKey)), ids=new Set(excludeIds);
  const familiar=new Set([...library.values()].filter(t=>data.stats.trackPlays[t.id]||liked.has(t.id)||data.recentIds.includes(t.id)).map(songKey));
  const before=(data.recentTracks??[]).filter(t=>!seen.has(songKey(t))).slice(0,5).reverse();
  const last=[...before,...history].slice(-5);
  const {classify}=tasteClusters(data);
  const focus=direction.focus&&classify(direction.focus),avoid=direction.avoid&&classify(direction.avoid);
  const remote=new Set(external.map(songKey));
  const random=rng(seed),now=Date.now(),time='time:'+period()+':';
  const levels=data.settings?.shadeLevels??{};
  const hidden=data.settings?.hiddenWave??{};
  const banned=new Set(Object.entries(boosts).filter(([,v])=>v<=-8).map(([a])=>artistKey(a)));
  const target=['drive','energy'].includes(tags.vibe)?2:['night','relax','melancholy'].includes(tags.vibe)?0:1;
  const playable=[...data.tracks,...external].filter(t=>!globalThis.window?.lotusNative||t.source==='soundcloud'||t.source==='local'||data.downloadedIds?.includes(t.id));
  const pool=dedupeTracks(playable).flatMap(track=>{
    const key=songKey(track),artist=artistKey(track.artist),shade=classify(track);
    const level=levels[shade]??1;
    if(!level||hidden[key]||ids.has(track.id)||seen.has(key)||banned.has(artist)||!matchesLanguage(track,tags.language)
      ||/remix|ремикс|sped[ -]?up|slowed|nightcore|bootleg|mashup/i.test(track.title)
      ||(data.waveCooldown?.[artist]??0)>data.stats.totalPlays)return [];
    const words=[track.genre,track.title,track.album].join(' ');
    const energy=/metal|hardcore|energy|drum.?bass|drive|dance|techno/i.test(words)?2:/relax|chill|ambient|piano|sleep|lofi|sad|acoustic/i.test(words)?0:1;
    const age=(now-(data.waveLast?.[key]??0))/86400000;
    const affinity=weights.get(artist)??0;
    const genre=trackTags(track).reduce((n,k)=>n+(genres.get(k)??0),0);
    const context=[artist,...trackTags(track)].reduce((n,k)=>n+(data.waveScores?.[time+k]??0),0);
    const bucket=liked.has(track.id)?'anchor':familiar.has(key)||data.stats.trackPlays[track.id]?'archive':
      affinity>=2?'catalog':remote.has(key)?'similar':'local';
    const score=Math.min(10,affinity)+(tags.vibe==='favorite'&&liked.has(track.id)?10:0)+Math.min(8,genre)+Math.min(6,context)
      +Math.log2(level)*8+(shade===focus?35:0)-(shade===avoid?60:0)
      -Math.abs(energy-target)*4 + random()*4
      +(bucket==='anchor'? 4*(1-(likeOrder.get(track.id)??0)/liked.size):0)
      -(age<7?60:age<14?25:0);
    return [{track,artist,bucket,score,shade,age}];
  }).sort((a,b)=>b.score-a.score);
  const result:Track[]=[];
  while(result.length<limit){
    const pos=(history.length+result.length)%10;
    const want=pos===6?'anchor':pos===2||pos===8?'catalog':'similar';
    const allowed=pool.filter(x=>!last.slice(-5).some(t=>artistKey(t.artist)===x.artist));
    if(!allowed.length)break;
    const preferred=allowed.filter(x=>x.shade!==avoid&&(!focus||x.shade===focus));
    const valid=preferred.length?preferred:allowed;
    const fresh=valid.filter(x=>x.age>=14);
    const picks=fresh.length?fresh:valid;
    const chosen=picks.find(x=>x.bucket===want)??picks.find(x=>['similar','catalog','local'].includes(x.bucket))??picks[0];
    result.push(chosen.track); last.push(chosen.track);
    pool.splice(pool.indexOf(chosen),1);
  }
  return result;
}

export async function buildWave(data:AppData,tags:WaveTags,excludeIds:string[],boosts:Record<string,number>={},seed=newWaveSeed(),history:Track[]=[],direction:Direction={},limit=3){
  const effective={...boosts};
  if(direction.avoid){
    const {classify}=tasteClusters(data);
    const shade=classify(direction.avoid);
    for(const t of archive(data).values())if(classify(t)===shade)effective[t.artist]=-10000;
  }
  if(direction.focus)effective[direction.focus.artist]=(effective[direction.focus.artist]??0)+25;
  let external=await candidates(data,tags,effective,seed);
  // Explore another neighbourhood when the first pool has run out.
  if(history.length>=5 && !external.some(t=>!excludeIds.includes(t.id))){
    const next={...effective};
    for(const t of history.slice(-4))next[t.artist]=(next[t.artist]??0)+16;
    external=await candidates(data,tags,next,seed);
  }
  recentPool=external;
  return rankWave(data,tags,excludeIds,boosts,seed,history,external,direction,limit);
}

/** Подборки «Для вас» и «Свежие релизы» на главной — та же логика 70/20. */
export async function discoverShelves(
  data: AppData,
  tags: WaveTags,
  seed: number = newWaveSeed(),
): Promise<{ similar: Track[]; releases: Track[] }> {
  const profile = tasteProfile(data, data.settings?.tasteBoosts ?? {});
  if (!profile.artists.length) return { similar: [], releases: [] };

  const exclude = new Set(data.recentIds ?? []);
  const known = knownPool(data, tags, exclude, data.settings?.tasteBoosts ?? {}, seed);
  const external = (await candidates(data,tags,data.settings?.tasteBoosts??{},seed)).filter(t=>!exclude.has(t.id));

  const similar = avoidConsecutiveArtists(external.slice(0, 8));

  // Настоящие свежие релизы всех топовых артистов (iTunes), а не старые треки из медиатеки.
  let releases: Track[] = [];
  try {
    releases = await window.api.getFreshReleases(profile.artists.slice(0, 6).map((artist) => artist.name));
  } catch {
    /* нет сети — ниже показываем честный запасной вариант */
  }
  // Убираем то, что уже есть в медиатеке, чтобы блок не выглядел дублем.
  const fresh = releases.filter((track) => !isKnownRelease(track, data.tracks));
  if (fresh.length >= 4) releases = fresh;
  if (!releases.length) releases = known.unheard;
  return { similar, releases: interleaveByArtist(releases).slice(0, 10) };
}
