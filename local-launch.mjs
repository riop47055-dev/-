import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
let modelProcess;
if(process.env.GENERATOR_MODE==='ai'&&process.env.AI_BASE_URL==='http://127.0.0.1:11434'){
 let ready=false;try{ready=(await fetch(process.env.AI_BASE_URL+'/api/tags')).ok;}catch{}
 if(!ready&&existsSync('.runtime/ollama-bin/ollama')){
  console.log('Запускаем бесплатный локальный ИИ…');
  modelProcess=spawn('.runtime/ollama-bin/ollama',['serve'],{env:{...process.env,OLLAMA_HOST:'127.0.0.1:11434',OLLAMA_MODELS:process.cwd()+'/.runtime/models'},stdio:'ignore'});
  for(let i=0;i<40;i++){await delay(250);try{if((await fetch(process.env.AI_BASE_URL+'/api/tags')).ok){ready=true;break;}}catch{}}
 }
 if(!ready)console.log('Локальная модель недоступна. Проверьте Ollama; генератор покажет понятную ошибку.');
}
const app=spawn(process.execPath,['--env-file-if-exists=.env','scripts/server.mjs'],{stdio:'inherit'});
let stopping=false;
function stop(){if(stopping)return;stopping=true;app.kill('SIGINT');modelProcess?.kill('SIGINT');}
process.on('SIGINT',stop);process.on('SIGTERM',stop);app.on('exit',code=>{modelProcess?.kill('SIGINT');process.exitCode=code||0;});
