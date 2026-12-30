import {type Data,type Tx,fresh} from './model'
import {rollover} from './engine/rollover'
import {android,device} from './platform/device'
import type {Repository} from './platform/repository'
const repo:Promise<Repository>=(android?import('./platform/android'):import('./platform/web')).then(m=>m.repository)
let previous:Tx[]=[]
let queue=Promise.resolve()
function serialize(fn:()=>Promise<void>){
 const job=queue.then(fn)
 queue=job.catch(()=>{})
 return job
}
export async function load():Promise<Data>{
 const db=await repo,state=await db.read('state')
 if(!state)return fresh()
 const tx:Tx[]=[]
 for(;;){const batch=await db.page(tx.length);tx.push(...batch);if(batch.length<200)break}
 previous=tx
 const data:Data={...JSON.parse(state),tx}
 const current=rollover(data)
 if(data!==current)await save(current)
 return current
}
export function save(d:Data,replace=false){
 if(d.demo)return Promise.resolve()
 return serialize(async()=>{
 const change={key:'state',value:JSON.stringify({...d,tx:[]}),replace}
 const db=await repo
 if(replace)await db.commit({...change,entries:d.tx})
 else if(previous===d.tx)await db.commit(change)
 else{
 const next=new Set(d.tx.map(x=>x.id)),old=new Map(previous.map(x=>[x.id,x]))
 await db.commit({...change,entries:d.tx.filter(x=>old.get(x.id)!==x),removed:previous.filter(x=>!next.has(x.id)).map(x=>x.id)})
 }
 previous=d.tx
 })
}
export const wipe=()=>serialize(async()=>{await (await repo).commit({key:'state',wipe:true});previous=[];if(android)await device.clearExports()})
export async function preference(key:string){return (await repo).read(key)}
export function setPreference(key:string,value?:string){return serialize(async()=>{await (await repo).commit({key,value})})}
const bytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));
async function key(password: string, salt: Uint8Array<ArrayBuffer>) {
  const k = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt },
    k,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function encrypt(s: string, p: string) {
  const salt = bytes(16),
    iv = bytes(12);
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key(p, salt),
    new TextEncoder().encode(s),
  );
  return JSON.stringify({
    v: 1,
    salt: [...salt],
    iv: [...iv],
    data: [...new Uint8Array(data)],
  });
}
export async function decrypt(s: string, p: string) {
  const { salt, iv, data } = JSON.parse(s);
  return new TextDecoder().decode(
    await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: new Uint8Array(iv) },
      await key(p, new Uint8Array(salt)),
      new Uint8Array(data),
    ),
  );
}

export async function lock(p:string){await setPreference('pin',p?await encrypt('SpendWise',p):undefined);window.dispatchEvent(new Event('security-change'))}
export const pin=()=>preference('pin')
export function download(content: string, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content]));
  a.download = "SpendWise-" + name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
