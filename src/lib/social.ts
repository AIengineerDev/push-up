import {Capacitor} from '@capacitor/core';
import {GoogleAuthProvider,OAuthProvider,signInWithCredential,signInWithPopup,reauthenticateWithCredential,reauthenticateWithPopup,type Auth,type User} from 'firebase/auth';

type Provider='apple'|'google';
const webClientId=import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID||'486572009642-c72320suhi51pc7beph922bri951mk7m.apps.googleusercontent.com';
const iOSClientId=import.meta.env.VITE_GOOGLE_IOS_CLIENT_ID||'486572009642-t6giidmuf8sinf0du7eqiu4vi3ducf3q.apps.googleusercontent.com';
export function supported(provider:Provider){
 const platform=Capacitor.getPlatform();
 return provider==='apple'?platform==='ios'||!!import.meta.env.VITE_APPLE_SERVICE_ID:
 !!webClientId&&(platform!=='ios'||!!iOSClientId);
}
// Stop awaiting a stalled native callback before it can reach Firebase.
export function waitForLogin<T>(task:Promise<T>,ms:number,message:string,signal?:AbortSignal){
 return new Promise<T>((resolve,reject)=>{
  const cleanup=()=>{clearTimeout(timer);signal?.removeEventListener('abort',cancel)};
  const cancel=()=>{cleanup();reject(new Error('Sign-in cancelled.'))};
  const timer=setTimeout(()=>{cleanup();reject(new Error(message))},ms);
  if(signal?.aborted)cancel();
  else signal?.addEventListener('abort',cancel,{once:true});
  task.then(resolve,reject).finally(cleanup);
 });
}
export async function authenticate(auth:Auth,provider:Provider,user?:User,signal?:AbortSignal,finishing?:()=>void){
 if(!supported(provider))throw Error('Sign-in provider is not configured.');
 const apple=new OAuthProvider('apple.com');
 apple.addScope('email');apple.addScope('name');
 if(!Capacitor.isNativePlatform()){
  const p=provider==='google'?new GoogleAuthProvider():apple;
  return user?reauthenticateWithPopup(user,p):signInWithPopup(auth,p);
 }
 const unavailable='Sign-in could not start. Please try again.';
 const {SocialLogin}=await waitForLogin(import('@capgo/capacitor-social-login'),12000,unavailable,signal);
 await waitForLogin(SocialLogin.initialize({
  ...(webClientId?{google:{webClientId,iOSClientId,iOSServerClientId:webClientId,mode:'online' as const}}:{}),
  apple:{clientId:import.meta.env.VITE_APPLE_SERVICE_ID||'app.repsbeforeapps',redirectUrl:import.meta.env.VITE_APPLE_REDIRECT_URL||''}
 }),12000,unavailable,signal);
 if(provider==='google'){
  const {result}=await waitForLogin(SocialLogin.login({provider:'google',options:Capacitor.getPlatform()==='ios'?{forcePrompt:true}:{} }),120000,'Google did not respond. Try again or use email.',signal);
  if(signal?.aborted)throw Error('Sign-in cancelled.');
  if(!('idToken' in result)||!result.idToken)throw Error('Missing Google identity token.');
  const credential=GoogleAuthProvider.credential(result.idToken);
  finishing?.();
  return waitForLogin(user?reauthenticateWithCredential(user,credential):signInWithCredential(auth,credential),30000,'Account verification timed out. Check your connection and retry.');
 }
 const rawNonce=crypto.randomUUID()+crypto.randomUUID();
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(rawNonce));
 const nonce=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
 const {result}=await SocialLogin.login({provider:'apple',options:{scopes:['email','name'],nonce}});
 if(!result.idToken)throw Error('Missing Apple identity token.');
 const credential=apple.credential({idToken:result.idToken,rawNonce});
 return user?reauthenticateWithCredential(user,credential):signInWithCredential(auth,credential);
}
