import { makeActivity, validateActivity } from './activities.mjs';
import { WORLD_MODES, worldActivity } from '../public/world-engine.js';

const kinds = Object.keys(WORLD_MODES);
const themes = ['space','animals','magic','detective','adventure','ocean','robots','dinos','school','city','custom'];
const heroStyles=['none','scarf','star','glasses'];
const heroes = ['robot','cat','wizard','explorer','astronaut'];
const defaults = {
  bounce: ['Выше облаков','Направляй прыжки героя, собери звёзды и доберись до портала.'],
  run: ['Тропа через ущелье','Прыгай через разрывы, собирай кристаллы и дойди до выхода.'],
  cafe: ['Первый день в кафе','Приготовь напитки по заказам и заработай на улучшение зала.'],
  climb: ['Выше облаков','Собери звёзды на платформах и доберись до вершины.'],
  platform: ['Путь по уступам','Тропа ведёт к тайной области. Собери кристаллы и открой проход.'],
  build: ['Построй новый район','Собери материалы и преврати пустые площадки в новый район.'],
  explore: ['За закрытыми воротами','Отыщи ключ и открой скрытую часть карты.'],
  puzzle: ['Собери картинку','Соедини части, чтобы восстановить картинку.'],
  find: ['Найди полезные предметы','Осмотрись и собери предметы из подсказки.'],
  maze: ['Пройди лабиринт','Отыщи дорожку к флажку.']
};
const fallback = {
  space:['explore','build'], animals:['run','explore'], magic:['explore','puzzle'],
  detective:['find','explore'], adventure:['run','explore'], ocean:['explore','find'],
  robots:['build','puzzle'], dinos:['run','find'], school:['puzzle','find'],
  city:['build','explore'], custom:['explore','run']
};
function fail(){ throw new Error('WORLD_INVALID'); }
function branch(value,index,length){
  if(value===undefined)return index+1;
  if(value==='finish')return length;
  if(!Number.isInteger(value)||value<=index||value>=length)fail();
  return value;
}
function winCapacity(scenes,index=0){
  if(index===scenes.length)return 0;
  const scene=scenes[index];
  return Math.max(1+winCapacity(scenes,scene.onWin??index+1),winCapacity(scenes,scene.onSkip??index+1));
}
export function nextWorldScene(game,index,success){
  const scene=game.scenes[index];
  return (success?scene.onWin:scene.onSkip) ?? index+1;
}
function phrase(value,max){ if(typeof value!=='string'||!value.trim()||value.length>max)fail();return value.trim(); }

export function proceduralWorld(input, seed) {
  const idea = input.description.toLowerCase();
  const locationNames = [
    ['ocean', /океан|подводн|коралл|на дне мор/],
    ['space', /космос|планет|орбит/],
    ['dinos', /динозавр|юрск/],
    ['magic', /зам[оке][кц]|волшебн/],
    ['animals', /в лес[уеб]|по лес[ау]|лесн/],
    ['city', /в город[еа]|улиц|кафе/]
  ];
  const theme = locationNames.find(([,words])=>words.test(idea))?.[0] ?? input.theme;
  const selected = [];
  if (/дудл|doodle|вверх|облак|вертикальн|выш[ае]/.test(idea)&&/прыг|дудл|doodle|платформ/.test(idea)) selected.push('bounce');
  else if (/прыга|прыгн|платформер|перепрыг|уступ/.test(idea)) selected.push('run');
  if (/кафе|кофейн|бариста/.test(idea)) selected.push('cafe');
  if (/стро[ийя]|ресурс|баз[ауые]|город/.test(idea)) selected.push('build');
  if (/тайн|секрет|исслед|проход|портал|замок/.test(idea)) selected.push('explore');
  if (/пазл|головолом/.test(idea)) selected.push('puzzle');
  const chosen = [...new Set([...selected,...(fallback[theme]||fallback.custom)])].slice(0,selected.length>2?3:2);
  const buildObjects = /кафе/.test(idea) ? ['cafe','road','tree','house'] :
    theme==='space' ? ['house','solar','lab','bridge'] : ['house','road','tree','bridge'];
  return {
    title: chosen[0]==='cafe' ? 'Первый день в уютном кафе' :
      chosen[0]==='build' && theme==='space' ? 'Новая база на планете' : defaults[chosen[0]][0],
    description:'Пройди испытания и открой новые части своего мира.',
    hero:input.hero, theme, needed:chosen.length,
    levels:chosen.map((kind,i)=>({kind,title:defaults[kind][0],story:defaults[kind][1],theme,layout:(seed+i)%3,target:2,...(kind==='build'?{objects:buildObjects,defense:/защит|бур[яюе]|шторм/.test(idea)}:{})})),
    endings:{win:'Все нужные задания выполнены. Мир изменился благодаря тебе!',lose:'Часть заданий ещё ждёт тебя. Можно попробовать снова.'}
  };
}

export function compileWorld(raw, input, mode, seed=1) {
  if(!raw || !Array.isArray(raw.levels) || raw.levels.length<1 || raw.levels.length>4) fail();
  if(!Number.isInteger(raw.needed) || raw.needed<1 || raw.needed>raw.levels.length) fail();
  const theme=raw.theme ?? input.theme, hero=raw.hero ?? input.hero;
  const heroStyle=raw.heroStyle??'none';
  if(!themes.includes(theme) || !heroes.includes(hero)||!heroStyles.includes(heroStyle)) fail();
  const scenes = raw.levels.map((level,index)=>{
    if(!level || !kinds.includes(level.kind)) fail();
    const zone=level.theme ?? theme;
    if(!themes.includes(zone)) fail();
    const legacy=['find','puzzle','maze'].indexOf(level.kind);
    const activity=legacy>=0?makeActivity(zone,legacy,seed+index):worldActivity(level.kind,level);
    if(!activity)fail();
    return {
      id:'scene_'+(index+1), theme:zone,
      title:phrase(level.title?.trim?.() || defaults[level.kind][0],70),
      text:phrase(level.story?.trim?.() || defaults[level.kind][1],350),
      onWin:branch(level.onWin,index,raw.levels.length),
      onSkip:branch(level.onSkip,index,raw.levels.length),
      activity
    };
  });
  if(raw.needed>winCapacity(scenes))fail();
  const title=phrase(raw.title,70), description=phrase(raw.description,250);
  return {
    schemaVersion:4, mode,title,description,intro:description,interpretation:description,theme,hero,heroStyle,
    state:{passed:0},rule:{needed:raw.needed},scenes,
    endings:{win:phrase(raw.endings?.win,280),lose:phrase(raw.endings?.lose,280)},
    rules:'Для победы выполни заданий: '+raw.needed+' из '+scenes.length+'.'
  };
}

export function validateWorld(game){
  if(!['gigachat','rules','manual'].includes(game.mode) || !themes.includes(game.theme) || !heroes.includes(game.hero)||!heroStyles.includes(game.heroStyle??'none'))fail();
  if(!Array.isArray(game.scenes)||game.scenes.length<1||game.scenes.length>4||game.state?.passed!==0||
      !Number.isInteger(game.rule?.needed)||game.rule.needed<1||game.rule.needed>game.scenes.length)fail();
  for(const [index,scene] of game.scenes.entries()){
    if(scene.id!=='scene_'+(index+1)||!themes.includes(scene.theme)||!validateActivity(scene.activity))fail();
    for(const destination of [scene.onWin,scene.onSkip]){
      if(destination!==undefined&&(!Number.isInteger(destination)||destination<=index||destination>game.scenes.length))fail();
    }
    phrase(scene.title,70);phrase(scene.text,350);
  }
  if(game.rule.needed>winCapacity(game.scenes))fail();
  phrase(game.title,70);phrase(game.intro,250);phrase(game.description,250);
  phrase(game.endings?.win,280);phrase(game.endings?.lose,280);
  return game;
}
