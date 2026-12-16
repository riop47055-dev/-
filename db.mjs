import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdirSync,readdirSync} from 'node:fs';
import {dirname} from 'node:path';
export function localDB(path='data/studio.sqlite'){
 if(path!==':memory:')mkdirSync(dirname(path),{recursive:true});const sqlite=new DatabaseSync(path);
 sqlite.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
 sqlite.exec('CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY)');
 const migrations=new URL('../drizzle/',import.meta.url);
 for(const file of readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort()){
  const name=file.slice(0,4);if(sqlite.prepare('SELECT name FROM _migrations WHERE name=?').get(name))continue;
  sqlite.exec('BEGIN');try{sqlite.exec(readFileSync(new URL(file,migrations),'utf8'));sqlite.prepare('INSERT INTO _migrations(name) VALUES(?)').run(name);sqlite.exec('COMMIT');}catch(e){sqlite.exec('ROLLBACK');throw e;}
 }
 function stmt(sql,args=[]){return {bind(...values){return stmt(sql,values);},async first(){return sqlite.prepare(sql).get(...args)||null;},async all(){return {results:sqlite.prepare(sql).all(...args)};},runSync(){const r=sqlite.prepare(sql).run(...args);return {meta:{changes:Number(r.changes)}};},async run(){return this.runSync();}};}
 return {prepare:sql=>stmt(sql),async batch(stmts){sqlite.exec('BEGIN IMMEDIATE');try{const out=stmts.map(s=>s.runSync());sqlite.exec('COMMIT');return out;}catch(e){sqlite.exec('ROLLBACK');throw e;}},close:()=>sqlite.close(),raw:sqlite};
}
