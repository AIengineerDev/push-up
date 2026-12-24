import {describe,it,expect} from 'vitest';
import {applyShieldReceipt,balance,earn,finishPendingPass,initialState,spend} from './store';
const now=Date.parse('2026-12-12T12:00:00Z');
const session={id:'one',exercise:'bridge',reps:5,date:new Date(now).toISOString(),mode:'camera' as const};
describe('earned minute ledger',()=>{
 it('credits a completed session exactly once',()=>{const s=earn(initialState,session,now);expect(balance(s,now)).toBe(5);expect(balance(earn(s,session,now),now)).toBe(5)});
 it('expires old credit and cannot spend it',()=>{const s=earn(initialState,session,now);expect(balance(s,now+86400001)).toBe(0);expect(()=>spend(s,5,now+86400001)).toThrow()});
 it('does not allow negative or sub-second spending',()=>{const s=earn(initialState,session,now);expect(()=>spend(s,-1,now)).toThrow();expect(()=>spend(s,.005,now)).toThrow()});
 it('refills the bank after spending even on the same day',()=>{let s=earn(initialState,{...session,reps:100},now);expect(balance(s,now)).toBe(100);s=earn(s,{...session,id:'two',reps:10},now);s=earn(s,{...session,id:'three',reps:10},now);s=spend(s,5,now);s=earn(s,{...session,id:'four'},now);expect(balance(s,now)).toBe(120);expect(s.sessions[0].minutes).toBe(5)});
 it('rejects invalid detected counts',()=>{expect(earn(initialState,{...session,reps:NaN},now)).toEqual(initialState)});
 it('spends oldest credit first and preserves the rest',()=>{let s=earn(initialState,session,now);s=earn(s,{...session,id:'two'},now+1000);const next=spend(s,7,now+2000);expect(balance(next,now+2000)).toBe(3);expect(next.credits[0].sessionId).toBe('two')});
});

it('reconciles a native pass once after an interrupted activation',()=>{const s={...earn(initialState,session,now),pendingPass:{requestId:'pass',minutes:5}};const next=finishPendingPass(s,'pass',now);expect(balance(next,now)).toBe(0);expect(finishPendingPass(next,'pass',now)).toEqual(next);expect(finishPendingPass(s,'other',now)).toEqual(s)});

it('credits confirmed sets once at the custom rate even beyond 30 minutes',()=>{
 let state={...initialState,ratio:{minutes:5,reps:10}} as typeof initialState;
 for(const reps of [1,8,10,13,100]){
  const row={...session,id:String(reps),mode:'guided' as const,reps};
  state=earn(state,row,now);
  expect(state.sessions[0].minutes).toBe(reps/2);
  expect(earn(state,row,now)).toBe(state);
 }
 expect(balance(state,now)).toBe(66);
 expect(earn(state,{...session,exercise:'stretch',mode:'timer',durationSeconds:60,reps:0},now)).toBe(state);
});

it('requires the configured duration for each camera hold',()=>{
 for(const [exercise,durationSeconds] of [['plank',30]] as const){
  const timed={...session,exercise,durationSeconds,reps:0,mode:'camera' as const};
  const state=earn(initialState,timed,now);expect(balance(state,now)).toBe(1);expect(state.sessions[0].reps).toBe(0);
  expect(earn(initialState,{...timed,durationSeconds:durationSeconds-1},now)).toEqual(initialState);
  expect(earn(initialState,{...timed,mode:'guided'},now)).toEqual(initialState);
 }
});

it('uses the chosen rate only for new reps and keeps fractional credit',()=>{
 const a=earn({...initialState,minutesPerTenReps:5},{...session,reps:3},now);expect(balance(a,now)).toBe(1.5);
 const b=earn({...a,minutesPerTenReps:15},{...session,id:'two',reps:3},now);expect(balance(b,now)).toBe(6);expect(b.sessions[1].minutes).toBe(1.5);expect(balance(spend(b,5,now),now)).toBe(1);
});
it('preserves all credit at high rates and preserves timed rewards',()=>{
 let a=earn({...initialState,minutesPerTenReps:20},{...session,reps:10},now);expect(balance(a,now)).toBe(20);
 a=earn(a,{...session,id:'two',reps:10},now);expect(balance(a,now)).toBe(40);expect(a.sessions[0].minutes).toBe(20);
 const timed=earn({...initialState,minutesPerTenReps:30},{...session,exercise:'plank',reps:0,durationSeconds:30,mode:'camera'},now);expect(balance(timed,now)).toBe(1);
});
it('falls back to the original rate for missing or corrupted settings',()=>{
 for(const minutesPerTenReps of [undefined,0,-5,31,NaN,1.5])expect(balance(earn({...initialState,minutesPerTenReps},session,now),now)).toBe(5);
});

it('credits the exact custom ratio and rounds only the finished set',()=>{
 const custom={...initialState,ratio:{reps:8,minutes:5}};
 expect(balance(earn(custom,{...session,reps:8},now),now)).toBe(5);
 expect(balance(earn(custom,{...session,reps:10},now),now)).toBe(6.25);
});

it('settles a 150-second pass exactly once across fractional credits',()=>{
 const s={...initialState,credits:[1.2,1.3].map((minutes,i)=>({minutes,expiresAt:now+1000,sessionId:String(i)})),pendingPass:{minutes:2.5,requestId:'x'}};
 const paid=finishPendingPass(s,'x',now);
 expect(paid.credits).toEqual([]);
 expect(finishPendingPass(paid,'x',now)).toEqual(paid);
});

it('uses available time then repays debt first, without reviving debt after credit expiry',()=>{
 const s={...earn({...initialState,minutesPerTenReps:5},session,now),pendingPass:{requestId:'help',minutes:5,borrowed:2.5}};
 const paid=finishPendingPass(s,'help',now);
 expect(balance(paid,now)).toBe(-2.5);
 expect(finishPendingPass(paid,'help',now)).toEqual(paid);
 expect(balance(paid,now+86400001)).toBe(-2.5);
 const partial=earn(paid,{...session,id:'two',reps:3},now);
 expect(balance(partial,now)).toBe(-1);
 expect(partial.credits).toHaveLength(0);
 const surplus=earn(partial,{...session,id:'three',reps:4},now);
 expect(balance(surplus,now)).toBe(1);
 expect(balance(surplus,now+86400001)).toBe(0);
});
it('keeps cumulative emergency debt when the bank is already negative',()=>{
 const s={...initialState,debt:3,pendingPass:{requestId:'help',minutes:1,borrowed:1}};
 expect(balance(finishPendingPass(s,'help',now),now)).toBe(-4);
 expect(finishPendingPass(s,'unrelated',now)).toBe(s);
 expect(()=>spend(s,1,now)).toThrow();
});

it('pays partial sets and spends credits to the second',()=>{
 const partial=earn({...initialState,ratio:{reps:10,minutes:5}},{...session,reps:8},now);
 expect(balance(partial,now)).toBe(4);
 const custom=earn({...initialState,ratio:{reps:8,minutes:.75}},{...session,reps:8},now);
 expect(balance(spend(custom,1/60,now),now)).toBe(44/60);
});

it('reconciles shield spending once while keeping new rewards',()=>{
 const first=earn(initialState,session,now);
 const next=earn(first,{...session,id:'second'},now);
 const receipt={receipt:'pass',credits:[{id:'one',seconds:30}]};
 const updated=applyShieldReceipt(next,receipt);
 expect(balance(updated,now)).toBe(5.5);
 expect(applyShieldReceipt(updated,receipt)).toBe(updated);
});

it('charges a one minute emergency only once and repays it first',()=>{
 const receipt={receipt:'emergency',borrowedSeconds:60,credits:[]};
 const s=applyShieldReceipt(initialState,receipt);
 expect(balance(applyShieldReceipt(s,receipt),now)).toBe(-1);
 expect(balance(earn(s,session,now),now)).toBe(4);
});

it('retains corrected zero abs sets without credit and deduplicates retries',()=>{
 const entry={...session,mode:'guided' as const,exercise:'crunch',reps:0};
 const saved=earn(initialState,entry,now);
 expect(saved.sessions[0]).toMatchObject({...entry,minutes:0});
 expect(balance(saved,now)).toBe(0);
 expect(earn(saved,entry,now)).toBe(saved);
 expect(earn(saved,structuredClone(entry),now+1)).toBe(saved);
 expect(saved.sessions.filter(s=>s.id===entry.id)).toHaveLength(1);
 expect(earn(initialState,{...entry,mode:'camera'},now)).toBe(initialState);
 for(const exercise of ['crunch','leg-raise','bicycle-crunch']){
  const next=earn(initialState,{...session,exercise,reps:13},now);
  expect(balance(next,now)).toBe(13);
 }
});

it('credits eight abs reps at five minutes per ten as exactly 240 seconds',()=>{
 const state=earn({...initialState,minutesPerTenReps:5},{...session,exercise:'crunch',reps:8},now);
 expect(state.credits[0].minutes*60).toBe(240);
 expect(state.sessions[0].minutes).toBe(4);
 expect(earn(state,{...session,exercise:"crunch",reps:8},now+1)).toBe(state);
});

it('rounds the set once when each rep is worth 60/7 seconds',()=>{
 const result=earn({...initialState,ratio:{minutes:1,reps:7}},{...session,exercise:'leg-raise',reps:5},now);
 expect(result.credits[0].minutes).toBe(43/60);
 expect(balance(result,now)).toBe(43/60);
});
