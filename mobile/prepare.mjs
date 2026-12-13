import fs from 'node:fs';
const read=file=>fs.readFileSync('../electron/services/'+file+'.ts','utf8').replaceAll('\r','');
fs.mkdirSync('generated',{recursive:true});
const save=(name,code)=>fs.writeFileSync('generated/'+name+'.ts',code);
for(const name of ['yandex','similar','releases','lyrics']){
  const code=read(name).replace("import { musicFetch as fetch } from './network.js';","").replace('../types.js','../../src/types').replace("import { logger } from './logger.js';","import { logger, nativeFetch as fetch } from '../http';");
  if(/node:|process\.|Buffer\./.test(code)) throw Error('Node dependency in '+name);
  save(name,code);
}
const utils=read('utils');
save('utils',"import {nativeFetch as fetch} from '../http';\nexport const USER_AGENT=navigator.userAgent;\n"+utils.slice(utils.indexOf('export function trackId')));
const store=read('store');
save('defaults',"import type { AppData,Settings,Profile } from '../../src/types';\n"+store.slice(store.indexOf('export const defaultSettings'),store.indexOf('interface LegacyAccount')).replace('const defaultData:', 'export const defaultData:').replace("role: 'user'","role: 'developer'").replace("colorPreset: 'lime'","phonePalette: 'Нейтральная', phoneSwipe:true, phoneKeepPlaying:true, colorPreset: 'neutral'").replace("accentColor: '#D4FF33'","accentColor: '#ffffff'"));