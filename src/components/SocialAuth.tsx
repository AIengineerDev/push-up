import {useState} from 'react';
import {Capacitor} from '@capacitor/core';
import {auth,friendlyError} from '../lib/firebase';
import {authenticate,supported} from '../lib/social';
import {t} from '../lib/i18n';
export function SocialAuth({busy,setBusy,error,done}:{busy:boolean;setBusy:(b:boolean)=>void;error:(s:string)=>void;done:()=>void}){
 const [pending,setPending]=useState<AbortController|'verifying'>();
 return <>
 {(['apple','google'] as const).filter(supported).map(provider=>
  <button key={provider} className="button outline full spaced" type="button" disabled={busy} onClick={async()=>{
   setBusy(true);error('');
   const controller=provider==='google'&&Capacitor.isNativePlatform()?new AbortController():undefined;
   setPending(controller);
   try{await authenticate(auth,provider,undefined,controller?.signal,()=>setPending('verifying'));done()}
   catch(e){if(!controller?.signal.aborted)error(friendlyError(e))}
   finally{setPending(undefined);setBusy(false)}
  }}>{t(provider==='apple'?'Sign in with Apple':'Sign in with Google')}</button>)}
 {pending&&<div className="setup-notice" role="status">{pending==='verifying'?t('Verifying account…'):<>{t('Waiting for Google…')} <button type="button" className="text-button" onClick={()=>pending.abort()}>{t('Cancel')}</button></>}</div>}
 <p className="fine-print">{t("Video sharing is off by default.")}</p>
 </>;
}
