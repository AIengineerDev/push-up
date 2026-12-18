// Run only under firebase emulators:exec --config firebase.emulator.json --project demo-reps --only auth,firestore 'node scripts/test-profile.mjs'
import {initializeApp} from 'firebase/app';
import {getAuth,connectAuthEmulator,createUserWithEmailAndPassword,signOut} from 'firebase/auth';
import {getFirestore,connectFirestoreEmulator,setDoc,getDoc,deleteDoc,doc,serverTimestamp,terminate} from 'firebase/firestore';
import assert from 'node:assert/strict';
const {FIRESTORE_EMULATOR_HOST:host,FIREBASE_AUTH_EMULATOR_HOST:authHost}=process.env;
if(!host||!authHost)throw Error('Start local emulators first');
const app=initializeApp({projectId:'demo-reps',apiKey:'demo-key'});
const auth=getAuth(app),db=getFirestore(app);
connectAuthEmulator(auth,'http://'+authHost,{disableWarnings:true});
const [ip,port]=host.split(':');
connectFirestoreEmulator(db,ip,Number(port));
try{
 const register=async name=>(await createUserWithEmailAndPassword(auth,name+'@example.invalid',crypto.randomUUID())).user;
 const a=await register('one');
 const ref=doc(db,'users',a.uid);
 const profile={uid:a.uid,email:a.email,provider:'password',createdAt:serverTimestamp(),updatedAt:serverTimestamp(),
  achievements:{badges:['firstSession'],sets:1,days:1,xp:25,level:1,totals:{squat:8}}};
 await setDoc(ref,profile);
 const saved=(await getDoc(ref)).data();
 assert.equal(saved.achievements.totals.squat,8);
 await setDoc(ref,{...saved,updatedAt:serverTimestamp()});
 await signOut(auth);
 await register('two');
 for(const action of [()=>getDoc(ref),()=>setDoc(ref,profile),()=>deleteDoc(ref)]){
  await assert.rejects(action,{code:'permission-denied'});
 }
 console.log('PASS owner create/read/update and cross-account read/write/delete denial');
}finally{await terminate(db);await signOut(auth)}
