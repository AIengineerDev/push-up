import {t} from '../lib/i18n';
import {useRef,useState} from 'react';
import {ArrowLeft,ArrowRight} from 'lucide-react';
import {exercises} from '../lib/exercises';
import type {Exercise} from '../lib/exercises';
import {ExerciseArt} from './Art';
import {durationLabel} from '../lib/store';
export default function ExercisePicker({onSelect,rate}:{onSelect:(e:Exercise)=>void;rate:number}){
 const track=useRef<HTMLDivElement>(null);const [index,setIndex]=useState(0);
 const move=(i:number)=>{const el=track.current?.children[i] as HTMLElement|undefined;el?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'nearest',inline:'center'})};
 return <section className="exercise-carousel" aria-label={t("Swipe to choose an exercise")}><p>{t("Swipe to choose your movement")}</p><div className="exercise-track" ref={track} onScroll={()=>{const t=track.current;if(t)setIndex(Math.round(t.scrollLeft/(t.firstElementChild?.getBoundingClientRect().width||1)))}}>{exercises.map(e=><button className={`swipe-exercise ${e.color}`} key={e.id} onClick={()=>onSelect(e)} aria-label={t(e.name)}><ExerciseArt id={e.id} animated/><strong>{t(e.name)}</strong><span>{t(e.muscles)}</span><small>{t(e.timedSeconds?`${e.timedSeconds} sec = 1 minute`:`10 reps = ${durationLabel(rate)}`)}</small><b>{t(e.id==='stretch'?'Start timer':e.timedSeconds?'Start camera timer':'Start camera counter')} →</b></button>)}</div><div className="carousel-controls"><button aria-label={t("Previous exercise")} disabled={index===0} onClick={()=>move(index-1)}><ArrowLeft/></button><span aria-live="polite">{t(index+1)} / {t(exercises.length)}</span><button aria-label={t("Next exercise")} disabled={index===exercises.length-1} onClick={()=>move(index+1)}><ArrowRight/></button></div></section>;
}
