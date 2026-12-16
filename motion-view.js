import {motionMap,motionTick,motionTickMs} from './motion-game.js?v=14';

const star='<path d="M0-10 3-3 10-2 5 3 6 10 0 7-6 10-5 3-10-2-3-3Z" fill="#f9da83" stroke="#8c6ba4" stroke-width="1.5"/>';
const arrow=(angle)=>'<svg viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate('+angle+'deg)"><path d="M12 20V4m-6 6 6-6 6 6"/></svg>';
const control=(name,label,angle)=>'<button type="button" class="secondary motion-control" data-motion="'+name+'">'+arrow(angle)+label+'</button>';

export function motionView(activity,state,{hero,paint,interactive,tryMode=false}){
  const map=motionMap(activity);
  const height=activity.kind==='bounce'?342:355;
  const platforms=map.platforms.map((p,i)=>{
    const center=p.x+p.w/2;
    return '<rect x="'+p.x+'" y="'+p.y+'" width="'+p.w+'" height="14" rx="7" fill="#d3bee8" stroke="#866b9f" stroke-width="2"/>'+
      (p.gem?'<g data-motion-gem="'+i+'" transform="translate('+center+' '+(p.y-17)+')" '+(state.gems.includes(i)?'style="display:none"':'')+'>'+star+'</g>':'')+
      (p.goal?'<g transform="translate('+center+' '+(p.y-26)+')"><ellipse rx="17" ry="25" fill="#b797d4" stroke="#846ba0" stroke-width="3"/><ellipse rx="10" ry="18" fill="#caf0e7"/></g>':'');
  }).join('');
  const figure=hero.replace('<svg ','<svg width="55" height="55" x="-27.5" y="-52" ');
  const startLabel=tryMode?'Запустить пробу':'Начать движение';
  const controls=interactive&&!(state.done||state.failed)?
    '<div class="motion-actions"><button type="button" class="primary wide motion-start" data-action="motion-start">'+startLabel+'</button><div class="motion-pad" hidden>'+control('left','Влево',-90)+
    (activity.kind==='run'?control('jump','Прыгнуть',0):'')+control('right','Вправо',90)+'</div></div>':'';
  const status=state.failed?'Попробуй начать заново.':motionStatus(activity,state);
  return '<section class="world-board motion-board '+activity.kind+'"><div class="world-land">'+paint+
    '<svg class="motion-viewport" data-motion-camera viewBox="'+state.cameraX+' '+state.cameraY+' 360 '+height+'" aria-label="Игровое поле">'+
    platforms+'<g data-motion-hero transform="translate('+state.x+' '+state.y+')">'+figure+'</g></svg></div>'+
    '<p class="world-status" data-motion-status>'+status+'</p>'+controls+'</section>';
}
function motionStatus(activity,state){
 const seconds=Math.max(0,activity.seconds-Math.floor(state.frame/30));
 const noun=activity.kind==='bounce'?'Звёзды':'Кристаллы';
 return noun+' '+state.gems.length+' / '+activity.target+' · '+seconds+' с';
}

export function mountMotion(board,activity,state,onTick,onFinish){
  const view=board.querySelector('[data-motion-camera]');
  const hero=board.querySelector('[data-motion-hero]');
  const status=board.querySelector('[data-motion-status]');
  const map=motionMap(activity),height=activity.kind==='bounce'?342:355;
  const interval=motionTickMs(activity);
  const gems=[...board.querySelectorAll('[data-motion-gem]')];
  const pressed=new Set();
  let previous=performance.now(),elapsed=0,jump=false,raf=0;
  const keys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'jump',' ':'jump'};
  const abort=new AbortController(), signal=abort.signal;
  function paint(){
    view.setAttribute('viewBox',state.cameraX+' '+state.cameraY+' 360 '+height);
    hero.setAttribute('transform','translate('+state.x+' '+state.y+')');
    for(const gem of gems)gem.style.display=state.gems.includes(Number(gem.dataset.motionGem))?'none':'';
    status.textContent=motionStatus(activity,state);
  }
  function stop(){cancelAnimationFrame(raf);abort.abort();}
  function frame(now){
    if(!board.isConnected){stop();return;}
    if(!document.hidden&&!document.querySelector('dialog[open]'))elapsed+=Math.min(65,now-previous);
    previous=now;
    while(elapsed>=interval){
      elapsed-=interval;
      const direction=Number(pressed.has('right'))-Number(pressed.has('left'));
      const input=direction+1+(jump?3:0);
      state=motionTick(activity,map,state,input);
      jump=false;
      onTick(state,input);
      if(state.done||state.failed){paint();stop();onFinish(state);return;}
    }
    paint();raf=requestAnimationFrame(frame);
  }
  const down=key=>{if(key==='jump')jump=true;else pressed.add(key);};
  const up=key=>pressed.delete(key);
  board.querySelector('.motion-start').hidden=true;
  board.querySelector('.motion-pad').hidden=false;
  for(const button of board.querySelectorAll('[data-motion]')){
    const name=button.dataset.motion;
    button.addEventListener('pointerdown',e=>{
      e.preventDefault();button.setPointerCapture(e.pointerId);down(name);
    },{signal});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>up(name),{signal});
    button.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault();e.stopPropagation();down(name);}},{signal});
    button.addEventListener('keyup',e=>{if(e.key==='Enter'||e.key===' ')up(name);},{signal});
  }
  window.addEventListener('keydown',e=>{if(keys[e.key]&&!document.querySelector('dialog[open]')){e.preventDefault();if(!e.repeat)down(keys[e.key]);}},{signal});
  window.addEventListener('keyup',e=>{if(keys[e.key])up(keys[e.key]);},{signal});
  window.addEventListener('blur',()=>{pressed.clear();jump=false;},{signal});
  raf=requestAnimationFrame(frame);
  return stop;
}
