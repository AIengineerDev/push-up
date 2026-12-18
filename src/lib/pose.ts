import type {PoseLandmarker} from '@mediapipe/tasks-vision';

// There is one workout at a time. Share the WASM heap across successive sets.
let pending:Promise<PoseLandmarker>|undefined;
let idle:ReturnType<typeof setTimeout>|undefined;
let leases=0;
async function load(){
 const {FilesetResolver,PoseLandmarker}=await import('@mediapipe/tasks-vision');
 const files=await FilesetResolver.forVisionTasks('/wasm');
 return PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'/models/pose_landmarker_lite.task',delegate:'CPU'},runningMode:'VIDEO',numPoses:2,minPoseDetectionConfidence:.55,minPosePresenceConfidence:.5,minTrackingConfidence:.5});
}
export function abandonLoading(){pending=undefined}
export async function acquirePose(){
 clearTimeout(idle);
 const current=pending??=load();
 leases++;
 try{
  const detector=await current;
  if(current!==pending){detector.close();throw Error('Camera stopped. Try again.')}
  return detector;
 }
 catch(error){leases--;if(pending===current)pending=undefined;throw error}
}
export function releasePose(detector:PoseLandmarker,broken=false){
 if(--leases>0)return;
 const dispose=()=>{
  if(leases)return;
  pending=undefined;
  try{detector.close()}catch{/* Never block a retry on a failed shutdown. */}
 };
 if(broken||document.hidden)dispose();
 else idle=setTimeout(dispose,60000);
}
