import {heroArt,worldArt,sceneArt} from './art.js?v=14';
import {MOTION_KINDS} from './motion-game.js?v=14';
import {DIFFICULTIES} from './difficulty.js?v=14';
import {motionView,mountMotion} from './motion-view.js?v=14';
import {avatarArt,workstation,productArt,tokenArt} from './studio-art.js';
import {WORLD_MODES, WORLD_KINDS, worldActionLimit, worldActivity, beginWorld, worldStep} from './world-engine.js?v=14';
import {worldBoard} from './world-view.js?v=14';
import {openEditor,editValue,editAction,editObject,editorView} from './world-editor.js?v=14';
const $=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const S={config:null,profile:null,screen:'room',auth:'register',busy:false,version:null,run:null,activity:null,input:{theme:'space',hero:'robot',goal:'find',description:''},editing:null,category:'equipment',filter:'',catalog:[],games:[],done:[],draft:null,gender:'girl',onboardingStep:1,wardrobeTab:'look'};
const paths={home:'M3 11 12 3l9 8v10h-6v-7H9v7H3Z',spark:'m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',catalog:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',orders:'M8 5H4v16h16V5h-4M8 3h8v5H8ZM8 12h8M8 16h5',shop:'m3 9 3-6h12l3 6M3 9c0 4 5 4 5 0 0 4 8 4 8 0 0 4 5 4 5 0M5 12v9h14v-9M9 21v-6h6v6',hanger:'M9 6a3 3 0 1 1 4 3v3l8 6v2H3v-2l10-6',settings:'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',back:'m14 5-7 7 7 7M7 12h14',close:'m6 6 12 12M6 18 18 6',play:'m8 4 12 8-12 8Z',edit:'m15 3 6 6-12 12H3v-6ZM12 6l6 6',check:'m4 12 5 5L21 5',lock:'M6 10h12v11H6ZM8 10V6a4 4 0 0 1 8 0v4M12 14v3',coin:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 6v12M15 8h-5a2 2 0 0 0 0 4h4a2 2 0 0 1 0 4H9',user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 8 0 0 1 16 0v2',up:'m5 15 7-7 7 7',down:'m5 9 7 7 7-7',left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',book:'M12 5S8 2 3 4v16c5-2 9 1 9 1s4-3 9-1V4c-5-2-9 1-9 1ZM12 5v16'};
const icon=(name,size=23)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]||paths.spark}"/></svg>`;
const coins=n=>`<span class="money-icon" aria-hidden="true">✦</span> ${n}`;
const getTheme=v=>S.config.themes.find(t=>t.id===(v?.game?.theme||v?.theme))||S.config.themes[0];
const defaultLook=gender=>({hair:gender==='boy'?'short':'bob',hairColor:0,skin:0,eyes:0,face:'happy',outfit:'starter',computer:'starter',desk:'starter',chair:'starter',decor:[],onboarded:false});
const nav=[['create','spark','Создать игру'],['catalog','catalog','Игры'],['orders','orders','Заказы'],['shop','shop','Магазин'],['wardrobe','hanger','Гардероб'],['settings','settings','Настройки']];
let toastTimer,audio,musicTimer,rewardPending=null,renderedPageKey=null;
function sound(type='tap'){
 const volume=S.profile?.settings.effects??0;if(!volume)return;
 try{audio??=new(window.AudioContext||window.webkitAudioContext)();audio.resume();const t=audio.currentTime;
 const tones=type==='coin'?[1800,2400,3100,2200]:type==='level'?[523,659,784,1046]:type==='error'?[330,277]:[660];
 tones.forEach((f,i)=>{const osc=audio.createOscillator(),gain=audio.createGain();osc.type=type==='coin'?'triangle':'sine';osc.frequency.setValueAtTime(f,t+i*.075);if(type==='coin')osc.frequency.exponentialRampToValueAtTime(f*.74,t+i*.075+.16);osc.connect(gain);gain.connect(audio.destination);gain.gain.setValueAtTime(.001,t+i*.075);gain.gain.linearRampToValueAtTime(volume*.075,t+i*.075+.005);gain.gain.exponentialRampToValueAtTime(.001,t+i*.075+.35);osc.start(t+i*.075);osc.stop(t+i*.075+.4);});}catch{}
}
function music(){clearInterval(musicTimer);if(S.screen!=='room'||!S.profile?.settings.music)return;const chord=()=>{try{audio??=new(window.AudioContext||window.webkitAudioContext)();if(audio.state!=='running')return;[261.6,329.6,392].forEach((f,i)=>{const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=f;o.connect(g);g.connect(audio.destination);const t=audio.currentTime+i*.18;g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(S.profile.settings.music*.022,t+.3);g.gain.exponentialRampToValueAtTime(.001,t+3);o.start(t);o.stop(t+3.1);});}catch{}};chord();musicTimer=setInterval(chord,5500);}
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),5000);}
async function api(path,body){let response;try{response=await fetch('/api/'+path,{credentials:'same-origin',...(body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),signal:AbortSignal.timeout(path==='generate'?70000:12000)});}catch{throw new Error('Нет связи с сервером. Идея сохранена в форме — попробуй ещё раз.');}let data;try{data=await response.json();}catch{throw new Error('Сервер пока недоступен. Попробуй ещё раз.');}if(!response.ok)throw new Error(data.error||'Не удалось выполнить действие.');return data;}
async function act(fn,button){if(S.busy)return;S.busy=true;if(button){button.disabled=true;button.setAttribute('aria-busy','true');}try{await fn();}catch(e){toast(e.message);const error=$('.inline-error');if(error)error.textContent=e.message;}finally{S.busy=false;if(button?.isConnected){button.disabled=false;button.removeAttribute('aria-busy');}}}
function updateProfile(profile,celebrate=false){if(!profile)return;const old=S.profile;if(celebrate&&old){const amount=profile.coins-old.coins,level=profile.level>old.level?profile.level:0;if(amount>0||level)rewardPending={amount:Math.max(0,amount),level};}S.profile=profile;}
function flushReward(){if(!rewardPending)return;const reward=rewardPending;rewardPending=null;if(reward.amount){sound('coin');const layer=document.createElement('div');layer.className='coin-celebration';layer.setAttribute('aria-label',`Получено ${reward.amount} монет`);layer.innerHTML=`<strong>+${reward.amount}</strong>${Array.from({length:12},(_,i)=>`<i style="--i:${i}">✦</i>`).join('')}`;$('#app').append(layer);setTimeout(()=>layer.remove(),1800);}if(reward.level)setTimeout(()=>{if($('#dialog').open){rewardPending={amount:0,level:reward.level};return;}sound('level');modal(`<div class="level-popup"><div class="fireworks">${Array.from({length:16},(_,i)=>`<i style="--i:${i}">✦</i>`).join('')}</div><div class="happy-avatar">${avatarArt(S.profile,S.config.shop,'cheer')}</div><h2>Новый уровень!</h2><strong class="level-number">${reward.level}</strong><p>Твоя студия растёт. Загляни в магазин: могли открыться новые вещи.</p><button class="primary wide" data-action="close-modal">Здорово!</button></div>`);},reward.amount?500:50);}
function modal(html){const d=$('#dialog');d.innerHTML=`<button class="dialog-close icon-button" data-action="close-modal" aria-label="Закрыть">${icon('close')}</button>${html}`;if(!d.open)d.showModal();}
function closeModal(){const d=$('#dialog');d.close();d.innerHTML='';if(S.afterRecovery){S.afterRecovery=false;S.screen=S.profile.appearance.onboarded?'room':'onboarding';S.draft={...S.profile.appearance};S.gender=S.profile.avatar;S.onboardingStep=1;render();}flushReward();}
function render(){const pageKey=S.screen+'|'+(S.profile?.id||'guest')+'|'+(S.screen==='play'?S.run?.id+':'+S.run?.scene:S.screen==='shop'?S.category:'');const oldMain=$('#main');const savedScroll=pageKey===renderedPageKey&&oldMain?oldMain.scrollTop:0;document.body.classList.toggle('reduce-motion',!!S.profile?.settings.reducedMotion);$('#app').innerHTML=!S.config?`<div class="boot"><h1>IT Simulator</h1><p>Открываем студию…</p><button class="secondary" data-action="retry">Попробовать ещё раз</button></div>`:!S.profile?auth():shell();const nextMain=$('#main');if(nextMain)nextMain.scrollTop=savedScroll;renderedPageKey=pageKey;music();flushReward();}
function auth(){const reg=S.auth==='register',recover=S.auth==='recover';return `<main class="auth-portrait"><div class="auth-room"><img src="/assets/room-empty.webp" alt="Уютная игровая студия"><div class="auth-character">${avatarArt({avatar:'girl',appearance:defaultLook('girl')},S.config.shop)}</div><div class="auth-logo"><img src="/assets/icon.svg" alt=""><span>IT Simulator<small>Твоя игровая студия</small></span></div></div><section class="auth-sheet"><h1>${recover?'Вернёмся в студию?':reg?'Привет, создатель!':'С возвращением!'}</h1><p>${recover?'Введи сохранённый код восстановления.':'Только выдуманный ник и пароль. Никаких личных данных.'}</p>${!recover?`<div class="tabs"><button data-action="auth" data-mode="register" class="${reg?'active':''}">Первый раз</button><button data-action="auth" data-mode="login" class="${!reg?'active':''}">Войти</button></div>`:''}<form id="auth-form"><label>Твой никнейм<input name="nick" autocomplete="username" minlength="3" maxlength="20" placeholder="Например, КотКодер" required></label>${recover?'<label>Код восстановления<input name="code" autocomplete="off" required></label>':''}<label>${recover?'Новый пароль':'Пароль'}<div class="password-field"><input name="password" type="password" autocomplete="${reg||recover?'new-password':'current-password'}" minlength="8" maxlength="100" placeholder="Не меньше 8 символов" required><button type="button" data-action="show-password">Показать</button></div></label>${reg?'<label>Повтори пароль<input name="confirm" type="password" autocomplete="new-password" minlength="8" maxlength="100" required></label>':''}<p class="inline-error" role="alert"></p><button class="primary wide" type="submit">${recover?'Восстановить доступ':reg?'Открыть мою студию':'Войти в студию'}</button></form><button class="text-button" data-action="auth" data-mode="${recover?'login':'recover'}">${recover?'Вернуться ко входу':'Не помню пароль'}</button><button class="text-button" data-action="privacy">Политика конфиденциальности</button><p class="field-hint">Для детей 6–13 лет. Без рекламы и покупок за реальные деньги.</p></section></main>`;}
function shell(){const isRoom=S.screen==='room',onboard=S.screen==='onboarding';
 const game=S.run?.version.game;
 const activeScene=S.screen==='play' ? game?.scenes[S.run.scene] : null;
 const sceneColor=activeScene?.activity?getTheme({theme:activeScene.theme||game.theme}).color:null;
const title=({create:'Создать игру',catalog:'Игры',orders:'Заказы',shop:'Магазин',wardrobe:'Гардероб',settings:'Настройки',profile:'Мои игры',develop:'Разработка',preview:'Твоя игра',editor:'Конструктор',play:'Приключение',result:'Результат',onboarding:'Твой персонаж'})[S.screen]||'';return `<div class="portrait-game ${isRoom?'studio-view':''}">${!isRoom?`<header class="page-top">${onboard?'':`<button class="icon-button" data-action="nav" data-screen="room" aria-label="В комнату">${icon('home')}</button>`}<h1>${title}</h1><span class="balance">${coins(S.profile.coins)}</span></header>`:''}<main id="main" class="${isRoom?'studio-screen':'page-screen '+S.screen+'-screen'+(sceneColor?' scene-surface':'')}" ${sceneColor?`style="--world:${sceneColor}"`:''} tabindex="-1">${content()}</main>${!onboard?`<nav class="dock" aria-label="Основная навигация">${nav.map(([id,i,label])=>`<button data-action="nav" data-screen="${id}" class="${S.screen===id?'active':''}" aria-label="${label}" title="${label}" ${S.screen===id?'aria-current="page"':''}>${icon(i,24)}</button>`).join('')}</nav>`:''}</div>`;}
function content(){switch(S.screen){case'room':return room();case'onboarding':return wardrobe(true);case'wardrobe':return wardrobe();case'shop':return shop();case'create':return creator();case'develop':return development();case'preview':return preview();case'editor':return editorView(S.editor,{config:S.config,esc,draw:drawWorld,paint:sceneArt});case'catalog':return catalog();case'profile':return myGames();case'orders':return orders();case'settings':return settings();case'play':return playing();case'result':return result();default:return room();}}
function room(){const p=S.profile,a=p.appearance;return `<img class="studio-background" src="/assets/room-empty.webp" alt="Лавандовая 2D-комната с окном и уютными деталями"><div class="studio-hud"><div class="hud-identity"><span class="hud-portrait">${avatarArt(p,S.config.shop)}</span><span>${esc(p.nick)}<small>Уровень ${p.level}</small></span></div><div class="hud-money" aria-label="${p.coins} монет">${coins(p.coins)}</div><div class="hud-xp"><div><i style="width:${Math.min(100,100*p.xpInLevel/p.xpForLevel)}%"></i></div><small>${p.xpInLevel} / ${p.xpForLevel} XP</small></div></div><div class="studio-workplace">${workstation(p,S.config.shop)}</div><div class="studio-decor">${(a.decor||[]).map((id,i)=>{const item=S.config.shop.find(x=>x.id===id);return item?`<div class="placed-item placed-${i} item-${item.kind}">${productArt(item)}</div>`:'';}).join('')}</div><button class="idea-bubble" data-action="new" aria-label="Создать игру">${icon('spark',18)}<span>Есть идея!</span></button><span class="studio-day">День ${p.day}</span>`;}
function swatches(key,values,selected){return `<div class="swatches" role="group" aria-label="${{hairColor:'Цвет волос',skin:'Тон кожи',eyes:'Цвет глаз'}[key]}">${values.map((c,i)=>`<button type="button" class="${selected===i?'selected':''}" style="--swatch:${c}" data-action="look" data-key="${key}" data-value="${i}" aria-label="${{hairColor:'Цвет волос',skin:'Тон кожи',eyes:'Цвет глаз'}[key]} ${i+1}" aria-pressed="${selected===i}">${selected===i?icon('check',17):''}</button>`).join('')}</div>`;}
function wardrobe(onboarding=false){S.draft??={...S.profile.appearance,decor:[...S.profile.appearance.decor]};S.gender??=S.profile.avatar;const draftProfile={...S.profile,avatar:S.gender,appearance:S.draft};if(onboarding&&S.onboardingStep===1)return `<section class="onboarding-intro"><span class="eyebrow">НАЧНИ СВОЮ ИСТОРИЮ</span><h2>Кто поселится в студии?</h2><p>Выбери персонажа. Затем настроим внешность.</p><div class="gender-cards">${['girl','boy'].map(g=>`<button data-action="gender" data-gender="${g}" aria-pressed="${S.gender===g}" class="${S.gender===g?'selected':''}">${avatarArt({avatar:g,appearance:defaultLook(g)},S.config.shop)}<strong>${g==='girl'?'Девочка':'Мальчик'}</strong></button>`).join('')}</div><button class="primary wide" data-action="next-onboarding">Настроить внешность</button></section>`;return `<div class="wardrobe-preview">${avatarArt(draftProfile,S.config.shop)}<div><h2>${onboarding?'Привет, это ты!':'Твой новый образ'}</h2><p>Настройки сохранятся на всех устройствах.</p><button class="text-button" data-action="switch-gender">${S.gender==='girl'?'Выбрать мальчика':'Выбрать девочку'}</button></div></div><div class="tabs wardrobe-tabs"><button class="${S.wardrobeTab==='look'?'active':''}" data-action="wardrobe-tab" data-tab="look">Внешность</button><button class="${S.wardrobeTab==='clothes'?'active':''}" data-action="wardrobe-tab" data-tab="clothes">Одежда</button></div>${S.wardrobeTab==='look'?`<section class="look-controls"><h3>Причёска</h3><div class="option-row">${[['short','Короткая'],['bob','Каре'],['pony','Хвост'],['curly','Кудри']].map(([v,n])=>`<button data-action="look" data-key="hair" data-value="${v}" class="${S.draft.hair===v?'selected':''}">${n}</button>`).join('')}</div><h3>Цвет волос</h3>${swatches('hairColor',S.config.hairColors,S.draft.hairColor)}<h3>Тон кожи</h3>${swatches('skin',S.config.skinColors,S.draft.skin)}<h3>Цвет глаз</h3>${swatches('eyes',S.config.eyeColors,S.draft.eyes)}<h3>Выражение лица</h3><div class="option-row">${[['happy','Улыбка'],['calm','Спокойствие'],['wink','Подмигивание']].map(([v,n])=>`<button data-action="look" data-key="face" data-value="${v}" class="${S.draft.face===v?'selected':''}">${n}</button>`).join('')}</div></section>`:`<div class="clothes-grid"><button data-action="look" data-key="outfit" data-value="starter" class="outfit-card ${S.draft.outfit==='starter'?'selected':''}">${productArt({kind:S.gender==='girl'?'dress':'sweater',color:S.gender==='girl'?'#d799bb':'#8dcabb'})}<span>Начальный образ</span></button>${S.config.shop.filter(i=>i.category==='clothes'&&S.profile.inventory.includes(i.id)).map(i=>`<button data-action="look" data-key="outfit" data-value="${i.id}" class="outfit-card ${S.draft.outfit===i.id?'selected':''}">${productArt(i)}<span>${i.name}</span></button>`).join('')}</div><p class="field-hint">Новые образы можно купить в магазине и надевать здесь.</p>`}<button class="primary wide save-look" data-action="save-look">${onboarding?'Поселиться в студии':'Сохранить образ'}</button>`;}
function shop(){return `<div class="section-intro"><h2>Вещи с характером</h2><p>У каждого улучшения — свой уровень и цена.</p></div><div class="tabs category-tabs">${S.config.shopCategories.map(c=>`<button data-action="category" data-id="${c.id}" class="${S.category===c.id?'active':''}">${c.name}</button>`).join('')}</div><div class="shop-grid">${S.config.shop.filter(i=>i.category===S.category).map(i=>{const owned=S.profile.inventory.includes(i.id),locked=!owned&&S.profile.level<i.level,equipped=i.slot==='decor'?S.profile.appearance.decor.includes(i.id):S.profile.appearance[i.slot]===i.id;return `<article class="shop-card ${locked?'locked':''}"><div class="item-picture">${productArt(i)}${locked?`<span class="item-lock">${icon('lock',19)}</span>`:''}${owned?'<span class="owned-badge">✓</span>':''}</div><div class="shop-body"><h3>${i.name}</h3><p>${i.description}${i.slot==='computer'?' Доход за прохождения +'+i.tier*10+'%.':''}</p><span class="unlock-note">${locked?'Доступно при уровне '+i.level:'Уровень '+i.level}</span><button class="${equipped?'owned':'secondary'} wide" data-action="${owned?'equip':'buy-preview'}" data-id="${i.id}" ${locked||(equipped&&i.slot!=='decor')?'disabled':''}>${equipped?(i.slot==='decor'?'Убрать':'Используется'):owned?'Выбрать':coins(i.price)}</button></div></article>`;}).join('')}</div>`;}

function orderCountdown(){const ms=Math.max(0,(S.orderBatch?.nextRefresh||0)-Date.now()-(S.orderClockOffset||0));if(!ms)return 'Новые заказы готовы — обновляем…';const n=Math.ceil(ms/1000);return 'Новые заказы через '+Math.floor(n/3600)+' ч '+Math.floor(n%3600/60)+' мин';}
setInterval(()=>{if(S.screen!=='orders'||S.busy)return;const t=$('#order-timer');if(t)t.textContent=orderCountdown();if(S.orderBatch&&Date.now()+(S.orderClockOffset||0)>=S.orderBatch.nextRefresh)act(()=>navigate('orders'));},1000);
const WIRE_COLORS=['#bd638a','#568cc5','#65a58b'];
function development(){const d=S.development;return `<section class="development"><h2>Соберём твою игру</h2><p>Нажми на провод слева, затем на разъём такого же цвета справа.</p><div class="wire-board">${[0,1,2].map(i=>`<div><button class="wire ${d.wire===i?'selected':''}" style="--wire:${WIRE_COLORS[i]}" data-action="wire-start" data-wire="${i}" aria-label="Провод ${i+1}" ${d.connected.includes(i)?'disabled':''}>${d.connected.includes(i)?'✓':'●'}</button><span></span><button class="wire" style="--wire:${WIRE_COLORS[[2,0,1][i]]}" data-action="wire-end" data-wire="${[2,0,1][i]}" aria-label="Разъём ${[2,0,1][i]+1}">●</button></div>`).join('')}</div>${d.connected.length===3?`<p>Теперь нажми подсвеченные клавиши: ${d.keys} / 3</p><div class="dev-keys">${['A','B','C'].map((k,i)=>`<button class="secondary ${d.keys===i?'selected':''}" data-action="dev-key" data-key="${i}" ${d.keys!==i?'disabled':''}>${k}</button>`).join('')}</div>`:''}${d.keys===3?'<button class="primary wide" data-action="build-game">Запустить сборку игры</button>':''}<p id="generation-status" role="status" aria-live="polite" hidden></p><p class="inline-error" role="alert"></p></section>`;}
async function buildGame(){const status=$('#generation-status');if(status){status.hidden=false;status.textContent=S.config.generatorMode==='gigachat'?'GigaChat придумывает приключение. Это может занять до 50 секунд…':'Собираем и проверяем приключение…';}try{const r=await api('generate',{input:S.input,gameId:S.editing,format:'world'});S.version=r.version;S.screen='preview';S.editing=null;sound();render();if(r.version.game.generation?.fallback)toast(r.version.game.generation.notice);}finally{if(status?.isConnected)status.hidden=true;}}

function creator(){const input=S.input;return `<div class="section-intro"><h2>${S.editing?'Попробуем иначе?':'Придумай свой мир'}</h2><p>${S.editing?'Создадим новую версию. Предыдущая сохранится.':'Придумай игру или собери уровни самостоятельно.'}</p></div><form id="idea-form"><label>Твоя идея<textarea name="description" rows="3" maxlength="280" placeholder="Котёнок ищет лунный амулет в волшебном лесу…">${esc(input.description)}</textarea></label><p class="field-hint">Можно писать своими словами. Не добавляй контакты и настоящее имя.</p><fieldset><legend>Где всё случится?</legend><div class="theme-grid">${S.config.themes.map(t=>`<button type="button" class="theme-card ${input.theme===t.id?'selected':''}" data-action="idea-choice" data-key="theme" data-id="${t.id}" aria-pressed="${input.theme===t.id}"><span class="theme-art">${worldArt(t.id)}</span><strong>${t.name}</strong></button>`).join('')}</div></fieldset><fieldset><legend>Кто наш герой?</legend><div class="hero-grid">${S.config.heroes.map(h=>`<button type="button" class="hero-choice ${input.hero===h.id?'selected':''}" data-action="idea-choice" data-key="hero" data-id="${h.id}" aria-pressed="${input.hero===h.id}">${heroArt(h.id)}<span>${h.name}</span></button>`).join('')}</div></fieldset><fieldset><legend>К чему стремимся?</legend><div class="goal-grid">${S.config.goals.map(g=>`<button type="button" class="choice-chip ${input.goal===g.id?'selected':''}" data-action="idea-choice" data-key="goal" data-id="${g.id}">${g.name}</button>`).join('')}</div></fieldset><p class="inline-error" role="alert"></p><button type="submit" class="primary wide">${icon('spark',21)} ${S.editing?'Создать новую версию':'Оживить идею'}</button><button class="secondary wide" type="button" data-action="editor-new">Собрать вручную</button><p class="mode-note">${S.config.generatorMode==='gigachat'?'GigaChat создаёт приключение по твоей идее. Текст идеи передаётся Cloud.ru — не указывай личные данные.':S.config.generatorMode==='ai'?'Локальный ИИ сначала понимает идею и исправляет ошибки, затем создаёт сюжет.':'Бесплатный генератор: исправляет частые опечатки и распознаёт знакомые темы. Понимание произвольных идей ограничено.'}</p></form>`;}
function cover(v){return `<div class="adventure-cover" style="--world:${getTheme(v).color}">${worldArt(v.game.theme)}<div>${heroArt(v.game.hero)}</div><i>✦</i></div>`;}
function preview(){const v=S.version;return `<section class="game-preview">${cover(v)}<span class="eyebrow">ВЕРСИЯ ${v.number} · СОХРАНЕНА</span><h2>${esc(v.game.title)}</h2><p class="mode-note">${v.game.mode==='gigachat'?'Сценарий создан GigaChat':v.game.generation?.fallback?esc(v.game.generation.notice):'Сценарий создан генератором игры'}</p>${v.game.heroDetails?`<p><strong>${esc(v.game.heroDetails.name)}</strong> — ${esc(v.game.heroDetails.description)}</p><p class="field-hint">Помощники: ${v.game.characters.map(x=>esc(x.name)+' — '+esc(x.description)).join('; ')}</p>`:''}<div class="understood"><strong>Вот как я понял идею</strong><p>${esc(v.game.interpretation||v.game.intro)}</p></div><div class="activity-strip">${v.game.scenes.map(s=>`<span>${tokenArt('crystal')}${esc(WORLD_MODES[s.activity?.kind]?.name||'Сюжет')}</span>`).join('')}</div><p class="field-hint">${esc(v.game.rules)}</p><button class="primary wide" data-action="start" data-id="${v.id}">${icon('play',20)} Играть</button><button class="secondary wide" data-action="editor-open">${icon('edit',19)} Открыть конструктор</button><button class="text-button" data-action="edit">Изменить идею</button></section>`;}
function initActivity(){const a=S.run.version.game.scenes[S.run.scene].activity;S.activity={found:[],misses:[],slots:a?.kind==='puzzle'?a.solution.map((_,i)=>a.prefill?.includes(i)?i:null):[],selected:null,path:a?.kind==='maze'?[a.start]:[],complete:false,world:WORLD_KINDS.includes(a?.kind)?beginWorld(a):null,actions:[],ticks:[],last:null};}
function mazeGuide(a){
 const queue=[[a.start]],seen=new Set([a.start]);
 for(const route of queue){
  const cell=route.at(-1);
  if(cell===a.end)return route;
  for(const next of [cell-a.size,cell-1,cell+1,cell+a.size]){
   if(next<0||next>=a.size*a.size||seen.has(next)||a.walls.includes(next)||!adjacent(cell,next,a.size))continue;
   seen.add(next);queue.push([...route,next]);
  }
 }
 return [];
}
function adjacent(from,to,size){
 return Math.abs(Math.floor(from/size)-Math.floor(to/size))+Math.abs(from%size-to%size)===1;
}
function activityBoard(a,v){const p=S.activity;if(a.kind==='find')return `<div class="target-hint"><span>Найди:</span>${a.targets.map(id=>{const i=a.items.find(i=>i.id===id);return `<span class="target-token ${p.found.includes(id)?'found':''}">${tokenArt(i.symbol)}</span>`;}).join('')}</div><div class="find-board">${a.items.map(i=>`<button class="find-item ${p.found.includes(i.id)?'collected':''}  ${p.misses.includes(i.id)?'mistaken':''} ${a.maxMisses===4&&a.targets.includes(i.id)?'find-guided':''}" style="left:${i.x}%;top:${i.y}%" data-action="find-item" data-id="${i.id}" aria-label="Предмет ${i.symbol}"  ${p.found.includes(i.id)||p.misses.length>(a.maxMisses??2)?'disabled':''}>${tokenArt(i.symbol)}</button>`).join('')}<div class="board-hero">${heroArt(v.game.hero)}</div></div>`;
if(a.kind==='puzzle'){const side=a.side??2,piece=n=>`<div class="puzzle-image" style="--piece-size:${side*100}%;--col:${n%side};--row:${Math.floor(n/side)}">${tokenArt(a.symbol)}</div>`;return `<div class="puzzle-reference">${tokenArt(a.symbol)}<span>Собери такую картинку</span></div><div class="puzzle-slots" style="--puzzle-side:${side}">${p.slots.map((n,i)=>`<button class="puzzle-slot ${n===i&&side<3?'correct':''}" data-action="puzzle-slot" data-slot="${i}" aria-label="Место ${i+1}" ${a.prefill?.includes(i)?'disabled':''}>${n!==null?piece(n):'<span>+</span>'}</button>`).join('')}</div><div class="puzzle-pieces">${a.order.filter(n=>!p.slots.includes(n)).map(n=>`<button class="puzzle-piece ${p.selected===n?'selected':''}" draggable="true" data-action="puzzle-piece" data-piece="${n}" aria-label="Кусочек ${n+1}">${piece(n)}</button>`).join('')}</div>`;}
const guide=a.guide?mazeGuide(a):[];
return `<div class="maze-board" style="--size:${a.size}">${Array.from({length:a.size*a.size},(_,i)=>`<button class="maze-cell ${a.walls.includes(i)?'wall':''} ${p.path.includes(i)?'visited':''} ${guide.includes(i)?'maze-guided':''} ${p.path.at(-1)===i?'player-cell':''}" data-action="maze-cell" data-cell="${i}" aria-label="Клетка ${i+1}" ${a.walls.includes(i)?'disabled':''}>${p.path.at(-1)===i?heroArt(v.game.hero):i===a.end?'<span class="finish-flag">⚑</span>':a.walls.includes(i)?tokenArt('gear'):p.path.includes(i)?'<i></i>':''}</button>`).join('')}</div><div class="dpad">${[['up',-a.size],['left',-1],['down',a.size],['right',1]].map(([name,delta])=>`<button class="icon-button" data-action="move" data-delta="${delta}" aria-label="${{up:'Вверх',left:'Влево',down:'Вниз',right:'Вправо'}[name]}">${icon(name)}</button>`).join('')}</div>`;
}
function playing(){const r=S.run,v=r.version,s=v.game.scenes[r.scene];if(v.game.schemaVersion===4)return worldPlaying(s,v);if(!s.activity)return legacyPlay();const a=s.activity;return `<section class="minigame ${a.kind}" style="--world:${getTheme(v).color}"><div class="game-illustration">${sceneArt(s.theme||v.game.theme,a.kind,s.title+' '+s.text)}</div><header class="quest-heading"><span>Шаг ${r.scene+1} из 3</span><button class="text-button" data-action="leave-game">В студию</button></header><div class="quest-caption"><h2>${esc(s.title)}</h2><p>${esc(s.text)}</p></div><p class="activity-instruction">${esc(a.instruction)}</p><div class="activity-zone">${activityBoard(a,v)}</div><div class="quest-bottom">${attemptStatus()}<div class="quest-meters"><span>Энергия <b>${r.state.energy}</b></span><span>Подсказки <b>${r.state.clues}</b></span><span>Дружба <b>${r.state.trust}</b></span></div>${S.activity.complete?(v.game.schemaVersion===3?`<div class="story-choices"><h3>Как поступит ${esc(v.game.heroDetails.name)}?</h3>${s.choices.map(c=>`<button class="secondary wide" data-action="story-choice" data-id="${esc(c.id)}">${esc(c.label)}</button>`).join('')}</div>`:'<button class="primary wide" data-action="finish-activity">Готово! Продолжить</button>'):retryButton('Начать испытание заново')}<button class="text-button" data-action="skip-activity">Пропустить за 2 энергии</button></div></section>`;}
function legacyPlay(){const r=S.run,s=r.version.game.scenes[r.scene];return `<section class="legacy-quest">${cover(r.version)}<span>Сохранённая история · шаг ${r.scene+1} из 3</span><h2>${esc(s.title)}</h2><p>${esc(s.text)}</p>${s.choices.map(c=>`<button class="secondary wide" data-action="legacy-choice" data-id="${c.id}">${esc(c.label)}</button>`).join('')}</section>`;}
function result(){const r=S.run,v=r.version,own=r.owner===S.profile.id,win=r.result==='win';return `<section class="result-card"><div class="result-character">${avatarArt(S.profile,S.config.shop,win?'cheer':'stand')}<span>${win?'✦':'✧'}</span></div><span class="eyebrow">${win?'ПРИКЛЮЧЕНИЕ УДАЛОСЬ':'СЛЕДУЮЩАЯ ПОПЫТКА БУДЕТ ЛУЧШЕ'}</span><h2>${win?'Вот это история!':'Попробуем ещё?'}</h2><p>${esc(v.game.endings[r.result])}</p><div class="reward-banner">${r.reward?.coins?`${coins(r.reward.coins)} монет · +${r.reward.xp} XP`:r.reward?.xp?'Проверка завершена: +'+r.reward.xp+' XP. Монеты — за первую публикацию.':'За эту версию награда уже получена. Можно играть ещё!'}</div>${own?'<button class="primary wide" data-action="publish">Опубликовать игру</button><button class="secondary wide" data-action="edit">Изменить идею</button>':''}<button class="${own?'secondary':'primary'} wide" data-action="replay" data-id="${v.id}">Сыграть ещё раз</button><button class="text-button" data-action="start" data-id="${v.id}">Сменить сложность</button><button class="text-button" data-action="nav" data-screen="catalog">Другие приключения</button></section>`;}
function card(v,own=false){return `<article class="game-card">${cover(v)}<div><span class="card-meta">${own?'Версия '+v.number:esc(v.author)} · ${getTheme(v).name}</span><h3>${esc(v.game.title)}</h3><p>${esc(v.game.interpretation||v.game.intro)}</p><button class="small-primary" data-action="${own?'open-own':'start'}" data-id="${v.id}">${icon('play',16)} Играть</button>${own?`<button class="text-button" data-action="edit-own" data-id="${v.id}">Изменить</button><button class="text-button" data-action="versions" data-id="${v.gameId}">Версии</button><span class="publication-status">${v.publishedVersion===v.id?'Опубликовано':'Черновик'}</span>`:''}</div></article>`;}
function catalog(){return `<div class="section-intro"><h2>Миры других авторов</h2><p>Настоящие игры из общего каталога.</p></div><div class="catalog-toolbar"><label>Мир<select id="catalog-filter"><option value="">Все миры</option>${S.config.themes.map(t=>`<option value="${t.id}" ${S.filter===t.id?'selected':''}>${t.name}</option>`).join('')}</select></label><button class="secondary" data-action="refresh">Обновить</button></div>${S.catalog.length?`<div class="games-list">${S.catalog.map(v=>card(v)).join('')}</div>`:'<div class="empty-state"><h3>Здесь появятся ваши истории</h3><p>Создай, проверь и опубликуй свою игру.</p><button class="primary" data-action="new">Создать игру</button></div>'}`;}
function myGames(){return `<div class="section-intro"><h2>Твоя коллекция</h2><p>Черновики, публикации и сохранённые версии.</p></div>${S.games.length?S.games.map(v=>card(v,true)).join(''):'<div class="empty-state"><h3>Первая идея ещё впереди</h3><button class="primary" data-action="new">Создать игру</button></div>'}`;}
function orders(){return `<div class="section-intro"><h2>Поможем друзьям?</h2><p>Новая подборка каждые 8 часов.</p><p id="order-timer" role="status">${orderCountdown()}</p></div>${(S.orderBatch?.orders||[]).map((o,i)=>`<article class="order-card"><div class="client-portrait">${heroArt(['robot','cat','wizard'][i])}</div><span class="card-meta">${o.client}</span><h3>${o.title}</h3><p>${o.text}</p><span class="order-reward">${coins(o.coins)} · +${o.xp} XP</span><button class="${S.done.includes(o.id)?'owned':'primary'}" data-action="order" data-id="${o.id}" ${S.done.includes(o.id)?'disabled':''}>${S.done.includes(o.id)?'Готово':'Помочь'}</button></article>`).join('')}`;}
function settings(){const p=S.profile;return `<form id="settings-form" class="settings-card"><h2>Звук и движение</h2><label>Музыка комнаты<input name="music" type="range" min="0" max="1" step=".1" value="${p.settings.music||0}"></label><label>Звуки и звон монет<input name="effects" type="range" min="0" max="1" step=".1" value="${p.settings.effects||0}"></label><label class="checkbox"><input type="checkbox" name="reducedMotion" ${p.settings.reducedMotion?'checked':''}> Меньше анимаций</label><button class="primary wide" type="submit">Сохранить настройки</button></form><section class="account-card"><h2>Твой аккаунт</h2><p>${esc(p.nick)} · уровень ${p.level}<br>${p.xp} XP · ${p.inventory.length} покупок</p><button class="secondary wide" data-action="nav" data-screen="profile">Мои игры и версии</button><button class="secondary wide" data-action="privacy">Политика конфиденциальности</button><button class="text-button" data-action="logout">Выйти из аккаунта</button></section><p class="mode-note">${S.config.generatorMode==='gigachat'?'Сюжеты создаёт GigaChat через Cloud.ru. При ошибке работает резервный генератор по правилам.':S.config.generatorMode==='ai'?'Сюжеты обрабатывает локальный ИИ на сервере.':'Работает бесплатный генератор по правилам. Внешняя ИИ-модель сейчас не подключена.'}</p>`;}
function privacy(){modal(`<div class="privacy-text"><h2>Политика конфиденциальности прототипа</h2><p>Версия от 15 декабря 2026 года.</p><h3>Команда проекта</h3><p>Игра IT Simulator разработана командой CyberNexus. Участники команды: Анпилогова Анна, Мороз Ольга, Щербах Софья, Скубаков Михаил.</p><h3>Что сохраняется</h3><p>Выдуманный никнейм, защищённое представление пароля и кода восстановления, внешность персонажа, прогресс, покупки, введённые игровые идеи, версии игр и результаты прохождений.</p><h3>Что видят другие</h3><p>После публикации — ник автора и созданная игра. Черновики доступны их автору. Email, телефон, настоящее имя, фото и геолокация не запрашиваются.</p><h3>Как работает обработка</h3><p>В режиме правил идеи обрабатываются на сервере приложения. В режиме GigaChat игровые параметры и текст идеи передаются через сервер в Cloud.ru Foundation Models для создания сценария. Никнейм, пароль, код восстановления, внешность и сохранённый профиль в запрос модели не включаются. Не пишите в идее личные данные. Ответ отдельно проверяется сервером; проверка прототипа ограничена и не гарантирует обнаружение всех нежелательных материалов. При включённом локальном ИИ текст обрабатывает модель сервера.</p><h3>Хранилище и устройство</h3><p>Профиль хранится в SQLite на компьютере сервера или D1 в размещённой версии. В браузере используются сессионная cookie и кэш оболочки PWA. Счётчики попыток входа используют хеш IP-адреса и ника.</p><h3>Важно для детей и взрослых</h3><p>Не указывайте в нике и игровых идеях реальные контакты и личные сведения. Сохраните код восстановления вне игры вместе со взрослым.</p><p>Это описание фактической работы хакатонного прототипа. Перед массовым запуском нужно указать оператора, его контакты, сроки хранения и порядок обращений. Эти данные командой пока не предоставлены.</p></div>`);}
async function navigate(screen){if(screen==='create'){S.input={theme:'space',hero:'robot',goal:'find',description:''};S.editing=null;}if(screen==='catalog')S.catalog=(await api('catalog'+(S.filter?'?theme='+S.filter:''))).games;if(screen==='profile')S.games=(await api('my-games')).games;if(screen==='orders'){const batch=await api('orders');S.done=batch.done;S.orderBatch=batch;S.orderClockOffset=batch.serverNow-Date.now();}if(screen==='wardrobe'){S.draft={...S.profile.appearance,decor:[...S.profile.appearance.decor]};S.gender=S.profile.avatar;S.wardrobeTab='look';}S.screen=screen;render();$('#main')?.focus({preventScroll:true});}
function edit(v=S.version){S.version=v;S.editing=v.gameId;S.input={...v.input};S.screen='create';render();}
function rememberedDifficulty(id){
 try{const key=localStorage.getItem('difficulty:'+id);if(Object.hasOwn(DIFFICULTIES,key))return key;}catch{}
 return 'medium';
}
function pickDifficulty(id){
 const current=rememberedDifficulty(id);
 const choices=Object.entries(DIFFICULTIES).map(([key,level],i)=>`<button type="button" class="difficulty-choice difficulty-${key}" data-action="start-difficulty" data-id="${esc(id)}" data-difficulty="${key}" ${key===current?'autofocus':''}>
   <span class="difficulty-stars" aria-hidden="true">${'✦'.repeat(i+1)}</span><strong>${level.name}</strong><small>${level.note}</small>
 </button>`).join('');
 modal(`<h2>Выбери сложность</h2><div class="difficulty-options">${choices}</div>`);
}
async function start(id,difficulty){
 const r=await api('start',{versionId:id,difficulty});
 try{localStorage.setItem('difficulty:'+id,difficulty);}catch{}
 closeModal();S.run=r.run;S.version=r.run.version;initActivity();S.screen='play';render();
}
function attemptStatus(){
 const {difficulty='medium',attemptsLeft}=S.run.state;
 return `<p class="difficulty-status">${DIFFICULTIES[difficulty].name} · Осталось попыток: ${attemptsLeft??DIFFICULTIES[difficulty].attempts}</p>`;
}
function retryButton(label){
 return `<button class="secondary wide" data-action="reset-activity" ${S.run.state.attemptsLeft<=1?'disabled':''}>${label}</button>`;
}
async function submitActivity(skip=false,choiceId){const a=S.activity;const r=await api('choose',{runId:S.run.id,scene:S.run.scene,...([2,3,4].includes(S.run.version.game.schemaVersion)?{play:skip?{skip:true}:{found:a.found,misses:a.misses,slots:a.slots,path:a.path,actions:a.actions,ticks:a.ticks},...(S.run.version.game.schemaVersion===3?{choiceId}: {})}:{choiceId})});Object.assign(S.run,r);updateProfile(r.profile,true);if(r.result)S.screen='result';else initActivity();sound(r.result==='lose'?'error':'tap');render();if(r.consequence)modal('<h2>Твоё решение</h2><p>'+esc(r.consequence)+'</p><button class="primary wide" data-action="close-modal">Продолжить</button>');}
const HERO_ACCESSORIES={
 scarf:'<path d="m66 128 32 12 35-13-3 13-20 8 9 22-15 4-8-26-25-9z" fill="#9ed4cb" stroke="#695376" stroke-width="3"/>',
 star:'<path d="m153 44 4 10 11 1-8 7 2 11-9-6-9 6 2-11-8-7 11-1z" fill="#ffe499" stroke="#695376" stroke-width="3"/>',
 glasses:'<path d="M76 90h48" stroke="#6f587f" stroke-width="4"/><circle cx="78" cy="90" r="13" fill="#e4e9ff88" stroke="#6f587f" stroke-width="4"/><circle cx="123" cy="90" r="13" fill="#e4e9ff88" stroke="#6f587f" stroke-width="4"/>'
};
function drawWorld(activity,state,theme,hero,interactive=true,last=null,context='',heroStyle='none',tryMode=false){
 const accessory=HERO_ACCESSORIES[heroStyle]||'';
 const figure=heroArt(hero).replace('</svg>',accessory+'</svg>');
 const paint=sceneArt(theme,activity.kind,context);
 if(MOTION_KINDS.includes(activity.kind))return motionView(activity,state,{hero:figure,paint,interactive,tryMode});
 return worldBoard(activity,state,{theme,hero:figure,token:tokenArt,paint,interactive,last,context});
}
function beginMotionInput(button){
 const board=button.closest('.motion-board');
 const editing=S.screen==='editor';
 const editor=S.editor;
 const level=editing?editor.draft.levels[editor.index]:null;
 const activity=editing?worldActivity(level.kind,level):S.run?.version.game.scenes[S.run.scene]?.activity;
 const state=editing?editor.test:S.activity?.world;
 if(!board||!state||!MOTION_KINDS.includes(activity?.kind))return;
 if(!editing)S.activity.ticks=[];
 const nextState=(next,input)=>{
  if(editing)editor.test=next;
  else{S.activity.world=next;S.activity.ticks.push(input);}
 };
 mountMotion(board,activity,state,nextState,finished=>{
  if(!editing)S.activity.complete=finished.done;
  sound(finished.failed?'error':'tap');
  render();
  if(editing&&finished.done)toast('Цель сцены выполнена!');
 });
}
function worldPlaying(scene,version){
 const game=version.game,run=S.run,p=S.activity,activity=scene.activity;
 const context=scene.title+' '+scene.text+' '+game.title;
 const board=p.world?drawWorld(activity,p.world,scene.theme,game.hero,true,p.last,context,game.heroStyle):activityBoard(activity,version);
 const status=p.complete?'<button class="primary wide" data-action="finish-activity">Готово! Продолжить</button>':
  `<div class="editor-row">${retryButton('Начать заново')}<button class="text-button" data-action="skip-world">Пропустить сцену</button></div>`;
 return `<section class="minigame world-level" style="--world:${getTheme({theme:scene.theme}).color}">
   ${p.world?'':`<div class="game-illustration">${sceneArt(scene.theme,activity.kind,context)}</div>`}
   <header class="quest-heading"><span>Сцена ${run.scene+1} из ${game.scenes.length}</span><button class="text-button" data-action="leave-game">В студию</button></header>
   <div class="quest-caption"><h2>${esc(scene.title)}</h2><p>${esc(scene.text)}</p></div>
   <p class="activity-instruction">${esc(activity.instruction)}</p>
   <div class="activity-zone">${board}</div>
   <p class="world-status">Выполнено ${run.state.passed+(p.complete?1:0)} · Для победы ${game.rule.needed}</p>
   ${attemptStatus()}
   ${status}
 </section>`;
}
function worldAction(value){
 if(S.screen==='editor'){
  const e=S.editor,level=e.draft.levels[e.index],a=worldActivity(level.kind,level);
  if(!a||!e.test)return;
  const next=worldStep(a,e.test,value);
  if(next){e.test=next;sound();render();if(next.done)toast('Цель сцены выполнена!');}
  return;
 }
 if(S.screen!=='play'||!S.activity.world)return;
 const scene=S.run.version.game.scenes[S.run.scene],state=S.activity;
 if(state.actions.length>=worldActionLimit(scene.activity)){toast('Начни испытание заново.');return;}
 const next=worldStep(scene.activity,state.world,value);
 if(!next){sound('error');return;}
 state.last={before:state.world.pos,jump:scene.activity.kind==='platform'&&Math.abs(value)===2,fell:scene.activity.kind==='climb'&&next.row===0};
 state.world=next;
 state.actions.push(value);
 state.complete=next.done;
 sound();render();
}
function startEditor(version){
 const input=version?.input??{...S.input,description:$('#idea-form textarea')?.value??S.input.description};
 if(input.theme==='custom'&&!input.description.trim())input.description='Мой собственный мир';
 S.editor=openEditor(input,version);S.screen='editor';render();
}
function moveTo(next){const a=S.run.version.game.scenes[S.run.scene].activity,p=S.activity;const last=p.path.at(-1);if(next<0||next>=a.size*a.size||a.walls.includes(next)||!adjacent(last,next,a.size)){sound('error');return;}if(p.path.length>=99){toast('Попробуй начать маршрут заново.');return;}p.path.push(next);p.complete=next===a.end;sound();render();}
function placePiece(slot){const p=S.activity,a=S.run.version.game.scenes[S.run.scene].activity;if(a.prefill?.includes(slot))return;if(p.selected!==null){p.slots[slot]=p.selected;p.selected=null;}else if(p.slots[slot]!==null){p.selected=p.slots[slot];p.slots[slot]=null;}p.complete=p.slots.every((n,i)=>n===a.solution[i]);sound();render();}
function recovery(code){S.afterRecovery=true;modal(`<div class="recovery-content"><h2>Ключ от твоей студии</h2><p>Сохрани код вне игры вместе со взрослым. Он показывается только сейчас.</p><code class="recovery-code">${esc(code)}</code><button class="secondary wide" data-action="download-code" data-code="${code}">Сохранить код в файл</button><p class="field-hint">Если потерять и пароль, и код, автоматически вернуть доступ не получится.</p><button class="primary wide" data-action="close-modal">Я сохранил код</button></div>`);}
async function equip(item){const a={...S.profile.appearance,decor:[...S.profile.appearance.decor]};if(item.slot==='decor'){if(a.decor.includes(item.id)){a.decor=a.decor.filter(id=>id!==item.id);}else{if(a.decor.length>=6)throw new Error('В комнате уже шесть украшений. Сначала убери одно.');a.decor.push(item.id);}}else a[item.slot]=item.id;updateProfile((await api('appearance',{appearance:a})).profile);}
function purchasePreview(item){modal(`<h2>${item.name}</h2><div class="purchase-art">${productArt(item)}</div><p>${item.description}</p><p>Откроется на уровне ${item.level}. Твой уровень: ${S.profile.level}.</p><button class="primary wide" data-action="confirm-buy" data-id="${item.id}">Купить за ${coins(item.price)}</button>`);}
function onAction(b){const action=b.dataset.action;
 if(action==='motion-start'){if(!S.busy)beginMotionInput(b);return;}
 if(action==='world-play'){if(!S.busy)worldAction(Number(b.dataset.value));return;}
 if(action==='editor-new'){startEditor(null);return;}
 if(action==='editor-open'){startEditor(S.version);return;}
 if(action.startsWith('editor-') && action!=='editor-save'){editAction(S.editor,action.slice(7),action==='editor-brush'?b.dataset.value:Number(b.dataset.value));render();return;}

 if(action==='wire-start'){S.development.wire=Number(b.dataset.wire);render();return;}
 if(action==='wire-end'){const n=Number(b.dataset.wire);if(S.development.wire===n&&!S.development.connected.includes(n)){S.development.connected.push(n);S.development.wire=null;sound();render();}else toast('Выбери провод такого же цвета.');return;}
 if(action==='dev-key'){if(Number(b.dataset.key)===S.development.keys){S.development.keys++;sound();render();}return;}
 if(action==='close-modal'){closeModal();return;}
 if(action==='show-password'){const i=b.previousElementSibling;i.type=i.type==='password'?'text':'password';b.textContent=i.type==='password'?'Показать':'Скрыть';return;}
 if(action==='idea-choice'){S.input.description=$('textarea')?.value||'';S.input[b.dataset.key]=b.dataset.id;render();return;}
 if(action==='look'){S.draft[b.dataset.key]=['hairColor','skin','eyes'].includes(b.dataset.key)?Number(b.dataset.value):b.dataset.value;render();return;}
 if(action==='gender'){S.gender=b.dataset.gender;S.draft=defaultLook(S.gender);S.onboardingStep=2;render();return;}
 if(action==='switch-gender'){S.gender=S.gender==='girl'?'boy':'girl';S.draft.hair=S.gender==='boy'?'short':'bob';render();return;}
 if(action==='next-onboarding'){S.onboardingStep=2;render();return;}
 if(action==='wardrobe-tab'){S.wardrobeTab=b.dataset.tab;render();return;}
 if(action==='category'){S.category=b.dataset.id;render();return;}
 if(action==='privacy'){privacy();return;}
 if(action==='puzzle-piece'){S.activity.selected=Number(b.dataset.piece);render();return;}
 if(action==='puzzle-slot'){placePiece(Number(b.dataset.slot));return;}
 if(action==='maze-cell'){moveTo(Number(b.dataset.cell));return;}
 if(action==='move'){moveTo(S.activity.path.at(-1)+Number(b.dataset.delta));return;}
 if(action==='find-item'){
  const a=S.run.version.game.scenes[S.run.scene].activity,id=b.dataset.id;
  if(a.targets.includes(id)){if(!S.activity.found.includes(id))S.activity.found.push(id);sound();}else{if(!S.activity.misses.includes(id))S.activity.misses.push(id);sound('error');toast(S.activity.misses.length>(a.maxMisses??2)?'Слишком много ошибок. Начни испытание заново или пропусти.':'Это другой предмет. Посмотри на подсказку.');}
  S.activity.complete=a.targets.every(id=>S.activity.found.includes(id))&&S.activity.misses.length<=(a.maxMisses??2);render();return;
 }
 if(action==='download-code'){const blob=new Blob([`IT Simulator\nНикнейм: ${S.profile.nick}\nКод восстановления: ${b.dataset.code}\nХрани вне игры и никому не отправляй.`],{type:'text/plain;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Ключ от моей студии.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return;}
 act(async()=>{
  if(action==='editor-save'){
   const editor=S.editor;
   const r=await api('generate',{input:editor.input,gameId:editor.version?.gameId,world:editor.draft});
   S.version=r.version;S.screen='preview';S.editor=null;render();
   toast('Игра сохранена. Можно пройти её перед публикацией.');
  }
  else if(action==='skip-world')modal('<h2>Пропустить сцену?</h2><p>Эта сцена не засчитается для победы.</p><button class="primary wide" data-action="confirm-skip">Пропустить</button>');
  else if(action==='build-game'){b.textContent='Собираем игру…';try{await buildGame();}finally{if(b.isConnected)b.textContent='Запустить сборку игры';}}
  else if(action==='retry')await init();
  else if(action==='auth'){S.auth=b.dataset.mode;render();}
  else if(action==='nav')await navigate(b.dataset.screen);
  else if(action==='new')await navigate('create');
  else if(action==='save-look'){S.draft.onboarded=true;updateProfile((await api('appearance',{avatar:S.gender,appearance:S.draft})).profile);S.screen='room';sound();render();toast('Твой образ сохранён');}
  else if(action==='buy-preview')purchasePreview(S.config.shop.find(i=>i.id===b.dataset.id));
  else if(action==='confirm-buy'){const r=await api('purchase',{itemId:b.dataset.id});updateProfile(r.profile);const full=r.item.slot==='decor'&&S.profile.appearance.decor.length>=6;if(!full)await equip(r.item);closeModal();sound();render();toast(full?'Вещь куплена. Убери одно украшение, чтобы поставить новое.':'Обновка уже в твоей студии!');}
  else if(action==='equip'){const item=S.config.shop.find(i=>i.id===b.dataset.id);await equip(item);sound();render();toast(item.category==='clothes'?'Образ выбран. Можно посмотреть в гардеробе.':'Оформление комнаты сохранено.');}
  else if(action==='start')pickDifficulty(b.dataset.id);
  else if(action==='start-difficulty')await start(b.dataset.id,b.dataset.difficulty);
  else if(action==='replay')await start(b.dataset.id,S.run.state.difficulty??'medium');
  else if(action==='reset-activity'){const r=await api('choose',{runId:S.run.id,scene:S.run.scene,retry:true});S.run.state=r.state;initActivity();render();}
  else if(action==='open-own'){S.version=S.games.find(v=>v.id===b.dataset.id);S.screen='preview';render();}
  else if(action==='edit')edit();
  else if(action==='edit-own')edit(S.games.find(v=>v.id===b.dataset.id));
  else if(action==='finish-activity')await submitActivity();
  else if(action==='story-choice')await submitActivity(false,b.dataset.id);
  else if(action==='legacy-choice')await submitActivity(false,b.dataset.id);
  else if(action==='skip-activity')modal('<h2>Пропустить испытание?</h2><p>Герой потратит 2 энергии. Можно попробовать снова или продолжить историю.</p><button class="primary wide" data-action="confirm-skip">Продолжить за 2 энергии</button>');
  else if(action==='confirm-skip'){closeModal();await submitActivity(true);}
  else if(action==='leave-game')modal('<h2>Вернуться в студию?</h2><p>Игра сохранена. Позже её можно начать заново из каталога или настроек аккаунта.</p><button class="primary wide" data-action="confirm-leave">В студию</button>');
  else if(action==='confirm-leave'){closeModal();await navigate('room');}
  else if(action==='publish')modal(`<h2>Покажем игру другим?</h2><p>«${esc(S.version.game.title)}» появится в общем каталоге под ником ${esc(S.profile.nick)}.</p><button class="primary wide" data-action="confirm-publish">Опубликовать</button>`);
  else if(action==='confirm-publish'){const r=await api('publish',{versionId:S.version.id});updateProfile(r.profile,true);closeModal();await navigate('catalog');toast('Игра опубликована!');}
  else if(action==='refresh')await navigate('catalog');
  else if(action==='versions'){S.history=(await api('versions?game='+b.dataset.id)).versions;modal(`<h2>Сохранённые версии</h2><div class="version-list">${S.history.map(v=>`<button class="secondary wide" data-action="open-version" data-id="${v.id}">Версия ${v.number} · ${esc(v.game.title)}</button>`).join('')}</div>`);}
  else if(action==='open-version'){S.version=S.history.find(v=>v.id===b.dataset.id);closeModal();S.screen='preview';render();}
  else if(action==='order'){const o=S.orderBatch.orders.find(o=>o.id===b.dataset.id);modal(`<div class="order-modal"><h2>${o.title}</h2><p>${o.text}</p>${o.options.map((v,i)=>`<button class="secondary wide" data-action="answer-order" data-id="${o.id}" data-answer="${i}">${v}</button>`).join('')}<p id="order-feedback" role="status"></p></div>`);}
  else if(action==='answer-order'){const r=await api('order',{orderId:b.dataset.id,cycle:S.orderBatch.cycle,answer:Number(b.dataset.answer)});if(r.correct){updateProfile(r.profile,true);S.done.push(b.dataset.id);closeModal();render();toast(r.explanation);}else{$('#order-feedback').textContent=r.explanation;sound('error');}}
  else if(action==='logout'){await api('logout',{});S.profile=null;S.version=null;S.run=null;S.auth='login';S.draft=null;render();}
 },b);
}
let touchOrigin=null,touchMoved=false,ignoreTouchClickUntil=0;
document.addEventListener('touchstart',e=>{const t=e.touches[0];touchOrigin=t?{x:t.clientX,y:t.clientY}:null;touchMoved=false;},{passive:true});
document.addEventListener('touchmove',e=>{const t=e.touches[0];if(t&&touchOrigin&&Math.hypot(t.clientX-touchOrigin.x,t.clientY-touchOrigin.y)>10)touchMoved=true;},{passive:true});
for(const eventName of ['touchend','touchcancel'])document.addEventListener(eventName,()=>{if(touchMoved)ignoreTouchClickUntil=Date.now()+450;touchOrigin=null;},{passive:true});
document.addEventListener('click',e=>{if(Date.now()<ignoreTouchClickUntil&&e.detail!==0){e.preventDefault();return;}const b=e.target.closest('[data-action]');if(b&&!b.disabled)onAction(b);});
document.addEventListener('submit',e=>{e.preventDefault();const form=e.target,d=Object.fromEntries(new FormData(form)),b=form.querySelector('[type=submit]');act(async()=>{
 if(form.id==='auth-form'){const mode=S.auth==='register'?'register':S.auth==='recover'?'recover':'login',r=await api(mode,d);updateProfile(r.profile);S.draft={...r.profile.appearance};S.gender=r.profile.avatar;S.screen=r.profile.appearance.onboarded?'room':'onboarding';render();if(r.recovery)recovery(r.recovery);}
 else if(form.id==='idea-form'){S.input.description=d.description||'';S.development={wire:null,connected:[],keys:0};S.screen='develop';render();}
 else if(form.id==='settings-form'){updateProfile((await api('profile',{settings:{music:Number(d.music),effects:Number(d.effects),reducedMotion:!!d.reducedMotion}})).profile);audio??=new(window.AudioContext||window.webkitAudioContext)();await audio.resume();sound('coin');render();toast('Настройки сохранены');}
 },b);});
document.addEventListener('change',e=>{
 const field=e.target.dataset.editor;
 if(field&&S.screen==='editor'){
  const value=e.target.value;
  if(field.startsWith('object-'))editObject(S.editor,Number(field.slice(7)),value);
  else if(['upgrade','defense'].includes(field))editValue(S.editor,field,value==='true');
  else if(['onWin','onSkip'].includes(field))editValue(S.editor,field,/^\d+$/.test(value)?Number(value):value);
  else editValue(S.editor,field,['needed','target','layout','seconds'].includes(field)?Number(value):value);
  if(e.target.tagName==='SELECT')render();
  else {const undo=$('[data-action="editor-undo"]');if(undo)undo.disabled=!S.editor.undo.length;}
  return;
 }
 if(e.target.id==='catalog-filter'){S.filter=e.target.value;act(()=>navigate('catalog'));}});
document.addEventListener('dragstart',e=>{const p=e.target.closest('[data-piece]');if(p)e.dataTransfer.setData('text/plain',p.dataset.piece);});
document.addEventListener('dragover',e=>{if(e.target.closest('[data-slot]'))e.preventDefault();});
document.addEventListener('drop',e=>{const slot=e.target.closest('[data-slot]');if(!slot||!S.activity)return;e.preventDefault();const n=Number(e.dataTransfer.getData('text/plain'));if(!Number.isInteger(n)||n<0||n>=S.activity.slots.length||S.activity.slots.includes(n))return;S.activity.selected=n;placePiece(Number(slot.dataset.slot));});
document.addEventListener('keydown',e=>{
 if(S.screen!=='play'||$('#dialog')?.open||S.busy)return;
 const activity=S.run?.version.game.scenes[S.run.scene]?.activity;
 if(activity?.kind==='climb'&&['ArrowLeft','ArrowRight','ArrowUp',' '].includes(e.key)){
  e.preventDefault();worldAction(e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0);return;
 }
 if(activity?.kind==='platform'&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();worldAction((e.key==='ArrowLeft'?-1:1)*(e.shiftKey?2:1));return;
 }
 if(activity?.kind!=='maze')return;const d={ArrowUp:-activity.size,ArrowDown:activity.size,ArrowLeft:-1,ArrowRight:1}[e.key];if(d){e.preventDefault();moveTo(S.activity.path.at(-1)+d);}});
window.addEventListener('offline',()=>toast('Связь пропала. Сохранённые игры остаются на сервере.'));
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearInterval(musicTimer);else music();});
async function init(){try{const[c,m]=await Promise.all([api('config'),api('me')]);S.config=c;S.profile=m.profile;if(S.profile){S.screen=S.profile.appearance.onboarded?'room':'onboarding';S.draft={...S.profile.appearance};S.gender=S.profile.avatar;}render();}catch(e){toast(e.message);render();}}
init();if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
