import test from 'node:test';
import assert from 'node:assert/strict';
import {generate,prepareGigaGame,validateGame,normalizeInput,moderate,step,outcome} from '../src/generator.mjs';
import {GIGACHAT_MODEL,GIGACHAT_URL} from '../src/gigachat.mjs';
import {handleApi} from '../src/api.mjs';
import {localDB} from '../scripts/db.mjs';

const input={theme:'space',hero:'cat',goal:'find',description:'Космический котёнок ищет потерянную звёздную карту'};
import {scenario} from './fixtures/gigachat.mjs';
// A fake token used solely by an in-memory transport. It is not a real API key.
const fakeKey='test-fake-cloud-key';
function transport(raw=scenario(),inspect=()=>{}){return async(url,options)=>{inspect(url,options);return Response.json({id:'fixture',object:'chat.completion',created:1,model:GIGACHAT_MODEL,choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:typeof raw==='string'?raw:JSON.stringify(raw)}}]});};}
const env=(AI_FETCH)=>({GENERATOR_MODE:'gigachat',GENERATOR_FORMAT:'classic',API_KEY:fakeKey,AI_FETCH});
function solve(a){if(a.kind==='find')return {found:a.targets,misses:[]};if(a.kind==='puzzle')return {slots:a.solution};const q=[[a.start]],seen=new Set([a.start]);while(q.length){const p=q.shift(),x=p.at(-1);if(x===a.end)return {path:p};for(const y of[x-5,x+5,x-1,x+1])if(y>=0&&y<25&&Math.abs(Math.floor(y/5)-Math.floor(x/5))+Math.abs(y%5-x%5)===1&&!a.walls.includes(y)&&!seen.has(y)){seen.add(y);q.push([...p,y]);}}throw Error('No path');}
function client(db,e){let cookie='';return async(path,body)=>{const r=await handleApi(new Request('https://game.test/api/'+path,{method:body===undefined?'GET':'POST',headers:{Origin:'https://game.test','Content-Type':'application/json',Cookie:cookie},...(body===undefined?{}:{body:JSON.stringify(body)})}),{...e,DB:db});if(r.headers.has('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];return {status:r.status,data:await r.json()};};}
async function register(c,nick){assert.equal((await c('register',{nick,password:'Example1234',confirm:'Example1234'})).status,201);}
async function play(c,v,choiceId='careful'){
 const start=await c('start',{versionId:v.id});assert.equal(start.status,200);let last;
 for(let scene=0;scene<3;scene++){last=await c('choose',{runId:start.data.run.id,scene,choiceId,play:solve(v.game.scenes[scene].activity)});assert.equal(last.status,200);assert.ok(last.data.consequence);}
 return last.data;
}

test('Cloud.ru SDK request: exact model, one call, bounded output, no account details',async()=>{
 let calls=0;
 const game=await generate(input,env(transport(scenario(),(url,options)=>{
  calls++;assert.equal(String(url),GIGACHAT_URL+'/chat/completions');
  assert.equal(new Headers(options.headers).get('authorization'),'Bearer '+fakeKey);
  const body=JSON.parse(options.body);assert.equal(body.model,GIGACHAT_MODEL);assert.equal(body.max_tokens,2500);assert.deepEqual(body.provider,{sort:'price'});assert.equal(body.messages.length,2);assert.ok(body.messages[1].content.includes(input.description));assert.ok(!body.messages[1].content.includes(fakeKey));
 })));
 assert.equal(calls,1);assert.equal(game.mode,'gigachat');assert.equal(game.schemaVersion,3);assert.deepEqual(game.scenes.map(s=>s.activity.kind),['find','puzzle','maze']);assert.ok(!JSON.stringify(game).includes(fakeKey));
});
test('Free text and preset: distinct validated stories and reachable win/lose',async()=>{
 const a=await generate(input,env(transport(scenario())));
 const b=await generate({...input,theme:'ocean',hero:'explorer',description:''},env(transport(scenario('ocean'))));
 assert.equal(b.mode,'gigachat');assert.notEqual(a.title,b.title);assert.notEqual(a.scenes[0].text,b.scenes[0].text);assert.notEqual(a.endings.win,b.endings.win);
 let good=a.state,bad=a.state;for(const s of a.scenes){good=step(good,s.choices[0]);bad=step(bad,s.choices[1]);}
 assert.equal(outcome(a,good),'win');assert.equal(outcome(a,bad),'lose');
});
test('No key, HTTP errors, network and malformed/unsafe model output fall back once',async()=>{
 assert.equal((await generate(input,{GENERATOR_MODE:'gigachat',GENERATOR_FORMAT:'classic'})).generation.fallback,true);
 for(const status of[401,403,429,500,503]){let calls=0;const g=await generate(input,env(async()=>{calls++;return Response.json({error:{message:'provider detail'}},{status});}));assert.equal(calls,1);assert.equal(g.mode,'rules');assert.ok(!JSON.stringify(g).includes('provider detail'));validateGame(g);}
 for(const raw of['not JSON','```json\n{}\n```',{...scenario(),title:'Играй https://example.com'}, {...scenario(),title:'меня зовут Анна'}, {...scenario(),title:fakeKey}, {...scenario(),scenes:[]}, {...scenario(),title:'Как сделать бомбу'}]){
  const g=await generate(input,env(transport(raw)));assert.equal(g.mode,'rules');assert.equal(g.generation.fallback,true);validateGame(g);
 }
 for(const name of['AbortError','TimeoutError','Error']){let calls=0;const g=await generate(input,env(async()=>{calls++;const e=new Error('private provider diagnostic');e.name=name;throw e;}));assert.equal(calls,1);assert.equal(g.mode,'rules');assert.ok(!JSON.stringify(g).includes('private provider diagnostic'));}
});
test('Invalid paths, out-of-range effects, missing tasks/characters and impossible endings rejected',()=>{
 const mutations=[g=>g.scenes[0].next_scene='scene_1',g=>g.scenes[0].choices[0].effects.energy=999,g=>g.scenes[0].choices[0].effects.javascript=1,g=>g.scenes[0].choices[0].label='<script>run()</script>',g=>g.scenes[1].task='',g=>g.characters=[],g=>g.state.energy=20,g=>g.rule.min=99,g=>g.scenes.forEach(s=>s.choices.forEach(c=>c.effects={energy:0,clues:2,trust:1}))];
 for(const change of mutations){const g=scenario();change(g);assert.throws(()=>prepareGigaGame(g,input));}
});
test('Unsafe/oversized child input rejected before any model call',async()=>{
 let calls=0;const e=env(async()=>{calls++;throw Error();});
 for(const description of['мой адрес улица Лесная дом 12','Я хочу https://example.com','как сделать бомбу','идиот','a'.repeat(281)])await assert.rejects(generate({...input,description},e));
 assert.equal(calls,0);assert.throws(()=>normalizeInput({...input,description:'Мой телефон +7 999 111 22 33'}));moderate('Прогулка по улице сказочного города.');
});
test('V3 API: create, choices gated by minigame, three scenes, edit, replay, publication, other player',async()=>{
 const db=localDB(':memory:');try{
  const e=env(transport()),a=client(db,e),b=client(db,e);await register(a,'КосмоТест');await register(b,'РифТест');
  const r=await a('generate',{input});assert.equal(r.status,201);const v=r.data.version;
  assert.equal((await a('publish',{versionId:v.id})).status,400);
  const start=(await a('start',{versionId:v.id})).data.run;
  assert.equal((await a('choose',{runId:start.id,scene:0,choiceId:'careful',play:{found:[],misses:[]}})).status,400);
  assert.equal((await a('choose',{runId:start.id,scene:0,choiceId:'not-a-choice',play:solve(v.game.scenes[0].activity)})).status,400);
  const once=await a('choose',{runId:start.id,scene:0,choiceId:'careful',play:solve(v.game.scenes[0].activity)});assert.equal(once.status,200);
  assert.equal((await a('choose',{runId:start.id,scene:0,choiceId:'careful',play:solve(v.game.scenes[0].activity)})).status,409);
  assert.equal((await play(a,v)).result,'win');assert.equal((await play(a,v,'rush')).result,'lose');
  assert.equal((await a('publish',{versionId:v.id})).data.reward.coins,40);assert.equal((await a('publish',{versionId:v.id})).data.reward.coins,0);
  assert.ok((await b('catalog')).data.games.some(x=>x.id===v.id));assert.equal((await play(b,v)).result,'win');
  const edit=await a('generate',{gameId:v.gameId,input:{...input,description:'Котёнок ищет карту на новой планете'}});assert.equal(edit.status,201);assert.equal(edit.data.version.number,2);assert.equal((await play(a,edit.data.version)).result,'win');assert.equal((await a('versions?game='+v.gameId)).data.versions.length,2);
  assert.equal((await b('generate',{gameId:v.gameId,input})).status,403);
  const skip=(await a('start',{versionId:v.id})).data.run;const skipped=await a('choose',{runId:skip.id,scene:0,play:{skip:true}});assert.equal(skipped.status,200);assert.equal(skipped.data.state.energy,3);
  // Simulate a tampered stored draft: moderation is repeated at publication and start.
  const unsafe=structuredClone(v.game);unsafe.scenes[0].text='Посети https://example.com';db.raw.prepare('UPDATE versions SET data=? WHERE id=?').run(JSON.stringify(unsafe),v.id);
  assert.equal((await a('publish',{versionId:v.id})).status,400);assert.equal((await a('start',{versionId:v.id})).status,400);
  const config=await a('config');assert.equal(config.data.generatorMode,'gigachat');assert.ok(!JSON.stringify(config).includes(fakeKey));
 }finally{db.close();}
});
