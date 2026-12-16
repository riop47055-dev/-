// Run after build. Uses an in-memory DB and fake transport; never contacts a model.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../dist/server/index.js';
import {localDB} from './db.mjs';
const scenario=()=>({
 title:'Станция в облаках',description:'Доберись наверх и построй станцию.',
 theme:'space',hero:'cat',needed:2,
 levels:[{kind:'climb',target:3},{kind:'build',objects:['lab','solar','house'],target:2}],
 endings:{win:'Станция готова.',lose:'Начни подъём снова.'}
});
const db=localDB(':memory:');let cookie='',calls=0;
const fakeKey='worker-test-key-not-real';
const env={DB:db,GENERATOR_MODE:'gigachat',API_KEY:fakeKey,AI_FETCH:async(url,options)=>{calls++;assert.equal(String(url),'https://foundation-models.api.cloud.ru/v1/chat/completions');return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(scenario())}}]});}};
async function api(path,body){const r=await worker.fetch(new Request('https://worker.test/api/'+path,{method:body===undefined?'GET':'POST',headers:{Origin:'https://worker.test',Cookie:cookie,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})}),env);if(r.headers.has('Set-Cookie'))cookie=r.headers.get('Set-Cookie').split(';')[0];return {status:r.status,data:await r.json()};}
try{
 const config=await api('config');assert.equal(config.data.generatorMode,'gigachat');assert.ok(!JSON.stringify(config).includes(fakeKey));
 assert.equal((await api('register',{nick:'ВоркерТест',password:'Example1234',confirm:'Example1234'})).status,201);
 const r=await api('generate',{input:{theme:'space',hero:'cat',goal:'find',description:'Котёнок ищет звёздную карту'}});assert.equal(r.status,201);assert.equal(r.data.version.game.mode,'gigachat');assert.deepEqual(r.data.version.game.scenes.map(s=>s.activity.kind),['climb','build']);assert.equal(calls,1);assert.ok(!JSON.stringify(r).includes(fakeKey));
 const start=await api('start',{versionId:r.data.version.id,difficulty:'hard'});
 assert.equal(start.data.run.state.difficulty,'hard');
 assert.equal(start.data.run.version.game.scenes[0].activity.target,4);
 assert.equal((await api('choose',{runId:start.data.run.id,scene:0,retry:true})).data.state.attemptsLeft,1);
 const page=await worker.fetch(new Request('https://worker.test/'),env);assert.equal(page.status,200);assert.match(await page.text(),/IT Simulator/);
 const art=await worker.fetch(new Request('https://worker.test/studio-art.js'),env);assert.equal(await art.text(),readFileSync('public/studio-art.js','utf8'));
 const app=await worker.fetch(new Request('https://worker.test/app.js'),env);const js=await app.text();assert.ok(!js.includes(fakeKey));assert.ok(!js.includes('foundation-models.api.cloud.ru'));assert.ok(js.includes('story-choice'));
 for(const file of ['difficulty.js','world-engine.js','world-view.js','world-editor.js','motion-game.js','motion-view.js']){
  const asset=await worker.fetch(new Request('https://worker.test/'+file),env);
  assert.equal(asset.status,200);
  assert.equal(await asset.text(),readFileSync('public/'+file,'utf8'));
 }
 const fallback=await worker.fetch(new Request('https://worker.test/api/generate',{method:'POST',headers:{Origin:'https://worker.test',Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({input:{theme:'ocean',hero:'cat',goal:'find',description:''}})}),{DB:db,GENERATOR_MODE:'gigachat'});assert.equal(fallback.status,201);assert.equal((await fallback.json()).version.game.generation.fallback,true);
 console.log('Bundled Worker: SDK, API, fallback, embedded art and frontend verified. No real model requests.');
}finally{db.close();}
