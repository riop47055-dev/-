import {readFileSync,writeFileSync,mkdirSync,readdirSync,statSync,existsSync,copyFileSync} from 'node:fs';
import {resolve,relative,extname} from 'node:path';
import {build} from 'esbuild';
const root=resolve('public');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.otf':'font/otf','.txt':'text/plain; charset=utf-8','.webmanifest':'application/manifest+json'};
const assets={};
function walk(path){for(const name of readdirSync(path)){const file=resolve(path,name);if(statSync(file).isDirectory())walk(file);else {const key='/'+relative(root,file).replaceAll('\\','/');if(['/assets/room.png','/assets/room-empty.png','/style.css'].includes(key))continue;assets[key]={data:readFileSync(file).toString('base64'),type:mime[extname(file)]||'application/octet-stream'};}}}
walk(root);
const worker=`import {handleApi} from './src/api.mjs';\nconst ASSETS=${JSON.stringify(assets)};\nexport default {async fetch(request,env){const url=new URL(request.url);if(url.pathname.startsWith('/api/'))return handleApi(request,env);let key=url.pathname==='/'?'/index.html':url.pathname;const asset=ASSETS[key];if(!asset)return new Response('Не найдено',{status:404});const data=Uint8Array.from(atob(asset.data),c=>c.charCodeAt(0));return new Response(data,{headers:{'Content-Type':asset.type,'Cache-Control':key.endsWith('.js')||key==='/index.html'?'no-cache':'public, max-age=60','X-Content-Type-Options':'nosniff','Content-Security-Policy':\"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'self' https://chatgpt.com https://*.chatgpt.com https://*.openai.com; base-uri 'self'; form-action 'self'\"}});}};\n`;
mkdirSync('dist/server',{recursive:true});
await build({stdin:{contents:worker,resolveDir:resolve('.'),sourcefile:'worker-entry.mjs',loader:'js'},bundle:true,format:'esm',platform:'browser',target:'es2022',minify:true,outfile:'dist/server/index.js',logLevel:'warning'});
if(existsSync('.openai/hosting.json')){mkdirSync('dist/.openai',{recursive:true});copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');}
mkdirSync('dist/pages',{recursive:true});copyFileSync('dist/server/index.js','dist/pages/_worker.js');copyFileSync('public/index.html','dist/pages/index.html');
console.log('Worker ready. Embedded assets:',Object.keys(assets).length,'; Pages upload folder: dist/pages');
