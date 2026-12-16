// Optional hosted QA. Credentials arrive on stdin and are never saved or logged.
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';
if(process.stdin.isTTY)process.stdin.setRawMode(true);
const rl=createInterface({input:process.stdin,terminal:false});
const line=await new Promise(resolve=>rl.once('line',resolve));rl.close();
if(process.stdin.isTTY)process.stdin.setRawMode(false);
const {origin,dispatchToken}=JSON.parse(line);
function client(){const jar=new Map();return async(path,body)=>{
 const cookie=[...jar.values()].join('; ');
 const r=await fetch(origin+'/api/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookie,...(dispatchToken?{'OAI-Sites-Authorization':`Bearer ${dispatchToken}`}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(20000),redirect:'manual'});
 for(const value of r.headers.getSetCookie()){const pair=value.split(';')[0];jar.set(pair.split('=')[0],pair);}
 let data;try{data=await r.json();}catch{throw new Error('Hosted response is not JSON. Status '+r.status);}
 return {status:r.status,data};
};}
const a=client(),b=client(),suffix=crypto.getRandomValues(new Uint32Array(1))[0].toString(36).slice(0,5);
const pass='Studio'+crypto.randomUUID();
for(const [c,n]of[[a,'Облако'+suffix],[b,'Комета'+suffix]]){const r=await c('register',{nick:n,password:pass,confirm:pass});assert.equal(r.status,201,'hosted register: '+r.status);}
const gen=await a('generate',{input:{theme:'space',hero:'robot',goal:'expedition',description:''}});assert.equal(gen.status,201,'hosted generate: '+gen.status);
const v=gen.data.version;
async function play(c,version,choice='team'){
 const r=await c('start',{versionId:version.id});assert.equal(r.status,200);let last;
 for(let scene=0;scene<3;scene++){last=await c('choose',{runId:r.data.run.id,scene,...([2,3].includes(version.game.schemaVersion)?{play:choice==='rush'?{skip:true}:solution(version.game.scenes[scene].activity),...(version.game.schemaVersion===3?{choiceId:'careful'}:{})}:{choiceId:choice})});assert.equal(last.status,200,'hosted choice: '+last.status);}return last.data;
}
assert.equal((await play(a,v)).result,'win');
const edit=await a('generate',{gameId:v.gameId,input:{theme:'magic',hero:'cat',goal:'find',description:'Кот ищет лунный амулет'}});assert.equal(edit.status,201);assert.equal(edit.data.version.number,2);
await play(a,edit.data.version,'careful');const pub=await a('publish',{versionId:edit.data.version.id});assert.equal(pub.status,200,'hosted publish: '+pub.status);
const catalog=await b('catalog');assert(catalog.data.games.some(g=>g.id===edit.data.version.id));assert.equal((await play(b,edit.data.version,'rush')).result,'lose');
assert.equal((await b('generate',{gameId:v.gameId,input:{theme:'ocean',hero:'cat',goal:'find',description:''}})).status,403);
const batch=(await a('orders')).data;const {ORDERS}=await import('../src/config.mjs');for(const o of batch.orders){const definition=ORDERS.find(x=>x.id===o.id);assert.equal((await a('order',{orderId:o.id,cycle:batch.cycle,answer:definition.answer})).status,200);}const before=(await a('me')).data.profile.coins;assert.equal((await a('purchase',{itemId:'plant'})).status,200);assert.equal((await a('purchase',{itemId:'plant'})).status,409);assert.equal((await a('me')).data.profile.coins,before-180);
console.log(JSON.stringify({passed:true,generator:edit.data.version.game.mode,version:edit.data.version.number,checks:['two registrations','generation','win','edit','publication','shared catalog','other user lose','ownership','purchase idempotency'],authors:['Облако'+suffix,'Комета'+suffix]}));

function solution(a){
 if(a.kind==='find')return {found:a.targets,misses:[]};
 if(a.kind==='puzzle')return {slots:a.solution};
 const queue=[[a.start]],seen=new Set([a.start]);while(queue.length){const p=queue.shift(),x=p.at(-1);if(x===a.end)return {path:p};for(const y of [x-5,x+5,x-1,x+1])if(y>=0&&y<25&&Math.abs(Math.floor(x/5)-Math.floor(y/5))+Math.abs(x%5-y%5)===1&&!seen.has(y)&&!a.walls.includes(y)){seen.add(y);queue.push([...p,y]);}}throw new Error('Unreachable maze');
}
