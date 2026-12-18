import {t,LocalePicker} from '../lib/i18n';
import {useEffect,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,ShieldCheck,Zap,LockKeyhole} from 'lucide-react';
import {auth,createUserWithEmailAndPassword,signInWithEmailAndPassword,sendVerification,sendPasswordResetEmail,friendlyError} from '../lib/firebase';
import {isNative,Protection,pickProtectedApps} from '../lib/protection';
import type {NativeStatus} from '../lib/protection';
import {durationLabel} from '../lib/store';
import {SocialAuth} from './SocialAuth';
import RewardRate from './RewardRate';
import {exercises,type Exercise} from '../lib/exercises';
import {ExerciseArt} from './Art';

export default function Onboarding({onDone,rate,onRateChange,ratio,saveRatio}:{ratio?:import('../lib/store').Ratio;saveRatio:(r:import('../lib/store').Ratio)=>void;rate:number;onRateChange:(minutes:number)=>void;onDone:(status?:NativeStatus,destination?:'exercises'|'minutes',move?:Exercise)=>void}){
 const [step,setStep]=useState(0),[signIn,setSignIn]=useState(false),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[note,setNote]=useState(''),[scope,setScope]=useState<'some'|'all'>('some'),[selection,setSelection]=useState<NativeStatus>();
 const [protectedApps,setProtectedApps]=useState<NativeStatus>();
 const [move,setMove]=useState(exercises[0]);
 useEffect(()=>{window.scrollTo(0,0)},[step]);
 const labels=['Account','Your rate','Apps','Exercises'];
 const titles=['Move first.','Your reps.','Choose your apps','Pick a move.'];
 const accents=['Scroll later.','Your rate.','','Earn your minutes.'];
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');try{if(signIn)await signInWithEmailAndPassword(auth,email.trim(),password);else{await createUserWithEmailAndPassword(auth,email.trim(),password);try{await sendVerification();setNote('Verification email sent. Open it before backing up your progress.')}catch{setNote('Account created. Resend your verification email from Settings.')}}setPassword('');setStep(1)}catch(e){setError(friendlyError(e))}finally{setBusy(false)}}
 async function choose(){setBusy(true);setError('');try{setSelection(await pickProtectedApps())}catch(e){setError(e instanceof Error?e.message:'Could not open app selection. Please try again.')}finally{setBusy(false)}}
 async function protect(){setBusy(true);setError('');try{if(scope==="all"&&!selection?.authorized)await Protection.authorize();const status=await Protection.configure({enabled:true,allApps:scope==='all'});if(!status.enabled)throw Error("Choose apps to block first.");setProtectedApps(status);setStep(3)}catch(e){setError(e instanceof Error?e.message:'Could not enable protection. Please try again.')}finally{setBusy(false)}}
 const next=()=>{setError('');setStep(s=>s+1)};
 return <main className="onboarding"><header className="setup-header"><img src="/brand-athletes.png" alt={t("")}/><strong>{t("REPS BEFORE APPS")}</strong><LocalePicker/><button className="skip-setup" type="button" disabled={busy} onClick={()=>onDone(protectedApps)}>{t("Skip")}</button></header><div className="setup-progress" aria-label={t(`Setup step ${step+1} of 4`)}>{[0,1,2,3].map(n=><span className={n<=step?'filled':''} key={n}>{t(labels[n])}</span>)}</div><section className="setup-screen" key={step}>

 <div className={'intro-banner intro-'+step}>
 <div><span className="eyebrow">{t(labels[step])}</span>
 <h1>{t(titles[step])}{accents[step]&&<><br/><em>{t(accents[step])}</em></>}</h1></div>
 {step===0?<img src="/brand-athletes.png" alt=""/>:step===1?<Zap size={56}/>:step===2?<ShieldCheck size={56}/>:<ExerciseArt id={move.id} animated/>}
 </div>
  {step===0&&(auth.currentUser?<><p>{t("Signed in as ")}{t(auth.currentUser.email)}{t(". Your account is ready.")}</p><button className="button primary full" onClick={next}>{t("Continue ")}<ArrowRight size={18}/></button></>:<><div className="auth-tabs">{[false,true].map(mode=><button key={String(mode)} type="button" disabled={busy} aria-pressed={signIn===mode} onClick={()=>{setSignIn(mode);setError('');setPassword('')}}>{t(mode?'Sign in':'Sign up')}</button>)}</div><SocialAuth busy={busy} setBusy={setBusy} error={setError} done={()=>{setPassword("");setStep(1)}}/>{error&&<p className="error" role="alert">{t(error)}</p>}<form onSubmit={submit}><label className="field">{t("Email")}<input autoComplete="email" type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder={t("you@example.com")}/></label><label className="field">{t("Password")}<input autoComplete={signIn?'current-password':'new-password'} type="password" minLength={signIn?1:8} required value={password} onChange={e=>setPassword(e.target.value)} placeholder={t("At least 8 characters")}/></label><button className="button primary full" disabled={busy}>{t(busy?'One moment…':signIn?'Sign in & continue':'Create account')}<ArrowRight size={18}/></button></form>{signIn&&<button className="text-button full" disabled={busy} onClick={async()=>{if(!email){setError('Enter your email first.');return;}setBusy(true);try{await sendPasswordResetEmail(auth,email.trim());setNote('If an account exists, a reset email will arrive.')}catch(e){setError(friendlyError(e))}finally{setBusy(false)}}}>{t("Forgot password?")}</button>}<button className="text-button full" disabled={busy} onClick={next}>{t("Continue without an account")}</button></>)}

 {step===1&&<>
 <RewardRate ratio={ratio} saveRatio={saveRatio} value={rate} onChange={onRateChange}/>
 <button className="button primary full" onClick={next}>{t("Choose my apps ")}<ArrowRight size={18}/></button></>}
 {step===3&&<>
 <div className="earn-equation"><b>{t(move.timedSeconds?move.timedSeconds+' sec':'10 REPS')}</b><ArrowRight/><b>{t(durationLabel(move.timedSeconds?1:rate))}</b></div>
 <div className="move-grid">{exercises.map(e=><button key={e.id} type="button" aria-pressed={move.id===e.id} onClick={()=>setMove(e)}>
 <ExerciseArt id={e.id} animated={false}/><span>{t(e.name)}<small>{t(e.timedSeconds?e.timedSeconds+' sec':'10 reps')}</small></span></button>)}</div>
 <button className="button primary full" onClick={()=>onDone(protectedApps,'exercises',move)}>{t("Start workout")}<ArrowRight size={18}/></button>
 </>}
 {step===2&&<div className="setup-app-dialog" role="dialog" aria-label={t("Choose apps to protect")}><p>{t("What would you like to pause?")}</p><div className="scope-options"><button aria-pressed={scope==='some'} className={scope==='some'?'selected':''} onClick={()=>{setScope('some');setError('')}}><ShieldCheck/><strong>{t("Choose some apps")}</strong><span>{t("Pick apps or categories.")}</span>{scope==='some'&&<Check size={18}/>}</button><button aria-pressed={scope==='all'} className={scope==='all'?'selected':''} onClick={()=>{setScope('all');setError('')}}><LockKeyhole/><strong>{t("All eligible apps")}</strong><span>{t("One pass temporarily unlocks all eligible apps.")}</span>{scope==='all'&&<Check size={18}/>}</button></div>{isNative?<><p className="fine-print">{t("Apple will ask for Screen Time permission. You control the selection and can turn protection off in App shield.")}</p>{scope==="some"&&<button className="button outline full" disabled={busy} onClick={choose}>{t(busy?'Opening…':selection?.selectedCount?`${selection.selectedCount} apps / groups selected · change`:'Open app picker')}</button>}<button className="button primary full" disabled={busy||(scope==='some'&&!selection?.selectedCount)} onClick={protect}>{t("Protect my focus ")}<ArrowRight size={18}/></button></>:<p className="privacy-note">{t("App blocking requires the iPhone or Android app. You can explore exercises here.")}</p>}<button className="text-button full" disabled={busy} onClick={next}>{t("Set up protection later")}</button></div>}
 {note&&<p className="setup-notice" role="status">{t(note)}</p>}{step!==0&&error&&<p className="error" role="alert">{t(error)}</p>}
 {step>0&&<button className="text-button setup-back" disabled={busy} onClick={()=>{setStep(s=>s-1);setError('')}}><ArrowLeft size={16}/>{t(" Back")}</button>}
 </section><footer className="setup-footer"><ShieldCheck size={14}/>{t("Video sharing is off by default.")}</footer></main>;
}
