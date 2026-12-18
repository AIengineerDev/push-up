import { Capacitor } from '@capacitor/core';
import { Protection } from './protection';

export const languages = {'en-US':'English','ru-RU':'Русский','uk-UA':'Українська'};
export type Language = keyof typeof languages;
export type Voice = {id:string; name:string};
export function language(): Language {
 const saved = localStorage.getItem('coach.language')??localStorage.getItem('app.language');
 return saved==='ru-RU'||saved==='uk-UA' ? saved : 'en-US';
}
export {lines,rep,lost} from './phrases';
import {lines} from './phrases';
import bundled from './voice-pack.json';
const clips:Record<string,Record<string,string>>=bundled;
export const coachGender=()=>localStorage.getItem('coach.gender')==='male'?'male':'female';
export const hasPack=(lang:Language)=>!!clips[coachGender()+':'+lang];
// Migrate old English device overrides once when the new coach recordings arrive.
if(clips['female:en-US']&&!localStorage.getItem('coach.pack.v1')){
 localStorage.removeItem('coach.voice.en-US');
 localStorage.setItem('coach.pack.v1','1');
}
let audio:HTMLAudioElement|undefined;
let sequence=0;
const ios=()=>Capacitor.getPlatform()==='ios';
function browserVoices(lang:Language){
 return (window.speechSynthesis?.getVoices()??[]).filter(v=>v.lang.toLowerCase().split(/[-_]/)[0]===lang.slice(0,2));
}
export async function voices(lang:Language):Promise<Voice[]>{
 if(ios()) return (await Protection.coachVoices({language:lang})).voices;
 return browserVoices(lang).map(v=>({id:v.voiceURI,name:v.name}));
}
export async function play(phrase:string){
 const request=++sequence;
 audio?.pause();
 const lang=language(), voiceId=localStorage.getItem('coach.voice.'+lang)??'';
 const gender=coachGender();
 const pack=!voiceId?clips[gender+':'+lang]:undefined;
 const count=/^\d+$/.test(phrase)?Number(phrase):0;
 // Older packs bundled these rep numbers with coaching lines.
 const recordedCount=count>=8&&count<=10
  ?Object.keys(pack??{}).find(key=>key.startsWith(count+'! '))
  :undefined;
 const encouragement=count>10?Object.keys(pack??{}).filter(key=>lines[lang].rally.includes(key)):[];
 const recordedCue=recordedCount??encouragement[(count-11)%encouragement.length];
 const clip=pack?.[phrase]??(recordedCue?pack?.[recordedCue]:undefined);
 if(clip&&ios()){
  try{return await Protection.coach({phrase,language:lang,voiceId,gender,clip})}
  catch{if(request!==sequence)return}
 }
 if(clip){
  audio??=new Audio();
  audio.src=clip;
  try{await audio.play();return}catch{if(request!==sequence)return}
 }
 if(clip)return;
 if(ios()){
  try{return await Protection.coach({phrase,language:lang,voiceId,gender})}
  catch(error){if(!window.speechSynthesis||document.hidden) throw error}
 }
 if(!window.speechSynthesis){if(phrase)throw Error('Speech is unavailable on this device.');return}
 speechSynthesis.cancel();
 if(!phrase)return;
 const available=browserVoices(lang);
 const voice=available.find(v=>v.voiceURI===voiceId)??available.find(v=>v.lang===lang&&/premium|enhanced|natural/i.test(v.name))??available.find(v=>v.lang===lang)??available[0];
 if(!voice&&speechSynthesis.getVoices().length)throw Error('Install a voice for '+languages[lang]+' in your device settings.');
 const line=new SpeechSynthesisUtterance(phrase);
 line.lang=lang;
 if(voice)line.voice=voice;
 line.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))warn('Unable to play this voice. Check your device speech settings.')};
 speechSynthesis.speak(line);
}
function warn(detail:string){window.dispatchEvent(new CustomEvent('coach-warning',{detail}))}
export function speak(phrase=''){
 void play(phrase).then(info=>{if(info?.volume===0)warn('Turn up media volume to hear the coach.')})
 .catch(e=>{if(phrase)warn(String(e))});
}
