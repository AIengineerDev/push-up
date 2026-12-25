import {exercises} from './exercises';
export type Session = {owner?:string;id:string;exercise:string;reps:number;minutes:number;date:string;mode:'camera'|'guided'|'timer';durationSeconds?:number};
export type Credit = {sessionId:string;minutes:number;expiresAt:number};
export type AppState = {version:1;shieldReceipt?:string;credits:Credit[];sessions:Session[];selectedApps:string[];selectAll:boolean;reminders:boolean;sound:boolean;onboarded:boolean;onboardingVersion?:number;ratio?:Ratio;minutesPerTenReps?:number;debt?:number;pendingPass?:{requestId:string;minutes:number;borrowed?:number}};
export const initialState:AppState={version:1,credits:[],sessions:[],selectedApps:['instagram','tiktok','youtube'],selectAll:false,reminders:false,sound:true,onboarded:false};
export function rewardRate(value:unknown){return typeof value==='number'&&Number.isInteger(value)&&value>=1&&value<=30?value:10;}
export type Ratio={reps:number;minutes:number};
export function validRatio(r?:Ratio):r is Ratio{
 return !!r&&Number.isSafeInteger(r.reps)&&r.reps>=1&&Number.isSafeInteger(Math.round(r.minutes*60))&&wholeSeconds(r.minutes)&&Math.round(r.minutes*60)>=r.reps&&r.minutes<=3*r.reps;
}
export function effectiveRate(s:AppState){return validRatio(s.ratio)?10*s.ratio.minutes/s.ratio.reps:rewardRate(s.minutesPerTenReps)}
function wholeSeconds(n:number){return Number.isFinite(n)&&Math.abs(n*60-Math.round(n*60))<1e-7}
export function durationLabel(n:number){
 const sec=Math.round(Math.abs(n)*60);
 return (n<0?'-':'')+(sec%60?(sec>=60?Math.floor(sec/60)+' min ':'')+(sec%60)+' sec':sec/60+' min');
}
// The ledger stores minutes. Round the entire set once in seconds before conversion.
export function repReward(reps:number,minutesPerTen:number){
 const wholeSeconds=Math.round(Math.max(0,Math.floor(reps))*minutesPerTen*60/10);
 return wholeSeconds/60;
}
export const key='booty.state.v1';
export function loadState():AppState {try{const p=JSON.parse(localStorage.getItem(key)||'null');if(p?.version===1&&Array.isArray(p.credits)&&Array.isArray(p.sessions)&&Array.isArray(p.selectedApps))return {...initialState,...p,debt:wholeSeconds(p.debt)&&p.debt>0?p.debt:0,minutesPerTenReps:rewardRate(p.minutesPerTenReps),credits:p.credits.filter((c:Credit)=>Number.isFinite(c.minutes)&&c.minutes>=0&&Number.isFinite(c.expiresAt)),sessions:p.sessions.filter((s:Session)=>typeof s.id==='string'&&Number.isFinite(s.minutes)&&Number.isFinite(s.reps))};}catch{/* recover locally */}return {...initialState};}
export function balance(s:AppState,now=Date.now()){return Math.round(s.credits.filter(c=>c.expiresAt>now).reduce((sum,c)=>sum+c.minutes,0-(s.debt??0))*60)/60;}
export function localDay(d:Date){return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;}
export function earnedToday(s:AppState,now=Date.now()){return Math.round(s.sessions.filter(x=>localDay(new Date(x.date))===localDay(new Date(now))).reduce((n,x)=>n+x.minutes,0)*60)/60;}
export function earn(s:AppState,session:Omit<Session,'minutes'>,now=Date.now()):AppState {
 if(s.sessions.some(x=>x.id===session.id))return s;
 const movement=exercises.find(e=>e.id===session.exercise);
 if(!movement||(session.mode!==movement.tracking&&!(session.mode==='guided'&&!movement.timedSeconds)))return s;
 const timedSeconds=movement.timedSeconds;
 if(timedSeconds?(session.durationSeconds!==timedSeconds||session.reps!==0):(!Number.isSafeInteger(session.reps)||session.reps<0||(session.reps===0&&session.mode!=='guided')))return s;
 const minutes=timedSeconds?1:repReward(session.reps,effectiveRate(s));
 if(!Number.isSafeInteger(Math.round(minutes*60)))return s;
 // Only the portion left after repayment becomes expiring credit.
 const net=Math.round(minutes*60)-Math.round((s.debt??0)*60);
 return {...s,debt:Math.max(0,-net)/60,credits:[...s.credits.filter(c=>c.expiresAt>now),...(net>0?[{sessionId:session.id,minutes:net/60,expiresAt:now+86400000}]:[])],sessions:[{...session,minutes},...s.sessions]};
}
export function spend(s:AppState,minutes:number,now=Date.now()):AppState {
 if(!wholeSeconds(minutes)||minutes<=0||balance(s,now)<minutes)throw Error('Not enough minutes');
 let remaining=Math.round(minutes*60);
 const credits=s.credits.filter(c=>c.expiresAt>now).sort((a,b)=>a.expiresAt-b.expiresAt).map(c=>{const units=Math.round(c.minutes*60);const used=Math.min(units,remaining);remaining-=used;return {...c,minutes:(units-used)/60};}).filter(c=>c.minutes>0);
 return {...s,credits};
}
export function activeDays(s:Pick<AppState,'sessions'>){return new Set(s.sessions.filter(x=>x.reps>0||(x.durationSeconds??0)>0).map(x=>localDay(new Date(x.date))));}

export function finishPendingPass(s:AppState,requestId:string,now=Date.now()):AppState {
 if(!s.pendingPass||s.pendingPass.requestId!==requestId)return s;
 // Freeze the shortfall at authorization. An expired credit must never
 // increase the debt shown on the confirmation screen.
 const borrowed=s.pendingPass.borrowed??0;
 const amount=Math.min(Math.round((s.pendingPass.minutes-borrowed)*60)/60,balance(s,now));
 const next=amount>0?spend(s,amount,now):s;
 return {...next,debt:Math.round(((next.debt??0)+borrowed)*60)/60,pendingPass:undefined};
}

// Reconcile the remaining seconds of each spent credit. Applying an older snapshot
// can never restore credit, charge a newer workout or create an emergency debt.
export function applyShieldReceipt(s:AppState,bank?:import('./protection').BankReceipt){
 if(!bank?.receipt||s.shieldReceipt===bank.receipt||!Array.isArray(bank.credits))return s;
 const limits=new Map(bank.credits.map(c=>[c.id,c.seconds]));
 const credits=s.credits.map(c=>{
  const limit=limits.get(c.sessionId);
  return limit!==undefined&&Number.isInteger(limit)&&limit>=0?{...c,minutes:Math.min(c.minutes,limit/60)}:c;
 }).filter(c=>c.minutes>0);
 const debt=bank.borrowedSeconds===60?Math.round(((s.debt??0)+1)*60)/60:s.debt;
 return {...s,credits,debt,shieldReceipt:bank.receipt};
}
