import {t} from '../lib/i18n';
import {useEffect,useState} from 'react';
import {coachGender,hasPack,language,languages,lines,play,voices,type Language,type Voice} from '../lib/coach';

export function CoachSettings(){
 const [gender,setGender]=useState(coachGender);
 const [lang,setLang]=useState(language);
 const [options,setOptions]=useState<Voice[]>([]);
 const [selected,select]=useState(()=>localStorage.getItem('coach.voice.'+lang)??'');
 const [note,setNote]=useState('');
 useEffect(()=>{
  let active=true;
  const load=()=>void voices(lang).then(list=>{if(active)setOptions(list)}).catch(()=>{if(active)setOptions([])});
  const warning=(event:Event)=>setNote((event as CustomEvent<string>).detail);
  load();
  window.speechSynthesis?.addEventListener('voiceschanged',load);
  window.addEventListener('coach-warning',warning);
  return()=>{active=false;window.speechSynthesis?.removeEventListener('voiceschanged',load);window.removeEventListener('coach-warning',warning)};
 },[lang]);
 async function preview(){
  try{
   const info=await play('3! '+lines[lang].orders[0]+' '+lines[lang].jokes[0]);
   setNote(info?.volume===0?'Turn up media volume.':info?[info.voice,info.route,Math.round(info.volume*100)+'% media volume'].filter(Boolean).join(' · '):'');
  }catch(e){setNote(String(e))}
 }
 return <>
  <label className="field">{t("Coach language")}<select value={lang} onChange={e=>{
   const next=e.target.value as Language;
   localStorage.setItem('coach.language',next);setLang(next);setOptions([]);setNote('');
   select(localStorage.getItem('coach.voice.'+next)??'');void play('').catch(()=>{});
  }}>{Object.entries(languages).map(([id,name])=><option key={id} value={id}>{t(name)}</option>)}</select></label>
  <div className="rate-presets" role="group" aria-label={t("Coach")}>
   {(['female','male'] as const).map(g=><button key={g} type="button" aria-pressed={gender===g&&!selected} onClick={()=>{
    void play('').catch(()=>{});
    localStorage.setItem('coach.gender',g);
    localStorage.removeItem('coach.voice.'+lang);
    select('');setGender(g);setNote('');
   }}>{t(g==='male'?'Male':'Female')}</button>)}
  </div>
  <small>{lang==='en-US'?'ElevenLabs':selected?t('Device voice override'):hasPack(lang)?'ElevenLabs':t('Using available device voices')}</small>
  {lang!=='en-US'&&<label className="field">{t("Coach voice")}<select value={options.some(v=>v.id===selected)?selected:''} onChange={e=>{
   localStorage.setItem('coach.voice.'+lang,e.target.value);select(e.target.value);setNote('');void play('').catch(()=>{});
  }}><option value="">{t("Automatic")}</option>{options.map(v=><option key={v.id} value={v.id}>{t(v.name)}</option>)}</select></label>}
  <button className="button outline full" onClick={preview}>{t("Test coach voice")}</button>
  <p role="status">{t(note)}</p>
 </>;
}
