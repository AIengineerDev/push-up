export const lines = {
 'en-US': {
  rally:['Move out, recruit!', 'Show me some hustle!', 'Squad, move!', 'Let’s earn that scroll!', 'Game face on!'],
  jokes:['Your couch called. I told it you enlisted.', 'Your thumbs have had enough cardio. Give the rest of you a turn!', 'That was gravity calling. It wants a rematch.', 'Recruit, your sweat just outranked your excuses!', 'Your phone is at attention. Give it something to salute!'],
  orders:['Hold form!', 'Halfway!', 'Two left!', 'Last one!', 'Dismissed!'],
  breathe:'Keep breathing.', switch:'Switch sides gently.', half:'Halfway, recruit! Steady breathing. Stay sharp!', done:'Time! Mission accomplished. Stand down!', on:'Coach on!'
 },
 'ru-RU': {
  rally:['Вперёд, боец!', 'Ну-ка, покажи, что умеешь!', 'Отряд, за дело!', 'Хочешь листать ленту? Пора поработать!', 'Соберись, боец!'],
  jokes:['Твой диван звонил. Я сказал, что ты на учениях.', 'Большие пальцы уже в форме. Теперь очередь всего тела!', 'Звонила гравитация. Требует реванша.', 'Боец, твоя сила воли уже старше отговорок по званию!', 'Телефон встал по стойке смирно. Ждёт приказа!'],
  orders:['Держи технику!', 'Половина!', 'Ещё два!', 'Последний раз!', 'Вольно!'],
  breathe:'Дыши ровно.', switch:'Плавно смени сторону.', half:'Половина позади, боец! Дыши ровно. Держи темп!', done:'Время! Задание выполнено. Вольно!', on:'Тренер на связи!'
 },
 'uk-UA': {
  rally:['Уперед, бійцю!', 'Ану покажи, що вмієш!', 'Загоне, до справи!', 'Хочеш гортати стрічку? Час попрацювати!', 'Зберися, бійцю!'],
  jokes:['Твій диван телефонував. Я сказав, що ти на навчаннях.', 'Великі пальці вже у формі. Тепер черга всього тіла!', 'Телефонувала гравітація. Вимагає реваншу.', 'Бійцю, твоя сила волі вже старша за відмовки за званням!', 'Телефон став струнко. Чекає на наказ!'],
  orders:['Стеж за технікою!', 'Половина!', 'Ще два!', 'Останній раз!', 'Вільно!'],
  breathe:'Дихай рівно.', switch:'Плавно зміни бік.', half:'Половина позаду, бійцю! Дихай рівно. Тримай темп!', done:'Час! Завдання виконано. Вільно!', on:'Тренер на зв’язку!'
 }
};

export function rep(n:number, lang:keyof typeof lines, _quip:number){
 const {jokes}=lines[lang];
 const milestones=[7,14,21,28,35,42,49];
 const index=milestones.indexOf(n);
 return index<0?String(n):String(n)+'! '+jokes[index%jokes.length];
}

export const lost={
 'en-US':'Timer paused. Show your plank from the side.',
 'uk-UA':'Таймер на паузі. Повернися боком до камери.',
 'ru-RU':'Таймер на паузе. Повернись боком к камере.'
};
export const reframe={
 'en-US':'Pause. Move back until I can see your working joints.',
 'ru-RU':'Пауза. Отойди немного, чтобы были видны работающие суставы.',
 'uk-UA':'Пауза. Відійди трохи, щоб було видно суглоби.'
};
export const align={
 'en-US':'Bring your shoulders, hips, and knees back into line.',
 'ru-RU':'Выровняй плечи, бёдра и колени.',
 'uk-UA':'Вирівняй плечі, стегна й коліна.'
};
export function phrases(lang:keyof typeof lines){
 const w=lines[lang];
 const result=new Set([w.switch,w.half,w.done,w.on,lost[lang],'3! '+w.orders[0]+' '+w.jokes[0]]);
 for(let j=0;j<w.jokes.length;j++){
  result.add(w.jokes[j]);result.add(w.rally[j]);result.add(w.rally[j]+' '+w.breathe);

 }
 for(let n=1;n<=50;n++)result.add(rep(n,lang,0));
 for(let n=1;n<=10;n++)result.add(String(n));
 result.add(reframe[lang]);
 result.add(align[lang]);
 return [...result];
}
