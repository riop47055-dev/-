import './build.mjs';
import {mkdirSync,copyFileSync} from 'node:fs';
mkdirSync('dist/pages',{recursive:true});
copyFileSync('dist/server/index.js','dist/pages/_worker.js');
copyFileSync('public/index.html','dist/pages/index.html');
console.log('Cloudflare Pages: загрузите содержимое dist/pages. Привяжите D1 как DB.');
