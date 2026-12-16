import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {handleApi} from '../src/api.mjs';
import {localDB} from './db.mjs';
const db=localDB(process.env.DB_PATH||'data/studio.sqlite'),root=resolve('public');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.otf':'font/otf','.txt':'text/plain; charset=utf-8','.webmanifest':'application/manifest+json'};
const server=http.createServer(async(req,res)=>{
 try{
  const address=`http://${req.headers.host}`,url=new URL(req.url,address);
  if(process.env.LOCAL_FONT_PREVIEW==='1'&&['/font-preview.css','/font-preview.ttf'].includes(url.pathname)){
   const localName=url.pathname.endsWith('.css')?'preview.css':'SteelfishRounded-Bold.ttf';
   const data=await readFile(resolve('docs/font-preview/steelfish',localName));
   res.writeHead(200,{'Content-Type':url.pathname.endsWith('.css')?'text/css; charset=utf-8':'font/ttf','Cache-Control':'no-store'});res.end(data);return;
  }
  if(url.pathname.startsWith('/api/')){
   const chunks=[];let length=0;for await(const c of req){length+=c.length;if(length>10000){res.writeHead(413);res.end();return;}chunks.push(c);}
   const request=new Request(url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:Buffer.concat(chunks)}:{})});
   const result=await handleApi(request,{...process.env,DB:db,CLIENT_IP:req.socket.remoteAddress});
   res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));return;
  }
  const file=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root+sep)){res.writeHead(403);res.end();return;}
  const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':url.pathname==='/sw.js'?'no-cache':'public, max-age=60'});res.end(data);
 }catch{res.writeHead(404);res.end('Не найдено');}
});
server.listen(Number(process.env.PORT||4173),process.env.HOST||'0.0.0.0',()=>console.log('IT Simulator: http://localhost:'+(process.env.PORT||4173)));
process.on('SIGTERM',()=>server.close(()=>{db.close();process.exit();}));
