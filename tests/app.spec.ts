import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('/');await page.evaluate(()=>localStorage.clear());await page.evaluate(()=>localStorage.setItem('booty.state.v1',JSON.stringify({version:1,credits:[],sessions:[],selectedApps:['instagram','tiktok','youtube'],selectAll:false,reminders:false,sound:true,onboarded:true,onboardingVersion:5})));await page.reload();});
test('dashboard, movement filter, exercise setup and exit',async({page})=>{await expect(page.getByRole('heading',{name:/Less scrolling/})).toBeVisible();await page.getByRole('button',{name:'Let’s earn some time'}).click();await page.getByRole('button',{name:'Glutes',exact:true}).click();await expect(page.getByRole('heading',{name:'Donkey kicks',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Dead bug',exact:true})).toHaveCount(0);await page.getByRole('button',{name:/SLOW & STEADY/}).click();await page.getByRole('button',{name:'Let’s move'}).click();await expect(page.getByRole('button',{name:'Start camera'})).toBeVisible();await page.getByRole('button',{name:'Back to exercises'}).click();});
test('select all persists and browser never claims enforcement',async({page})=>{await page.getByRole('button',{name:'Manage apps',exact:true}).click();await expect(page.getByText('You’re exploring the browser version')).toBeVisible();await page.getByRole('button',{name:'Select all',exact:true}).click();await expect(page.getByRole('checkbox',{checked:true})).toHaveCount(8);await page.reload();await page.getByRole('button',{name:'Manage apps',exact:true}).click();await expect(page.getByRole('checkbox',{checked:true})).toHaveCount(8);await page.getByRole('button',{name:'Preview a block'}).click();await expect(page.getByRole('dialog')).toBeVisible();await page.getByRole('button',{name:'Glute bridges',exact:true}).click();await expect(page.getByRole('button',{name:'Start camera'})).toBeVisible();});
test('camera denial is recoverable without awarding minutes',async({page})=>{await page.getByRole('button',{name:'Try glute bridges'}).click();await page.getByRole('button',{name:'Let’s move'}).click();await page.getByRole('button',{name:'Start camera'}).click();await expect(page.getByRole('alert')).toBeVisible({timeout:15000});await page.getByRole('button',{name:'Choose another movement'}).click();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('booty.state.v1')!).credits)).toEqual([]);});
test('mobile layout has no horizontal overflow and navigation works',async({page})=>{await page.setViewportSize({width:390,height:844});await expect(page.getByRole('navigation',{name:'Mobile navigation'})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);await page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'Your journey'}).click();await expect(page.getByRole('heading',{name:'Small steps. Real growth.'})).toBeVisible();await page.screenshot({path:'docs/booty-mobile.png',fullPage:true,animations:"disabled"});});
test('desktop overview screenshot and no page errors',async({page})=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize({width:1440,height:1050});await page.goto('/');await expect(page.getByRole('heading',{name:/Less scrolling/})).toBeVisible();await page.screenshot({path:'docs/booty-desktop.png',fullPage:true,animations:"disabled"});expect(errors).toEqual([]);});

// Feed synthetic landmarks through the real session loop without real camera access.
async function mockHold(page:import('@playwright/test').Page,stretch:boolean){
 await page.route(/mediapipe.*tasks.*vision/i,route=>route.fulfill({contentType:'application/javascript',body:`
 export const FilesetResolver={forVisionTasks:()=>({})};
 export const PoseLandmarker={createFromOptions:()=>({id:window.loads=(window.loads||0)+1,close(){},detectForVideo(){
  const p=Array.from({length:33},()=>({visibility:0}));
  const set=(n,x,y)=>p[n]={x,y,visibility:1};
  if(window.absStart){
   const active=Math.min(26,Math.floor((performance.now()-window.absStart)/600))%2;
   set(11,.25,window.absId==='crunch'&&active?.55:.70);set(23,.5,.70);
   set(25,.65,active?.54:.70);set(27,.8,active?.38:.70);set(14,active?.62:.25,.54);
  }else if(window.bridgeTest){
   const up=Math.min(window.maxFrames||16,Math.floor((performance.now()-window.bridgeTest)/600))%2;
   set(11,.15,.45);set(23,.45,up?.38:.45);set(25,.75,.26);
  }else if(${stretch}){
   const dx=window.reverse?-.09:.09;
   set(11,.4+dx,.3);set(12,.6+dx,.3);set(23,.4,.6);set(24,.6,.6);set(15,.5,.1);set(25,.4,.85);
  }else{
   set(11,.2,.4);set(13,.2,.6);set(15,.1,.6);set(23,.5,.4);set(25,.7,.4);set(27,.9,.4);
  }
  return {landmarks:[p]}
 }})};`}));
 await page.evaluate(()=>{
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>new MediaStream()}});
  HTMLVideoElement.prototype.play=async()=>{};
  Object.defineProperties(HTMLVideoElement.prototype,{readyState:{get:()=>4},currentTime:{get:()=>performance.now()/1000},videoWidth:{get:()=>32},videoHeight:{get:()=>32}});
 });
}
test('warm-up and standalone timer are removed from workouts',async({page})=>{
 await page.getByRole('button',{name:'Let’s earn some time'}).click();
 await expect(page.getByRole('heading',{name:'Dead bug'})).toBeVisible();
 await expect(page.getByText('Timer',{exact:true})).toHaveCount(0);
});

test('push-ups and squats are selectable from a blocked-app prompt',async({page})=>{
 await page.getByRole('button',{name:'Manage apps',exact:true}).click();
 await page.getByRole('button',{name:'Preview a block'}).click();
 await page.getByRole('button',{name:'Next exercise',exact:true}).click();await expect(page.getByText('2 / 11')).toBeVisible();
 for(let i=0;i<4;i++){await page.getByRole('button',{name:'Next exercise',exact:true}).click();await expect(page.getByText(`${i+3} / 11`)).toBeVisible();}
 await page.getByRole('button',{name:'Push-ups',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Push-ups',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Start camera'})).toBeVisible();
});

test('core filter includes both exercises and plank rest does not earn time',async({page})=>{
 await page.clock.install();await mockHold(page,false);await page.emulateMedia({reducedMotion:'reduce'});
 await page.getByRole('button',{name:'Let’s earn some time'}).click();
 await page.getByRole('button',{name:'Abs & core',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Dead bug',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Forearm plank',exact:true})).toBeVisible();
 for(const name of ['Crunches','Bicycle crunches','Leg raises']) await expect(page.getByRole('heading',{name,exact:true})).toBeVisible();
 await page.screenshot({path:'docs/core-exercises.png',fullPage:true});
 await page.getByRole('button',{name:/STEADY & STRONG/}).click();await page.getByRole('button',{name:'Let’s move'}).click();await page.getByRole('button',{name:'Start camera'}).click();
 await expect(page.locator('.countdown')).toBeVisible({timeout:18000});
 const finish=page.getByRole('button',{name:'I finished my plank · earn 1 minute'});
 await page.clock.runFor(13000);await page.getByRole('button',{name:'Pause for rest'}).click();await page.clock.runFor(60000);
 await expect(finish).toBeDisabled();await page.getByRole('button',{name:'Resume session'}).click();await page.clock.runFor(19000);await expect(finish).toBeDisabled();await page.clock.runFor(2000);await expect(finish).toBeEnabled();await finish.click();
 const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('booty.state.v1')!));expect(state.sessions[0]).toMatchObject({exercise:'plank',durationSeconds:30,reps:0,minutes:1});
 await expect(page.getByText('30 seconds logged. A moment for yourself.')).toBeVisible();
});

test('registration and reset controls remain available without forcing an account',async({page})=>{
 await page.getByRole('button',{name:/^Settings(?: & account)?$/}).click();
 await expect(page.getByRole('heading',{name:'Account & backup'})).toBeVisible();
 await page.getByRole('button',{name:'New here? Create an account'}).click();
 await expect(page.getByRole('button',{name:'Create account',exact:true})).toBeVisible();
 await expect(page.getByLabel('Password',{exact:true})).toHaveAttribute('minlength','8');
 await page.getByRole('button',{name:'Already have an account? Sign in'}).click();
 await page.getByRole('button',{name:'Forgot password?'}).click();
 await expect(page.getByRole('alert')).toHaveText('Enter your email first.');
});

test('camera video training is off by default and disabled for guests',async({page})=>{
 await page.getByRole('button',{name:'Try glute bridges'}).click();
 await page.getByRole('button',{name:'Let’s move'}).click();
 const check=page.getByRole('checkbox',{name:/Share this full set/});
 await expect(check).not.toBeChecked();
 await expect(check).toBeDisabled();
 await expect(page.getByText('Help improve tracking')).toHaveCount(0);
});

test('confirmed reps at zero camera count earn beyond a 30 minute balance',async({page})=>{
 await page.evaluate(()=>{
  const key='booty.state.v1',s=JSON.parse(localStorage.getItem(key)!);
  s.credits=[{sessionId:'old',minutes:30,expiresAt:Date.now()+600000}];
  s.ratio={minutes:5,reps:10};
  localStorage.setItem(key,JSON.stringify(s));
 });
 await page.reload();
 await page.getByRole('button',{name:'Try glute bridges'}).click();
 await page.getByRole('button',{name:'Let’s move'}).click();
 await page.getByRole('button',{name:'Enter completed reps'}).click();
 await page.getByLabel('Completed reps').fill('13');
 await page.getByRole('button',{name:/Confirm and earn · 6 min 30 sec/}).click();
 await expect(page.getByText(/36 min 30 sec/).first()).toBeVisible();
 await page.reload();
 const s=await page.evaluate(()=>JSON.parse(localStorage.getItem('booty.state.v1')!));
 expect(s.sessions[0]).toMatchObject({reps:13,minutes:6.5,mode:'guided'});
 expect(s.credits).toHaveLength(2);
});

test('multiple consecutive camera sessions share the detector and stop all streams',async({page})=>{
 test.setTimeout(120000);
 await page.emulateMedia({reducedMotion:'reduce'});
 // Keep the 60-second idle disposal timer independent of CI scheduling delays.
 await page.clock.install();
 await page.clock.pauseAt(new Date(Date.now()+2000));
 await mockHold(page,false);
 await page.evaluate(()=>{
  const w=window as any;w.starts=0;w.stops=0;
  navigator.mediaDevices.getUserMedia=async()=>{
   w.starts++;const stream=new MediaStream();
   stream.getTracks=()=>[{stop:()=>w.stops++} as MediaStreamTrack];
   return stream;
  };
 });
 await page.getByRole('button',{name:'Let’s earn some time'}).click();
 // Stress the lifecycle without waiting for animations between each mount.
 await page.evaluate(async()=>{
  const waitFor=(label:string)=>new Promise<HTMLButtonElement>(resolve=>{
   const observer=new MutationObserver(find);
   function find(){
    const el=Array.from(document.querySelectorAll('button')).find(b=>b.textContent?.includes(label));
    if(el){observer.disconnect();resolve(el)}
   }
   observer.observe(document.body,{subtree:true,childList:true,characterData:true});
   find();
  });
  for(let i=0;i<12;i++){
   (await waitFor('STEADY & STRONG')).click();
   (await waitFor('Let’s move')).click();
   (await waitFor('Start camera')).click();
   await waitFor('Pause for rest');
   (await waitFor('Back to exercises')).click();
  }
 });
 expect(await page.evaluate(()=>{const w=window as any;return [w.loads,w.starts,w.stops]})).toEqual([1,12,12]);
});

async function reviewEightReps(page:import('@playwright/test').Page){
 await page.clock.install();await mockHold(page,false);
 await page.getByRole('button',{name:'Try glute bridges'}).click();
 await page.getByRole('button',{name:'Let’s move'}).click();
 await expect(page.getByRole('checkbox',{name:/Share this full set/})).not.toBeChecked();
 await page.getByRole('button',{name:'Start camera'}).click();
 await expect(page.locator('.countdown')).toBeVisible({timeout:18000});
 await page.clock.runFor(3500);
 await page.evaluate(()=>{(window as any).bridgeTest=performance.now()});
 await page.clock.runFor(10000);
 await page.getByRole('button',{name:/Save reps · 8 min/}).click();
}

test('save an eight-rep bridge set on exit',async({page})=>{
 await reviewEightReps(page);
 await page.getByRole('button',{name:/Confirm and earn/}).click();
 const s=await page.evaluate(()=>JSON.parse(localStorage.getItem('booty.state.v1')!));
 expect(s.sessions[0]).toMatchObject({exercise:'bridge',reps:8,minutes:8});
});


test('verified opt-in saves one silent clip and resets for the next set',async({page})=>{
 test.setTimeout(45000);
 await page.route('**/src/components/TrainingVideo.tsx*',async route=>{
  const original=await route.fetch();
  const body=(await original.text()).replace(/import .*? from "\/src\/lib\/firebase\.ts[^"]*";/, `
    const auth={currentUser:{uid:'test',emailVerified:true}};const trainingAvailable=async()=>true;
    async function saveClip(uid,id,blob,labels){window.saved={uid,id,size:blob.size,type:blob.type,labels}}
  `);
  await route.fulfill({response:original,body});
 });
 await page.reload();
 await mockHold(page,false);
 await page.evaluate(()=>{
  const canvas=document.createElement('canvas');
  canvas.width=320;canvas.height=240;
  const ctx=canvas.getContext('2d')!;
  setInterval(()=>{ctx.fillStyle='red';ctx.fillRect(0,0,Math.random()*320,240)},60);
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{getUserMedia:async()=>canvas.captureStream(12)}});
 });
 const start=async()=>{
  await page.getByRole('button',{name:'Try glute bridges'}).click();
  await page.getByRole('button',{name:'Let’s move'}).click();
 };
 await start();
 const check=page.getByRole('checkbox',{name:/Share this full set/});
 await expect(check).not.toBeChecked();
 await check.check();
 await page.getByRole('button',{name:'Start camera'}).click();
 await expect(page.getByText('Recording training video…')).toBeVisible({timeout:8500});
 await page.waitForTimeout(12500);
 expect(await page.evaluate(()=>(window as any).saved)).toBeUndefined();
 await page.getByRole('button',{name:'Enter completed reps'}).click();
 await page.getByRole('spinbutton',{name:'Completed reps'}).fill('6');
 await page.getByRole('button',{name:/Confirm and earn/}).click();
 await expect.poll(()=>page.evaluate(()=>(window as any).saved?.size)).toBeGreaterThan(0);
 expect(await page.evaluate(()=>(window as any).saved)).toMatchObject({uid:'test',id:'bridge',labels:{detectedReps:0,confirmedReps:6}});
 await page.reload();await start();await expect(check).not.toBeChecked();
});
test('continue past ten and save 13 camera reps',async({page})=>{
 await page.clock.install();await mockHold(page,false);
 await page.getByRole('button',{name:'Try glute bridges'}).click();
 await page.getByRole('button',{name:'Let’s move'}).click();
 await expect(page.getByRole('checkbox',{name:/Share this full set/})).not.toBeChecked();
 await page.getByRole('button',{name:'Start camera'}).click();
 await expect(page.locator('.countdown')).toBeVisible({timeout:18000});
 await page.clock.runFor(3500);
 await page.evaluate(()=>{(window as any).maxFrames=26;(window as any).bridgeTest=performance.now()});
 await page.clock.runFor(16000);
 await page.getByRole('button',{name:/Save reps · 13 min/}).click();
 await page.getByRole('button',{name:/Confirm and earn/}).click();
 const s=await page.evaluate(()=>JSON.parse(localStorage.getItem('booty.state.v1')!));
 expect(s.sessions[0]).toMatchObject({exercise:'bridge',reps:13,minutes:13});
});



test('discarding a rep set leaves history and credits unchanged',async({page})=>{
 const read=()=>page.evaluate(()=>{
  const {credits,sessions}=JSON.parse(localStorage.getItem('booty.state.v1')!);
  return {credits,sessions};
 });
 const before=await read();
 await reviewEightReps(page);
 await expect(page.getByLabel('Completed reps')).toHaveValue('8');
 await page.getByRole('button',{name:'Discard set'}).click();
 await expect(page.getByRole('button',{name:'Try glute bridges'})).toBeVisible();
 await page.reload();
 expect(await read()).toEqual(before);
});

test('a corrected zero crunch set is saved as self-reported without credit',async({page})=>{
 await page.getByRole('button',{name:'Let’s earn some time'}).click();
 await page.getByRole('button',{name:'Abs & core',exact:true}).click();
 await page.getByRole('heading',{name:'Crunches',exact:true}).click();
 await page.getByRole('button',{name:'Let’s move'}).click();
 await page.getByRole('button',{name:'Enter completed reps'}).click();
 await expect(page.getByRole('button',{name:/Confirm and earn/})).toBeDisabled();
 await page.getByLabel('Completed reps').fill('0');
 await page.getByRole('button',{name:/Confirm and earn/}).click();
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('booty.state.v1')!).sessions[0])).toMatchObject({exercise:'crunch',mode:'guided',reps:0,minutes:0});
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('booty.state.v1')!).credits)).toHaveLength(0);
});

for(const [id,name] of [['crunch','Crunches'],['bicycle-crunch','Bicycle crunches'],['leg-raise','Leg raises']]){
 test(id+' camera counts 13 returns and rapid confirmation credits once',async({page})=>{
  await page.clock.install();
  await mockHold(page,false);
  await page.getByRole('button',{name:'Let’s earn some time'}).click();
  await page.getByRole('button',{name:'Abs & core',exact:true}).click();
  await page.getByRole('heading',{name,exact:true}).click();
  await page.getByRole('button',{name:'Let’s move'}).click();
  await page.getByRole('button',{name:'Start camera'}).click();
  await expect(page.locator('.countdown')).toBeVisible({timeout:18000});
  await page.clock.runFor(3500);
  await page.evaluate(id=>{Object.assign(window,{absId:id,absStart:performance.now()})},id);
  await page.clock.runFor(16000);
  if(id==='crunch'){
   await page.locator('.locale-picker:visible').first().click();
   await page.getByRole('button',{name:'Українська'}).click();
   await expect(page.locator('html')).toHaveAttribute('lang','uk-UA');
   await page.locator('.locale-picker:visible').first().click();
   await page.getByRole('button',{name:'English'}).click();
   await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:true});
    document.dispatchEvent(new Event('visibilitychange'));
    Reflect.deleteProperty(document,'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
   });
   await expect(page.locator('video').first()).toHaveJSProperty('srcObject',null);
   expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('booty.state.v1')!).sessions)).toEqual([]);
   await page.getByRole('button',{name:'Try again'}).click();
   await expect(page.locator('.countdown')).toBeVisible();
   await page.clock.runFor(3500);
  }
  await page.getByRole('button',{name:/Save reps · 13 min/}).click();
  await page.getByRole('button',{name:/Confirm and earn/}).evaluate(button=>{
   (button as HTMLButtonElement).click();
   (button as HTMLButtonElement).click();
  });
  const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('booty.state.v1')!));
  expect(state.sessions).toHaveLength(1);
  expect(state.sessions[0]).toMatchObject({exercise:id,mode:'camera',reps:13,minutes:13});
  expect(state.credits).toHaveLength(1);
 });
}
