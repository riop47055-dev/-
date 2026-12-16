import {WORLD_MODES, BUILDINGS, worldActivity, beginWorld, worldMap, EXPLORE_START} from './world-engine.js?v=14';

import {MOTION_KINDS,MOTION_TIMES} from './motion-game.js?v=14';
import {CAFE_RECIPES,CAFE_DRINKS,cafeOrders} from './cafe-game.js?v=14';
const MAP_LABELS={key:'Ключ',gate:'Ворота',exit:'Портал',walls:'Камень',relics:'Кристалл',remove:'Ластик'};
const MAP_TOKENS={key:'К',gate:'В',exit:'П',walls:'◆',relics:'✦'};
const STYLES=[['none','Обычный'],['scarf','Шарфик'],['star','Звезда'],['glasses','Очки']];
const PLOT_DEFAULTS=[1,2,9,10];
const makeLevel = (kind,theme) => ({
  kind, theme, layout:0, target:2,
  ...(kind==='build'?{objects:['house','solar','lab','tree']}:{})
});
export function openEditor(input,version=null) {
  const game=version?.game;
  const levels=game?.schemaVersion===4 ? game.scenes.map((scene,index)=>{
    const {kind,layout,target,objects,positions,plots,map,seconds,upgrade,defense,orders}=scene.activity;
    const readBranch=value=>value===undefined||value===index+1?undefined:value===game.scenes.length?'finish':value;
    return {kind,layout,target,objects,positions,plots,map,seconds,upgrade,defense,orders,title:scene.title,story:scene.text,theme:scene.theme,
      onWin:readBranch(scene.onWin),onSkip:readBranch(scene.onSkip)};
  }) : [makeLevel('build',input.theme)];
  const draft={
    title:game?.title||'Моя новая игра',description:game?.description||'Мой мир и его испытания.',
    theme:game?.theme||input.theme,hero:game?.hero||input.hero,heroStyle:game?.heroStyle||'none',needed:game?.rule?.needed||1,levels,
    endings:game?.schemaVersion===4?{...game.endings}:{win:'Задания выполнены!',lose:'Попробуй пройти больше заданий.'}
  };
  return {draft,index:0,undo:[],redo:[],version,input,test:null,brush:'walls',plot:0};
}

function saveUndo(editor){
  editor.undo.push(structuredClone(editor.draft));
  if(editor.undo.length>25)editor.undo.shift();
  editor.redo=[];
  editor.test=null;
}

export function editValue(editor,field,value){
  const draft=editor.draft;
  if (['title','description','hero','heroStyle','needed'].includes(field)){
    if(draft[field]===value)return;
    saveUndo(editor);draft[field]=value;return;
  }
  const level=draft.levels[editor.index];
  if(field.startsWith('order-')){
    const orders=cafeOrders(level),index=Number(field.slice(6));
    if(orders[index]===value)return;
    saveUndo(editor);level.orders=orders.map((order,i)=>i===index?value:order);return;
  }
  if(field==='level-title')field='title';
  if(field==='level-story')field='story';
  if(field==='unlock'){
    const map=readMap(level);
    if(map.unlock===value)return;
    saveUndo(editor);level.map={...map,unlock:value};return;
  }
  if(['onWin','onSkip'].includes(field)&&value==='next')value=undefined;
  if(level[field]===value)return;
  saveUndo(editor);
  if(field==='kind'){draft.levels[editor.index]={...makeLevel(value,level.theme),onWin:level.onWin,onSkip:level.onSkip};editor.plot=0;return;}
  level[field]=value;
  if(field==='target'&&level.orders){
    const defaults=cafeOrders({...level,orders:undefined});
    level.orders=defaults.map((order,i)=>level.orders[i]??order);
  }
  if(field==='layout' || field==='target')delete level.positions;
  if(field==='layout')delete level.map;
}

function readMap(level){
 return level.map??{...structuredClone(worldMap({kind:'explore',layout:level.layout??0})),unlock:'key'};
}
function remapBranches(levels,previous){
 for(const [index,level] of levels.entries())for(const name of ['onWin','onSkip']){
   if(!Number.isInteger(level[name]))continue;
   const target=levels.indexOf(previous[level[name]]);
   level[name]=target>index?target:undefined;
 }
}
function placeMapCell(editor,cell){
 const level=editor.draft.levels[editor.index],brush=editor.brush;
 if(cell===EXPLORE_START)return;
 const map=structuredClone(readMap(level));
 const fixed=['key','gate','exit'].find(key=>map[key]===cell);
 if(fixed&&fixed!==brush)return;
 map.walls=map.walls.filter(n=>n!==cell);
 map.relics=map.relics.filter(n=>n!==cell);
 if(['key','gate','exit'].includes(brush))map[brush]=cell;
 if(brush==='walls'&&map.walls.length<7)map.walls.push(cell);
 if(brush==='relics'&&map.relics.length<4)map.relics.push(cell);
 if(JSON.stringify(map)===JSON.stringify(readMap(level)))return;
 saveUndo(editor);level.map=map;
}
function placePlot(editor,cell){
 const level=editor.draft.levels[editor.index],i=Math.min(editor.plot,level.objects.length-1);
 const positions=level.plots??PLOT_DEFAULTS.slice(0,level.objects.length);
 const next=[...positions],old=next[i],other=next.indexOf(cell);
 if(old===cell)return;
 if(other>=0)next[other]=old;
 next[i]=cell;
 saveUndo(editor);level.plots=next;
}
export function editAction(editor,action,index){

  const draft=editor.draft, level=draft.levels[editor.index];
  if(action==='level'){editor.index=index;editor.test=null;editor.plot=0;return;}
  if(action==='brush'){editor.brush=index;return;}
  if(action==='plot'){editor.plot=index;return;}
  if(action==='cell'){if(level.kind==='explore')placeMapCell(editor,index);if(level.kind==='build')placePlot(editor,index);return;}
  if(action==='undo'||action==='redo'){
    const from=editor[action],to=editor[action==='undo'?'redo':'undo'];
    if(!from.length)return;
    to.push(structuredClone(draft));editor.draft=from.pop();
    editor.index=Math.min(editor.index,editor.draft.levels.length-1);editor.test=null;return;
  }
  if(action==='test'){
    const activity=worldActivity(level.kind,level);
    editor.test=activity?beginWorld(activity):null;return;
  }
  if(action==='add'&&draft.levels.length<4){
    saveUndo(editor);draft.levels.push(makeLevel('explore',draft.theme));editor.index=draft.levels.length-1;return;
  }
  if(action==='remove'&&draft.levels.length>1){
    saveUndo(editor);const previous=[...draft.levels];draft.levels.splice(editor.index,1);remapBranches(draft.levels,previous);draft.needed=Math.min(draft.needed,draft.levels.length);
    editor.index=Math.min(editor.index,draft.levels.length-1);return;
  }
  if(action==='earlier'&&editor.index>0){
    saveUndo(editor);const at=editor.index,previous=[...draft.levels];
    [draft.levels[at-1],draft.levels[at]]=[draft.levels[at],draft.levels[at-1]];
    remapBranches(draft.levels,previous);editor.index--;return;
  }
  if(action==='object-add'&&level.objects.length<4){
    saveUndo(editor);level.objects.push('house');if(level.plots)level.plots.push(Array.from({length:12},(_,i)=>i).find(i=>!level.plots.includes(i)));return;
  }
  if(action==='object-remove'&&level.objects.length>1){
    saveUndo(editor);level.objects.splice(index,1);level.plots?.splice(index,1);editor.plot=0;level.target=Math.min(level.target,level.objects.length);return;
  }
  if(action==='object-move'&&index>0){
    saveUndo(editor);[level.objects[index-1],level.objects[index]]=[level.objects[index],level.objects[index-1]];return;
  }
}

export function editObject(editor,index,value){
  const level=editor.draft.levels[editor.index];
  if(level.objects[index]===value)return;
  saveUndo(editor);level.objects[index]=value;
}

function editMap(editor,level,action){
 if(level.kind==='explore'){
  const map=readMap(level);
  const toolbar=Object.entries(MAP_LABELS).map(([code,name])=>action('brush',name,editor.brush===code,code)).join('');
  const cells=Array.from({length:20},(_,i)=>{
   const type=['key','gate','exit','walls','relics'].find(key=>Array.isArray(map[key])?map[key].includes(i):map[key]===i);
   return action('cell',i===EXPLORE_START?'Старт':MAP_TOKENS[type]||'·',i===EXPLORE_START,i);
  }).join('');
  return '<p>Выбери предмет и клетку. Ластик убирает камни и кристаллы.</p><div class="editor-objects">'+toolbar+'</div><div class="editor-map">'+cells+'</div>';
 }
 if(level.kind==='build'){
  const positions=level.plots??PLOT_DEFAULTS.slice(0,level.objects.length);
  return '<p>Выбери постройку и нажми, куда её перенести.</p><div class="editor-objects">'+level.objects.map((k,i)=>action('plot',BUILDINGS[k],editor.plot===i,i)).join('')+'</div>'+
    '<div class="editor-map plot-map">'+Array.from({length:12},(_,i)=>{
      const object=positions.indexOf(i);return action('cell',object<0?'·':BUILDINGS[level.objects[object]],false,i);
    }).join('')+'</div>';
 }
 return '';
}

export function editorView(editor,{config,esc,draw,paint}){
  const {draft,index}=editor, level=draft.levels[index];
  const action=(name,label,disabled=false,n='')=>'<button class="secondary" data-action="editor-'+name+'" data-value="'+n+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
  const select=(name,label,value,choices)=>'<label>'+label+'<select data-editor="'+name+'">'+choices.map(([key,text])=>'<option value="'+esc(key)+'" '+(key===value?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>';
  const input=(name,label,value,max)=>'<label>'+label+'<input data-editor="'+name+'" maxlength="'+max+'" value="'+esc(value||'')+'"></label>';
  const activity=worldActivity(level.kind,level);
  const view=activity?draw(activity,editor.test||beginWorld(activity),level.theme,draft.hero,!!editor.test,null,[draft.title,level.title,level.story].filter(Boolean).join(' '),draft.heroStyle,true):
    '<div class="world-board"><div class="world-land" style="--land-sky:#9d89bd;--land-light:#ead4e5">'+paint(level.theme)+'</div></div>';
  const objectOptions=Object.entries(BUILDINGS);
  const plots=level.kind==='build'?'<div class="editor-objects">'+level.objects.map((value,i)=>'<div>'+select('object-'+i,'Площадка '+(i+1),value,objectOptions)+'<div>'+action('object-move','←',i===0,i)+action('object-remove','Убрать',level.objects.length===1,i)+'</div></div>').join('')+'</div>'+action('object-add','Добавить площадку',level.objects.length>=4):'';
  const max=level.kind==='build'?level.objects.length:4;
  const count=Array.from({length:max},(_,n)=>[n+1,String(n+1)]);
  const destinations=[['next','Следующая сцена'],...draft.levels.flatMap((_,i)=>i>index?[[i,'Сцена '+(i+1)]]:[]),['finish','Конец игры']];
  const mapEditor=editMap(editor,level,action);
  const invalidMap=level.kind==='explore'&&level.map&&!activity;
  const details=level.kind==='build'?select('defense','Событие на стройке',level.defense??false,[[false,'Обычная стройка'],[true,'Буря и защита']]):level.kind==='explore'?select('unlock','Как открыть проход',readMap(level).unlock,[['key','Найти ключ'],['repair','Найти деталь и починить']]):
    level.kind==='cafe'?select('upgrade','Цель кафе',level.upgrade??true,[[true,'Заказы и улучшение'],[false,'Только заказы']])+
      '<div class="editor-row">'+cafeOrders(level).map((order,i)=>select('order-'+i,'Напиток '+(i+1),order,CAFE_RECIPES.map((key,j)=>[key,CAFE_DRINKS[j]]))).join('')+'</div>':
    MOTION_KINDS.includes(level.kind)?select('seconds','Время',level.seconds??60,MOTION_TIMES.map(n=>[n,n+' с'])):'';

  return '<section class="world-editor"><div class="section-intro"><h2>Конструктор</h2><p>Собери игру из сцен и попробуй её.</p></div>'+
    input('title','Название игры',draft.title,70)+select('hero','Герой',draft.hero,config.heroes.map(h=>[h.id,h.name]))+select('heroStyle','Украшение героя',draft.heroStyle,STYLES)+
    '<div class="editor-row">'+action('undo','Отменить',!editor.undo.length)+action('redo','Повторить',!editor.redo.length)+'</div>'+
    '<div class="tabs">'+draft.levels.map((_,i)=>action('level','Сцена '+(i+1),i===index,i)).join('')+'</div>'+
    '<div class="editor-row">'+action('add','Добавить сцену',draft.levels.length>=4)+action('remove','Убрать сцену',draft.levels.length===1)+'</div>'+
    (index>0?action('earlier','Переместить сцену раньше'):'')+
    input('level-title','Название сцены',level.title,70)+input('level-story','Что происходит в сцене',level.story,200)+
    '<div class="editor-row">'+select('kind','Испытание',level.kind,Object.entries(WORLD_MODES).map(([k,v])=>[k,v.name]))+
    select('theme','Мир сцены',level.theme,config.themes.map(t=>[t.id,t.name]))+'</div>'+
    (activity?'<div class="editor-row">'+select('layout','Карта',level.layout??0,[[0,'Первая'],[1,'Вторая'],[2,'Третья']])+select('target',level.kind==='build'?'Объектов для цели':'Предметов для цели',level.target??2,count)+'</div>':'')+plots+
    details+mapEditor+(invalidMap?'<p role="alert">Проверь путь к ключу и порталу и количество кристаллов.</p>':'')+
    '<p class="field-hint">'+esc(WORLD_MODES[level.kind].instruction)+'</p>'+view+
    (activity?action('test',editor.test?'Начать пробу заново':'Попробовать сцену'):'')+
    '<div class="editor-row">'+select('onWin','После успеха',level.onWin??'next',destinations)+select('onSkip','После пропуска',level.onSkip??'next',destinations)+'</div>'+
    select('needed','Сцен для победы',draft.needed,draft.levels.map((_,i)=>[i+1,String(i+1)]))+
    '<p class="inline-error" role="alert"></p><button class="primary wide" data-action="editor-save">Сохранить и играть</button></section>';
}
