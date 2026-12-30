import {backup} from '../engine/validation'
import {type Data,calculate} from '../model'
import {rollover} from '../engine/rollover'
import {decrypt} from '../store'
export async function decodeBackup(raw:string,password:string):Promise<Data>{
 const json=JSON.parse(raw)
 if(json.v!==undefined&&json.v!==1)throw Error('Unsupported format')
 if(json.v===1&&(!Array.isArray(json.salt)||json.salt.length!==16||!Array.isArray(json.iv)||json.iv.length!==12||!Array.isArray(json.data)))throw Error('Invalid encrypted format')
 const d=backup.parse(json.v===1?JSON.parse(await decrypt(raw,password)):json) as Data
 if(!d.active){d.active=d.start;d.known=true;d.included=true}
 if(!d.setup||d.active<d.start)throw Error('Invalid profile')
 const ids=[...d.plans,...d.funds,...d.accounts||[]].map(x=>x.id)
 if(new Set(ids).size!==ids.length)throw Error('Duplicate record')
 const next=rollover(d)
 const a=calculate(next,next.active!)
 if(![a.planned,a.cash,a.commit,a.buffer].every(Number.isSafeInteger))throw Error('Invalid balances')
 return next
}
