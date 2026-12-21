import {it,expect} from 'vitest';
import {achievements,mergeProgress} from './achievements';
import type {Session} from './store';
it('separates accounts and preserves badges across empty and repeated syncs',()=>{
 const sessions=['bridge','squat','plank','pushup'].map((exercise,i):Session=>({
  id:String(i),owner:i===3?'other':'me',exercise,reps:i===2?0:7,durationSeconds:i===2?30:undefined,
  minutes:1,date:new Date(2026,11,i+1).toISOString(),mode:'camera'}));
 const p=achievements('me',sessions);
 expect(p.totals).toEqual({bridge:7,squat:7,plank:30});
 expect(p.badges).toHaveLength(3);expect(p.xp).toBe(75);
 expect(mergeProgress(achievements('me',[]),p)).toEqual(p);
 expect(mergeProgress(p,p)).toEqual(p);
});

it('zero corrections keep history without awarding a streak or badge',()=>{
 const p=achievements('me',[{id:'zero',owner:'me',exercise:'crunch',reps:0,minutes:0,date:new Date().toISOString(),mode:'guided'}]);
 expect(p).toMatchObject({sets:0,days:0,xp:0,badges:[],totals:{}});
});
