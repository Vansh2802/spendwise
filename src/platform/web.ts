import Dexie from 'dexie'
import type {Data,Tx} from '../model'
import type {Repository} from './repository'
const db = new Dexie("SpendWise");
db.version(1).stores({ local: "" });
db.version(2)
  .stores({ local: "", ledger: "id,time,kind,ref,[kind+time]" })
  .upgrade(async (tr) => {
    const local = tr.table("local"),
      v: Data = await local.get("state");
    if (!v) return;
    await tr.table("ledger").bulkPut(v.tx);
    await local.put(
      {
        ...v,
        tx: [],
        setup: true,
        known: true,
        included: true,
        active: v.start,
      },
      "state",
    );
  });
const table = db.table("local"),
  ledger = db.table<Tx, string>("ledger");

export const repository:Repository={
 async read(key){const v=await table.get(key);return key==='state'?JSON.stringify(v):v},
 async page(offset,start='',end='9999',kind){
 const range=kind?ledger.where('[kind+time]').between([kind,start],[kind,end]):ledger.where('time').between(start,end)
 return range.offset(offset).limit(200).toArray()
 },
 async commit({key,value,removed=[],entries=[],wipe,replace}){
 await db.transaction('rw',table,ledger,async()=>{
 if(wipe){await ledger.clear();await table.clear();return}
 if(replace)await ledger.clear()
 if(removed.length)await ledger.bulkDelete(removed)
 if(entries.length)await ledger.bulkPut(entries)
 if(value===undefined)await table.delete(key)
 else await table.put(key==='state'?JSON.parse(value):value,key)
 })
 }
}
