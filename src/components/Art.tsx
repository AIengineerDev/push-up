import type {ExerciseId} from '../lib/exercises';
export function Peach({happy=false,className=''}:{happy?:boolean;className?:string}){return <svg className={`peach-mascot ${happy?'happy':''} ${className}`} viewBox="0 0 240 220" fill="none" aria-hidden="true"><ellipse cx="122" cy="199" rx="58" ry="10" fill="#29372c" opacity=".08"/><g className="peach-body"><path d="M116 65C49 18 17 97 40 145c19 40 62 44 80 26 23 22 67 10 82-29 23-58-20-119-82-77" fill="#F7AA8F"/><path d="M119 66c-1-28 18-47 48-43-3 27-20 44-48 43" fill="#5B7653"/><path d="M120 67c-7-17-17-23-30-23" stroke="#476344" strokeWidth="6" strokeLinecap="round"/><path d="M120 72c-9 17-7 36-3 46" stroke="#E78E79" strokeWidth="3" strokeLinecap="round"/><ellipse cx="78" cy="121" rx="11" ry="6" fill="#EE917E"/><ellipse cx="164" cy="121" rx="11" ry="6" fill="#EE917E"/><path d="M92 107v5m54-5v5" stroke="#3C4438" strokeWidth="5" strokeLinecap="round"/><path d={happy?'M108 124q13 21 26 0Z':'M111 126q10 10 20 0'} stroke="#3C4438" strokeWidth="3" strokeLinecap="round" fill={happy?'#3C4438':'none'}/><path d="M42 131q-21-8-21-27m179 27q23-9 24-28" stroke="#3C4438" strokeWidth="4" strokeLinecap="round"/><path d="M91 178l-7 14m66-14 7 14" stroke="#3C4438" strokeWidth="5" strokeLinecap="round"/></g><g className="sparkle" fill="#6A805C"><path d="m31 52 3-10 3 10 10 3-10 3-3 10-3-10-10-3ZM201 66l3-8 3 8 8 3-8 3-3 8-3-8-8-3Z"/></g></svg>}
// Frame bounds are measured in a 416 × 520 reference view of each sheet.
const rows:Record<Exclude<ExerciseId,'crunch'|'bicycle-crunch'|'leg-raise'>,[number,number,number]>={
 bridge:[0,0,93],squat:[0,95,215],lunge:[0,216,325],kickback:[0,327,422],hydrant:[0,424,519],
 pushup:[1,1,115],'floor-pushup':[1,117,204],stretch:[1,208,326],plank:[1,329,414],deadbug:[1,417,519]
};
export function ExerciseArt({id,animated=true}:{id:ExerciseId;animated?:boolean}){
 if(id==='crunch'||id==='bicycle-crunch'||id==='leg-raise'){
  const legs=id==='leg-raise'?'M70 76L79 43L85 10M70 76L92 44L99 12':id==='crunch'?'M70 76L97 43L120 76M70 76L91 43L111 76':'M70 76L50 40L85 39M70 76L101 57L129 42';
  const head=id==='leg-raise'?73:41;
  return <svg aria-hidden="true" className="exercise-art" viewBox="0 0 140 100">
   <path d="M7 86H133" stroke="#567864" strokeWidth="4" strokeLinecap="round"/>
   <path d={legs} fill="none" stroke="#435c50" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"/>
   <path d={'M70 76L31 '+head} stroke="#d17a60" strokeWidth="17" strokeLinecap="round"/>
   <circle cx="17" cy={head-5} r="10" fill="#9d644a"/>
  </svg>
 }
 const [sheet,y,end]=rows[id];
 return <svg className="exercise-art athlete-film" aria-hidden="true" viewBox={'0 0 136 '+(end-y)} overflow="hidden">
 <svg width="136" height={end-y} overflow="hidden"><g className={animated?'playing':''}>
 {[0,1,2].map(frame=><svg key={frame} className={"pose pose-"+frame} width="136" height={end-y} overflow="hidden">
 <image href={'/athletes-'+sheet+'.png'} width="416" height="520" x={-1-frame*138.67} y={-y} preserveAspectRatio="none"/>
 </svg>)}</g></svg></svg>
}
