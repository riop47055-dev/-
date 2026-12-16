import {nextWorldScene} from './world-games.mjs';
import {publicConfig,SHOP,ORDERS,orderBatch} from './config.mjs';
import {AppError,moderate,normalizeInput,generate,validateGame,step,outcome,createWorld} from './generator.mjs';
import {levelOf,threshold,defaultAppearance,HAIR_COLORS,SKIN_COLORS,EYE_COLORS} from './progression.mjs';
import {verifyActivity} from './activities.mjs';
import {adjustGame,DIFFICULTIES} from '../public/difficulty.js';
const now=()=>Date.now();
const id=()=>crypto.randomUUID();
const enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const bytes=h=>Uint8Array.from(h.match(/../g)||[],x=>parseInt(x,16));
const random=()=>hex(crypto.getRandomValues(new Uint8Array(24)));
const digest=async text=>hex(await crypto.subtle.digest('SHA-256',enc.encode(text)));
async function hashPassword(password,salt=hex(crypto.getRandomValues(new Uint8Array(16)))){
 const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 return salt+':'+hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:bytes(salt),iterations:100000,hash:'SHA-256'},key,256));
}
function safeEqual(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
function password(p){if(typeof p!=='string'||p.length<8||p.length>100)throw new AppError('Пароль должен содержать от 8 до 100 символов.');return p;}
function nickname(n){if(typeof n!=='string'||!/^[\p{L}\p{N}_-]{3,20}$/u.test(n)||!/[\p{L}]/u.test(n))throw new AppError('Придумай ник из 3–20 букв, цифр, _ или -. Без пробелов.');return moderate(n);}
const dbGet=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const dbAll=async(db,sql,...args)=>(await db.prepare(sql).bind(...args).all()).results;
const dbRun=(db,sql,...args)=>db.prepare(sql).bind(...args).run();
const statement=(db,sql,...args)=>db.prepare(sql).bind(...args);
function response(data,status=200,headers={}){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers}});}
const cookies=(token,secure,expired=false)=>`studio_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${expired?0:604800}${secure?'; Secure':''}`;
async function limit(db,key,max,ms){
 await dbRun(db,'INSERT INTO rate_limits(key,count,expires) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<? THEN 1 ELSE count+1 END, expires=CASE WHEN expires<? THEN excluded.expires ELSE expires END',key,now()+ms,now(),now());
 const row=await dbGet(db,'SELECT count FROM rate_limits WHERE key=?',key);if(row.count>max)throw new AppError('Давай немного передохнём. Слишком много попыток — попробуй позже.',429);
}
async function sessionUser(request,db){
 const raw=request.headers.get('Cookie')?.match(/(?:^|;\s*)studio_session=([a-f0-9]+)/)?.[1];if(!raw)return null;
 return dbGet(db,'SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=? AND s.expires>?',await digest(raw),now());
}
async function profile(db,userId){
 const u=await dbGet(db,'SELECT id,nick,avatar,xp,coins,settings,appearance,created_at FROM users WHERE id=?',userId);
 const inventory=await dbAll(db,'SELECT item_id FROM inventory WHERE user_id=?',userId);
 const level=levelOf(u.xp),floor=threshold(level),ceil=threshold(level+1);
 const owned=inventory.map(x=>x.item_id),appearance={...defaultAppearance(u.avatar),...JSON.parse(u.appearance)};
 return {...u,settings:JSON.parse(u.settings),appearance,inventory:owned,level,xpInLevel:u.xp-floor,xpForLevel:ceil-floor,day:1+Math.floor((now()-u.created_at)/86400000)};
}
async function addReward(db,userId,reason,coins,xp){
 const result=await db.batch([
  statement(db,'INSERT OR IGNORE INTO rewards(user_id,reason,coins,xp,created_at) VALUES(?,?,?,?,?)',userId,reason,coins,xp,now()),
  statement(db,'UPDATE users SET coins=coins+?,xp=xp+? WHERE id=? AND changes()=1',coins,xp,userId)
 ]);return result[0].meta.changes===1?{coins,xp}:{coins:0,xp:0};
}
async function accessible(db,userId,versionId){
 const row=await dbGet(db,'SELECT v.*,g.owner FROM versions v JOIN games g ON g.id=v.game_id WHERE v.id=?',versionId);
 if(!row)throw new AppError('Игра не найдена.',404);
 if(row.owner!==userId&&!await dbGet(db,'SELECT game_id FROM publications WHERE version_id=?',versionId))throw new AppError('Эта версия доступна только её автору.',403);
 return row;
}
const publicVersion=row=>({id:row.id,gameId:row.game_id,number:row.number,input:JSON.parse(row.input),game:JSON.parse(row.data),createdAt:row.created_at});
async function newSession(db,uid,secure){const token=random();await dbRun(db,'INSERT INTO sessions(token_hash,user_id,expires) VALUES(?,?,?)',await digest(token),uid,now()+604800000);return cookies(token,secure);}
export async function handleApi(request,env){
 const db=env.DB,url=new URL(request.url),path=url.pathname,secure=url.protocol==='https:';
 try{
  if(!db)throw new AppError('Хранилище ещё не подключено. Запусти сервер по инструкции.',503);
  if(request.method!=='GET'&&request.method!=='POST')throw new AppError('Этот способ запроса не поддерживается.',405);
  if(request.method==='POST'){
   const origin=request.headers.get('Origin');if(origin&&origin!==url.origin)throw new AppError('Запрос пришёл с другого сайта.',403);
   if(!(request.headers.get('Content-Type')||'').startsWith('application/json'))throw new AppError('Ожидается JSON.',415);
  }
  const raw=request.method==='POST'?await request.text():'';if(raw.length>10000)throw new AppError('Запрос слишком большой.',413);
  let body={};if(raw){try{body=JSON.parse(raw);}catch{throw new AppError('Не удалось прочитать запрос.');}if(!body||typeof body!=='object'||Array.isArray(body))throw new AppError('Проверь данные запроса.');}
  const ip=await digest(request.headers.get('CF-Connecting-IP')||env.CLIENT_IP||'local');
  if(path==='/api/config'&&request.method==='GET')return response({...publicConfig(),hairColors:HAIR_COLORS,skinColors:SKIN_COLORS,eyeColors:EYE_COLORS,generatorMode:['ai','gigachat'].includes(env.GENERATOR_MODE)?env.GENERATOR_MODE:'rules'});
  if(path==='/api/me'&&request.method==='GET'){const user=await sessionUser(request,db);return response({profile:user?await profile(db,user.id):null});}
  if(['/api/register','/api/login','/api/recover'].includes(path)&&request.method==='POST'){
   await limit(db,`auth:${ip}`,25,900000);
   if(path==='/api/register'){
    const nick=nickname(body.nick),pass=password(body.password);if(pass!==body.confirm)throw new AppError('Пароли не совпали.');
    if(await dbGet(db,'SELECT id FROM users WHERE nick_key=?',nick.toLocaleLowerCase('ru')))throw new AppError('Этот ник уже занят. Попробуй добавить слово или цифру.',409);
    const uid=id(),recovery=random();
    const ph=await hashPassword(pass),avatar=body.avatar==='boy'?'boy':'girl';await dbRun(db,'INSERT INTO users(id,nick,nick_key,password_hash,recovery_hash,avatar,created_at,coins,appearance,settings) VALUES(?,?,?,?,?,?,?,?,?,?)',uid,nick,nick.toLocaleLowerCase('ru'),ph,await digest(recovery),avatar,now(),120,JSON.stringify(defaultAppearance(avatar)),JSON.stringify({music:0,effects:.45,reducedMotion:false}));
    return response({profile:await profile(db,uid),recovery},201,{'Set-Cookie':await newSession(db,uid,secure)});
   }
   const nick=typeof body.nick==='string'?body.nick.toLocaleLowerCase('ru'):'';
   await limit(db,`nick:${await digest(nick)}`,12,900000);
   const user=await dbGet(db,'SELECT * FROM users WHERE nick_key=?',nick);
   if(path==='/api/login'){
    const ph=await hashPassword(typeof body.password==='string'?body.password.slice(0,100):'',user?user.password_hash.split(':')[0]:'00000000000000000000000000000000');
    if(!user||!safeEqual(ph,user.password_hash))throw new AppError('Не получилось войти. Проверь никнейм и пароль.',401);
    return response({profile:await profile(db,user.id)},200,{'Set-Cookie':await newSession(db,user.id,secure)});
   }
   const recovery=typeof body.code==='string'?body.code.trim():'';
   if(!user||!safeEqual(await digest(recovery),user.recovery_hash))throw new AppError('Не получилось восстановить доступ. Проверь никнейм и код.',400);
   const nextCode=random(),nextHash=await hashPassword(password(body.password));
   const results=await db.batch([
    statement(db,'UPDATE users SET password_hash=?,recovery_hash=? WHERE id=? AND recovery_hash=?',nextHash,await digest(nextCode),user.id,user.recovery_hash),
    statement(db,'DELETE FROM sessions WHERE user_id=? AND changes()=1',user.id)
   ]);
   if(!results[0].meta.changes)throw new AppError('Код уже использован.');
   return response({profile:await profile(db,user.id),recovery:nextCode},200,{'Set-Cookie':await newSession(db,user.id,secure)});
  }
  const user=await sessionUser(request,db);if(!user)throw new AppError('Войди по своему никнейму, чтобы продолжить.',401);
  if(request.method==='POST')await limit(db,`user:${user.id}`,150,60000);
  if(path==='/api/logout'&&request.method==='POST'){
   const token=request.headers.get('Cookie')?.match(/studio_session=([a-f0-9]+)/)?.[1]||'';
   await dbRun(db,'DELETE FROM sessions WHERE token_hash=?',await digest(token));return response({ok:true},200,{'Set-Cookie':cookies('',secure,true)});
  }
  if(path==='/api/profile'&&request.method==='POST'){
   if(!['girl','boy'].includes(body.avatar??user.avatar))throw new AppError('Выбери персонажа.');
   const s=body.settings??JSON.parse(user.settings);
   const settings={music:Math.max(0,Math.min(1,Number(s.music)||0)),effects:Math.max(0,Math.min(1,Number(s.effects)||0)),reducedMotion:!!s.reducedMotion};
   await dbRun(db,'UPDATE users SET avatar=?,settings=? WHERE id=?',body.avatar??user.avatar,JSON.stringify(settings),user.id);return response({profile:await profile(db,user.id)});
  }
  if(path==='/api/appearance'&&request.method==='POST'){
   const current=await profile(db,user.id),a={...current.appearance,...body.appearance},avatar=body.avatar??current.avatar;
   if(!['boy','girl'].includes(avatar)||!['short','bob','pony','curly'].includes(a.hair)||!['happy','calm','wink'].includes(a.face))throw new AppError('Выбери внешность из доступных вариантов.');
   for(const [key,palette]of [['hairColor',HAIR_COLORS],['skin',SKIN_COLORS],['eyes',EYE_COLORS]])if(!Number.isInteger(a[key])||a[key]<0||a[key]>=palette.length)throw new AppError('Выбери цвет из палитры.');
   for(const slot of ['outfit','computer','desk','chair']){
    if(a[slot]==='starter')continue;const item=SHOP.find(x=>x.id===a[slot]&&x.slot===slot);if(!item||!current.inventory.includes(item.id))throw new AppError('Сначала купи этот предмет в магазине.',403);
   }
   if(!Array.isArray(a.decor)||a.decor.length>6||a.decor.some(id=>!current.inventory.includes(id)||!SHOP.some(x=>x.id===id&&x.slot==='decor')))throw new AppError('Для комнаты доступны только купленные предметы.',403);
   const clean={hair:a.hair,hairColor:a.hairColor,skin:a.skin,eyes:a.eyes,face:a.face,outfit:a.outfit,computer:a.computer,desk:a.desk,chair:a.chair,decor:[...new Set(a.decor)],onboarded:!!a.onboarded};
   await dbRun(db,'UPDATE users SET avatar=?,appearance=? WHERE id=?',avatar,JSON.stringify(clean),user.id);return response({profile:await profile(db,user.id)});
  }
  if(path==='/api/my-games'&&request.method==='GET'){
   const rows=await dbAll(db,'SELECT v.*,p.version_id AS published_version FROM games g JOIN versions v ON v.game_id=g.id LEFT JOIN publications p ON p.game_id=g.id WHERE g.owner=? AND v.number=(SELECT MAX(number) FROM versions WHERE game_id=g.id) ORDER BY v.created_at DESC',user.id);
   return response({games:rows.map(r=>({...publicVersion(r),publishedVersion:r.published_version}))});
  }
  if(path==='/api/versions'&&request.method==='GET'){
   const game=await dbGet(db,'SELECT owner FROM games WHERE id=?',url.searchParams.get('game')||'');if(!game||game.owner!==user.id)throw new AppError('Можно смотреть версии только своей игры.',403);
   return response({versions:(await dbAll(db,'SELECT * FROM versions WHERE game_id=? ORDER BY number DESC',url.searchParams.get('game'))).map(publicVersion)});
  }
  if(path==='/api/generate'&&request.method==='POST'){
   await limit(db,`generation:${user.id}`,20,3600000);
   const input=normalizeInput(body.input||{});let gameId=body.gameId,number=1;
   if(gameId){
    const parent=await dbGet(db,'SELECT owner FROM games WHERE id=?',gameId);if(!parent||parent.owner!==user.id)throw new AppError('Изменять можно только свои игры.',403);
    const last=await dbGet(db,'SELECT number,input FROM versions WHERE game_id=? ORDER BY number DESC LIMIT 1',gameId);number=last.number+1;
    if(!body.world&&JSON.stringify(input)===last.input)throw new AppError('Измени тему, героя, цель или описание, чтобы получить новую версию.');
   }
   const game=body.world?createWorld(body.world,input,'manual'):
    await generate(input,body.format==='world' && !['ai','gigachat'].includes(env.GENERATOR_MODE)?{...env,GENERATOR_FORMAT:'world'}:env);
   const versionId=id(),created=now();
   if(!gameId){gameId=id();await db.batch([statement(db,'INSERT INTO games(id,owner,created_at) VALUES(?,?,?)',gameId,user.id,created),statement(db,'INSERT INTO versions(id,game_id,number,input,data,created_at) VALUES(?,?,?,?,?,?)',versionId,gameId,number,JSON.stringify(input),JSON.stringify(game),created)]);}
   else await dbRun(db,'INSERT INTO versions(id,game_id,number,input,data,created_at) VALUES(?,?,?,?,?,?)',versionId,gameId,number,JSON.stringify(input),JSON.stringify(game),created);
   return response({version:{id:versionId,gameId,number,input,game,createdAt:created}},201);
  }
  if(path==='/api/publish'&&request.method==='POST'){
   const row=await accessible(db,user.id,body.versionId);if(row.owner!==user.id)throw new AppError('Публиковать можно только свои игры.',403);
   validateGame(JSON.parse(row.data));moderate(user.nick);moderate(row.input);
   if(!await dbGet(db,'SELECT id FROM runs WHERE user_id=? AND version_id=? AND result IS NOT NULL',user.id,row.id))throw new AppError('Сначала пройди эту версию до финала и проверь её.');
   await dbRun(db,'INSERT INTO publications(game_id,version_id,published_at) VALUES(?,?,?) ON CONFLICT(game_id) DO UPDATE SET version_id=excluded.version_id,published_at=excluded.published_at',row.game_id,row.id,now());
   const reward=await addReward(db,user.id,'publish:'+row.game_id,40,60);return response({ok:true,reward,profile:await profile(db,user.id)});
  }
  if(path==='/api/catalog'&&request.method==='GET'){
   const rows=await dbAll(db,'SELECT v.*,u.nick AS author,p.published_at,g.owner FROM publications p JOIN versions v ON v.id=p.version_id JOIN games g ON g.id=p.game_id JOIN users u ON u.id=g.owner ORDER BY p.published_at DESC LIMIT 100');
   const theme=url.searchParams.get('theme');return response({games:rows.filter(r=>!theme||JSON.parse(r.data).theme===theme).map(r=>({...publicVersion(r),author:r.author,owner:r.owner,publishedAt:r.published_at}))});
  }
  if(path==='/api/start'&&request.method==='POST'){
   const difficulty=body.difficulty??'medium';
   if(typeof difficulty!=='string'||!Object.hasOwn(DIFFICULTIES,difficulty))throw new AppError('Выбери один из трёх уровней сложности.');
   const row=await accessible(db,user.id,body.versionId),game=adjustGame(validateGame(JSON.parse(row.data)),difficulty),runId=id();
   const attemptsLeft=DIFFICULTIES[difficulty].attempts,state={...game.state,difficulty,attemptsLeft};
   await dbRun(db,'INSERT INTO runs(id,user_id,version_id,state,created_at) VALUES(?,?,?,?,?)',runId,user.id,row.id,JSON.stringify(state),now());
   return response({run:{id:runId,state,scene:0,version:{...publicVersion(row),game},owner:row.owner}});
  }
  if(path==='/api/choose'&&request.method==='POST'){
   const run=await dbGet(db,'SELECT * FROM runs WHERE id=? AND user_id=?',body.runId,user.id);if(!run)throw new AppError('Это прохождение не найдено.',404);
   if(run.result)throw new AppError('Игра уже завершена. Можно начать заново.',409);
   if(body.scene!==run.scene)throw new AppError('Этот выбор уже сделан. Открой игру заново.',409);
   const before=JSON.parse(run.state),difficulty=before.difficulty??'medium',attempts=DIFFICULTIES[difficulty].attempts;
   if(body.retry===true){
    const left=before.attemptsLeft??attempts;
    if(left<=1)throw new AppError('Попытки закончились. Продолжи или пропусти сцену.',409);
    const state={...before,difficulty,attemptsLeft:left-1};
    const retry=await dbRun(db,'UPDATE runs SET state=? WHERE id=? AND scene=? AND state=? AND result IS NULL',JSON.stringify(state),run.id,run.scene,run.state);
    if(!retry.meta.changes)throw new AppError('Попытка уже началась.',409);
    return response({state});
   }
   const row=await accessible(db,user.id,run.version_id),game=adjustGame(JSON.parse(row.data),difficulty);
   let choiceId=body.choiceId;
   if(game.schemaVersion===2){const success=verifyActivity(game.scenes[run.scene].activity,body.play);if(success===null)throw new AppError('Сначала заверши испытание или выбери пропуск.');choiceId=success?'team':'rush';}
   let choice,state;
   let scene=run.scene+1;
   if(game.schemaVersion===4){
    const success=verifyActivity(game.scenes[run.scene].activity,body.play);
    if(success===null || (!success && body.play?.skip!==true))throw new AppError('Выполни задание или выбери пропуск.');
    state={passed:before.passed+(success?1:0)};
    scene=nextWorldScene(game,run.scene,success);
   }else if(game.schemaVersion===3){
    const success=verifyActivity(game.scenes[run.scene].activity,body.play);
    if(success===null)throw new AppError('Сначала заверши испытание или выбери пропуск.');
    if(body.play?.skip===true)choice={effects:{energy:-2,clues:0,trust:0},consequence:'Герой обошёл испытание и потратил 2 энергии.'};
    else{
     if(!success)throw new AppError('Испытание пока не решено. Попробуй ещё раз или выбери пропуск.');
     choice=game.scenes[run.scene].choices.find(c=>c.id===choiceId);
    }
   }else choice=game.scenes[run.scene]?.choices.find(c=>c.id===choiceId);
   if(!state){
    if(!choice)throw new AppError('Выбери один из вариантов.');
    state=step(before,choice);
   }
   state={...state,difficulty,attemptsLeft:attempts};
   const result=scene<game.scenes.length?null:game.schemaVersion===4?(state.passed>=game.rule.needed?'win':'lose'):outcome(game,state);
   const update=await dbRun(db,'UPDATE runs SET state=?,scene=?,result=? WHERE id=? AND scene=? AND state=? AND result IS NULL',JSON.stringify(state),scene,result,run.id,run.scene,run.state);
   if(!update.meta.changes)throw new AppError('Этот выбор уже сделан.',409);
   let reward={coins:0,xp:0};
   if(result){
    const p=await profile(db,user.id),tier=SHOP.find(i=>i.id===p.appearance.computer)?.tier||0;
    reward=await addReward(db,user.id,'complete:'+row.id,row.owner===user.id?0:Math.round((result==='win'?25:10)*(1+tier*.1)),result==='win'?110:60);
    if(row.owner!==user.id){const extra=await addReward(db,user.id,'first-community',15,25);reward.coins+=extra.coins;reward.xp+=extra.xp;}
    if(row.owner===user.id&&row.number>1){const extra=await addReward(db,user.id,'edit:'+row.game_id,0,25);reward.coins+=extra.coins;reward.xp+=extra.xp;}
   }
   return response({state,scene,result,reward,...(game.schemaVersion===3?{consequence:choice.consequence}:{}),profile:result?await profile(db,user.id):null});
  }
  if(path==='/api/purchase'&&request.method==='POST'){
   const item=SHOP.find(x=>x.id===body.itemId);if(!item)throw new AppError('Такого предмета нет в магазине.');
   const current=await profile(db,user.id);if(current.level<item.level)throw new AppError(`Этот предмет откроется на уровне ${item.level}.`,403);
   const results=await db.batch([
    statement(db,'INSERT OR IGNORE INTO inventory(user_id,item_id,created_at) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM users WHERE id=? AND coins>=?)',user.id,item.id,now(),user.id,item.price),
    statement(db,'UPDATE users SET coins=coins-? WHERE id=? AND coins>=? AND changes()=1',item.price,user.id,item.price)
   ]);
   if(!results[0].meta.changes){if(await dbGet(db,'SELECT item_id FROM inventory WHERE user_id=? AND item_id=?',user.id,item.id))throw new AppError('Этот предмет уже стоит в твоей комнате.',409);throw new AppError('Пока не хватает монет. Пройди квест или выполни заказ.');}
   return response({profile:await profile(db,user.id),item});
  }
  if(path==='/api/orders'&&request.method==='GET'){
   const batch=orderBatch();const prefix='order:'+batch.cycle+':';const done=await dbAll(db,"SELECT reason FROM rewards WHERE user_id=? AND reason LIKE ?",user.id,prefix+'%');return response({cycle:batch.cycle,nextRefresh:batch.nextRefresh,serverNow:Date.now(),orders:batch.orders.map(({answer,...rest})=>rest),done:done.map(r=>r.reason.slice(prefix.length))});
  }
  if(path==='/api/order'&&request.method==='POST'){
   await limit(db,`orders:${user.id}`,20,60000);
   const batch=orderBatch();if(body.cycle!==batch.cycle)throw new AppError('Подборка заказов обновилась. Открой заказы ещё раз.',409);const order=batch.orders.find(x=>x.id===body.orderId);if(!order)throw new AppError('Заказ не найден.');
   if(body.answer!==order.answer)return response({correct:false,explanation:'Подумай ещё немного. Можно попробовать другой вариант.'});
   const reward=await addReward(db,user.id,'order:'+batch.cycle+':'+order.id,order.coins,order.xp);return response({correct:true,explanation:order.explanation,reward,profile:await profile(db,user.id)});
  }
  throw new AppError('Такой страницы пока нет.',404);
 }catch(error){
  if(error instanceof AppError)return response({error:error.message},error.status);
  // Never log request bodies, credentials, recovery codes or AI output.
  console.error('API operation failed',path,error.name);
  return response({error:'Не получилось выполнить действие. Сохранённые игры на месте. Попробуй ещё раз.'},500);
 }
}
