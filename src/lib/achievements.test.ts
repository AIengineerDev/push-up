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

it('keeps guest and other owners out of the three-day abs badge',()=>{
 const rows=['me','me','other',undefined,'me'].map((owner,i)=>({
  owner,id:String(i),date:new Date(2026,11,1+Math.min(i,2),12).toISOString(),
  exercise:'crunch',mode:'camera' as const,reps:8,minutes:4
 }));
 const first=achievements('me',rows.slice(0,4));
 expect(first.days).toBe(2);
 expect(first.badges).not.toContain('threeDays');
 const all=achievements('me',rows);
 expect(all).toMatchObject({days:3,sets:3,xp:75,totals:{crunch:24}});
 expect(all.badges).toContain('threeDays');
 expect(mergeProgress(all,first)).toEqual(all);
});
