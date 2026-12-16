import {MOTION_KINDS,MOTION_TIMES,beginMotion} from './motion-game.js?v=14';
import {beginCafe,cafeStep,CAFE_RECIPES} from './cafe-game.js?v=14';
export const WORLD_KINDS = ['platform','climb','build','explore','cafe',...MOTION_KINDS];
export const EXPLORE_START = 15;
export const WORLD_MODES = {
  bounce: { name: 'Выше облаков', instruction: 'Герой прыгает сам. Удерживай стрелки, чтобы направлять его к платформам. Собери звёзды и доберись до портала.' },
  run: { name: 'Пробежка с прыжками', instruction: 'Двигайся стрелками. Нажимай «Прыгнуть», чтобы перелететь через разрыв. Собери кристаллы до выхода.' },
  cafe: { name: 'Кафе с заказами', instruction: 'Посмотри заказ, приготовь нужный напиток и подай его. Трать выручку на продукты и улучшения.' },
  climb: { name: 'Подъём по шагам', instruction: 'Выбери, куда прыгнуть на следующую платформу. Собери звёзды и доберись до вершины. Промах вернёт героя вниз.' },
  platform: { name: 'Прыжки', instruction: 'Собери кристаллы. Стрелки двигают героя, кнопки прыжка помогают попасть на уступы и перепрыгнуть разрыв.' },
  build: { name: 'Стройка', instruction: 'Нажми на залежи, чтобы собрать материалы. Затем выбери площадку и построй объект.' },
  explore: { name: 'Исследование', instruction: 'Нажимай соседние клетки. Найди ключ, открой ворота и доберись до портала.' },
  puzzle: { name: 'Пазл', instruction: 'Собери картинку из четырёх частей.' },
  find: { name: 'Поиск', instruction: 'Найди три предмета из подсказки.' },
  maze: { name: 'Лабиринт', instruction: 'Проведи героя к флажку.' }
};
export const BUILDINGS = { house: 'Дом', tree: 'Дерево', road: 'Дорога', lab: 'Лаборатория', solar: 'Солнечные панели', cafe: 'Кафе', bridge: 'Мост' };
export const WORLD_ACTION_LIMIT = 180;
export const worldActionLimit=activity=>activity.difficulty==='hard'?55:WORLD_ACTION_LIMIT;
const LEDGES = [
  [0,0,1,1,null,0,1,1,0],
  [0,1,1,0,null,1,1,0,0],
  [0,0,null,0,1,2,2,1,0]
];
const GEMS = [[1,3,6,7],[2,3,5,7],[1,4,5,7]];
const MAPS = [
  { key: 6, gate: 12, exit: 19, walls: [2,7,17], relics:[1,10,14,18] },
  { key: 11, gate: 7, exit: 4, walls: [2,12,17], relics:[1,5,9,18] },
  { key: 16, gate: 12, exit: 9, walls: [2,7,17], relics:[0,6,14,19] }
];
const CLIMBS = [
  [[1],[0,2],[1,2],[0,1],[0,2],[1,2],[1]],
  [[1],[0,1],[0,2],[1,2],[0,1],[0,2],[1]],
  [[1],[1,2],[0,1],[0,2],[1,2],[0,1],[1]]
];
const DEFAULT_BUILDINGS = ['house','solar','lab','tree'];
const isKey = (object,key) => typeof key==='string' && Object.hasOwn(object,key);

export function worldActivity(kind, options = {}) {
  const layout = options.layout ?? 0;
  const target = options.target ?? 2;
  const objects = options.objects ?? DEFAULT_BUILDINGS;
  if (!WORLD_KINDS.includes(kind) || !Number.isInteger(layout) || layout<0 || layout>2 || !Number.isInteger(target) || target<1 || target>4) return null;
  const activity = { kind, layout, target, instruction: WORLD_MODES[kind].instruction };
  if (MOTION_KINDS.includes(kind)) {
    const seconds=options.seconds??60;
    if(!MOTION_TIMES.includes(seconds))return null;
    activity.seconds=seconds;
  }
  if(kind==='cafe'){
    if(options.upgrade!==undefined&&typeof options.upgrade!=='boolean')return null;
    activity.upgrade=options.upgrade??true;
    if(options.orders!==undefined){
      if(!Array.isArray(options.orders)||options.orders.length!==target||options.orders.some(order=>!CAFE_RECIPES.includes(order)))return null;
      activity.orders=[...options.orders];
    }
  }
  if (kind==='build') {
    if (!Array.isArray(objects) || objects.length<target || objects.length>4 || objects.some(name=>!isKey(BUILDINGS,name))) return null;
    if(options.defense!==undefined&&typeof options.defense!=='boolean')return null;
    if(options.defense)activity.defense=true;
    activity.objects = [...objects];
    if(options.plots!==undefined){
      const plots=options.plots;
      if(!Array.isArray(plots)||plots.length!==objects.length||new Set(plots).size!==plots.length||
          plots.some(cell=>!Number.isInteger(cell)||cell<0||cell>=12))return null;
      activity.plots=[...plots];
    }
  }
  if (kind==='platform' && options.positions!==undefined) {
    const positions = options.positions;
    if (!Array.isArray(positions) || positions.length<target || positions.length>4 ||
        new Set(positions).size!==positions.length ||
        positions.some(x=>!Number.isInteger(x)||x<1||x>7||LEDGES[layout][x]===null)) return null;
    activity.positions = [...positions];
  }
  if(kind==='explore'&&options.map!==undefined){
    const map=options.map;
    const cell=x=>Number.isInteger(x)&&x>=0&&x<20&&x!==EXPLORE_START;
    if(!map||!cell(map.key)||!cell(map.gate)||!cell(map.exit)||
       !Array.isArray(map.walls)||map.walls.length>7||
       !Array.isArray(map.relics)||map.relics.length<target||map.relics.length>4||
       !['key','repair'].includes(map.unlock))return null;
    const occupied=[map.key,map.gate,map.exit,...map.walls,...map.relics];
    if(occupied.some(x=>!cell(x))||new Set(occupied).size!==occupied.length)return null;
    activity.map={key:map.key,gate:map.gate,exit:map.exit,walls:[...map.walls],relics:[...map.relics],unlock:map.unlock};
    if(!canFinishExplore(activity))return null;
  }
  return activity;
}

export function worldMap(activity) {
  const easy=activity.difficulty==='easy',hard=activity.difficulty==='hard';
  if (activity.kind==='climb') return { rows:easy?CLIMBS[activity.layout].map((lanes,i)=>i>0&&i<6?[0,1,2]:lanes):CLIMBS[activity.layout] };
  if (activity.kind==='platform') return { ledges:easy?LEDGES[activity.layout].map(height=>height===null?0:Math.min(height,1)):LEDGES[activity.layout], gems:activity.positions ?? GEMS[activity.layout], exit:8 };
  if (activity.kind==='explore') return activity.map ?? MAPS[activity.layout];
  return { stock:[2,2,2,hard&&activity.defense?3:2], costs:(easy?[1,1,1,1]:hard?[2,2,2,2]:[1,2,2,2]).slice(0,activity.objects.length) };
}

export function beginWorld(activity) {
  if (MOTION_KINDS.includes(activity.kind))return beginMotion(activity);
  if (activity.kind==='cafe')return beginCafe(activity);
  if (activity.kind==='climb') return { row:0, lane:1, stars:[], done:false };
  if (activity.kind==='platform') return { pos:0, gems:[], done:false };
  if (activity.kind==='build') return { stock:0, mined:[], built:[], shield:false, done:false };
  return { pos:15, key:false, gate:false, relics:[], done:false };
}

export function worldStep(activity, current, action) {
  if (current.done || !Number.isInteger(action)) return null;
  if (activity.kind==='cafe')return cafeStep(activity,current,action);
  if (MOTION_KINDS.includes(activity.kind))return null;
  const map = worldMap(activity);
  if (activity.kind==='climb') {
    if (![-1,0,1].includes(action)) return null;
    const lane=current.lane+action;
    if (lane<0 || lane>2) return null;
    const row=current.row+1;
    const last=map.rows.length-1;
    if (row===last && current.stars.length<activity.target) {
      return { ...current,row:0,lane:1 };
    }
    if (!map.rows[row].includes(lane)) return { ...current,row:0,lane:1 };
    const stars=row<last && map.rows[row][activity.layout%2]===lane && !current.stars.includes(row)
      ? [...current.stars,row] : current.stars;
    return { row,lane,stars,done:row===last };
  }
  if (activity.kind==='platform') {
    if (![-2,-1,1,2].includes(action)) return null;
    const jump = Math.abs(action)===2;
    const near = current.pos + Math.sign(action);
    const next = jump && map.ledges[near]===null ? near+Math.sign(action) : near;
    const rise = map.ledges[next] - map.ledges[current.pos];
    if (next<0 || next>map.exit || map.ledges[next]===null || rise>(jump?2:0)) return null;
    const gems = map.gems.includes(next) && !current.gems.includes(next) ? [...current.gems,next] : current.gems;
    return { pos:next, gems, done:next===map.exit && gems.length>=activity.target };
  }
  if (activity.kind==='build') {
    if (action>=0 && action<map.stock.length && !current.mined.includes(action)) {
      return { ...current, mined:[...current.mined,action], stock:current.stock+map.stock[action] };
    }
    const storm=activity.defense&&current.built.length>0&&!current.shield;
    if(action===20&&storm&&current.stock>=1){
      return {...current,stock:current.stock-1,shield:true,done:current.built.length>=activity.target};
    }
    if(storm)return null;
    const plot = action-10;
    if (plot<0 || plot>=map.costs.length || current.built.includes(plot) || current.stock<map.costs[plot]) return null;
    const built = [...current.built,plot];
    return { ...current, built, stock:current.stock-map.costs[plot], done:built.length>=activity.target&&(!activity.defense||current.shield) };
  }
  if (action<0 || action>19 || map.walls.includes(action)) return null;
  const distance = Math.abs(action%5-current.pos%5)+Math.abs(Math.floor(action/5)-Math.floor(current.pos/5));
  if (distance!==1 || (action===map.gate && !current.key)) return null;
  const gate = current.gate || action===map.gate;
  const key = current.key || action===map.key;
  const relics = map.relics.includes(action) && !current.relics.includes(action) ? [...current.relics,action] : current.relics;
  return { pos:action, key, gate, relics, done:action===map.exit && gate && relics.length>=activity.target };
}

function canFinishExplore(activity){
  const queue=[beginWorld(activity)], seen=new Set();
  for(let i=0;i<queue.length;i++){
    const state=queue[i];
    if(state.done)return true;
    for(const action of [state.pos-5,state.pos-1,state.pos+1,state.pos+5]){
      const next=worldStep(activity,state,action);
      if(!next)continue;
      const key=[next.pos,+next.key,+next.gate,next.relics.reduce((mask,x)=>mask|(1<<x),0)].join(':');
      if(!seen.has(key)){seen.add(key);queue.push(next);}
    }
  }
  return false;
}

export function replayWorld(activity, actions) {
  if (!Array.isArray(actions) || actions.length>worldActionLimit(activity)) return null;
  let state = beginWorld(activity);
  for (const action of actions) {
    state = worldStep(activity,state,action);
    if (!state) return null;
  }
  return state;
}
