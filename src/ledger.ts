import { DatabaseSync } from 'node:sqlite'
import { createHash,randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'

export const hash=(data:string)=>createHash('sha256').update(data).digest('hex')
export const now=()=>new Date().toISOString()
export function atomic(path:string,text:string) {
  const tmp=path+'.'+randomUUID()+'.tmp'
  writeFileSync(tmp,text,{flush:true,mode:0o600}); renameSync(tmp,path)
}
export function json(path:string,value:unknown) {atomic(path,JSON.stringify(value,null,2)+'\n')}

// Results and their completion evidence are one SQLite row. A kill between evaluations
// can only discard work which has not yet committed. No separate log cursor to lose.
export class Ledger {
  db:DatabaseSync
  constructor(readonly dir:string) {
    mkdirSync(dir,{recursive:true})
    this.db=new DatabaseSync(join(dir,'ledger.sqlite'))
    this.db.exec(`PRAGMA busy_timeout=1500; PRAGMA synchronous=FULL;
      CREATE TABLE IF NOT EXISTS results(seq INTEGER PRIMARY KEY, at TEXT, key TEXT UNIQUE, data TEXT);
      CREATE TABLE IF NOT EXISTS owner(pid INTEGER PRIMARY KEY);`)
    this.db.exec('BEGIN IMMEDIATE')
    const prev=this.db.prepare('SELECT pid FROM owner').get() as {pid:number}|undefined
    if(prev){
      let active=true
      try{process.kill(prev.pid,0)}catch(err){if((err as NodeJS.ErrnoException).code==='ESRCH')active=false}
      if(active){ this.db.exec('ROLLBACK'); this.db.close(); throw Error('This run is already active.') }
    }
    this.db.exec('DELETE FROM owner')
    this.db.prepare('INSERT INTO owner VALUES (?)').run(process.pid)
    this.db.exec('COMMIT')
  }
  get<T>(key:string):T|undefined {
    const row=this.db.prepare('SELECT data FROM results WHERE key=?').get(key)
    return row?JSON.parse(String(row.data)):undefined
  }
  save<T>(key:string,data:T):T {
    const at=now()
    this.db.prepare('INSERT INTO results(at,key,data) VALUES(?,?,?)').run(at,key,JSON.stringify(data))
    console.log(at,key)
    return data
  }
  async once<T>(key:string,fn:()=>T|Promise<T>):Promise<T>{
    const cached=this.get<T>(key)
    return cached===undefined?this.save(key,await fn()):cached
  }
  required<T>(key:string):T{
    const value=this.get<T>(key)
    if(value===undefined)throw Error('Missing staged result '+key)
    return value
  }
  log() {
    const events=this.db.prepare('SELECT seq,at,key FROM results ORDER BY seq').all()
    atomic(join(this.dir,'events.jsonl'),events.map(r=>JSON.stringify(r)+'\n').join(''))
  }
  close() {
    this.log()
    this.db.exec('DELETE FROM owner')
    this.db.close()
  }
}
