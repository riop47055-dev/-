import {MOTION_KINDS,replayMotion} from '../public/motion-game.js';
import { WORLD_KINDS, replayWorld, worldActivity } from '../public/world-engine.js';
const SYMBOLS={space:['star','planet','battery'],animals:['leaf','flower','berry'],magic:['crystal','star','moon'],detective:['key','lens','note'],adventure:['compass','leaf','star'],ocean:['shell','pearl','fish'],robots:['gear','battery','chip'],dinos:['egg','leaf','bone'],school:['book','pencil','note'],city:['key','star','crystal'],custom:['star','key','crystal']};
export function makeActivity(theme,index,seed=1){
 const symbols=SYMBOLS[theme]||SYMBOLS.custom;
 if(index===0){const all=[...new Set([...symbols,'book','gear','flower','shell','battery','moon','key','leaf','fish'])].slice(0,8);const coords=[[20,22],[71,18],[44,40],[81,48],[18,61],[65,75],[39,83],[81,87]];
  return {kind:'find',instruction:'Найди три предмета из подсказки. Нажимай на них в картинке.',items:all.map((symbol,i)=>({id:'item_'+i,symbol,x:coords[(i+seed%8)%8][0],y:coords[(i+seed%8)%8][1],target:i<3})),targets:['item_0','item_1','item_2']};
 }
 if(index===1)return {kind:'puzzle',instruction:'Собери картинку из четырёх частей. Выбери кусочек, затем место для него.',order:[2,0,3,1],symbol:symbols[seed%3],solution:[0,1,2,3]};
 const layouts=[[6,7,8,16,17,18],[6,8,11,13,16,18],[2,6,7,12,17,18]];
 return {kind:'maze',instruction:'Проведи героя к флажку. Нажимай соседнюю клетку или кнопки движения.',size:5,start:20,end:4,walls:layouts[seed%layouts.length]};
}
export function verifyActivity(activity,play){
 if(!play||typeof play!=='object')return null;
 if(play.skip===true)return false;
 if(MOTION_KINDS.includes(activity.kind))return replayMotion(activity,play.ticks)?.done ?? null;
 if(WORLD_KINDS.includes(activity.kind))return replayWorld(activity,play.actions)?.done ?? null;
 if(activity.kind==='find'){
  if(!Array.isArray(play.found)||!Array.isArray(play.misses)||play.found.length>8||play.misses.length>8)return null;
  const ids=new Set(activity.items.map(i=>i.id));if([...play.found,...play.misses].some(id=>!ids.has(id)))return null;
  const found=new Set(play.found);return activity.targets.every(id=>found.has(id))&&new Set(play.misses).size<=(activity.maxMisses??2);
 }
 if(activity.kind==='puzzle'){
  const size=activity.solution.length;
  if(!Array.isArray(play.slots)||play.slots.length!==size||play.slots.some(n=>!Number.isInteger(n)||n<0||n>=size))return null;
  return play.slots.every((value,i)=>value===activity.solution[i]);
 }
 if(activity.kind==='maze'){
  const p=play.path,n=activity.size;if(!Array.isArray(p)||p.length<1||p.length>100||p[0]!==activity.start)return null;
  if(p.some(x=>!Number.isInteger(x)||x<0||x>=n*n||activity.walls.includes(x)))return null;
  for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i];if(Math.abs(Math.floor(a/n)-Math.floor(b/n))+Math.abs(a%n-b%n)!==1)return null;}
  return p[p.length-1]===activity.end;
 }
 return null;
}
export function validateActivity(a){
 if(a && WORLD_KINDS.includes(a.kind)){const expected=worldActivity(a.kind,a);return !!expected && expected.instruction===a.instruction;}
 if(!a||!['find','puzzle','maze'].includes(a.kind)||typeof a.instruction!=='string'||a.instruction.length>250)return false;
 if(a.kind==='find')return Array.isArray(a.items)&&a.items.length===8&&a.items.every(i=>typeof i.id==='string'&&typeof i.symbol==='string'&&Number.isFinite(i.x)&&i.x>=5&&i.x<=95&&Number.isFinite(i.y)&&i.y>=5&&i.y<=95)&&new Set(a.items.map(i=>i.id)).size===8&&Array.isArray(a.targets)&&a.targets.length===3&&a.targets.every(id=>a.items.some(i=>i.id===id&&i.target));
 if(a.kind==='puzzle')return JSON.stringify(a.solution)==='[0,1,2,3]'&&Array.isArray(a.order)&&a.order.length===4&&new Set(a.order).size===4&&a.order.every(n=>[0,1,2,3].includes(n));
 if(a.size!==5||a.start!==20||a.end!==4||!Array.isArray(a.walls)||a.walls.some(n=>!Number.isInteger(n)||n<0||n>24)||a.walls.includes(a.start)||a.walls.includes(a.end))return false;
 const visited=new Set([a.start]),queue=[a.start];while(queue.length){const x=queue.shift();for(const y of [x-5,x+5,x-1,x+1])if(y>=0&&y<25&&Math.abs(Math.floor(x/5)-Math.floor(y/5))+Math.abs(x%5-y%5)===1&&!visited.has(y)&&!a.walls.includes(y)){visited.add(y);queue.push(y);}}return visited.has(a.end);
}
