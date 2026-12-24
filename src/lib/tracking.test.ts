import {describe,it,expect} from 'vitest';
import {angle,RepCounter,HoldTimer} from './tracking';
import type {Point} from './tracking';
function pose(degrees:number,visible=1){const points:Point[]=Array.from({length:33},()=>({x:0,y:0,visibility:visible}));points[23]={x:0,y:-1,visibility:visible};points[25]={x:0,y:0,visibility:visible};points[27]={x:Math.sin(degrees*Math.PI/180),y:-Math.cos(degrees*Math.PI/180),visibility:visible};return points;}
function hold(c:RepCounter,degrees:number,start:number,visible=1){for(let t=start;t<start+900;t+=70)c.update(pose(degrees,visible),t);}
describe('temporal rep counter',()=>{
 it('calculates a joint angle',()=>expect(angle({x:0,y:1},{x:0,y:0},{x:1,y:0})).toBeCloseTo(90));
 it('counts a full squat cycle only once',()=>{const c=new RepCounter('squat');hold(c,175,0);hold(c,95,1000);hold(c,175,2000);hold(c,175,3000);expect(c.count).toBe(1)});
 it('does not count stationary poses or partial reps',()=>{const c=new RepCounter('squat');hold(c,175,0);hold(c,140,1000);hold(c,175,2000);expect(c.count).toBe(0)});
 it('does not count a return after losing tracking',()=>{const c=new RepCounter('squat');hold(c,175,0);hold(c,95,1000);hold(c,95,2000,0);hold(c,175,3000);expect(c.count).toBe(0)});
 it('requires baseline before accepting a movement',()=>{const c=new RepCounter('squat');hold(c,95,0);hold(c,175,1000);expect(c.count).toBe(0)});
});

it('counts full floor push-ups but rejects partial bends',()=>{
 const c=new RepCounter('floor-pushup');
 function arm(degrees:number,start:number){for(let t=start;t<start+900;t+=70){const p=pose(175);p[11]={x:0,y:-1,visibility:1};p[13]={x:0,y:0,visibility:1};p[15]={x:Math.sin(degrees*Math.PI/180),y:-Math.cos(degrees*Math.PI/180),visibility:1};c.update(p,t);}}
 arm(175,0);arm(140,1000);arm(175,2000);expect(c.count).toBe(0);
 arm(90,3000);arm(175,4000);arm(175,5000);expect(c.count).toBe(1);
});

it('counts continuous squats without held end poses',()=>{
 const c=new RepCounter('squat');hold(c,168,0);
 for(let rep=0;rep<5;rep++)for(let i=0;i<=24;i++){const v=168-70*Math.sin(Math.PI*i/24);c.update(pose(v),1000+rep*1200+i*50);}
 expect(c.count).toBe(5);
});
it('uses the visible knee chain even when its shoulder is obscured',()=>{
 const c=new RepCounter('squat');
 for(const [v,start] of [[170,0],[100,1000],[170,2000]])for(let t=start;t<start+900;t+=70){const p=pose(v);p[11].visibility=.2;p[24].visibility=.2;p[26].visibility=.2;p[28].visibility=.2;c.update(p,t);}
 expect(c.count).toBe(1);
});
it('retains a partial cycle through a short camera dropout',()=>{
 const c=new RepCounter('squat');hold(c,170,0);hold(c,100,1000);c.update([],1900);c.update([],1980);hold(c,170,2050);expect(c.count).toBe(1);
});
it('rejects stationary jitter and isolated deep spikes',()=>{
 const c=new RepCounter('squat');hold(c,170,0);for(let t=1000;t<4000;t+=50)c.update(pose(t===2000?90:166+Math.sin(t)*4),t);expect(c.count).toBe(0);
});
it('does not bridge an unobserved long gap without invalid frames',()=>{
 const c=new RepCounter('squat');hold(c,170,0);hold(c,100,1000);hold(c,170,4000);expect(c.count).toBe(0);
});
it('adapts to an upright camera angle below 155 degrees',()=>{
 const c=new RepCounter('squat');hold(c,152,0);hold(c,105,1000);hold(c,152,2000);expect(c.count).toBe(1);
});

const pt=(x:number,y:number)=>({x,y,visibility:1});
for(const id of ['hydrant','kickback','deadbug'] as const){
 it(id+' requires a complete cycle and rejects tracking gaps',()=>{
  const c=new RepCounter(id);
  let t=0;
  function frames(lift:boolean){
   const p:Point[]=[];
   p[23]=pt(.45,.45);p[24]=pt(.65,.45);p[11]=pt(.15,.45);
   p[25]=pt(.45,.68);p[27]=pt(.68,.68);
   if(id==='deadbug'){
    p[12]=pt(.15,.45);p[16]=lift?pt(-.17,.45):pt(.15,.12);
    p[25]=lift?pt(.68,.45):pt(.45,.22);p[27]=lift?pt(.92,.45):pt(.68,.22);
   }else if(lift){
    p[25]=id==='hydrant'?pt(.25,.51):pt(.68,.45);
    p[27]=id==='hydrant'?pt(.25,.7):pt(.68,.22);
   }
   for(let i=0;i<7;i++)c.update(p,t+=80);
  }
  frames(true);frames(false);expect(c.count).toBe(0);
  frames(true);t+=1000;frames(false);expect(c.count).toBe(0);
  frames(true);frames(false);frames(false);expect(c.count).toBe(1);
 });
}
it('does not credit missing poses, long gaps, or repeated stretch sides',()=>{
 const timer=new HoldTimer();
 const p:Point[]=[];
 p[23]=pt(.4,.6);p[24]=pt(.6,.6);p[25]=pt(.4,.85);
 p[11]=pt(.5,.3);p[12]=pt(.7,.3);p[15]=pt(.5,.1);
 timer.update('stretch',p,0);timer.update('stretch',[],100);
 expect(timer.update('stretch',p,5000).seconds).toBe(0);
 for(let t=5100;t<=40000;t+=100)timer.update('stretch',p,t);
 expect(timer.update('stretch',p,40100).seconds).toBe(30);
});

it('tracks either side of a plank, including knees down with occluded feet',()=>{
 for(const i of [0,1]){
  const timer=new HoldTimer(),p:Point[]=[];
  p[11+i]=pt(.2,.4);p[13+i]=pt(.2,.6);p[23+i]=pt(.5,.46);p[25+i]=pt(.75,.59);
  for(let t=0;t<=1000;t+=100)timer.update('plank',p,t);
  expect(timer.update('plank',p,1000).seconds).toBe(1);
  p[23+i]=pt(.5,.19);
  expect(timer.update('plank',p,1100).valid).toBe(false);
  p[23+i]=pt(.5,.4);p[25+i]=pt(.7,.4);
  expect(timer.update('plank',p,1200).valid).toBe(false);
  p[27+i]=pt(.9,.4);
  expect(timer.update('plank',p,1500).valid).toBe(true);
  p[15+i]=pt(.2,.8);
  expect(timer.update('plank',p,1600).valid).toBe(false);
  expect(timer.update('plank',[],3000).seconds).toBe(1);
 }
});

for(const id of ['deadbug','hydrant','bridge'] as const){
 it(id+' tolerates covered ankles and rejects rest jitter',()=>{
  const c=new RepCounter(id);
  let time=0;
  function step(up:boolean){
   for(let j=0;j<8;j++){
    const p:Point[]=[];
    p[23]=pt(.45,.45+.002*Math.sin(j));p[24]=pt(.65,.45);p[12]=pt(.15,.45);
    p[25]=up?pt(.35,.57):pt(.45,.68);
    if(id==='deadbug'){
     p[14]=up?pt(.05,.4):pt(.15,.31);p[25]=up?pt(.61,.38):pt(.45,.22);
    }
    if(id==='bridge'){
     p[11]=pt(.15,.45);p[25]=pt(.75,.26);p[23].y-=up?.069:0;
    }
    c.update(p,time+=80);
   }
  }
  step(false);step(false);step(true);expect(c.count).toBe(0);
  step(false);expect(c.count).toBe(1);
 });
}

for(const id of ['squat','lunge','floor-pushup','pushup'] as const){
 it(id+' tracks ten continuous reps with brief turns and moderate visibility',()=>{
  const counter=new RepCounter(id);
  let t=0;
  for(let cycle=0;cycle<10;cycle++){
   for(const degrees of [161,160,149,136,124,119,123,135,149,159]){
    const p=pose(degrees,.48);
    if(id.includes('pushup'))[p[11],p[13],p[15]]=[p[23],p[25],p[27]];
    counter.update(p,t+=80);
   }
  }
  const end=pose(161,.48);
  if(id.includes('pushup'))[end[11],end[13],end[15]]=[end[23],end[25],end[27]];
  counter.update(end,t+=80);
  expect(counter.count).toBe(10);
 });
}

it('counts wall presses with an obscured wrist and visible hand',()=>{
 const c=new RepCounter('pushup');
 let t=0;
 for(const bend of [165,117,161,118,165]){
  for(let sample=0;sample<5;sample++){
   const p=pose(bend);
   p[11]=p[23];p[13]=p[25];p[15]=pt(0,0);p[15].visibility=.1;
   p[17]=p[19]=p[27];
   c.update(p,t+=70);
  }
 }
 expect(c.count).toBe(2);
});

for(const id of ['hydrant','kickback','deadbug'] as const){
 it(id+' alternates both legs despite imperfect visibility, without counting the resting leg',()=>{
  const c=new RepCounter(id);let t=0;
  for(const moving of [0,1,0,1]){
   for(const lift of [false,true,false]){
    for(let j=0;j<6;j++){
     const p:Point[]=[];
     for(const i of [0,1]){
      const x=.50+i*.035,active=i===moving&&lift;
      p[23+i]=pt(x,.46);p[11+i]=pt(.2,.45);
      p[25+i]=pt(x,.66);
      if(id==='deadbug'){
       p[25+i]=active?pt(.68,.325):pt(x,.25);
       p[16-i]=pt(.2,.15);p[16-i].visibility=active?.1:1;
       p[14-i]=active?pt(.09,.37):pt(.2,.32);
      }else if(id==='hydrant'&&active)p[25+i]=pt(x+(i?1:-1)*.14,.54);
      else if(id==='kickback'){
       p[27+i]=active?pt(.72,.25):pt(.7,.65);
       if(i===1)p[27+i].visibility=.21;
       if(active)p[25+i]=pt(.72,.46);
      }
     }
     c.update(p,t+=65);
    }
   }
  }
  expect(c.count).toBe(4);
 });
}

for(const id of ['deadbug','hydrant'] as const){
 it(id+' counts a foreshortened return on each side, never a static pose',()=>{
  const c=new RepCounter(id);let t=0;
  for(const i of [0,1,0,1]){
   for(const lift of [false,true,false]){
    for(let frame=0;frame<6;frame++){
     const p:Point[]=[];
     p[23+i]=pt(.5,.5);p[24-i]=pt(.56,.5);
     p[11+i]=pt(.2,.5);p[12-i]=pt(.2,.5);
     if(id==='deadbug'){
      p[25+i]=lift?pt(.70,.345):pt(.5,.30);
      p[14-i]=lift?pt(.17,.37):pt(.2,.34);
      p[16-i]=lift?pt(.06,.4):pt(.2,.21);
     }else{
      p[25+i]={...pt(.5,lift?.60:.70),z:lift?-.15:0};
      p[23+i].z=0;
     }
     c.update(p,t+=70);
    }
   }
  }
  expect(c.count).toBe(4);
 });
}

it('counts a bridge with visible hip travel even when the projected top angle stays below 130 degrees',()=>{
 const counter=new RepCounter('bridge');
 let time=0;
 for(const hipY of [.65,.57,.65]){
  for(let frame=0;frame<6;frame++){
   const points:Point[]=[];
   points[11]=pt(.20,.48);
   points[23]=pt(.50,hipY);
   points[25]=pt(.59,.35);
   counter.update(points,time+=70);
  }
 }
 expect(counter.count).toBe(1);
});

it('counts a near and partially hidden far hydrant leg from the side',()=>{
 const counter=new RepCounter('hydrant');
 let time=0;
 for(const leg of [0,1]){
  for(const lifted of [false,true,false]){
   for(let frame=0;frame<7;frame++){
    const points:Point[]=[];
    points[11]=pt(.22,.50);
    for(const side of [0,1]){
     const visibility=side===0?1:.27;
     const moving=side===leg&&lifted;
     points[23+side]={x:.50+side*.02,y:.50,z:0,visibility};
     points[25+side]={x:.50+side*.02,y:moving?.62:.70,z:moving?-.14:0,visibility};
    }
    counter.update(points,time+=70);
   }
  }
  expect(counter.count).toBe(leg+1);
 }
});

it('counts a dead bug when the opposite arm extends mostly vertically in the camera view',()=>{
 const counter=new RepCounter('deadbug');
 let time=0;
 for(const extending of [false,true,false]){
  for(let frame=0;frame<6;frame++){
   const points:Point[]=[];
   points[23]=pt(.52,.52);
   points[25]=pt(.52,extending?.45:.30);
   points[12]=pt(.22,.52);
   points[14]=pt(.21,extending?.46:.35);
   counter.update(points,time+=70);
  }
 }
 expect(counter.count).toBe(1);
});

describe('camera abs counters',()=>{
 for(const id of ['crunch','bicycle-crunch','leg-raise'] as const){
  for(const side of [0,1])it(id+' counts full cycles on side '+side+' and discards interrupted movement',()=>{
   const c=new RepCounter(id);
   let time=0;
   function frame(active:boolean){
    const points:Point[]=[];
    const p=(x:number,y:number)=>({x,y,visibility:1});
    points[11+side]=p(.25,id==='crunch'&&active?.55:.70);
    points[23+side]=p(.5,.70);
    points[25+side]=p(.65,active?.54:.70);
    points[27+side]=p(.8,active?.38:.70);
    points[14-side]=p(active?.62:.25,.54);
    return c.update(points,time+=240);
   }
   frame(true);expect(frame(false).count).toBe(0);
   frame(true);frame(true);expect(frame(false).count).toBe(1);
   frame(true);expect(frame(false).count).toBe(1);
   frame(true);frame(true);c.reset();expect(frame(false).count).toBe(1);
   frame(true);frame(true);c.update([],time+=700);expect(frame(false).count).toBe(1);
   frame(true);frame(true);c.update([],time+=80);expect(frame(false).count).toBe(2);
   for(let n=0;n<11;n++){frame(true);frame(true);frame(false)}
   expect(c.count).toBe(13);
  });
 }
});

it('keeps confirmed crunches across a side switch and rejects a different person returning',()=>{
 const c=new RepCounter('crunch');
 let time=0;
 function frame(lift:boolean,side:number,x:number){
  const points:Point[]=[];
  points[11+side]={x:x-.25,y:lift?.55:.7,visibility:1};
  points[23+side]={x,y:.7,visibility:1};
  return c.update(points,time+=230).count;
 }
 frame(false,0,.35);frame(true,0,.35);frame(true,0,.35);
 expect(frame(false,1,.36)).toBe(1);
 frame(true,1,.36);frame(true,1,.36);
 expect(frame(false,0,.85)).toBe(1);
 frame(true,0,.85);frame(true,0,.85);
 expect(frame(false,0,.85)).toBe(2);
 // Each adjacent displacement is small, but the returning hip is far from the baseline.
 frame(true,0,.72);frame(true,0,.59);
 expect(frame(false,0,.46)).toBe(2);
});

it('requires movement of the same elbow and knee pair for a bicycle crunch', () => {
 const counter = new RepCounter('bicycle-crunch');
 const points = Array.from({length: 33}, () => ({x: .5, y: .6, visibility: 1}));
 points[11].x = points[12].x = .3;
 points[25].x = .75;
 points[14].x = .35;
 points[26].x = .47;
 points[13].x = .42;
 for (const time of [0, 100, 200, 400]) {
  points[13].visibility = time === 0 || time === 400 ? 0 : 1;
  counter.update(points, time);
 }
 expect(counter.count).toBe(0);

 // A real contraction must also return on the same side before earning credit.
 points[13].visibility = 1;
 points[13].x = .2;
 counter.update(points, 600);
 points[13].x = .42;
 counter.update(points, 700);
 counter.update(points, 800);
 points[13].visibility = 0;
 expect(counter.update(points, 1000).count).toBe(0);
 points[13].visibility = 1;
 points[13].x = .2;
 expect(counter.update(points, 1100).count).toBe(1);
});
