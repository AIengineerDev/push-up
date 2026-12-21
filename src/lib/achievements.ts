import {activeDays,type Session} from './store';
import {historyExercises as exercises} from './exercises';

export function achievements(uid:string,sessions:Session[]){
 const rows=sessions.filter(s=>s.owner===uid&&(s.reps>0||(s.durationSeconds??0)>0));
 const days=activeDays({sessions:rows}).size;
 const xp=days*25;
 const totals:Record<string,number>={};
 for(const e of exercises){
  const count=rows.filter(s=>s.exercise===e.id).reduce((sum,s)=>sum+(e.timedSeconds?s.durationSeconds??0:s.reps),0);
  if(count)totals[e.id]=count;
 }
 const badges:string[]=[];
 if(rows.length)badges.push('firstSession');
 if(days>=3)badges.push('threeDays');
 if(new Set(rows.map(s=>s.exercise)).size>=3)badges.push('threeMovements');
 return {badges,xp,level:Math.floor(xp/100)+1,days,sets:rows.length,totals};
}
export type Progress=ReturnType<typeof achievements>;
// Keep lifetime high-water marks. Restoring a set should never count it twice.
export function mergeProgress(local:Progress,prior?:Partial<Progress>):Progress{
 const totals={...local.totals};
 for(const e of exercises){
  const previous=prior?.totals?.[e.id];
  if(typeof previous==='number'&&previous>0)totals[e.id]=Math.max(totals[e.id]||0,previous);
 }
 const days=Math.max(local.days,Number(prior?.days)||0),xp=days*25;
 const badges=Array.isArray(prior?.badges)?prior.badges:[];
 return {...local,days,xp,level:Math.floor(xp/100)+1,sets:Math.max(local.sets,Number(prior?.sets)||0),totals,badges:Array.from(new Set([...local.badges,...badges]))};
}
