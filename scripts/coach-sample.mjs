// Run locally after ElevenLabs CLI sign-in. Only one English clip, never the pack.
import {existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const out=process.argv[2]||join(tmpdir(),'reps-coach-sample.mp3');
const text='One! Two! Three! Listen up, recruit. Your thumbs have had enough cardio. Now give the rest of you a turn!';
if(existsSync(out))throw Error('Sample already exists. Refusing to spend credits twice.');
execFileSync('npx',['-y','@elevenlabs/cli@latest','text-to-speech','convert',
 '--voice-id','XiPS9cXxAVbaIWtGDHDh','--text',text,'--model-id','eleven_multilingual_v2',
 '--language-code','en','--output',out],{stdio:'inherit'});
console.log(out);
