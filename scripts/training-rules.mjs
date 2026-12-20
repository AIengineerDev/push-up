import {initializeApp} from 'firebase/app'
import {getFirestore,connectFirestoreEmulator,doc,setDoc,serverTimestamp,deleteDoc} from 'firebase/firestore'
import {connectStorageEmulator,getStorage,ref,uploadBytes,deleteObject,getBytes} from 'firebase/storage'
import assert from 'node:assert/strict'
const projectId='demo-reps'
const id=crypto.randomUUID()
const path='training/owner/'+id
function client(uid,email_verified){
 const app=initializeApp({projectId,storageBucket:projectId+'.appspot.com'},uid+email_verified)
 const db=getFirestore(app),storage=getStorage(app)
 const options={mockUserToken:{sub:uid,email_verified}}
 connectFirestoreEmulator(db,'127.0.0.1',8080,options)
 connectStorageEmulator(storage,'127.0.0.1',9199,options)
 storage.maxUploadRetryTime=2500
 const file=ref(storage,path)
 const row=doc(db,'users','owner','trainingSets',id)
 const data={exercise:'deadbug',path,mime:'video/mp4',size:3,consent:'training-v2',version:24,detectedReps:7,confirmedReps:10,submittedAt:serverTimestamp()}
 return {file,row,write:status=>setDoc(row,{...data,status}),upload:(contentType='video/mp4')=>uploadBytes(file,new Uint8Array([1,2,3]),{contentType,customMetadata:{consent:'training-v2',exercise:'deadbug'}})}
}
const a=client('owner',true),b=client('other',true),c=client('owner',false)
for(const x of [b,c]){
 await assert.rejects(x.write('pending'),{code:'permission-denied'})
 await assert.rejects(x.upload(),{code:'storage/unauthorized'})
}
await a.write('pending')
await assert.rejects(a.upload('text/plain'),{code:'storage/unauthorized'})
await a.upload()
await a.write('ready')
await assert.rejects(getBytes(b.file),{code:'storage/unauthorized'})
await assert.rejects(deleteObject(b.file),{code:'storage/unauthorized'})
await deleteObject(a.file)
await deleteDoc(a.row)
console.log('Training storage and metadata checks passed')
process.exit(0)
