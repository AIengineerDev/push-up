import {useSyncExternalStore} from 'react';
import messages from './messages.json';
import {languages,speak,type Language} from './coach';
import {Protection} from './protection';
import {Capacitor} from '@capacitor/core';
const table:Record<string,string[]>=messages;
const saved=localStorage.getItem('app.language');
let current:Language=saved==='ru-RU'||saved==='uk-UA'?saved:'en-US';
document.documentElement.lang=current;
function subscribe(fn:()=>void){
 window.addEventListener('app-language',fn);
 return ()=>window.removeEventListener('app-language',fn);
}
export const useLocale=()=>useSyncExternalStore(subscribe,()=>current);
function syncNative(){
 if(Capacitor.getPlatform()==='ios')void Protection.setLanguage({language:current}).catch(()=>{});
}
syncNative();
export function LocalePicker(){
 const locale=useLocale();
 return <select className="locale-picker" aria-label={t('App language')} value={locale} onChange={event=>{
  current=event.target.value as Language;
  localStorage.setItem('app.language',current);
  localStorage.setItem('coach.language',current);
  document.documentElement.lang=current;
  speak();
  syncNative();
  window.dispatchEvent(new Event('app-language'));
 }}>
 {Object.keys(languages).map(key=><option key={key} value={key}>{key==='uk-UA'?'УКР':key==='ru-RU'?'РУС':'EN'}</option>)}
 </select>
}
// Match the longest label first when composing text with live numbers.
const fragments=Object.keys(table).sort((a,b)=>b.length-a.length)
 .map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
const pattern=new RegExp('(?<![a-zA-Z])('+fragments.join('|')+')(?![a-zA-Z])','g');
export function t<T>(value:T):T{
 if(current==='en-US'||typeof value!=='string'||value.includes('@'))return value;
 const i=current==='ru-RU'?0:1;
 const key=value.trim();
 if(Object.hasOwn(table,key))return value.replace(key,table[key][i]) as T;
 return value.replace(pattern,k=>table[k][i]) as T;
}
