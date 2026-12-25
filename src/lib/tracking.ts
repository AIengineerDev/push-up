import type {ExerciseId} from './exercises';
export type Point={x:number;y:number;z?:number;visibility?:number};
export function angle(a:Point,b:Point,c:Point){const x=a.x-b.x,y=a.y-b.y,u=c.x-b.x,v=c.y-b.y;return Math.acos(Math.max(-1,Math.min(1,(x*u+y*v)/(Math.hypot(x,y)*Math.hypot(u,v)||1))))*180/Math.PI;}
export class RepCounter {
 private restAngle=Infinity;
 private floor = new FloorCounter();
 private phase:'ready'|'loaded'='ready';private baseline=false;private stableAt=0;private candidate='';private frames=0;private lastRep=-Infinity;private lastSeen:number|null=null;private lastSample:number|null=null;private smoothed:number|null=null;private side:number|null=null;private standing=0;
 private loadedAt=0;
 count=0;
 constructor(public exercise:ExerciseId){}
 // Reset a partial cycle, keeping completed reps when a camera session is interrupted.
 reset(){this.bikeStart=0;this.bikePeak=0;this.bikeLoaded=0;this.loadedAt=0;this.absAnchor=null;this.absPeak=false;this.restAngle=Infinity;this.floor.reset();this.phase='ready';this.baseline=false;this.stableAt=0;this.candidate='';this.frames=0;this.smoothed=null;this.side=null;this.lastSample=null;this.lastSeen=null;this.standing=0;}
 private absAnchor:{x:number;y:number;scale:number}|null=null;
 private absPeak=false;
 // One bit per diagonal knee/elbow pair. Visibility changes cannot join two partial cycles.
 private bikeStart=0;
 private bikePeak=0;
 private bikeLoaded=0;
 private absFrame(points:Point[],time:number){
  const bike=this.exercise==='bicycle-crunch', legs=this.exercise==='leg-raise';
  const samples=[];
  for(const i of [0,1]){
   const shoulder=points[11+i],hip=points[23+i],knee=points[25+i],ankle=points[27+i],elbow=points[14-i];
   const joints=legs?[shoulder,hip,knee,ankle]:bike?[shoulder,hip,knee,elbow]:[shoulder,hip];
   if(!joints.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??0)>=.4))continue;
   const scale=distance(shoulder,hip);
   if(scale<.06||Math.abs(shoulder.x-hip.x)<scale*.45)continue;
   if(legs&&angle(hip,knee,ankle)<145)continue;
   const v=legs?(hip.y-ankle.y)/scale:bike?distance(knee,elbow)/scale:(hip.y-shoulder.y)/scale;
   samples.push({pair:1<<i,v,x:hip.x,y:hip.y,scale});
  }
  if(this.lastSeen!==null&&time-this.lastSeen>450)this.reset();
  if(!samples.length)return {valid:false,count:this.count,phase:this.phase,cue:'Keep your whole body in view'};
  // A sudden relocation is not a return by the same athlete. Either side may remain visible.
  const anchor=this.absAnchor;
  if(anchor&&!samples.some(s=>Math.hypot(s.x-anchor.x,s.y-anchor.y)<=.85*Math.max(s.scale,anchor.scale)))this.reset();
  // Retain the calibrated hip through the entire action, including gradual drift.
  this.lastSeen=time;
  const values=samples.map(s=>s.v);
  const value=bike||legs?Math.min(...values):Math.max(...values);
  const start=bike?value>1:legs?Math.abs(value)<.36:Math.abs(value)<.2;
  const action=bike?value<.56:legs?value>.8:value>.39;
  if(bike){
   let extended=0, contracted=0;
   for(const sample of samples){
    if(sample.v>1)extended|=sample.pair;
    if(sample.v<.56)contracted|=sample.pair;
   }
   if(this.phase==='loaded' && !(extended & this.bikeLoaded)){
    return {valid:true,count:this.count,phase:this.phase,cue:'Return slowly'};
   }
   if(start)this.bikeStart=extended;
   const peak=contracted & this.bikeStart;
   const confirmed=peak & this.bikePeak;
   this.bikePeak=peak;
   if(this.phase==='ready' && confirmed)this.bikeLoaded=confirmed;
   this.absPeak=Boolean(confirmed);
  }
  const confirmedAction=action&&this.absPeak;
  this.absPeak=action&&this.baseline;
  if(start){
   this.absAnchor=samples[0];
   if(this.baseline&&this.phase==='loaded'&&time-this.loadedAt>=130&&time-this.lastRep>=430){
    this.count++;this.lastRep=time;
   }
   this.phase='ready';this.baseline=true;
  }else if(confirmedAction&&this.baseline&&this.phase==='ready'){
   this.phase='loaded';this.loadedAt=time;
  }
  return {valid:true,count:this.count,phase:this.phase,cue:!this.baseline?'Find your starting position':this.phase==='loaded'?'Return slowly':'Move with control'};
 }
 update(points:Point[],time:number):{count:number;cue:string;valid:boolean;phase:string}{
  if(this.exercise==='crunch'||this.exercise==='bicycle-crunch'||this.exercise==='leg-raise')return this.absFrame(points,time);
  if(this.exercise==='kickback'||this.exercise==='hydrant'||this.exercise==='deadbug'){
   const update=this.floor.update(this.exercise,points,time);
   this.count=update.count;
   return update;
  }
  const pushup=this.exercise==='pushup'||this.exercise==='floor-pushup';
  // The wrist can disappear against a wall or floor while the palm stays visible.
  if(pushup){
   for(const i of [0,1]){
    if((points[15+i]?.visibility??0)>=.35)continue;
    const fingers=[points[17+i],points[19+i]].filter(p=>p&&(p.visibility??0)>=.55);
    if(fingers.length===2){
     points=points.slice();
     points[15+i]={x:(fingers[0].x+fingers[1].x)/2,y:(fingers[0].y+fingers[1].y)/2,visibility:.36};
    }
   }
  }
  const joints=pushup?[11,13,15]:this.exercise==='bridge'?[11,23,25]:[23,25,27];
  const quality=(side:number)=>{
   const chain=joints.map(i=>points[i+side]);
   if(!chain.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)))return 0;
   if(distance(chain[0],chain[1])<.015||distance(chain[1],chain[2])<.015)return 0;
   return Math.min(...chain.map(p=>p.visibility??0));
  };
  const threshold=pushup||this.exercise==="bridge" ? .35 : .42;
  const left=quality(0),right=quality(1);
  if(Math.max(left,right)<threshold){if(this.lastSeen!==null&&time-this.lastSeen>650)this.reset();return {count:this.count,cue:pushup?'Show your shoulder, elbow and wrist side-on.':'Keep your hips, knees and feet in view',valid:false,phase:this.phase};}
  if(this.lastSeen!==null&&time-this.lastSeen>650)this.reset();
  // Choose the most visible complete joint chain; don't swap legs just because a shoulder flickers.
  const best=left>=right?0:1;
  if(this.side===null)this.side=best;
  else if(quality(this.side)<threshold&&quality(best)>=threshold){this.side=best;this.smoothed=null;this.candidate='';this.frames=0;}
  const side=this.side;
  const shoulder=points[11+side],hip=points[23+side],knee=points[25+side],ankle=points[27+side];
  const raw=pushup?angle(shoulder,points[13+side],points[15+side]):this.exercise==='bridge'?angle(shoulder,hip,knee):angle(hip,knee,ankle);
  const dt=this.lastSample===null?70:Math.max(0,time-this.lastSample);
  const alpha=1-Math.exp(-Math.min(dt,200)/35);
  this.smoothed=this.smoothed===null?raw:this.smoothed+(raw-this.smoothed)*alpha;
  this.lastSample=time;this.lastSeen=time;
  const v=this.smoothed,raised=this.exercise==='bridge';
  // Learn the extended position without letting it drift down during a bend.
  if(!raised&&this.phase==='ready'&&v>=143)this.standing=Math.max(this.standing,Math.min(175,v));
  if(raised&&this.phase==='ready')this.restAngle=Math.min(this.restAngle,v);
  const extended=Math.max(142,this.standing-(pushup?24:22));
  const depth=Math.min(pushup?132:133,this.standing-(pushup?32:34));
  // Confirm a second sample near the turning point even if motion already reversed.
  const margin=this.frames>0?6:0;
  const ready=raised?v<=this.restAngle+6:v>=extended-(this.candidate==='ready'?margin:0);
  const loaded=raised?v>=this.restAngle+12:v<=depth+(this.candidate==='loaded'?margin:0)&&raw<=depth+10;
  const target=ready?'ready':loaded?'loaded':'between';
  if(target!==this.candidate){this.candidate=target;this.stableAt=time;this.frames=1}else this.frames++;
  if(this.frames>=2&&time-this.stableAt>=30){
   if(!this.baseline&&ready)this.baseline=true;
   else if(this.baseline&&this.phase==='ready'&&loaded){this.phase='loaded';this.loadedAt=this.stableAt;}
   else if(this.baseline&&this.phase==='loaded'&&ready&&time-this.lastRep>=430&&time-this.loadedAt>=(raised?90:145)){this.count++;this.phase='ready';this.lastRep=time;}
  }
  return {count:this.count,valid:true,phase:this.phase,cue:!this.baseline?(raised?'Start with hips resting comfortably':pushup?'Start with your arms comfortably extended':'Stand comfortably to calibrate'):this.phase==='loaded'?'Nice depth. Return to your starting position.':raised?'Lift your hips gently':pushup?'Bend your arms, then press back up.':'Bend your knees, then stand tall. No pause needed.'};
 }
}

const visible=(...points:Point[])=>points.every(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??0)>=.55);
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);

// Keep each leg's starting pose separate. A different leg returning cannot finish a rep.
class FloorCounter {
 private sides=[this.fresh(),this.fresh()];
 private fresh(){return {ready:false,loaded:false,since:0,seen:-Infinity,stage:'',lift:0,across:0,down:0,reach:0,arm:0,depth:null as number|null,handReach:null as number|null,handHeight:0}}
 private last=-Infinity;
 count=0;
 reset(){this.sides=[this.fresh(),this.fresh()]}
 update(id:ExerciseId,p:Point[],t:number){
  let valid=false;
  for(const i of [0,1]){
   const hip=p[23+i],knee=p[25+i],ankle=p[27+i],shoulder=p[11+i];
   const opposite=p[12-i],wrist=p[16-i];
   const dead=id==='deadbug',side=id==='hydrant';
   const usable=(q:Point)=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y)&&(q.visibility??0)>=.38;
   // Use one reference per limb. A hidden ankle or a flickering wrist
   // should not erase a visible hip/knee or opposite elbow cycle.
   // In profile the near leg often occludes the far leg. Keep its own
   // baseline when depth is still available and the body is visible.
   const partiallyVisible=(q:Point)=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y)&&Number.isFinite(q.z)&&(q.visibility??0)>=.20;
   const occludedHydrant=side&&(!usable(hip)||!usable(knee))&&partiallyVisible(hip)&&partiallyVisible(knee)&&usable(p[24-i])&&(usable(shoulder)||usable(opposite));
   if((!usable(hip)||!usable(knee))&&!occludedHydrant)continue;
   const elbow=p[14-i];
   const hand=usable(elbow)?elbow:wrist;
   const torso=dead?opposite:usable(shoulder)?shoulder:opposite;
   if(dead&&(!usable(hand)||!usable(opposite)))continue;
   if(!side&&!usable(torso))continue;
   const width=usable(p[24-i])?distance(hip,p[24-i]):0;
   const length=usable(torso)?distance(hip,torso):0;
   const scale=side?Math.max(width,length*.55):length;
   if(scale<.055)continue;
   const bend=usable(ankle)?angle(hip,knee,ankle):null;
   const across=(knee.x-hip.x)/scale;
   const down=(knee.y-hip.y)/scale;
   // Depth catches knee travel toward the lens. Require vertical lift too.
   const depth=side&&knee.z!=null&&hip.z!=null?(knee.z-hip.z)/scale:null;
   const handReach=dead&&usable(wrist)?(wrist.x-opposite.x)*Math.sign(opposite.x-hip.x)/scale:null;
   const reach=dead?(hand.x-opposite.x)*Math.sign(opposite.x-hip.x)/scale:0;
   if(!side&&Math.abs(hip.y-torso.y)>scale*.75)continue;
   valid=true;
   const arm=dead?(hand===wrist?1:2):0;
   const handHeight=dead?(opposite.y-hand.y)/scale:0;
   if(t-this.sides[i].seen>620)this.sides[i]=this.fresh();
   const leg=this.sides[i];leg.seen=t;
   const depthTravel=depth!==null&&leg.depth!==null?Math.abs(depth-leg.depth):0;
   const wristExtended=handReach!==null&&leg.handReach!==null&&handReach-leg.handReach>.32&&handReach>.2;
   const base=dead?down<-.2&&hand.y<opposite.y-scale*.14&&Math.abs(reach)<.65:
    side?down>.35&&Math.abs(across)<.85:down>.34&&angle(torso,hip,knee)<123;
   const start=base&&!wristExtended&&depthTravel<.36&&(!leg.ready||(Math.abs(down-leg.down)<.24&&
    (dead?(arm!==leg.arm||Math.abs(reach-leg.reach)<.26):!side||Math.abs(across-leg.across)<.27)));
   const rise=leg.down-down;
   const lateral=Math.abs(across-leg.across);
   const extended=arm===leg.arm&&(reach-leg.reach>(arm===1?.22:.12)&&reach>.1||leg.handHeight-handHeight>.27);
   const kneeTravel=down-leg.down;
   const lifted=dead?(kneeTravel>.17||(kneeTravel>.10&&lateral>.35)||(kneeTravel>-.08&&lateral>.35&&bend!==null&&bend>135))&&(extended||wristExtended):
    side?((!occludedHydrant&&(lateral>.33&&rise>.16||lateral>.15&&rise>.48))||(depthTravel>.45&&rise>.19))&&(bend===null||bend<165):
    angle(torso,hip,knee)>132&&rise>.28&&down<.36&&(bend===null||bend<155);
   const stage=start?'base':lifted?'lift':'';
   if(stage!==leg.stage){leg.stage=stage;leg.since=t;continue}
   if(t-leg.since<35)continue;
   if(start){
    if((dead||side)&&leg.loaded&&(t-leg.lift<(dead?90:145)||t-this.last<=(dead?300:430)))continue;
    if(leg.loaded&&t-leg.lift>=(dead?90:145)&&t-this.last>(dead?300:430)){
     this.count++;this.last=t;
     // The return is also the next starting position. Keep the other leg calibrated.
     leg.loaded=false;
     Object.assign(leg,{across,down,reach,arm,depth,handReach,handHeight});break;
    }
    if(!leg.ready)Object.assign(leg,{across,down,reach,arm,depth,handReach,handHeight});
    leg.ready=true;leg.loaded=false;
   }else if(lifted&&leg.ready&&!leg.loaded){leg.loaded=true;leg.lift=t}
  }
  const loaded=this.sides.some(l=>l.loaded&&t-l.seen<620);
  return {count:this.count,valid,phase:loaded?'loaded':'ready',cue:!valid?'Keep your whole body in view':loaded?'Return slowly to the starting position':id==='deadbug'?'Extend one leg and the opposite arm together':id==='kickback'?'Lift a bent knee behind you':'Raise a bent knee to the side'};
 }
}

// A side view can hide the far arm or the feet on a knees-down plank.
function plankPose(p:Point[]){
 let cue='Show your shoulder, elbow, hip and knee side-on.';
 let best=0;
 for(const i of [0,1]){
  const [s,e,w,h,k,a]=[11,13,15,23,25,27].map(n=>p[n+i]);
  if(!visible(s,e,h,k))continue;
  const size=distance(s,h);
  if(size<.09||Math.abs(s.y-h.y)>size*.65)continue;
  if(e.y-s.y<size*.22||e.y-s.y>size*.94||Math.abs(s.x-e.x)>size*.52||
    (visible(w)&&Math.abs(w.y-e.y)>size*.36)){
   if(best<1){best=1;cue='Show your elbows under your shoulders and forearms on the floor.'}
   continue;
  }
  if(angle(s,h,k)<148||distance(h,k)<size*.32){
   if(best<2){best=2;cue='Keep shoulders, hips and knees in line.'}
   continue;
  }
  const kneesDown=Math.abs(k.y-e.y)<size*.28&&k.y>h.y+size*.08;
  const extended=visible(a)&&angle(h,k,a)>142&&a.y>h.y-size*.15&&Math.abs(a.y-e.y)<size*.8;
  if(kneesDown||extended)return {ok:true,cue:kneesDown?'Knees-down plank detected. Breathe steadily.':'Plank detected. Breathe steadily.'};
  best=3;cue='Show your ankles or rest your knees on the floor.';
 }
 return {ok:false,cue};
}

// Accumulate only short intervals bracketed by two qualifying video frames.
export class HoldTimer {
 private last:number|null=null;
 private direction=0;
 private ms=0;
 reset(){this.last=null}
 update(id:ExerciseId,p:Point[],now:number){
  const stretch=id==='stretch';
  let plankCue='';
  let ok=false;
  if(stretch&&visible(p[11],p[12],p[23],p[24])){
   const dx=(p[11].x+p[12].x-p[23].x-p[24].x)/2;
   const height=(p[23].y+p[24].y-p[11].y-p[12].y)/2;
   const sign=Math.sign(dx);
   const i=visible(p[25])?0:1;
   const raised=[0,1].some(j=>visible(p[15+j])&&p[15+j].y<p[11+j].y-height*.35);
   ok=height>.08&&Math.abs(dx)>height*.12&&raised&&visible(p[25+i])&&p[25+i].y>p[23+i].y+height*.25;
   if(ok&&this.ms===0&&this.direction!==sign){this.direction=sign;this.last=null}
   ok=ok&&sign===(this.ms<30000?this.direction:-this.direction);
  }else if(id==='plank'){
   const pose=plankPose(p);
   ok=pose.ok;
   plankCue=pose.cue;
  }
  const limit=stretch?60000:30000;
  if(ok&&this.last!==null&&now>this.last&&now-this.last<=300)
   this.ms=Math.min(stretch&&this.ms<30000?30000:limit,this.ms+now-this.last);
  this.last=ok?now:null;
  return {seconds:Math.floor(this.ms/1000),valid:ok,cue:this.ms>=limit?'Hold complete':stretch&&this.ms>=30000?'Switch to the other side gently and hold.':stretch?'Face the camera, raise an arm and lean to one side.':plankCue};
 }
}
