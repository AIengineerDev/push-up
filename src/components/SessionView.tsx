import {t} from '../lib/i18n';
import {acquirePose,releasePose,abandonLoading} from '../lib/pose';
import {useTrainingVideo} from './TrainingVideo';
import {language,lines,rep,speak,lost,reframe,align} from '../lib/coach';
import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Camera,Check,ShieldCheck,Volume2,VolumeX,MoveRight,RefreshCcw} from 'lucide-react';
import type {Exercise} from '../lib/exercises';
import {durationLabel,repReward} from '../lib/store';
import {RepCounter,HoldTimer} from '../lib/tracking';
import {ExerciseArt} from './Art';
import type {PoseLandmarker} from '@mediapipe/tasks-vision';
export default function SessionView({notify,autoStart=false,exercise,onClose,onFinish,sound,rate=10}:{notify:(s:string)=>void;autoStart?:boolean;rate?:number;exercise:Exercise;onClose:()=>void;onFinish:(reps:number,mode:'camera'|'timer'|'guided',durationSeconds?:number,saveOnly?:boolean)=>void;sound:boolean}){
 const [stage,setStage]=useState<'setup'|'loading'|'active'|'error'>('setup');
 const [audioHint,setAudioHint]=useState('');
 useEffect(()=>{
  const warn=(event:Event)=>setAudioHint((event as CustomEvent<string>).detail);
  window.addEventListener('coach-warning',warn);
  return()=>window.removeEventListener('coach-warning',warn);
 },[]);
 const [paused,setPaused]=useState(false);
 const [error,setError]=useState('');const [count,setCount]=useState(0);const [cue,setCue]=useState('Find a comfortable position');const [valid,setValid]=useState(false);const [elapsed,setElapsed]=useState(0);const [muted,setMuted]=useState(!sound);const [countdown,setCountdown]=useState(3);
 const video=useRef<HTMLVideoElement>(null),canvas=useRef<HTMLCanvasElement>(null),stream=useRef<MediaStream|null>(null),model=useRef<PoseLandmarker|null>(null),raf=useRef(0),disposed=useRef(false),counter=useRef(new RepCounter(exercise.id));
 const quip=useRef(Math.floor(Math.random()*5));
 const lang=language(),words=lines[lang],rally=words.rally[quip.current],joke=words.jokes[quip.current];
 const training=useTrainingVideo(exercise.id,notify,count>0||elapsed>0);
 const plank=exercise.id==='plank';
 const hold=useRef(new HoldTimer()),resting=useRef(false);
 const submitted=useRef(false);
 const [manual,setManual]=useState<string|null>(null);
 const timed=!!exercise.timedSeconds,duration=exercise.timedSeconds??0;
 useEffect(()=>{
  const hush=()=>{if(document.hidden)speak()};
  document.addEventListener('visibilitychange',hush);
  return()=>{document.removeEventListener('visibilitychange',hush);speak()};
 },[]);
 const generation=useRef(0);
 const timeout=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 function stop(broken=false){
  training.finish(true);
  clearTimeout(timeout.current);generation.current++;
  cancelAnimationFrame(raf.current);
  const camera=stream.current;stream.current=null;
  camera?.getTracks().forEach(t=>{t.onended=null;t.stop()});
  if(video.current)video.current.srcObject=null;
  if(canvas.current){canvas.current.width=0;canvas.current.height=0}
  if(model.current){releasePose(model.current,broken);model.current=null}
 }
 function interrupted(){
  stop();counter.current.reset();hold.current.reset();
  setError('Camera paused when you left the app. Your completed reps are still here. Finish this set or choose another movement.');
  setStage('error');
 }
 useEffect(()=>{
  disposed.current=false;
  const pause=()=>{if(document.hidden&&stream.current)interrupted()};
  document.addEventListener('visibilitychange',pause);
  return()=>{disposed.current=true;document.removeEventListener('visibilitychange',pause);stop()};
 },[]);
 useEffect(()=>{if(stage!=='active'||paused||!countdown)return;const id=setInterval(()=>{if(document.hidden)return;setCountdown(c=>Math.max(0,c-1));},1000);return()=>clearInterval(id);},[stage,paused,countdown]);
 useEffect(()=>{
  if(!autoStart)return;
  const timer=setTimeout(()=>{if(!document.hidden)void start()},0);
  return()=>clearTimeout(timer);
 },[]);
 async function start(){
  hold.current.reset();resting.current=false;setPaused(false);setValid(false);
  stop();const token=generation.current;counter.current.reset();setStage('loading');setError('');setCountdown(3);
  timeout.current=setTimeout(()=>{
   if(token!==generation.current)return;
   abandonLoading();stop(true);setError('Camera stopped. Try again.');setStage('error');
  },20000);
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera access needs a secure connection. Open the native app or use localhost/HTTPS.');
   const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:720}},audio:false});
   if(disposed.current||document.hidden||token!==generation.current){if(!disposed.current&&token===generation.current)setStage("setup");acquired.getTracks().forEach(t=>t.stop());return;}
   stream.current=acquired;acquired.getVideoTracks().forEach(track=>{track.onended=interrupted});
   if(video.current){video.current.srcObject=acquired;await video.current.play();}
   if(token!==generation.current)return;
   const detector=await acquirePose();
   if(token!==generation.current){releasePose(detector);return}
   clearTimeout(timeout.current);model.current=detector;
   const readyAt=performance.now()+3000;let last=-1,lastFrame=0;
   setStage('active');
   const frame=(now:number)=>{
    if(disposed.current||generation.current!==token)return;
    try{const v=video.current;
     if(v&&!resting.current&&now-Math.max(lastFrame,readyAt)>8000){interrupted();return}
     if(resting.current)lastFrame=now;
     if(!resting.current&&v&&v.readyState>=2&&v.currentTime!==last&&now-lastFrame>45&&!document.hidden){
      last=v.currentTime;lastFrame=now;
      const result=detector.detectForVideo(v,now),ctx=canvas.current?.getContext('2d');
      if(canvas.current&&ctx){if(canvas.current.width!==v.videoWidth||canvas.current.height!==v.videoHeight){canvas.current.width=v.videoWidth;canvas.current.height=v.videoHeight;}ctx.clearRect(0,0,v.videoWidth,v.videoHeight);if(result.landmarks.length===1){const p=result.landmarks[0];ctx.lineWidth=4;ctx.strokeStyle='#dcff6d';[[11,12],[11,23],[12,24],[23,24],[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[24,26],[26,28]].forEach(([a,b])=>{if((p[a].visibility??0)>.65&&(p[b].visibility??0)>.65){ctx.beginPath();ctx.moveTo(p[a].x*v.videoWidth,p[a].y*v.videoHeight);ctx.lineTo(p[b].x*v.videoWidth,p[b].y*v.videoHeight);ctx.stroke();}});}}
      if(now>=readyAt&&!resting.current){
       training.frame(v);
       if(timed){
        const points=result.landmarks.length===1?result.landmarks[0].map(p=>({...p,x:p.x*v.videoWidth/v.videoHeight,z:p.z*v.videoWidth/v.videoHeight})):[];
        const progress=hold.current.update(exercise.id,points,now);
        setElapsed(progress.seconds);setValid(progress.valid);
        setCue(result.landmarks.length>1?'One person at a time, please':progress.cue);
        if(progress.seconds>=duration){training.finish();stop();return}
       }else 
       if(result.landmarks.length!==1){setValid(false);setCue(result.landmarks.length>1?'One person at a time, please':'Step into view — take your time');if(result.landmarks.length>1)counter.current.reset();else counter.current.update([],now);}
       else{const points=result.landmarks[0].map(p=>({...p,x:p.x*v.videoWidth/v.videoHeight,z:p.z*v.videoWidth/v.videoHeight}));const update=counter.current.update(points,now);setValid(update.valid);setCue(update.cue);setCount(update.count);
       }
      }
     }
     if(document.hidden)counter.current.reset();
     raf.current=requestAnimationFrame(frame);
    }catch(e){if(token!==generation.current)return;stop(true);setError(e instanceof Error?e.message:'Tracking stopped. Your completed reps are safe.');setStage('error');}
   };raf.current=requestAnimationFrame(frame);
  }catch(e){if(token!==generation.current)return;stop(true);setError(e instanceof Error&&e.name==='NotAllowedError'?'Camera permission wasn’t granted. Allow camera access and try again.':e instanceof Error?e.message:'Camera could not start. Please try again.');setStage('error');}
 }
 useEffect(()=>{

  if(muted||paused||stage!=='active'){if(muted||paused||stage==='error')speak();return}
  if(document.hidden)return;
  if(countdown){speak(String(countdown));return}
  if(!timed)speak(count?rep(count,lang,quip.current):rally);
 },[stage,muted,paused,countdown,count,timed,lang]);
 useEffect(()=>{
  if(!timed||muted||paused||stage!=='active'||countdown||document.hidden)return;
  const left=duration-elapsed;
  if(!elapsed)speak(rally+' '+words.breathe);
  else if(elapsed===8)speak(joke);
  else if(left===duration/2)speak(words.half);
  else if(left>=1&&left<=5)speak(String(left));
  else if(left===0)speak(words.done);
 },[elapsed,stage,muted,paused,timed,countdown,duration]);
 useEffect(()=>{
  if(paused||muted||stage!=='active'||countdown||valid||(timed&&elapsed>=duration))return;
  const timer=setTimeout(()=>{
   if(!document.hidden)speak(plank
    ?cue==='Keep shoulders, hips and knees in line.'?align[lang]:lost[lang]
    :reframe[lang]);
  },plank?2500:3500);
  return()=>clearTimeout(timer);
 },[plank,paused,muted,stage,countdown,valid,lang,elapsed,duration,cue,timed]);
 const complete=timed&&elapsed>=duration;
 const saved=useRef(false);
 useEffect(()=>{
  if(!complete||saved.current)return;
  saved.current=true;
  onFinish(timed?0:count,'camera',timed?duration:undefined,true);
 },[complete,count,timed,duration,onFinish]);
 // Backgrounding interrupts capture. Only explicit confirmation can save reps.
 const leave=()=>{if(!timed&&count>0)reviewReps();else onClose()};
 const reviewReps=()=>{resting.current=true;setPaused(true);counter.current.reset();training.pause(true);speak();setManual(count?String(count):'');window.scrollTo(0,0)};
 const confirmed=Number(manual);
 const acceptable=Number.isSafeInteger(confirmed)&&manual?.trim()!==''&&confirmed>=0&&Number.isSafeInteger(Math.round(repReward(confirmed,rate)*60));
 const correction=manual!==null&&<form className="session-page" onSubmit={event=>{
  event.preventDefault();
  if(acceptable&&!submitted.current){
   submitted.current=true;
   // Discard a zero-rep clip. Only the local corrected count should persist.
   training.finish(confirmed===0,{detectedReps:count,confirmedReps:confirmed});
   // A typed zero never represents a detected rep. Guided is the persisted self-report mode.
   const selfReported=confirmed===0||confirmed!==count;
   onFinish(confirmed,selfReported?'guided':'camera');
  }
 }}>
  <h1>{t(exercise.name)}</h1>
  <p>{t("Camera counted ")}{count}</p>
  <label className="field">{t("Completed reps")}<input autoFocus required type="number" inputMode="numeric" min="0" step="1" value={manual} onChange={e=>setManual(e.target.value)}/></label>
  <button type="submit" className="button primary full" disabled={!acceptable}>{t("Confirm and earn")}{acceptable?' · '+durationLabel(repReward(confirmed,rate)):''}</button>
  <button type="button" className="text-button full" onClick={()=>{stop();onClose()}}>{t("Discard set")}</button>
  <button type="button" className="text-button full" onClick={()=>{setManual(null);resting.current=false;setPaused(false);training.pause(false)}}>{t("Cancel")}</button>
 </form>;
 return <>{correction}<div className="session-page" style={manual!==null?{display:"none"}:undefined}><button className="back-button" onClick={leave}><ArrowLeft size={18}/> {count>0&&!timed?t("Save reps")+" · "+t(durationLabel(repReward(count,rate))):t(autoStart?"Switch exercise":"Back to exercises")}</button>{training.option}<div className="session-heading"><div><span className="eyebrow">{t("YOUR LITTLE MOVEMENT BREAK")}</span><h1>{t(exercise.name)}</h1></div><button className="icon-button" aria-label={t(muted?'Unmute feedback':'Mute feedback')} onClick={()=>{setMuted(!muted);setAudioHint("");if(muted)speak(words.on)}}>{muted?<VolumeX/>:<Volume2/>}</button></div>{!muted&&audioHint&&<p role="status">{t(audioHint)}</p>}<div className="session-layout"><div className={`camera-stage ${exercise.color}`}><video ref={video} playsInline muted className={stage==='setup'?'hidden':''}/><canvas ref={canvas}/>{plank&&stage==='active'&&countdown===0&&<div className={'plank-guide '+(valid&&!paused?'live':'')}>{t(paused?'Resting':elapsed>=duration?'Plank complete':valid?'Holding · '+elapsed+' / '+duration+' sec':cue)}</div>}{(stage==='setup')&&<ExerciseArt id={exercise.id} animated={false}/>} {stage==='loading'&&<div className="camera-message"><div className="spinner"/><h3>{t("Getting your camera ready")}</h3><p>{t("The movement model runs on your device.")}</p></div>}{stage==='active'&&countdown>0&&<div className="countdown">{t(countdown)}</div>}{stage==='active'&&countdown===0&&<div className={`tracking-status ${valid&&!paused?'good':''}`}><span/>{t(paused?'Paused':valid?'Movement in view':timed?'Waiting for pose':'Finding your movement')}</div>}{stage==='active'&&<div className="rep-counter" key={timed?'timer':count}><strong>{t(timed?Math.max(0,duration-Math.max(0,elapsed)):count)}</strong><span>{t(timed?'seconds left':'reps counted')}</span></div>}</div><div className="session-instructions"><span className="pill"><ShieldCheck size={14}/> {t('Private · on-device tracking')}</span><h2>{t(stage==='active'?'You’ve got this.':'Make a little space.')}</h2><p>{t(exercise.setup)}</p>{exercise.id==='squat'&&<p className="fine-print">{t("For a clearer count, place the phone around hip height and stand side-on with hips, knees and feet visible. Start upright, then move smoothly through each rep.")}</p>}<div className="cue-card"><span>{t("YOUR MOVEMENT")}</span><p>{t(stage==='active'?cue:exercise.cue)}</p></div>{<div className="reward-line"><span>{t(timed?`${duration} seconds${exercise.id==='plank'?' holding':' of movement'}`:'10 counted reps')}</span><MoveRight size={18}/><strong>{t(timed?'1 minute':durationLabel(repReward(10,rate)))}</strong></div>}<p className="fine-print">{t("Move within a comfortable range. Stop if you feel pain. Camera counting estimates movement; it does not assess medical safety.")}</p> {!timed&&stage!=='loading'&&<button type="button" className="button outline full spaced" onClick={reviewReps}>{t("Enter completed reps")}</button>}{error&&<div className="error" role="alert">{t(error)}</div>}{(stage==='setup'||stage==='error')&&<button className="button primary full" onClick={start}>{stage==='error'?<RefreshCcw size={18}/>:<Camera size={18}/>} {t(stage==='error'?'Try again':'Start camera')}</button>}{(stage==='active'||stage==='error'&&count>0)&&<button className="button primary full" disabled={timed?elapsed<duration:count===0} onClick={()=>timed?onFinish(0,'camera',duration):reviewReps()}><Check size={18}/>{t(timed?`I finished ${exercise.id==='plank'?'my plank':'my core session'} · earn 1 minute`:t("Finish & earn ")+t(durationLabel(repReward(count,rate))))}</button>}{stage==='active'&&timed&&elapsed<duration&&<button className="button outline full spaced" onClick={()=>{hold.current.reset();training.pause(!paused);resting.current=!paused;setPaused(!paused)}}>{t(paused?'Resume session':'Pause for rest')}</button>}{stage==='active'&&plank&&<p className="fine-print">{t("Only time in the detected pose counts. Rest whenever you need to.")}</p>}<button className="text-button full" onClick={leave}>{t("Choose another movement")}</button></div></div></div></>;
}