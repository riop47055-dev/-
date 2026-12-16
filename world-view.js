import {CAFE_DRINKS,cafeOrder} from './cafe-game.js?v=14';
import {worldMap, worldStep, BUILDINGS} from './world-engine.js?v=14';
import {usesCloudBackdrop} from './art.js?v=14';

const palettes = {
  space:['#272850','#6b638e','#b598d3'], ocean:['#356e96','#65afbd','#8cd3d7'],
  animals:['#799f7e','#cce5aa','#648b6a'], magic:['#504579','#b199d1','#d9bfec'],
  city:['#a790c4','#f1c6b1','#b9969d'], school:['#8d8bb5','#dfd8ed','#a59bc2'],
  dinos:['#779c79','#c9dd9a','#8ab58a'], adventure:['#799db0','#d4e8c4','#afbc91'],
  robots:['#777e9d','#baacae','#8fabad'], detective:['#78678d','#d6bcae','#aa90a9'],
  clouds:['#8496c5','#dcc9f1','#a58cbd']
};
const shapes = {
  house:'<path fill="#eed1e6" d="M16 42h68v50H16z"/><path fill="#b089c0" d="M8 44 49 10 92 44z"/><path fill="#8e6eaa" d="M43 64h15v28H43z"/><path fill="#fff0ab" d="M24 52h13v13H24zm40 0h13v13H64z"/>',
  tree:'<path fill="#ad7f68" d="M44 47h12v44H44z"/><path fill="#86b39a" d="M50 9c14 0 26 11 26 23 15 21 3 35-15 34-7 6-19 6-26 0-22 2-34-18-18-36 4-12 16-21 33-21z"/>',
  road:'<path fill="#887f9b" d="M31 10h36l26 81H7z"/><path stroke="#fff6be" stroke-width="4" stroke-dasharray="9 7" d="M49 17v67"/>',
  lab:'<path fill="#edeafa" d="M12 42h76v49H12z"/><path fill="#a8d8de" d="M25 41q0-28 25-28t25 28z"/><path fill="#a590bf" d="M27 54h45v19H27z"/><path stroke="#79648e" d="M50 14V5m0 0 18 5"/>',
  solar:'<path stroke="#847294" stroke-width="6" d="M36 60v29m29-29v29"/><path fill="#82b9d7" d="M17 25h70L77 69H7z"/><path stroke="#e6edf3" d="M13 48h69M38 25 28 69m34-44L52 69"/>',
  cafe:'<path fill="#f0ced9" d="M14 31h72v60H14z"/><path fill="#d58ea9" d="M10 28h80l6 20H4z"/><path fill="#fff4e6" d="M11 50h78v12H11z"/><path fill="#c9dfe4" d="M24 65h19v15H24zm27 0h24v26H51z"/><path stroke="#a65e83" d="M43 20h14m-12-2-4-8h19l-3 8"/>',
  bridge:'<path fill="#d6a481" d="M5 74q45-64 90 0v11q-45-58-90 0z"/><path stroke="#a37762" d="M16 67V51m21-2V33m25 15V33m22 33V50M16 51q34-36 68 0"/>',
  gate:'<path fill="#8f79a7" d="M17 93V45a33 33 0 1 1 66 0v48z"/><path fill="#d6b887" d="M27 93V46a23 23 0 1 1 46 0v47z"/><path stroke="#a58365" d="M39 31v62m16-69v69m10-62v62"/><circle fill="#fcdf98" cx="51" cy="57" r="6"/>',
  open:'<path fill="#ac9db9" d="M17 93V45a33 33 0 1 1 66 0v48H71V45a21 21 0 1 0-42 0v48z"/><path fill="#eaf5c6" d="M30 93V45a20 20 0 0 1 40 0v48z"/>',
  portal:'<ellipse fill="#9a80c7" cx="50" cy="52" rx="33" ry="41"/><ellipse fill="#bbebe6" cx="50" cy="52" rx="24" ry="32"/><path fill="none" stroke="#f8fcf3" d="M36 50q12-23 27-4T48 70"/>',
  cup:'<path fill="#fff3db" d="M20 36h48v33q-4 18-24 18T20 69z"/><path fill="none" stroke="#ba789f" stroke-width="7" d="M68 42h10q14 0 10 13-3 11-20 10"/><path fill="none" stroke="#d496b8" d="M32 24q-6-8 0-15m16 15q-6-8 0-15m16 15q-6-8 0-15"/><ellipse cx="44" cy="36" rx="24" ry="7" fill="#b6886d"/>',
  rock:'<path fill="#a7a0bb" d="M8 79 21 41 50 29 77 39 94 80z"/><path fill="#c7b0ea" d="m35 59 8-31 10-11 11 22-9 27z"/><path fill="#e5cbf4" d="m43 28 10-11 1 35-19 7z"/>'
};
export function sceneObject(kind) {
  return '<svg viewBox="0 0 100 100" aria-hidden="true" stroke="#695376" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">'+(shapes[kind]||shapes.rock)+'</svg>';
}
function directionButton(value,label,rotation,disabled=false){
 const path='M12 20V4m-6 6 6-6 6 6';
 const icon='<svg class="world-arrow" viewBox="0 0 24 24" aria-hidden="true" style="--arrow-angle:'+rotation+'deg"><path d="'+path+'"/></svg>';
 return '<button class="secondary" data-action="world-play" data-value="'+value+'" '+(disabled?'disabled':'')+' aria-label="'+label+'">'+icon+'<span>'+label+'</span></button>';
}

export function worldBoard(activity,state,{theme,hero,token,paint,interactive=true,last=null,context=''}) {
  const cloudScene=usesCloudBackdrop(activity.kind,context);
  const colors=palettes[cloudScene?'clouds':theme]||['#8d83b2','#ddc6e2','#aa91b6'];
  const sky='--land-sky:'+colors[0]+';--land-light:'+colors[1]+';--land-ground:'+colors[2];
  const shell=(inside,tools,extra='') => '<section class="world-board '+activity.kind+' '+extra+'" style="'+sky+'"><div class="world-land">'+paint+inside+'</div>'+tools+'</section>';
  if(activity.kind==='cafe'){
    const customer=cafeOrder(activity,state.served);
    const press=(value,label)=>'<button class="secondary" data-action="world-play" data-value="'+value+'" '+(!interactive||!worldStep(activity,state,value)?'disabled':'')+'>'+label+'</button>';
    const supplies=CAFE_DRINKS.map((name,i)=>'<div class="cafe-supply"><span>'+name+' · '+state.stock[i]+'</span>'+press(i,'Купить за 2')+press(10+i,'Приготовить')+'</div>').join('');
    const picture='<div class="cafe-building">'+sceneObject('cafe')+'</div>'+
      (state.improved?'<div class="cafe-upgrade">'+sceneObject('tree')+sceneObject('tree')+'</div>':'')+
      '<div class="cafe-guest">'+hero+'</div>'+
      (state.prepared!==null?'<div class="cafe-cup">'+sceneObject('cup')+'</div>':'');
    const order=state.served>=activity.target?'Все заказы готовы':('Гость просит '+CAFE_DRINKS[customer].toLowerCase());
    const menu=state.done?'':'<div class="cafe-menu"><p>'+order+(state.prepared!==null?' · Готово: '+CAFE_DRINKS[state.prepared]:'')+'</p>'+
      '<div class="cafe-ingredients">'+supplies+'</div><div class="cafe-serve">'+press(20,'Подать заказ')+press(21,'Убрать напиток')+'</div>'+
      (state.improved?'<p>Зал улучшен · за заказ +4</p>':press(22,'Улучшить кафе за 5'))+'</div>';
    return shell(picture,'<p class="world-status">Монеты в кассе '+state.wallet+' · Заказы '+state.served+' / '+activity.target+'</p>'+menu,state.improved?'world-developed':'');
  }
  const map=worldMap(activity);
  if(activity.kind==='climb'){
    const base=Math.max(0,Math.min(state.row-1,3));
    const rows=map.rows.map((lanes,row)=>{
      if(row<base || row>base+3)return '';
      const y=8+(row-base)*22;
      return lanes.map((lane,i)=>{
        const at='--lane:'+lane+';--height:'+y+'%';
        const heroHere=row===state.row&&lane===state.lane;
        const gem=row>0 && row<map.rows.length-1 && i===activity.layout%2 && !state.stars.includes(row);
        return '<div class="climb-ledge" style="'+at+'"></div>'+
          (gem?'<div class="climb-gem" style="'+at+'">'+token('star')+'</div>':'')+
          (row===map.rows.length-1?'<div class="climb-gem portal-asleep" style="'+at+'">'+sceneObject('portal')+'</div>':'')+
          (heroHere?'<div class="climb-hero '+(last?'climb-hop':'')+'" style="'+at+'">'+hero+'</div>':'');
      }).join('');
    }).join('');
    const tools=interactive?'<div class="world-tools climb-tools">'+directionButton(-1,'Влево',-45,state.done||state.lane===0)+directionButton(0,'Прямо',0,state.done)+directionButton(1,'Вправо',45,state.done||state.lane===2)+'</div>':'';
    const status=last?.fell?'Герой вернулся вниз. Звёзды остались. · ':'';
    return shell(rows,'<p class="world-status">'+status+'Высота '+state.row+' / '+(map.rows.length-1)+' · Звёзды '+state.stars.length+' / '+activity.target+'</p>'+tools);
  }
  if(activity.kind==='platform'){
    const bottom=x=>13+map.ledges[x]*14;
    const elements=map.ledges.map((h,x)=>{
      if(h===null)return '';
      const style='--x:'+x+';--y:'+bottom(x)+'%';
      const gem=map.gems.includes(x)&&!state.gems.includes(x)?'<div class="ledge-gem" style="'+style+'">'+token('crystal')+'</div>':'';
      return '<div class="ledge" style="'+style+'"></div>'+gem;
    }).join('');
    const target='<div class="ledge-portal '+(state.gems.length>=activity.target?'':'portal-asleep')+'" style="--x:8;--y:13%">'+sceneObject('portal')+'</div>';
    const figure='<div class="ledge-hero '+(last?.jump?'hero-jump':'')+'" style="--x:'+state.pos+';--y:'+bottom(state.pos)+'%;--dx:'+((last?.before??state.pos)-state.pos)+'">'+hero+'</div>';
    const controls=interactive?'<div class="world-tools">'+directionButton(-1,'Влево',-90,!worldStep(activity,state,-1))+directionButton(-2,'Прыжок влево',-45,!worldStep(activity,state,-2))+directionButton(2,'Прыжок вправо',45,!worldStep(activity,state,2))+directionButton(1,'Вправо',90,!worldStep(activity,state,1))+'</div>':'';
    return shell(elements+target+figure,'<p class="world-status">Кристаллы '+state.gems.length+' / '+activity.target+(state.gems.length>=activity.target?' · выход открыт':'')+'</p>'+controls);
  }
  if(activity.kind==='build'){
    const plots=activity.objects.map((kind,i)=>{
      const built=state.built.includes(i), name=BUILDINGS[kind];
      const label=built?name:name+' · '+map.costs[i];
      const cell=activity.plots?.[i];
      const placement=cell===undefined?'':' style="grid-column:'+(cell%4+1)+';grid-row:'+((cell/4|0)+1)+'"';
      return '<button class="world-plot '+(built?'built':'empty')+'"'+placement+' '+(built||!interactive||!worldStep(activity,state,10+i)?'disabled':'')+' data-action="world-play" data-value="'+(10+i)+'" aria-label="'+(built?name:'Построить '+name.toLowerCase()+' за '+map.costs[i])+'"><span>'+(built?sceneObject(kind):'<i>+</i>')+'</span><small>'+label+'</small></button>';
    }).join('');
    const rocks=map.stock.map((value,i)=>'<button class="world-deposit '+(state.mined.includes(i)?'mined':'')+'" '+(!interactive||state.done||state.mined.includes(i)?'disabled':'')+' data-action="world-play" data-value="'+i+'" aria-label="Собрать материалы '+(i+1)+'">'+(state.mined.includes(i)?'':sceneObject('rock'))+'</button>').join('');
    const storm=activity.defense&&state.built.length>0&&!state.shield;
    const details=(state.built.length?'<div class="world-resident">'+hero+'</div>':'')+(storm?'<div class="storm-layer" aria-hidden="true">✧ ✧ ✧</div>':state.shield?'<div class="world-shield" aria-hidden="true"></div>':'');
    const shield=storm?'<p class="world-status">Поднялась буря. Поставь защиту, чтобы продолжить.</p><button class="secondary wide" data-action="world-play" data-value="20" '+(!interactive||!worldStep(activity,state,20)?'disabled':'')+'>Включить защиту за 1</button>':'';
    return shell('<div class="world-plots layout-'+activity.layout+(activity.plots?' custom-plots':'')+'">'+plots+'</div><div class="world-deposits">'+rocks+'</div>'+details,'<p class="world-status">Материалы '+state.stock+' · Построено '+state.built.length+' / '+activity.target+'</p>'+shield,storm?'world-storm':state.built.length>=2?'world-developed':'');
  }
  const visible=new Set([15]),walk=[15];
  for(let i=0;i<walk.length;i++){
    const cell=walk[i];
    for(const next of [cell-5,cell-1,cell+1,cell+5]){
      if(next<0||next>=20||visible.has(next)||map.walls.includes(next)||next===map.gate||
         Math.abs(next%5-cell%5)+Math.abs((next/5|0)-(cell/5|0))!==1)continue;
      visible.add(next);walk.push(next);
    }
  }
  const repair=map.unlock==='repair';
  const cells=Array.from({length:20},(_,i)=>{
    const isGate=i===map.gate, hidden=!state.gate&&i!==map.gate&&(activity.map?!visible.has(i)&&!map.walls.includes(i):i%5>2);
    const stone=map.walls.includes(i), here=i===state.pos;
    let picture='',label='Клетка '+(i+1);
    if(hidden){label='Скрытая область';}
    else if(here){picture=hero;label='Герой';}
    else if(stone){picture=sceneObject('rock');label='Стена';}
    else if(isGate){picture=sceneObject(state.gate?'open':'gate');label=state.gate?(repair?'Механизм починен':'Открытые ворота'):(repair?'Сломанный механизм':'Ворота');}
    else if(i===map.key&&!state.key){picture=token(repair?'gear':'key');label=repair?'Шестерёнка':'Ключ';}
    else if(i===map.exit){picture=sceneObject('portal');label='Портал';}
    else if(map.relics.includes(i)&&!state.relics.includes(i)){picture=token('crystal');label='Находка';}
    return '<button class="world-cell '+(hidden?'fog':isGate?'gate-cell':stone?'stone':'')+' '+(here?'hero-cell':'')+'" data-action="world-play" data-value="'+i+'" aria-label="'+label+'" '+(!interactive||hidden||!worldStep(activity,state,i)?'disabled':'')+'>'+picture+'</button>';
  }).join('');
  return shell('<div class="explore-map">'+cells+'</div>','<p class="world-status">'+(state.gate?'Секретная область открыта':state.key?(repair?'Деталь найдена · иди к механизму':'Ключ найден · иди к воротам'):(repair?'Найди деталь для ремонта':'Найди ключ'))+' · Находки '+state.relics.length+' / '+activity.target+'</p>',state.gate?'world-revealed':'');
}
