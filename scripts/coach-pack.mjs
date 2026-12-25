// Node 24. Dry-run unless explicitly requested. Never place credentials in VITE_*.
import {execFileSync} from 'node:child_process';
import {renameSync} from 'node:fs';
import {phrases,lines} from '../src/lib/phrases.ts';
import {mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const generate=process.argv.includes('--generate');
const coach=process.argv.find(a=>a.startsWith('--coach='))?.slice(8);
const ids={male:'xPJ01HVyAnwIcYIyG50D',female:'XiPS9cXxAVbaIWtGDHDh'};
if((generate||coach!==undefined)&&!Object.hasOwn(ids,coach))throw Error('Choose --coach=male or --coach=female');
const requested=process.argv.slice(2).filter(arg=>!arg.startsWith('--'));
if(generate&&(!requested.length||requested.some(locale=>!Object.hasOwn(lines,locale))))throw Error('Specify locales after --generate, e.g. en-US');
const manifest='src/lib/voice-pack.json';
const pack=JSON.parse(readFileSync(manifest));
const numbers={
 en:'zero one two three four five six seven eight nine ten',
 ru:'ноль один два три четыре пять шесть семь восемь девять десять',
 uk:'нуль один два три чотири п’ять шість сім вісім дев’ять десять'
};
for(const gender of coach?[coach]:Object.keys(ids))for(const locale of Object.keys(lines)){
 if(requested.length&&!requested.includes(locale))continue;
 const lang=locale.slice(0,2);
 const id=ids[gender];
 const rows=phrases(locale).map(phrase=>[phrase,phrase.replace(/^\d+/,n=>{
  const number=Number(n);
  if(number<=10)return numbers[lang].split(' ')[number];
  if(lang!=='en')return n;
  const teens=['eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
  if(number<20)return teens[number-11];
  const tens=['twenty','thirty','forty','fifty'][Math.floor(number/10)-2];
  return number%10?tens+' '+numbers.en.split(' ')[number%10]:tens;
 })]);
 const missing=rows.filter(([phrase])=>!pack[gender+':'+locale]?.[phrase]||!existsSync('public'+pack[gender+':'+locale][phrase]));
 console.log(gender,locale,missing.length,'missing clips,',missing.reduce((n,[,text])=>n+text.length,0),'characters');
 if(!generate||!id)continue;

 const clips={...pack[gender+':'+locale]};
 mkdirSync('public/coach',{recursive:true});
 for(const [phrase,text] of missing){
  const file='/coach/'+createHash('sha256').update(JSON.stringify([locale,id,text])).digest('hex').slice(0,24)+'.mp3';
  if(!existsSync('public'+file)&&!process.env.ELEVENLABS_API_KEY){
   const tmp='public'+file+'.part';
   execFileSync('npx',['-y','@elevenlabs/cli@latest','text-to-speech','convert',
    '--voice-id',id,'--text',text,'--model-id','eleven_multilingual_v2',
    '--language-code',lang,'--output',tmp],{stdio:'inherit'});
   const bytes=readFileSync(tmp);
   if(bytes.length<512 || !(bytes.toString('ascii',0,3)==='ID3'||(bytes[0]===255&&(bytes[1]&224)===224)))throw Error('Invalid audio');
   renameSync(tmp,'public'+file);
  }else if(!existsSync('public'+file)){
   const response=await fetch('https://api.elevenlabs.io/v1/text-to-speech/'+encodeURIComponent(id),{
    method:'POST',headers:{'xi-api-key':process.env.ELEVENLABS_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({text,model_id:'eleven_multilingual_v2',language_code:lang})
   });
   if(!response.ok||!response.headers.get('content-type')?.includes('audio'))throw Error('Speech generation failed: '+response.status);
   writeFileSync('public'+file,Buffer.from(await response.arrayBuffer()));
  }
  clips[phrase]=file;
  pack[gender+':'+locale]=clips;
  writeFileSync(manifest,JSON.stringify(pack,null,2));
 }
 pack[gender+':'+locale]=clips;
 writeFileSync(manifest,JSON.stringify(pack,null,2));
}
