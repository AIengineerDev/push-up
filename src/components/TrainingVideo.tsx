import {useEffect,useRef,useState} from 'react';
import {auth,saveClip,trainingAvailable} from '../lib/firebase';
import type {ExerciseId} from '../lib/exercises';
import {t} from '../lib/i18n';

type TrainingLabels={detectedReps:number;confirmedReps:number};

export function useTrainingVideo(id:ExerciseId,notify:(s:string)=>void,sealed:boolean){
 const [status,show]=useState('');
 const [enabled,setEnabled]=useState(false);
 const owner=useRef('');
 const active=useRef<{finish:(discard:boolean,labels?:TrainingLabels)=>void;draw:()=>void;pause:(paused:boolean)=>void}|undefined>(undefined);
 const user=auth.currentUser;
 const [available,setAvailable]=useState(false);
 useEffect(()=>{
  let alive=true;
  setAvailable(false);
  if(user?.emailVerified)void trainingAvailable().then(ok=>{if(alive)setAvailable(ok)}).catch(()=>{});
  return ()=>{alive=false};
 },[user?.uid,user?.emailVerified]);
 const supported=typeof MediaRecorder!=='undefined';
 const option=<div className="training-choice"><label><input type="checkbox" checked={enabled} disabled={!user?.emailVerified||!supported||!available||(sealed&&!enabled)}
 onChange={e=>{
  const checked=e.target.checked;
  owner.current=checked?user?.uid||'':'';
  setEnabled(checked);show('');
  if(!checked)active.current?.finish(true);
 }}/>{t('Share this full set for model training')}</label>
 <small>{t(!supported?'Video recording unavailable.':!user?.emailVerified?'Sign in with a verified account to share video.':!available?'Video uploads unavailable. Check your connection or try later.':'Opt in before your first rep. Record this set without sound. Video goes to Firebase Storage and details to Firestore. The team can view and train on it. Film only yourself. Delete in Settings.')}</small>
 {status&&<strong role="status">{t(status)}</strong>}</div>;

 function frame(v:HTMLVideoElement){
  const uid=owner.current;
  if(!uid||auth.currentUser?.uid!==uid){active.current?.finish(true);return}
  if(active.current){active.current.draw();return}
  let output:MediaStream|undefined;
  const release=()=>output?.getTracks().forEach(track=>track.stop());
  try{
   const mime=['video/mp4','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
   if(!mime)throw Error();
   let draw=()=>{};
   if(typeof HTMLCanvasElement.prototype.captureStream==='function'){
    const canvas=document.createElement('canvas');
    const ratio=480/Math.max(v.videoWidth,v.videoHeight);
    canvas.width=2*Math.round(v.videoWidth*ratio/2);
    canvas.height=2*Math.round(v.videoHeight*ratio/2);
    const context=canvas.getContext('2d');
    if(!context)throw Error();
    let last=-Infinity;
    draw=()=>{
     if(performance.now()-last<90)return;
     last=performance.now();context.drawImage(v,0,0,canvas.width,canvas.height);
    };
    output=canvas.captureStream(10);
   }else{
    const track=(v.srcObject as MediaStream|null)?.getVideoTracks()[0];
    if(!track)throw Error();
    output=new MediaStream([track.clone()]);
   }
   const recorder=new MediaRecorder(output,{mimeType:mime,videoBitsPerSecond:600000});
   const parts:Blob[]=[];
   let discard=false,finished=false;
   const update=(s:string)=>{show(s);notify(s)};
   let labels:TrainingLabels|undefined;
   const finish=(cancel:boolean,counts?:TrainingLabels)=>{
    labels=counts;
    if(finished)return;
    finished=true;discard=cancel;
    owner.current='';active.current=undefined;setEnabled(false);
    if(recorder.state!=='inactive')recorder.stop();
    release();show('');
   };
   let bytes=0;
   recorder.ondataavailable=e=>{
    bytes+=e.data.size;
    if(bytes>67108864){discard=true;finish(true);update('Video could not be saved.');return}
    if(e.data.size)parts.push(e.data);
   };
   recorder.onerror=()=>{discard=true;finish(true);update('Video could not be saved.')};
   recorder.onstop=async()=>{
    if(!finished)finish(true);
    if(discard)return;
    update('Uploading training video…');
    try{
     await saveClip(uid,id,new Blob(parts,{type:mime}),labels);
     update('Training video saved.');
    }catch{update('Video could not be saved.')}
   };
   recorder.start(1000);
   active.current={finish,draw,pause:paused=>{
    if(paused&&recorder.state==='recording'){recorder.pause();show('Paused')}
    if(!paused&&recorder.state==='paused'){recorder.resume();show('Recording training video…')}
   }};draw();show('Recording training video…');
  }catch{
   active.current?.finish(true);release();owner.current='';setEnabled(false);show('Video could not be saved.');
  }
 }
 return {option,frame,pause:(paused:boolean)=>active.current?.pause(paused),finish:(discard=false,labels?:TrainingLabels)=>active.current?.finish(discard,labels)};
}
