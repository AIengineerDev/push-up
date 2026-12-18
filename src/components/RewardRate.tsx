import {t} from '../lib/i18n';
import {durationLabel,repReward,validRatio,type Ratio} from '../lib/store';
import {useId,useState} from 'react';
export default function RewardRate({value,onChange,ratio,saveRatio}:{ratio?:Ratio;saveRatio?:(r:Ratio)=>void;value:number;onChange:(minutes:number)=>void}){
 const id=useId();
 const [reps,setReps]=useState(String(ratio?.reps??10)),[minutes,setMinutes]=useState(String(Math.floor(ratio?.minutes??value))),
 [seconds,setSeconds]=useState(String(Math.round((ratio?.minutes??value)*60)%60));
 const draft={reps:Number(reps),minutes:Number(minutes)+Number(seconds)/60};
 const ok=validRatio(draft)&&[minutes,seconds].every(s=>/^\d+$/.test(s))&&Number(seconds)<60;
 return <section className="reward-rate" aria-label={t("Rep conversion rate")}><h3>{t("Your reps. Your rate.")}</h3><p>{t("Choose how many minutes 10 reps earn.")}</p><div className="rate-presets">{[5,10,15,20].map(n=><button type="button" key={n} aria-pressed={value===n} onClick={()=>{setReps("10");setMinutes(String(n));setSeconds("0");onChange(n)}}>{t(n)}{t(" min")}</button>)}</div><label htmlFor={id}>{t("10 reps = ")}<strong>{Number.isInteger(value)?t(value)+t(" minutes"):t(durationLabel(value))}</strong></label><input id={id} aria-label={t("Minutes earned for 10 reps")} type="range" min="1" max="30" step="1" value={value} onChange={e=>{setReps("10");setMinutes(e.target.value);setSeconds("0");onChange(Number(e.target.value))}}/>{saveRatio&&<section className="custom-rate"><strong>{t(validRatio(ratio)?`Your rule · ${ratio.reps} reps = ${durationLabel(ratio.minutes)}`:'Set a custom ratio')}</strong>
 <div><label>{t("Reps")}<input type="number" inputMode="numeric" min="1" value={reps} onChange={e=>setReps(e.target.value)}/></label>
 <label>{t("Minutes")}<input type="number" inputMode="numeric" min="0" value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>
 <label>{t("Seconds")}<input type="number" inputMode="numeric" min="0" max="59" value={seconds} onChange={e=>setSeconds(e.target.value)}/></label></div>
 <small>{t("Each rep earns 1 second to 3 minutes.")}</small>
 <button type="button" className="button primary full" disabled={!ok} onClick={()=>saveRatio(draft)}>{t("Save ratio")}</button>{ok&&<p aria-live="polite">{t("8 reps")} → {t(durationLabel(repReward(8,10*draft.minutes/draft.reps)))}</p>}</section>}<small>{t("Changes apply to future sets. Timed stretches and holds earn 1 minute. Your bank holds 30 minutes. Spend time to make room for more.")}</small></section>;
}
