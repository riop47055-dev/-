import test from 'node:test';
import assert from 'node:assert/strict';
import {beginWorld,worldActivity,worldStep,worldMap,replayWorld} from '../public/world-engine.js';
import {worldBoard} from '../public/world-view.js';
import {handleApi} from '../src/api.mjs';
import {localDB} from '../scripts/db.mjs';
import {generate} from '../src/generator.mjs';
import {adjustGame} from '../public/difficulty.js';
import {makeActivity,verifyActivity} from '../src/activities.mjs';

const input={theme:'space',hero:'cat',goal:'find',description:'Кот прыгает по уступам и ищет кристаллы'};
test('each difficulty produces solvable puzzles, routes and searches',()=>{
 const base={schemaVersion:4,scenes:[0,1,2].map(i=>({activity:makeActivity('space',i,i+1)}))};
 for(const [difficulty,targets,pieces,side] of [['easy',2,4,5],['medium',3,4,5],['hard',4,9,6]]){
  const [find,puzzle,maze]=adjustGame(base,difficulty).scenes.map(s=>s.activity);
  assert.equal(find.targets.length,targets);
  assert.equal(puzzle.solution.length,pieces);
  assert.equal(maze.size,side);
  assert.equal(verifyActivity(find,{found:find.targets,misses:[]}),true);
  assert.equal(verifyActivity(puzzle,{slots:puzzle.solution}),true);
  const routes=[[maze.start]],seen=new Set([maze.start]);
  let solved=false;
  for(const path of routes){
   const cell=path.at(-1);
   if(cell===maze.end){solved=verifyActivity(maze,{path});break;}
   for(const next of [cell-side,cell-1,cell+1,cell+side]){
    if(next<0||next>=side*side||Math.abs(cell%side-next%side)+Math.abs((cell/side|0)-(next/side|0))!==1||seen.has(next)||maze.walls.includes(next))continue;
    seen.add(next);routes.push([...path,next]);
   }
  }
  assert.ok(solved,difficulty);
 }
});
test('café renders its own board before and after an order',()=>{
 const cafe=worldActivity('cafe',{target:1,upgrade:false});
 const initial=beginWorld(cafe);
 const view={theme:'city',hero:'',paint:'',token:()=>''};
 assert.match(worldBoard(cafe,initial,view),/Гость просит чай/);
 const served=worldStep(cafe,worldStep(cafe,initial,10),20);
 assert.match(worldBoard(cafe,served,view),/Монеты в кассе 7 · Заказы 1 \/ 1/);
 const custom=worldActivity('cafe',{layout:1,target:1,upgrade:false,orders:['tea']});
 assert.match(worldBoard(custom,initial,view),/Гость просит чай/);
 assert.equal(worldStep(custom,worldStep(custom,initial,12),20),null);
 assert.equal(replayWorld(custom,[10,20]).done,true);
 assert.equal(worldActivity('cafe',{target:2,orders:['tea']}),null);
 assert.equal(worldActivity('cafe',{target:1,orders:['milk']}),null);
});
function solution(activity){
 const actions=activity.kind==='climb'?[-1,0,1]:activity.kind==='platform'?[-2,-1,1,2]:activity.kind==='build'?[0,1,2,3,10,11,12,13]:Array.from({length:20},(_,i)=>i);
 const queue=[[beginWorld(activity),[]]],seen=new Set();
 for(let i=0;i<queue.length;i++){
  const [state,steps]=queue[i];
  if(state.done)return steps;
  for(const action of actions){
   const next=worldStep(activity,state,action);
   if(!next)continue;
   const key=JSON.stringify(next);
   if(seen.has(key))continue;
   seen.add(key);queue.push([next,[...steps,action]]);
  }
 }
 throw Error('No solution for '+JSON.stringify(activity));
}
test('every world layout supports up to four targets and replays its actions',()=>{
 for(const kind of ['platform','climb','build','explore'])for(let layout=0;layout<3;layout++){
  const activity=worldActivity(kind,{layout,target:4});
  const actions=solution(activity);
  assert.ok(replayWorld(activity,actions).done);
  assert.equal(replayWorld(activity,[999]),null);
  assert.equal(replayWorld(activity,actions.slice(0,-1)).done,false);
 }
 const a=worldActivity('platform',{layout:0});
 const before=worldStep(a,beginWorld(a),1);
 assert.equal(worldStep(a,before,1),null,'walking cannot climb the ledge');
 assert.equal(worldStep(a,before,2).pos,2);
 const b=worldActivity('build',{target:2});
 assert.equal(worldStep(b,beginWorld(b),10),null,'construction costs materials');
 const mined=worldStep(b,beginWorld(b),0),built=worldStep(b,mined,10);
 assert.deepEqual(built.built,[0]);assert.equal(built.stock,mined.stock-1);
 const e=worldActivity('explore',{layout:0});
 const gate=worldMap(e).gate;
 assert.equal(worldStep(e,{...beginWorld(e),pos:gate-1},gate),null);
 assert.equal(worldStep(e,{...beginWorld(e),pos:gate-1,key:true},gate).gate,true);
});

function raw(title,levels){
 return {title,description:'Приключение меняет мир.',hero:'cat',theme:'space',needed:levels.length,
 levels,endings:{win:'Мир стал уютнее.',lose:'Попробуй продолжить поиски.'}};
}
const plan=raw('Кот на далёкой планете',[{kind:'platform',layout:2,target:3},{kind:'build',objects:['lab','solar','bridge'],target:3}]);
const other=raw('Портал в лесу',[{kind:'explore',layout:1,target:1,theme:'animals'}]);
test('SDK world plans determine both mechanics and level count, unsafe plans fall back',async()=>{
 for(const scenario of [plan,other]){
  const g=await generate(input,{GENERATOR_MODE:'gigachat',API_KEY:'fake-test-key',AI_FETCH:async(_url,options)=>{
   assert.match(JSON.parse(options.body).messages[0].content,/уровней/);
   return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(scenario)}}]});
  }});
  assert.equal(g.mode,'gigachat');
  assert.deepEqual(g.scenes.map(s=>s.activity.kind),scenario.levels.map(x=>x.kind));
 }
 const fallback=await generate({...input,description:'Хочу построить город на планете'},{GENERATOR_MODE:'gigachat'});
 assert.equal(fallback.mode,'rules');
 assert.equal(fallback.generation.fallback,true);
 assert.equal(fallback.scenes[0].activity.kind,'build');
 const unsafe=await generate(input,{GENERATOR_MODE:'gigachat',API_KEY:'fake-test-key',AI_FETCH:async()=>Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({...plan,title:'Ссылка https://example.com'})}}]})});
 assert.equal(unsafe.mode,'rules');
});

test('manual worlds edit, finish, publish and replay via an independent catalog account',async()=>{
 const db=localDB(':memory:');
 const client=()=>{
  let cookie='';
  return async(path,body)=>{
   const r=await handleApi(new Request('https://world.test/api/'+path,{
    method:body===undefined?'GET':'POST',headers:{Cookie:cookie,Origin:'https://world.test','Content-Type':'application/json'},
    ...(body===undefined?{}:{body:JSON.stringify(body)})
   }),{DB:db});
   if(r.headers.has('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];
   return {status:r.status,data:await r.json()};
  };
 };
 try{
  const a=client(),b=client();
  for(const [c,nick] of [[a,'АвторМира'],[b,'ГостьМира']])assert.equal((await c('register',{nick,password:'Demo123456',confirm:'Demo123456'})).status,201);
  async function play(c,version,skip=false){
   const start=await c('start',{versionId:version.id});assert.equal(start.status,200);
   const runId=start.data.run.id;
   let last;
   for(const [scene,s] of version.game.scenes.entries()){
    const actions=solution(s.activity);
    assert.equal((await c('choose',{runId,scene,play:{actions:[]}})).status,400);
    last=await c('choose',{runId,scene,play:skip?{skip:true}:{actions}});assert.equal(last.status,200);
   }
   return last.data.result;
  }
  const saved=await a('generate',{input,world:plan});assert.equal(saved.status,201);
  const v=saved.data.version;
  assert.equal((await a('start',{versionId:v.id,difficulty:'bad'})).status,400);
  const hard=(await a('start',{versionId:v.id,difficulty:'hard'})).data.run;
  assert.equal(hard.state.difficulty,'hard');
  assert.equal(hard.state.attemptsLeft,2);
  assert.equal(hard.version.game.scenes[0].activity.target,4);
  assert.equal((await a('choose',{runId:hard.id,scene:0,retry:true})).data.state.attemptsLeft,1);
  assert.equal((await a('choose',{runId:hard.id,scene:0,retry:true})).status,409);
  assert.equal((await a('choose',{runId:hard.id,scene:0,play:{skip:true}})).data.state.difficulty,'hard');
  const easy=(await a('start',{versionId:v.id,difficulty:'easy'})).data.run;
  assert.equal(easy.state.attemptsLeft,5);
  assert.equal(easy.version.game.scenes[0].activity.target,2);
  assert.equal((await a('publish',{versionId:v.id})).status,400);
  assert.equal(await play(a,v),'win');
  assert.equal(await play(a,v,true),'lose');
  assert.equal((await a('publish',{versionId:v.id})).status,200);
  const catalog=await b('catalog');assert.equal(await play(b,catalog.data.games[0]),'win');
  assert.equal((await b('generate',{input,world:other,gameId:v.gameId})).status,403);
  const edited=await a('generate',{input,world:other,gameId:v.gameId});
  assert.equal(edited.status,201);assert.equal(edited.data.version.number,2);
  assert.equal(await play(a,edited.data.version),'win');
  assert.equal((await a('versions?game='+v.gameId)).data.versions.length,2);
 }finally{db.close();}
});

test('real-time controls finish every movement map at every difficulty',async()=>{
 const {beginMotion,motionMap,motionTick,replayMotion}=await import('../public/motion-game.js');
 for(const kind of ['bounce','run'])for(const difficulty of ['easy','medium','hard'])for(let layout=0;layout<3;layout++){
  const base=worldActivity(kind,{target:4,seconds:30,layout});
  const activity=adjustGame({schemaVersion:4,scenes:[{activity:base}]},difficulty).scenes[0].activity,map=motionMap(activity);
  let current=beginMotion(activity,map),platform=0;
  const controls=[];
  while(!current.done&&!current.failed&&platform<map.platforms.length-1){
   const next=map.platforms[platform+1];
   const distance=next.x+next.w/2-current.x;
   const control=1+(Math.abs(distance)>6?Math.sign(distance):0)+(kind==='run'&&current.ground?3:0);
   controls.push(control);
   current=motionTick(activity,map,current,control);
   if(current.ground&&current.y===next.y&&current.x>=next.x-8&&current.x<=next.x+next.w+8)platform++;
  }
  assert.equal(current.done,true,kind+' / '+layout+' / '+difficulty);
  assert.equal(replayMotion(activity,controls).done,true);
  assert.equal(replayMotion(activity,controls.slice(0,-1)).done,false);
  assert.equal(replayMotion(activity,[-1]),null);
  assert.equal(replayMotion(activity,Array(activity.seconds*30+2).fill(1)),null);
 }
});

test('café orders and site protection spend resources, and blocked user maps are rejected',()=>{
 const cafe=worldActivity('cafe',{layout:0,target:2,upgrade:true});
 let s=beginWorld(cafe);
 s=worldStep(cafe,s,11);
 assert.equal(worldStep(cafe,s,20),null,'a wrong drink cannot be served');
 for(const action of [21,10,20,1,11,20,22])s=worldStep(cafe,s,action);
 assert.equal(s.done,true);
 assert.equal(s.served,2);
 assert.equal(s.wallet,3);
 const base=worldActivity('build',{objects:['house','lab'],target:2,defense:true,plots:[0,11]});
 let b=replayWorld(base,[0,10,1]);
 assert.equal(worldStep(base,b,11),null,'the active storm blocks the next building');
 b=replayWorld(base,[0,10,1,20,11]);
 assert.equal(b.done,true);
 assert.equal(b.shield,true);
 const map={key:10,gate:12,exit:19,walls:[2,7,17],relics:[1,18],unlock:'repair'};
 const explore=worldActivity('explore',{map,target:2});
 assert.equal(replayWorld(explore,solution(explore)).done,true);
 assert.equal(worldActivity('explore',{map:{...map,walls:[10,16]},target:2}),null);
 assert.equal(worldActivity('explore',{map:{...map,key:0,walls:[1,5]},target:2}),null);
});

test('success and skip can select different subsequent scenes and the server stores the actual route',async()=>{
 const db=localDB(':memory:');
 let cookie='';
 const api=async(path,body)=>{
  const r=await handleApi(new Request('https://world.test/api/'+path,{
   method:'POST',headers:{Cookie:cookie,Origin:'https://world.test','Content-Type':'application/json'},body:JSON.stringify(body)
  }),{DB:db});
  if(r.headers.has('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];
  return {status:r.status,data:await r.json()};
 };
 try{
  assert.equal((await api('register',{nick:'Проектировщик',password:'Demo123456',confirm:'Demo123456'})).status,201);
  const rawWorld={...raw('Развилка',[{kind:'cafe',layout:0,target:1,upgrade:false,onWin:2,onSkip:1},
   {kind:'build',target:1,onWin:'finish'},{kind:'explore',target:2}]),needed:2,heroStyle:'scarf'};
  const created=await api('generate',{input,world:rawWorld});
  assert.equal(created.status,201);
  const versionId=created.data.version.id;
  const a=(await api('start',{versionId})).data.run.id;
  assert.equal((await api('choose',{runId:a,scene:0,play:{actions:[10,20]}})).data.scene,2);
  assert.equal((await api('choose',{runId:a,scene:1,play:{skip:true}})).status,409);
  const solutionFor=solution(created.data.version.game.scenes[2].activity);
  assert.equal((await api('choose',{runId:a,scene:2,play:{actions:solutionFor}})).data.result,'win');
  const b=(await api('start',{versionId})).data.run.id;
  assert.equal((await api('choose',{runId:b,scene:0,play:{skip:true}})).data.scene,1);
  assert.equal((await api('choose',{runId:b,scene:1,play:{actions:[0,10]}})).data.result,'lose');
  assert.equal((await api('generate',{input,world:{...rawWorld,needed:3}})).status,400);
  rawWorld.levels[1].onWin=0;
  assert.equal((await api('generate',{input,world:rawWorld})).status,400);
 }finally{db.close();}
});
