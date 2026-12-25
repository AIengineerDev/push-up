import {initializeApp} from 'firebase/app';
import {Capacitor} from '@capacitor/core';
import {initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,getAuth,createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,sendPasswordResetEmail,onAuthStateChanged,sendEmailVerification,reload,deleteUser,EmailAuthProvider,reauthenticateWithCredential} from 'firebase/auth';
import {achievements,mergeProgress} from './achievements';
import {getStorage,ref,uploadBytesResumable,deleteObject} from 'firebase/storage';
import {getDocs,collection,getDocFromServer,runTransaction,getFirestore,doc,setDoc,getDoc,serverTimestamp,deleteDoc} from 'firebase/firestore';
import {exercises,type ExerciseId} from './exercises';
import type {Session} from './store';
const app=initializeApp({apiKey:'AIzaSyAh7P-3ZTbzEAp-syXcVAP3YNTs1K8CM-A',authDomain:'push-1e508.firebaseapp.com',projectId:'push-1e508',storageBucket:'push-1e508.firebasestorage.app',messagingSenderId:'486572009642',appId:'1:486572009642:web:4aa6be6177fa1520f508d3'});
export const auth=Capacitor.isNativePlatform()?initializeAuth(app,{persistence:[indexedDBLocalPersistence,browserLocalPersistence]}):getAuth(app),db=getFirestore(app);
export {createUserWithEmailAndPassword,signInWithEmailAndPassword,signOut,sendPasswordResetEmail,onAuthStateChanged};
export async function sendVerification(){const user=auth.currentUser;if(!user)throw Error('Sign in first.');await sendEmailVerification(user);}
export async function refreshVerification(){const user=auth.currentUser;if(!user)throw Error('Sign in first.');await reload(user);await user.getIdToken(true);return user.emailVerified;}
async function verifiedUser(){const user=auth.currentUser;if(!user)throw Error('Sign in first.');await reload(user);if(!user.emailVerified)throw Error('Verify your email before using cloud backup.');await user.getIdToken(true);return user;}
export async function deleteAccount(password:string){const user=auth.currentUser;if(!user?.email)throw Error('Sign in first.');const social=user.providerData?.find(p=>p.providerId==='apple.com'||p.providerId==='google.com');
 if(social&&!user.providerData.some(p=>p.providerId==='password'))await (await import('./social')).authenticate(auth,social.providerId==='apple.com'?'apple':'google',user);
 else await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,password));
 await deleteDoc(doc(db,'users',user.uid));await deleteDoc(doc(db,'users',user.uid,'private','history'));await Promise.all([...exercises.map(e=>e.id),'hydrant'].map(id=>deleteDoc(doc(db,'users',user.uid,'trackingFeedback',id))));await deleteClips(user.uid);await deleteUser(user);}
// Cloud history is informational. It never restores or mints spendable device credits.
export async function backupHistory(sessions:Session[]){const user=await verifiedUser();await setDoc(doc(db,'users',user.uid,'private','history'),{sessions:sessions.slice(0,300),updatedAt:serverTimestamp(),schema:1});}
export async function readHistory():Promise<Session[]>{const user=await verifiedUser();const snap=await getDoc(doc(db,'users',user.uid,'private','history'));const list=snap.data()?.sessions;return Array.isArray(list)?list.filter((s:Session)=>typeof s.id==='string'&&typeof s.exercise==='string'&&typeof s.date==='string'&&Number.isFinite(s.minutes)&&Number.isFinite(s.reps)&&s.reps>=0&&Number.isSafeInteger(s.reps)&&s.minutes>=0&&s.minutes<=Math.max(1,s.reps*3)):[];}
export async function deleteCloudHistory(){if(auth.currentUser){const uid=auth.currentUser.uid;await deleteClips(uid);await deleteDoc(doc(db,'users',uid,'private','history'));await deleteDoc(doc(db,'users',uid));}}
export function friendlyError(e:unknown){const code=(e as {code?:string})?.code;const messages:Record<string,string>={'auth/requires-recent-login':'Please sign in again, then retry deleting your account.','auth/wrong-password':'The password was not recognized.','auth/invalid-email':'Enter a valid email address.','auth/operation-not-allowed':'Email sign-in needs to be enabled in Firebase Authentication.','auth/invalid-credential':'That email and password combination was not recognized.','auth/email-already-in-use':'This email already has an account. Try signing in.','auth/weak-password':'Choose a password with at least 8 characters.','auth/network-request-failed':'Could not connect. Your local progress is safe.','auth/too-many-requests':'Too many attempts. Please wait before trying again.','permission-denied':'Cloud backup is not ready. Your local progress is safe; the Firebase rules must be deployed.','unavailable':'Cloud backup is temporarily unavailable. Your local progress is safe.'};return messages[code||'']||(e instanceof Error?e.message:'Something went wrong. Please try again.');}

export async function trainingAvailable(){
 const config=await getDocFromServer(doc(db,'configuration','training'));
 return config.data()?.enabled===true;
}
const pendingUploads=new Set<Promise<void>>();
export async function deleteClips(uid:string){
 if(auth.currentUser?.uid!==uid)throw Error('Account changed');
 await Promise.allSettled([...pendingUploads]);
 const rows=await getDocs(collection(db,'users',uid,'trainingSets'));
 for(const row of rows.docs){
  try{await deleteObject(ref(getStorage(app),'training/'+uid+'/'+row.id))}
  catch(e){if((e as {code:string}).code!=='storage/object-not-found')throw e}
  await deleteDoc(row.ref);
 }
}
export function saveClip(owner:string,exercise:ExerciseId,clip:Blob,labels?:{detectedReps:number;confirmedReps:number}){
 const task=uploadSet(owner,exercise,clip,labels);
 pendingUploads.add(task);
 const clear=()=>pendingUploads.delete(task);
 task.then(clear,clear);
 return task;
}
async function uploadSet(owner:string,exercise:ExerciseId,clip:Blob,labels?:{detectedReps:number;confirmedReps:number}){
 if(!owner||clip.size<1||clip.size>67108864||!['video/mp4','video/webm'].includes(clip.type))throw Error('Invalid video');
 const user=await verifiedUser();
 if(user.uid!==owner||auth.currentUser?.uid!==owner)throw Error('Account changed');
 const id=crypto.randomUUID();
 const record=doc(db,'users',owner,'trainingSets',id);
 const path='training/'+owner+'/'+id;
 const metadata={exercise,path,mime:clip.type,size:clip.size,consent:'training-v2',version:24,...labels};
 // Create a deletion handle before writing any video bytes.
 await setDoc(record,{...metadata,status:'pending',submittedAt:serverTimestamp()});
 const object=ref(getStorage(app),path);
 try{
  if(auth.currentUser?.uid!==owner)throw Error('Account changed');
  await uploadBytesResumable(object,clip,{contentType:clip.type,customMetadata:{consent:'training-v2',exercise}});
  await setDoc(record,{...metadata,status:'ready',submittedAt:serverTimestamp()});
 }catch(error){
  try{await deleteObject(object);await deleteDoc(record)}catch{/* Keep the deletion handle for a later retry. */}
  throw error;
 }
}

export async function syncUser(uid:string,sessions:Session[]){
 const user=auth.currentUser;
 if(!user||user.uid!==uid)throw Error('Account changed');
 const ref=doc(db,'users',uid);
 const local=achievements(uid,sessions);
 return runTransaction(db,async tx=>{
  const snap=await tx.get(ref);
  if(auth.currentUser?.uid!==uid)throw Error('Account changed');
  const progress=mergeProgress(local,snap.data()?.achievements);
  tx.set(ref,{uid,email:user.email,provider:user.providerData[0]?.providerId??'password',
   achievements:progress,updatedAt:serverTimestamp(),createdAt:snap.data()?.createdAt??serverTimestamp()});
  return progress;
 });
}
