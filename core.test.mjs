import test from 'node:test';
import assert from 'node:assert/strict';
import {localDB} from '../scripts/db.mjs';
import {handleApi} from '../src/api.mjs';
import {rulesGenerate,validateGame,moderate,normalizeInput,outcome,step,generate} from '../src/generator.mjs';
import {THEMES,HEROES,GOALS} from '../src/config.mjs';
import {verifyActivity,validateActivity} from '../src/activities.mjs';
import {parseIdea} from '../src/ideas.mjs';
import {levelOf,threshold} from '../src/progression.mjs';
const base={theme:'space',hero:'robot',goal:'find',description:''};
function client(db,env={}){
 let cookie='';return async(path,body)=>{
  const r=await handleApi(new Request('http://test.local/api/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',Cookie:cookie,Origin:'http://test.local'},...(body===undefined?{}:{body:JSON.stringify(body)})}),{DB:db,...env});
  if(r.headers.has('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];return {status:r.status,data:await r.json()};
 };
}
async function register(c,nick='КотТестер'){const r=await c('register',{nick,password:'Example1234',confirm:'Example1234'});assert.equal(r.status,201,JSON.stringify(r.data));return r.data;}
async function create(c,input=base,gameId){const r=await c('generate',{input,gameId});assert.equal(r.status,201,JSON.stringify(r.data));return r.data.version;}
async function complete(c,version,choice='careful'){
 const a=await c('start',{versionId:version.id});assert.equal(a.status,200);let r;
 for(let scene=0;scene<3;scene++){const activity=version.game.scenes[scene].activity;r=await c('choose',{runId:a.data.run.id,scene,...(activity?{play:choice==='rush'?{skip:true}:solution(activity)}:{choiceId:choice})});assert.equal(r.status,200,JSON.stringify(r.data));}return r.data;
}
test('T01–06: 275 combinations have three scenes and both reachable endings',()=>{
 let count=0;for(const t of THEMES)for(const h of HEROES)for(const g of GOALS){
  const game=rulesGenerate({theme:t.id,hero:h.id,goal:g.id,description:t.id==='custom'?'Мир поющих облаков':''},count++);
  const paths=game.scenes.reduce((states,s)=>states.flatMap(st=>s.choices.map(c=>step(st,c))),[game.state]);
  assert.deepEqual(new Set(paths.map(s=>outcome(game,s))),new Set(['win','lose']));
 }
 assert.equal(count,275);
 const first=rulesGenerate(base,0),second=rulesGenerate({...base,theme:'ocean'},0);assert.notEqual(first.scenes[0].text,second.scenes[0].text);assert.notEqual(first.scenes[0].choices[0].label,second.scenes[0].choices[0].label);
 assert.notDeepEqual(first.rule,rulesGenerate({...base,goal:'rescue'},0).rule);
 assert.notEqual(first.scenes[0].text,rulesGenerate({...base,hero:'cat'},0).scenes[0].text);
});
test('T07–10,15: two independent users create, edit, publish, play; server protects ownership',async()=>{
 const db=localDB(':memory:');try{
  const a=client(db),b=client(db);await register(a);await register(b,'ЛунаТестер');
  const v=await create(a);assert.equal((await a('publish',{versionId:v.id})).status,400);
  assert.equal((await complete(a,v)).result,'win');
  const v2=await create(a,{...base,theme:'magic',hero:'cat',description:'Кот ищет лунный амулет'},v.gameId);assert.equal(v2.number,2);
  assert.equal((await a('versions?game='+v.gameId)).data.versions.length,2);
  await complete(a,v2);assert.equal((await a('publish',{versionId:v2.id})).status,200);
  assert.equal((await b('catalog')).data.games[0].id,v2.id);assert.equal((await complete(b,v2,'rush')).result,'lose');
  assert.equal((await b('generate',{input:{...base,theme:'ocean'},gameId:v.gameId})).status,403);
  assert.equal((await b('publish',{versionId:v2.id})).status,403);assert.equal((await b('versions?game='+v.gameId)).status,403);
  const oldBalance=(await a('me')).data.profile.coins;await complete(a,v2);assert.equal((await a('me')).data.profile.coins,oldBalance);
  await a('logout',{});assert.equal((await a('login',{nick:'КотТестер',password:'Example1234'})).status,200);assert.equal((await a('me')).data.profile.coins,oldBalance);
 }finally{db.close();}
});
test('T12: moderation blocks contacts, URLs, obvious unsuitable text, HTML, zero-width bypass',()=>{
 for(const text of ['+7 (999) 123-45-67','me@example.com','https://example.com','t.me/test','порнография','идиот','<script>alert(1)</script>','example . ru','ht\u200btps://test.com'])assert.throws(()=>moderate(text),undefined,text);
 assert.equal(moderate('Кот ищет волшебную карту'),'Кот ищет волшебную карту');assert.throws(()=>normalizeInput({...base,description:'мой телефон 89991234567'}));
});
test('T13–14: unique nick, hashed secrets, one-use recovery; old session revoked',async()=>{
 const db=localDB(':memory:');try{
  const a=client(db),b=client(db),reg=await register(a);assert.equal((await registerRequest(b)).status,409);
  const row=db.raw.prepare('SELECT * FROM users').get();assert.notEqual(row.password_hash,'Example1234');assert.notEqual(row.recovery_hash,reg.recovery);
  assert.equal((await b('login',{nick:'КотТестер',password:'wrongpass'})).status,401);
  const reset=await b('recover',{nick:'КотТестер',code:reg.recovery,password:'NewExample123'});assert.equal(reset.status,200);
  assert.equal((await a('me')).data.profile,null);assert.equal((await a('recover',{nick:'КотТестер',code:reg.recovery,password:'OtherPassword'})).status,400);
  assert.equal((await a('login',{nick:'КотТестер',password:'Example1234'})).status,401);assert.equal((await a('login',{nick:'КотТестер',password:'NewExample123'})).status,200);
 }finally{db.close();}
 function registerRequest(c){return c('register',{nick:'коттестер',password:'Example1234',confirm:'Example1234'});}
});
test('T16: purchase requires balance; repeated request never charges twice; rewards idempotent',async()=>{
 const db=localDB(':memory:');try{
  const c=client(db);await register(c);assert.equal((await c('purchase',{itemId:'monitor'})).status,403);db.raw.prepare('UPDATE users SET coins=500').run();
  assert.equal((await c('purchase',{itemId:'plant'})).status,200);assert.equal((await c('purchase',{itemId:'plant'})).status,409);
  let p=(await c('me')).data.profile;assert.equal(p.coins,320);assert.deepEqual(p.inventory,['plant']);
  await c('order',{orderId:'sequence',answer:1});const balance=(await c('me')).data.profile.coins;await c('order',{orderId:'sequence',answer:1});assert.equal((await c('me')).data.profile.coins,balance);
 }finally{db.close();}
});
test('T11,18: no key uses honest rules mode; AI failure and invalid JSON do not save a draft',async()=>{
 assert.equal((await generate(base)).mode,'rules');
 const db=localDB(':memory:');try{
  const c=client(db,{GENERATOR_MODE:'ai'});await register(c);assert.equal((await c('generate',{input:base})).status,503);assert.equal((await c('my-games')).data.games.length,0);
  const game=rulesGenerate(base);game.scenes[0].choices[0].next_scene='scene_1';assert.throws(()=>validateGame(game));
  const invalid=rulesGenerate(base);invalid.scenes[0].choices[0].effects={javascript:'alert(1)'};assert.throws(()=>validateGame(invalid));
  const original=globalThis.fetch;
  try{
   globalThis.fetch=async()=>new Response('{"choices":[{"message":{"content":"oops"}}]}');
   await assert.rejects(generate(base,{GENERATOR_MODE:'ai',AI_BASE_URL:'https://mock.invalid/v1',AI_MODEL:'mock',GENERATOR_FORMAT:'legacy'}),/прочитать/);
   globalThis.fetch=async()=>{throw new Error('mock network failure');};
   await assert.rejects(generate(base,{GENERATOR_MODE:'ai',AI_BASE_URL:'https://mock.invalid/v1',AI_MODEL:'mock',GENERATOR_FORMAT:'legacy'}),/вовремя/);
  }finally{globalThis.fetch=original;}
 }finally{db.close();}
});
test('Auth, generation limits, CSRF and malformed requests return errors',async()=>{
 const db=localDB(':memory:');try{
  const c=client(db);assert.equal((await c('catalog')).status,401);await register(c);
  const bad=await handleApi(new Request('http://test.local/api/purchase',{method:'POST',headers:{Origin:'https://other.invalid','Content-Type':'application/json'},body:'{}'}),{DB:db});assert.equal(bad.status,403);
  for(let i=0;i<20;i++)await c('generate',{input:{...base,theme:'unknown'}});
  assert.equal((await c('generate',{input:base})).status,429);
 }finally{db.close();}
});
test('Concurrent purchases retain one item and one debit',async()=>{
 const db=localDB(':memory:');try{const c=client(db);await register(c);db.raw.prepare('UPDATE users SET coins=500').run();const results=await Promise.all([c('purchase',{itemId:'plant'}),c('purchase',{itemId:'plant'})]);assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal((await c('me')).data.profile.coins,320);}finally{db.close();}
});

function solution(a){
 if(a.kind==='find')return {found:a.targets,misses:[]};
 if(a.kind==='puzzle')return {slots:a.solution};
 const queue=[[a.start]],seen=new Set([a.start]);while(queue.length){const p=queue.shift(),x=p.at(-1);if(x===a.end)return {path:p};for(const y of [x-5,x+5,x-1,x+1])if(y>=0&&y<25&&Math.abs(Math.floor(x/5)-Math.floor(y/5))+Math.abs(x%5-y%5)===1&&!seen.has(y)&&!a.walls.includes(y)){seen.add(y);queue.push([...p,y]);}}throw new Error('Unreachable maze');
}
test('V2: all 275 combinations contain playable, validated activities; invalid actions rejected',async()=>{
 let count=0;for(const t of THEMES)for(const h of HEROES)for(const g of GOALS){const game=await generate({theme:t.id,hero:h.id,goal:g.id,description:t.id==='custom'?'Мир поющих облаков':''});assert.equal(game.schemaVersion,2);for(const [choice,result] of [['team','win'],['rush','lose']]){const state=game.scenes.reduce((s,x)=>step(s,x.choices.find(c=>c.id===choice)),game.state);assert.equal(outcome(game,state),result);}for(const scene of game.scenes){const a=scene.activity;assert.ok(validateActivity(a));if(a.kind==='find')assert.equal(new Set(a.items.map(x=>x.symbol)).size,8);assert.equal(verifyActivity(a,solution(a)),true);assert.equal(verifyActivity(a,{skip:true}),false);assert.equal(verifyActivity(a,{}),null);}count++;}assert.equal(count,275);
 const game=await generate(base);assert.equal(verifyActivity(game.scenes[2].activity,{path:[20,4]}),null);assert.equal(verifyActivity(game.scenes[1].activity,{slots:[3,2,1,0]}),false);
});
test('Appearance, level locks and server progression persist correctly',async()=>{
 const db=localDB(':memory:');try{const c=client(db);await register(c);assert.equal((await c('appearance',{appearance:{outfit:'outfit-star'}})).status,403);db.raw.prepare('UPDATE users SET coins=99999').run();assert.equal((await c('purchase',{itemId:'computer-5'})).status,403);db.raw.prepare('UPDATE users SET xp=?').run(threshold(55));assert.equal((await c('purchase',{itemId:'computer-5'})).status,200);let r=await c('appearance',{avatar:'boy',appearance:{hair:'short',hairColor:3,face:'wink',computer:'computer-5',onboarded:true}});assert.equal(r.status,200);assert.equal(r.data.profile.appearance.hairColor,3);assert.equal((await c('me')).data.profile.appearance.computer,'computer-5');const v=await create(c);assert.equal((await complete(c,v)).reward.coins,0);assert.equal((await c('purchase',{itemId:'outfit-mint'})).status,200);assert.equal((await c('appearance',{appearance:{outfit:'outfit-mint'}})).status,200);for(let i=1;i<=100;i++)assert.equal(levelOf(threshold(i)),i);}finally{db.close();}
});
test('Child spelling is processed into a canonical idea, not copied into the game',async()=>{
 const input={...base,description:'катенок ищит волшэбный амулед в космасе'};const idea=parseIdea(input);assert.equal(idea.hero,'cat');assert.equal(idea.goal,'find');assert.equal(idea.object,'лунный амулет');const game=await generate(input);assert.ok(!JSON.stringify(game).includes(input.description));
});
test('Ollama adapter corrects input before generation and refuses malformed replies',async()=>{
 const original=globalThis.fetch,env={GENERATOR_MODE:'ai',AI_BASE_URL:'http://model.local',AI_MODEL:'test'};
 try{
  globalThis.fetch=async(url,options)=>{assert.equal(url,'http://model.local/api/chat');const body=JSON.parse(options.body),idea=JSON.parse(body.messages[1].content);assert.ok(idea.idea.includes('ищет'));assert.equal(idea.parameters.hero,'cat');return Response.json({message:{content:JSON.stringify({theme:'space',hero:'cat',goal:'find',object:'лунный амулет',summary:'Котёнок ищет амулет на далёкой планете.',scenes:[{title:'Находки',text:'Найди три предмета на станции.'},{title:'Карта',text:'Собери карту из четырёх частей.'},{title:'Путь',text:'Найди маршрут к амулету.'}]})}});};
  const game=await generate({...base,description:'катенок ищит амулед'},env);assert.equal(game.mode,'ai');assert.equal(game.hero,'cat');
  globalThis.fetch=async()=>Response.json({message:{content:'oops'}});await assert.rejects(generate(base,env));
  globalThis.fetch=async()=>{throw new Error('offline');};await assert.rejects(generate(base,env));
 }finally{globalThis.fetch=original;}
});

test('Eight-hour batches rotate, stale orders rejected and publication pays once',async()=>{
 const db=localDB(':memory:');const clock=Date.now;try{let time=Date.UTC(2026,11,13,0);Date.now=()=>time;const c=client(db);await register(c);let batch=(await c('orders')).data;assert.equal(batch.orders.length,3);const {ORDERS}=await import('../src/config.mjs');const item=ORDERS.find(x=>x.id===batch.orders[0].id);let r=await c('order',{orderId:item.id,cycle:batch.cycle,answer:item.answer});assert.equal(r.status,200);assert.ok(r.data.reward.coins>0);assert.equal((await c('order',{orderId:item.id,cycle:batch.cycle,answer:item.answer})).data.reward.coins,0);time+=8*3600000;const next=(await c('orders')).data;assert.notDeepEqual(next.orders.map(x=>x.id),batch.orders.map(x=>x.id));assert.equal(next.done.length,0);assert.equal((await c('order',{orderId:item.id,cycle:batch.cycle,answer:item.answer})).status,409);const v=await create(c);assert.equal((await complete(c,v)).reward.coins,0);assert.equal((await c('publish',{versionId:v.id})).data.reward.coins,40);assert.equal((await c('publish',{versionId:v.id})).data.reward.coins,0);
 }finally{Date.now=clock;db.close();}
});
