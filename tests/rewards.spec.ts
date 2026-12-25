import pack from '../src/lib/voice-pack.json' with {type:'json'};
import {test,expect} from '@playwright/test';
test('welcome rate persists and changes exercise rewards',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.getByRole('button',{name:'Continue without an account'}).click();
 await page.getByRole('button',{name:'15 min',exact:true}).click();
 await expect(page.getByRole('slider',{name:'Minutes earned for 10 reps'})).toHaveValue('15');await page.reload();await page.getByRole('button',{name:'Continue without an account'}).click();
 await expect(page.getByRole('button',{name:'15 min',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'Skip'}).click();
 await expect(page.getByText('10 reps = 15 min',{exact:false})).toBeVisible();
 await page.getByRole('button',{name:'Let’s earn some time'}).click();await page.getByRole('button',{name:/SLOW & STEADY/}).click();await page.getByRole('button',{name:'Let’s move'}).click();await expect(page.getByText('15 min',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Back to exercises'}).click();await page.getByRole('button',{name:'Settings',exact:true}).click();
 await page.getByRole('button',{name:'5 min',exact:true}).click();await page.reload();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('booty.state.v1')!).minutesPerTenReps)).toBe(5);
});
test('protected native resume opens swipe picker without granting access',async({page})=>{
 await page.addInitScript(()=>{
  const w=window as any;w.request=location.search==='?shield';w.starts=0;Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{w.starts++;throw new DOMException('Denied','NotAllowedError')}}});w.nativeCalls=[];w.passUntil=0;w.webkit={messageHandlers:{bridge:{postMessage:()=>{}}}};
  localStorage.setItem('booty.state.v1',JSON.stringify({version:1,credits:[],sessions:[],selectedApps:[],onboardingVersion:5,minutesPerTenReps:20}));
  w.Capacitor={PluginHeaders:[{name:'Protection',methods:['status','activatePass','blockNow'].map(name=>({name,rtype:'promise'}))}],nativePromise:async(_p:string,method:string,options:any)=>{w.nativeCalls.push(method);if(method==="blockNow")w.passUntil=0;const startCounter=options?.consumeLaunch&&w.request;if(startCounter)w.request=false;return {startCounter,available:true,authorized:true,enabled:true,selectedCount:2,allApps:false,passUntil:w.passUntil}}};
 });
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/');
 await expect(page.getByRole('dialog',{name:'Choose an exercise to earn time'})).toBeVisible();
 await page.getByRole('button',{name:'Next exercise'}).click();await expect(page.getByText('2 / 11')).toBeVisible();
 await page.screenshot({path:'docs/swipe-exercises.png',animations:'disabled'});
 await page.getByRole('button',{name:'Bodyweight squats',exact:true}).click();await expect(page.getByRole('button',{name:'Try again'})).toBeVisible();
 await page.evaluate(()=>window.dispatchEvent(new Event('reps:resume')));await expect(page.getByRole('dialog')).toHaveCount(0);
 expect(await page.evaluate(()=>(window as any).nativeCalls.includes('activatePass'))).toBe(false);
 await page.getByRole('button',{name:'Switch exercise'}).click();
 await expect(page.getByRole('dialog')).toBeVisible();
 await page.evaluate(()=>{(window as any).request=true;window.dispatchEvent(new Event('reps:resume'))});
 await expect(page.getByRole('dialog')).toBeVisible();
 expect(await page.evaluate(()=>(window as any).starts)).toBe(1);
 await page.getByRole('button',{name:'Bodyweight squats',exact:true}).click();
 await expect(page.getByRole('button',{name:'Try again'})).toBeVisible();
 expect(await page.evaluate(()=>(window as any).starts)).toBe(2);
 await page.getByRole('button',{name:'Switch exercise'}).click();
 await page.getByText('Not now. Take a breath.').click();await page.evaluate(()=>{(window as any).passUntil=Date.now()+300000;window.dispatchEvent(new Event('reps:resume'))});await expect(page.getByRole('dialog')).toHaveCount(0);
 await page.getByRole('button',{name:'Pass active',exact:true}).click();await expect(page.getByRole('button',{name:'Pass already active'})).toBeDisabled();await expect(page.getByText(/Unlocked · [45]:[0-9]{2} remaining/)).toBeVisible();
 await page.getByRole('button',{name:'End pass & block now'}).click();
 await expect(page.getByText('Reapply blocking')).toBeVisible();
 expect(await page.evaluate(()=>(window as any).nativeCalls.includes('activatePass'))).toBe(false);

 await page.goto('/?shield');
 await expect(page.getByRole('dialog')).toBeVisible();
 expect(await page.evaluate(()=>(window as any).starts)).toBe(0);
});
test('personal totals separate users, reps and holds',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/');
 await page.evaluate(()=>{
  const sessions=['squat','squat','plank','squat'].map((exercise,i)=>({exercise,id:String(i),date:new Date().toISOString(),minutes:1,owner:i===3?'someone-else':'guest',reps:i===2?0:5,durationSeconds:i===2?30:undefined}));
  localStorage.setItem('booty.state.v1',JSON.stringify({version:1,credits:[],sessions,selectedApps:[],onboardingVersion:5}));
 });
 await page.reload();await page.getByRole('button',{name:'Your journey',exact:true}).click();
 await expect(page.locator('.totals .settings-detail').filter({hasText:'Bodyweight squats'})).toContainText('10 reps');
 await expect(page.locator('.totals .settings-detail').filter({hasText:'Forearm plank'})).toContainText('30 sec');
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 await expect(page.getByText('Apps to pause')).toBeVisible();
 await page.getByText('Set a custom ratio').click();
 await page.getByRole('spinbutton',{name:'Reps'}).fill('8');
 await page.getByRole('spinbutton',{name:'Minutes'}).fill('5');
 await page.getByRole('button',{name:'Save ratio'}).click();
 await expect(page.getByText('Your rule · 8 reps = 5 min')).toBeVisible();
 await page.getByRole('checkbox',{name:/Voice coach/}).uncheck();
 await page.reload();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('booty.state.v1')!).sound)).toBe(false);
});

test('older iOS asks once for alerts and shows actual coach output',async({page})=>{
 await page.addInitScript(()=>{
  const w=window as any;w.asks=0;w.webkit={messageHandlers:{bridge:{postMessage:()=>{}}}};
  localStorage.setItem('booty.state.v1',JSON.stringify({version:1,credits:[],sessions:[],selectedApps:[],onboardingVersion:5}));
  w.Capacitor={PluginHeaders:[{name:'Protection',methods:['status','exerciseAlerts','coach','coachVoices'].map(name=>({name,rtype:'promise'}))}],nativePromise:async(_p:string,method:string,options:any)=>{
   if(method==='coachVoices')return {voices:[{id:'voice-'+options.language,name:'Test voice'}]};
   if(method==='coach')w.spoken=options;
   if(method==='exerciseAlerts'){w.asks++;return {granted:true}}
   if(method==='coach')return {route:'Test headphones',volume:0.45};
   return {available:true,authorized:true,enabled:true,selectedCount:2,allApps:false,alerts:!!w.asks,askAlerts:!w.asks,directLaunch:false}
  }};
 });
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await page.getByText('Not now. Take a breath.').click();
 await page.getByRole('button',{name:'Settings',exact:true}).click();
 await expect(page.getByText('Workout banners enabled')).toBeVisible();
 await page.getByRole('button',{name:'Test coach voice'}).click();
 await expect(page.getByText('Test headphones · 45% media volume')).toBeVisible();
 for(const gender of ['Male','Female','Male']){
  await page.getByRole('button',{name:gender,exact:true}).click();
  await page.getByRole('button',{name:'Test coach voice'}).click();
  const spoken=await page.evaluate(()=>(window as any).spoken);
  expect(spoken.gender).toBe(gender.toLowerCase());
  expect(spoken.clip).toBeTruthy();
  expect(spoken.clip).toBe((pack[gender==='Male'?'male:en-US':'female:en-US'] as Record<string,string>)[spoken.phrase]);
 }
 expect(await page.evaluate(()=>localStorage.getItem('coach.gender'))).toBe('male');
 for(const [locale,word] of [['uk-UA','Стеж'],['ru-RU','технику']]){
  await page.getByLabel('Coach language').selectOption(locale);
  await page.getByRole('combobox',{name:'Coach voice'}).selectOption('voice-'+locale);
  await page.getByRole('button',{name:'Test coach voice'}).click();
  expect(await page.evaluate(()=>(window as any).spoken)).toMatchObject({language:locale,voiceId:'voice-'+locale,phrase:expect.stringContaining(word)});
 }
 await page.getByLabel('Coach language').selectOption('en-US');
 await expect(page.getByRole('combobox',{name:'Coach voice'})).toHaveCount(0);
 await page.getByRole('button',{name:'Test coach voice'}).click();
 const english=await page.evaluate(()=>(window as any).spoken);
 expect(english).toMatchObject({language:'en-US',gender:'male',clip:expect.any(String)});
 expect(english.clip).toBe((pack['male:en-US'] as Record<string,string>)[english.phrase]);
 await page.evaluate(()=>window.dispatchEvent(new Event('reps:resume')));
 await expect(page.getByRole('dialog',{name:'Choose an exercise to earn time'})).toBeVisible();
 expect(await page.evaluate(()=>(window as any).asks)).toBe(1);
});

test('an empty bank shows a running pass separately and checks protection at expiry',async({page})=>{
 await page.clock.install();
 await page.addInitScript(()=>{
  const w=window as any;w.webkit={messageHandlers:{bridge:{postMessage:()=>{}}}};
  localStorage.setItem('booty.state.v1',JSON.stringify({version:1,credits:[],sessions:[],selectedApps:[],onboardingVersion:5}));
  w.checks=0;
  w.Capacitor={PluginHeaders:[{name:'Protection',methods:[{name:'status',rtype:'promise'}]}],nativePromise:async()=>{
   w.checks++;w.until??=Date.now()+10000;
   return {available:true,authorized:true,enabled:true,selectedCount:2,allApps:false,passUntil:Date.now()<w.until?w.until:0}
  }};
 });
 await page.goto('/');
 await expect(page.getByText(/Unlocked · 0:/)).toBeVisible();
 const checks=await page.evaluate(()=>(window as any).checks);
 await page.clock.runFor(11000);
 await expect(page.getByText('Blocking on')).toBeVisible();
 expect(await page.evaluate(()=>(window as any).checks)).toBeGreaterThan(checks);
});

for(const allApps of [false,true])test('custom duration unlocks the full blocking scope, allApps='+allApps,async({page})=>{
 await page.addInitScript((allApps)=>{
  const w=window as any;w.webkit={messageHandlers:{bridge:{postMessage:()=>{}}}};
  localStorage.setItem('booty.state.v1',JSON.stringify({version:1,credits:[{sessionId:'x',minutes:12.5,expiresAt:Date.now()+600000}],sessions:[],selectedApps:[],onboardingVersion:5}));
  w.Capacitor={PluginHeaders:[{name:'Protection',methods:['status','activatePass','notificationSettings'].map(name=>({name,rtype:'promise'}))}],nativePromise:async(_:string,m:string,o:any)=>{
   if(m==='notificationSettings')w.settings=true;
   if(m==='activatePass')w.pass=o;
   return {available:true,authorized:true,enabled:true,alerts:false,askAlerts:false,selectedCount:allApps?0:2,allApps,passUntil:w.pass?Date.now()+w.pass.seconds*1000:0}
  }};
 },allApps);
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 await expect(page.getByText('Enable banners in iPhone Settings')).toHaveCount(0);
 if(allApps)await page.getByRole('button',{name:'Not now. Take a breath.'}).click();
 const unlockEntry=allApps?page:page.getByRole('dialog',{name:'Choose an exercise to earn time'});
 await unlockEntry.getByRole('button',{name:'Choose unlock time'}).click();
 const input=page.getByRole('spinbutton',{name:'Minutes to unlock'});
 await input.fill('13');
 await expect(page.getByRole('button',{name:'Unlock apps',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'Use full balance'}).click();
 await expect(input).toHaveValue('12.5');
 await input.fill('7.5');
 await page.getByRole('button',{name:'Unlock · 7 min 30 sec'}).click();
 await expect(page.getByRole('dialog',{name:'Your time bank'})).toHaveCount(0);
 await expect(page.getByText(/Unlocked · 7:/)).toBeVisible();
 expect(await page.evaluate(()=>[(window as any).pass.seconds,JSON.parse(localStorage.getItem('booty.state.v1')!).credits[0]?.minutes,!!(window as any).settings])).toEqual([450,5,false]);
});

test('emergency pass only charges after confirmation and native success',async({page})=>{
 await page.addInitScript(()=>{
  const w=window as any;w.webkit={messageHandlers:{bridge:{postMessage:()=>{}}}};w.tries=0;
  if(!localStorage.getItem('booty.state.v1'))localStorage.setItem('booty.state.v1',JSON.stringify({version:1,credits:[],sessions:[],selectedApps:[],onboardingVersion:5}));
  w.Capacitor={PluginHeaders:[{name:'Protection',methods:['status','activatePass'].map(name=>({name,rtype:'promise'}))}],nativePromise:async(_:string,m:string,o:any)=>{
   if(m==='activatePass'){if(++w.tries===1)throw Error('Unavailable');w.pass=o}
   return {available:true,authorized:true,enabled:true,selectedCount:2,allApps:false,passUntil:w.pass?Date.now()+w.pass.seconds*1000:0,lastRequestId:w.pass?.requestId}
  }};
 });
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 const modal=page.getByRole('dialog');
 const open=()=>modal.getByRole('button',{name:'Emergency unlock'}).click();
 await open();await modal.getByRole('button',{name:'Cancel'}).click();
 expect(await page.evaluate(()=>(window as any).tries)).toBe(0);
 await open();await modal.getByRole('button',{name:'5 min',exact:true}).click();
 await expect(modal.getByText('-5 min',{exact:true})).toBeVisible();
 await page.screenshot({path:'docs/emergency-unlock.png',animations:'disabled'});
 const confirm=modal.getByRole('button',{name:'Unlock for 5 min'});
 await confirm.click();await expect(modal.getByRole('alert')).toContainText('unchanged');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('booty.state.v1')!).debt??0)).toBe(0);
 await confirm.click();await expect(page.getByText(/Unlocked · [45]:/)).toBeVisible();
 expect(await page.evaluate(()=>[(window as any).pass.seconds,JSON.parse(localStorage.getItem('booty.state.v1')!).debt])).toEqual([300,5]);
 await page.reload();await open();await expect(modal.getByText('-8 min',{exact:true})).toBeVisible();
 // Viewing the next offer must not activate a pass or increase existing debt.
 expect(await page.evaluate(()=>[(window as any).tries,JSON.parse(localStorage.getItem('booty.state.v1')!).debt])).toEqual([0,5]);
});

test('a seconds-based rate survives reload and appears in the bank',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Continue without an account'}).click();
 await page.getByRole('spinbutton',{name:'Reps'}).fill('8');
 await page.getByRole('spinbutton',{name:'Minutes'}).fill('0');
 await page.getByRole('spinbutton',{name:'Seconds'}).fill('45');
 await page.getByRole('button',{name:'Save ratio'}).click();
 await page.reload();await page.getByRole('button',{name:'Continue without an account'}).click();
 await expect(page.getByText('Your rule · 8 reps = 45 sec')).toBeVisible();
 await page.getByRole('button',{name:'Skip'}).click();
 await page.getByRole('button',{name:'Your minutes, explained'}).click();
 await expect(page.getByRole('button',{name:/Rep conversion rate · 10 → 56 sec/})).toBeVisible();
});

test('a shield request wins over stale status and the confirmed set unlocks on one tap',async({page})=>{
 await page.addInitScript(()=>{
  const w=window as any;
  w.webkit={messageHandlers:{bridge:{postMessage:()=>{}}}};
  w.passes=[];
  localStorage.setItem('booty.state.v1',JSON.stringify({version:1,credits:[],sessions:[],selectedApps:[],onboardingVersion:5}));
  w.Capacitor={PluginHeaders:[{name:'Protection',methods:['status','activatePass','syncBank'].map(name=>({name,rtype:'promise'}))}],nativePromise:async(_:string,m:string,o:any)=>{
   if(m==='syncBank')return;
   if(m==='activatePass')w.passes.push(o);
   const pass=w.passes[0];
   return {available:true,authorized:true,enabled:!!w.ready,startCounter:!!o?.consumeLaunch,selectedCount:1,allApps:false,passUntil:pass?Date.now()+300000:0,lastRequestId:pass?.requestId};
  }};
 });
 await page.goto('/');
 await expect(page.getByRole('dialog',{name:'Choose an exercise to earn time'})).toBeVisible();
 await page.evaluate(()=>{(window as any).ready=true;window.dispatchEvent(new Event('reps:resume'))});
 await page.getByRole('button',{name:'Glute bridges',exact:true}).click();
 await page.getByRole('button',{name:'Enter completed reps'}).click();
 await page.getByLabel('Completed reps').fill('12');
 await page.getByRole('button',{name:/Confirm and earn/}).click();
 await page.getByRole('button',{name:/Unlock apps · 5 min/}).click();
 await expect(page.getByText(/Unlocked · [45]:/)).toBeVisible();
 expect(await page.evaluate(()=>[(window as any).passes.length,JSON.parse(localStorage.getItem('booty.state.v1')!).credits[0].minutes])).toEqual([1,7]);
});
