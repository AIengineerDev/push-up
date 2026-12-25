import {test,expect} from '@playwright/test';
test('first launch explains the flow, offers registration and immediately opens app choices',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await page.evaluate(()=>localStorage.clear());await page.reload();
 await expect(page.getByRole('heading',{name:/Move first.*Scroll later/})).toBeVisible();
 await page.screenshot({path:'docs/onboarding-welcome.png',animations:'disabled',fullPage:true});
 
 await expect(page.getByRole('button',{name:'Create account',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Continue without an account'}).click();
 await expect(page.getByRole('slider')).toBeVisible();
 await page.getByRole('button',{name:'Choose my apps'}).click();
 await expect(page.getByRole('dialog',{name:'Choose apps to protect'})).toBeVisible();
 await page.getByRole('button',{name:/All eligible apps/}).click();
 await expect(page.getByRole('button',{name:/All eligible apps/})).toHaveAttribute('aria-pressed','true');
 await page.screenshot({path:'docs/onboarding-apps.png',animations:'disabled',fullPage:true});
 await page.getByRole('button',{name:'Set up protection later'}).click();await expect(page.locator('.move-grid button')).toHaveCount(11);await page.getByRole('button',{name:'Skip'}).click();
 await expect(page.getByRole('heading',{name:/Less scrolling/})).toBeVisible();await page.reload();
 await expect(page.getByRole('heading',{name:/Less scrolling/})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.screenshot({path:'docs/energy-dashboard.png',animations:'disabled',fullPage:true});
});
test('native bridge failure is not mislabelled as browser mode',async({page})=>{
 await page.addInitScript(()=>{(window as any).webkit={messageHandlers:{bridge:{postMessage:()=>{}}}}});
 await page.goto('/');await page.evaluate(()=>localStorage.setItem('booty.state.v1',JSON.stringify({version:1,credits:[],sessions:[],selectedApps:[],onboardingVersion:5})));await page.reload();
 await page.getByRole('button',{name:'Manage apps',exact:true}).click();
 await expect(page.getByText('Screen Time needs attention')).toBeVisible();
 await expect(page.getByText('You’re exploring the browser version')).toHaveCount(0);
});
test('native setup retries permission denial and protects only after confirmation',async({page})=>{
 await page.addInitScript(()=>{
  const w=window as any;let attempts=0;let status={available:true,authorized:false,enabled:false,selectedCount:0,allApps:false};w.nativeCalls=[];
  w.webkit={messageHandlers:{bridge:{postMessage:()=>{}}}};
  w.Capacitor={PluginHeaders:[{name:'Protection',methods:['status','authorize','pickApps','configure'].map(name=>({name,rtype:'promise'}))}],nativePromise:async(_plugin:string,method:string,options:any)=>{
   w.nativeCalls.push(method);
   if(method==='authorize'){if(++attempts===1)throw new Error('Permission denied. Try again.');status.authorized=true;}
   if(method==='pickApps')status.selectedCount=2;
   if(method==='configure')status={...status,...options};
   return {...status};
  }};
 });
 await page.goto('/');await page.getByRole('button',{name:'Continue without an account'}).click();await page.getByRole('button',{name:'Choose my apps'}).click();
 await page.getByRole('button',{name:'Open app picker'}).click();await expect(page.getByRole('alert')).toContainText('Permission denied');
 await expect(page.getByRole('button',{name:'Protect my focus'})).toBeDisabled();
 await page.getByRole('button',{name:'Open app picker'}).click();await expect(page.getByRole('button',{name:/2 apps \/ groups selected/})).toBeVisible();
 expect(await page.evaluate(()=>(window as any).nativeCalls.includes('configure'))).toBe(false);
 await page.getByRole('button',{name:'Protect my focus'}).click();await page.getByRole('button',{name:'Skip'}).click();await expect(page.getByRole('heading',{name:/Less scrolling/})).toBeVisible();
 expect(await page.evaluate(()=>(window as any).nativeCalls.filter((m:string)=>m==='configure').length)).toBe(1);
});

test('account first, skip and select a workout',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');
 const click=async(name:string|RegExp)=>page.getByRole('button',{name,exact:true}).click();
 await click('Sign in');
 await expect(page.getByRole('button',{name:'Sign in & continue'})).toBeVisible();
 await click('Sign up');await click('Continue without an account');
 await click('Choose my apps');await click('Set up protection later');
 await click(/Bodyweight squats/);await click('Start workout');
 await expect(page.getByRole('dialog',{name:'Bodyweight squats',exact:true})).toBeVisible();
 await click('Let’s move');
 await expect(page.getByRole('button',{name:/Start camera/})).toBeVisible();
 await page.evaluate(()=>localStorage.clear());await page.reload();await click('Skip');
 await expect(page.getByRole('heading',{name:/Less scrolling/})).toBeVisible();
});

test('app language survives a restart and works during setup',async({page})=>{
 await page.setViewportSize({width:375,height:812});await page.goto('/');
 await expect(page.getByRole('button',{name:'App language'})).toHaveAttribute('aria-expanded','false');
 await page.locator('.locale-picker').click();
 await page.getByRole('button',{name:'Українська'}).click();
 await page.reload();await expect(page.getByRole('heading',{name:/Спершу рух/})).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('lang','uk-UA');
 await page.screenshot({path:test.info().outputPath('r16-uk.png'),animations:'disabled',fullPage:true});
 
 await expect(page.locator('.locale-picker')).toHaveAttribute('aria-expanded','false');
 await page.locator('.locale-picker').click();
 await page.getByRole('button',{name:'Русский'}).click();
 await expect(page.getByRole('button',{name:'Создать аккаунт',exact:true})).toBeVisible();
});

test('iOS registration offers all three providers without requiring credentials to browse',async({page})=>{
 await page.addInitScript(()=>{
  const w=window as any;
  w.webkit={messageHandlers:{bridge:{postMessage:()=>{}}}};
  w.Capacitor={getPlatform:()=>'ios',isNativePlatform:()=>true,PluginHeaders:[],nativePromise:async()=>({})};
 });
 await page.goto('/');
 
 for(const name of ['Sign in with Google','Sign in with Apple','Create account']){
  await expect(page.getByRole('button',{name,exact:true})).toBeVisible();
 }
 await expect(page.getByLabel('Email',{exact:true})).toBeVisible();
});

test('Google picker can be cancelled, retried and timed out on iOS',async({page})=>{
 await page.clock.install();
 await page.addInitScript(()=>{
  const w=window as any;
  w.webkit={messageHandlers:{bridge:{postMessage:()=>{}}}};
  w.prompts=[];
  w.Capacitor={PluginHeaders:[{name:'SocialLogin',methods:['initialize','login'].map(name=>({name,rtype:'promise'}))}],
   nativePromise:async(_plugin:string,method:string,args:any)=>{
    if(method==='login'){w.prompts.push(args.options.forcePrompt);return new Promise(()=>{})}
    return {};
   }};
 });
 await page.goto('/');
 const google=page.getByRole('button',{name:'Sign in with Google'});
 await google.click();
 await expect.poll(()=>page.evaluate(()=>(window as any).prompts)).toEqual([true]);
 await page.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(google).toBeEnabled();
 await google.click();
 await expect.poll(()=>page.evaluate(()=>(window as any).prompts)).toEqual([true,true]);
 await page.clock.fastForward(121000);
 await expect(page.getByRole('alert')).toContainText('Google did not respond');
 await page.getByRole('button',{name:'Continue without an account'}).click();
 await expect(page.getByRole('slider')).toBeVisible();
});
