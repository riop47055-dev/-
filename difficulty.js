import {worldActivity, worldMap} from './world-engine.js?v=14';

export const DIFFICULTIES = {
  easy: {name:'Лёгкий', attempts:5, note:'Больше подсказок и попыток'},
  medium: {name:'Средний', attempts:3, note:'Обычные задания'},
  hard: {name:'Сложный', attempts:2, note:'Больше препятствий и меньше подсказок'}
};

function tune(activity, difficulty) {
  if(!activity || difficulty==='medium')return activity;
  const easy=difficulty==='easy';
  switch(activity.kind){
    case 'find': {
      const targets=easy?activity.targets.slice(0,2):[...activity.targets,activity.items.find(i=>!activity.targets.includes(i.id)).id];
      const items=easy?activity.items.filter(i=>i.id!==activity.targets[2]).slice(0,5):activity.items;
      return {...activity,targets,items,maxMisses:easy?4:1,
        instruction:easy?'Найди два предмета. Они подсвечены на картинке.':'Найди четыре предмета. Можно ошибиться только один раз.'};
    }
    case 'puzzle':
      return easy?{...activity,prefill:[0],instruction:'Первый кусочек уже на месте. Добавь остальные.'}:
        {...activity,side:3,order:[7,2,5,0,8,3,6,1,4],solution:[0,1,2,3,4,5,6,7,8],instruction:'Собери картинку из девяти кусочков.'};
    case 'maze':
      return easy?{...activity,walls:activity.walls.slice(0,2),guide:true,instruction:'Иди по подсвеченным клеткам до флажка.'}:
        {...activity,size:6,start:30,end:5,walls:[1,2,7,10,16,19,20,22,26,27,28,31,32,34],instruction:'Найди дорогу до флажка в большом лабиринте.'};
    case 'run':
    case 'bounce':
      return {...activity,difficulty,seconds:Math.max(20,activity.seconds+(easy?30:-15)),target:Math.max(1,Math.min(4,activity.target+(easy?-1:1)))};
    case 'climb':
    case 'platform':
      return {...activity,difficulty,target:Math.max(1,Math.min(4,activity.target+(easy?-1:1)))};
    case 'build':
      return {...activity,difficulty,target:Math.max(1,Math.min(activity.objects.length,activity.target+(easy?-1:1)))};
    case 'cafe': {
      const target=Math.max(1,Math.min(4,activity.target+(easy?-1:1)));
      const orders=activity.orders&&Array.from({length:target},(_,i)=>activity.orders[Math.min(i,activity.orders.length-1)]);
      return {...activity,difficulty,target,orders,upgrade:!easy};
    }
    case 'explore': {
      const map=worldMap(activity);
      const target=Math.max(1,Math.min(map.relics.length,activity.target+(easy?-1:1)));
      const options={...activity,target,map:{...map,unlock:map.unlock??'key',walls:easy?map.walls.slice(0,1):[...map.walls]}};
      if(!easy){
        const occupied=[15,map.key,map.gate,map.exit,...map.relics,...map.walls];
        for(let cell=0;cell<20&&options.map.walls.length<Math.min(7,map.walls.length+2);cell++){
          if(occupied.includes(cell))continue;
          const trial={...options.map,walls:[...options.map.walls,cell]};
          if(worldActivity(activity.kind,{...options,map:trial}))options.map=trial;
        }
      }
      const tuned=worldActivity(activity.kind,options);
      return tuned??{...activity,target};
    }
    default:return activity;
  }
}

export function adjustGame(game,difficulty){
  if(difficulty==='medium')return game;
  const state=game.schemaVersion===4?game.state:{...game.state,energy:Math.max(1,Math.min(20,game.state.energy+(difficulty==='easy'?2:-2)))};
  return {...game,state,scenes:game.scenes.map(scene=>scene.activity?{...scene,activity:tune(scene.activity,difficulty)}:scene)};
}
