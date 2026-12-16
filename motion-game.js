// Physics uses fixed steps; the server replays the same controls at completion.
export const TICK_MS = 1000 / 30;
export const MOTION_KINDS = ['bounce','run'];
export const MOTION_TIMES = [30,60,90];
export const motionTickMs=activity=>TICK_MS*(activity.difficulty==='easy'?1.25:activity.difficulty==='hard'?.84:1);

export function motionMap(activity) {
  const layout=activity.layout;
  if(activity.kind==='bounce'){
    const rows=[
      [1,0,1,2,1,0,1,2,1],
      [1,2,1,0,1,2,1,0,1],
      [1,0,0,1,2,2,1,0,1]
    ][layout];
    const width=activity.difficulty==='easy'?130:activity.difficulty==='hard'?94:112;
    const platforms=rows.map((lane,row)=>({
      x:75+lane*105-width/2,y:700-row*73,w:width,
      gem:row>0&&row<rows.length-1,goal:row===rows.length-1
    }));
    return {width:360,height:720,startX:180,startY:700,platforms};
  }
  const heights=[
    [0,0,37,55,0,21,46,25,0],
    [0,28,48,22,0,0,33,55,32],
    [0,0,30,56,23,0,0,36,25]
  ][layout];
  const gap=activity.difficulty==='easy'?-1:[4,4,5][layout];
  const width=activity.difficulty==='hard'?80:90;
  const platforms=heights.flatMap((height,i)=>i===gap?[]:[{
    x:i*98,y:323-height,w:width,gem:i>0&&i<8,goal:i===8
  }]);
  return {width:890,height:355,startX:43,startY:323,platforms};
}

export function beginMotion(activity,map=motionMap(activity)) {
  return {
    x:map.startX,y:map.startY,vx:0,vy:activity.kind==='bounce'?-13:0,
    ground:activity.kind==='run',gems:[],frame:0,cameraX:0,
    cameraY:activity.kind==='bounce'?map.height-342:0,done:false,failed:false
  };
}

export function motionTick(activity,map,state,control) {
  if(state.done||state.failed||!Number.isInteger(control)||control<0||control>5)return null;
  const auto=activity.kind==='bounce';
  const frame=state.frame+1;
  if(frame>activity.seconds*30)return {...state,frame,failed:true,ground:false};
  const direction=(control%3)-1;
  const target=direction*(auto?6.2:7.4);
  const vx=state.vx+(target-state.vx)*.58;
  const x=Math.max(12,Math.min(map.width-12,state.x+vx));
  let vy=Math.min(17,state.vy+.58);
  if(!auto&&state.ground&&control>=3)vy=-12.3;
  const nextY=state.y+vy;
  const landing=vy>=0?map.platforms.findIndex(p=>
    state.y<=p.y+.01&&nextY>=p.y&&x+8>=p.x&&x-8<=p.x+p.w):-1;
  const platform=map.platforms[landing];
  const y=platform?platform.y:nextY;
  const gems=platform?.gem&&!state.gems.includes(landing)?[...state.gems,landing]:state.gems;
  if(platform)vy=auto?-13:0;
  const cameraX=auto?0:Math.max(0,Math.min(map.width-360,x-155));
  const cameraY=auto?Math.max(0,Math.min(state.cameraY,y-182)):0;
  const failed=y>map.height+40 || (auto&&y>cameraY+393);
  return {x,y,vx,vy,ground:!!platform,frame,gems,cameraX,cameraY,
    done:!!platform?.goal&&gems.length>=activity.target,failed};
}

export function replayMotion(activity,controls) {
  if(!Array.isArray(controls)||!controls.length||controls.length>activity.seconds*30+1)return null;
  const map=motionMap(activity);
  let state=beginMotion(activity,map);
  for(const control of controls){
    state=motionTick(activity,map,state,control);
    if(!state)return null;
  }
  return state;
}
