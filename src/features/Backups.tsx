import {useEffect,useState} from 'react'
import Papa from 'papaparse'
import {type Data,sign,pretty} from '../model'
import {useApp,Field} from '../ui'
import {encrypt,download,preference,setPreference,save} from '../store'
import {decodeBackup} from '../platform/backup'
import {android,device} from '../platform/device'
import {rules,permission} from '../platform/reminders'
export function Backups(){
 const {d,notify}=useApp(),[pw,password]=useState(''),[busy,set]=useState(false),[last,record]=useState<{time:number,size:number}>(),[reminder,status]=useState('Off')
 useEffect(()=>{preference('lastBackup').then(s=>{if(s)record(JSON.parse(s))})
 const refresh=async()=>{if(android)status((await rules()).enabled.includes('backup')?await permission()?'On':'Permission denied':'Off')}
 void refresh();window.addEventListener('reminder-change',refresh);return()=>window.removeEventListener('reminder-change',refresh)},[])
 async function exportFile(mode:'encrypted'|'json'|'csv',share=false){
 set(true)
 try{
 const name='SpendWise-'+new Date().toISOString().slice(0,10)+'-'+mode+(mode==='csv'?'.csv':'.json')
 const text=mode==='csv'?Papa.unparse(d.tx.map(t=>({...t,amount:t.amount*(sign(t)||1)/100,category:d.plans.find(x=>x.id===t.ref)?.name||''})),{escapeFormulae:true}):mode==='json'?JSON.stringify(d):await encrypt(JSON.stringify(d),pw)
 if(share){await device.share({name,text});return}
 if(android){
 const {size}=await device.saveDocument({name,text})
 if(mode!=='csv'){const entry={time:Date.now(),size};await setPreference('lastBackup',JSON.stringify(entry));record(entry)}
 notify('File saved')
 }else download(text,name)
 }catch{notify('Export cancelled or failed. No backup was recorded.')}finally{set(false)}
 }
 async function restore(file?:File){
 set(true)
 try{
 const raw=file?await file.text():(await device.pick()).text
 const next=await decodeBackup(raw,pw)
 if(confirm(['Restore preview',pretty(next.active!,true),next.tx.length+' transactions · '+next.plans.length+' categories',next.funds.length+' goals and obligations · '+Object.keys(next.archives||{}).length+' archived cycles','Replace all financial records? Your device lock stays unchanged.'].join('\n'))){
 await save({...next,reminder:d.reminder},true);location.reload()
 }
 }catch{alert('Restore cancelled or unsuccessful. Check the file and password. Your current records are unchanged.')}finally{set(false)}
 }
 return <fieldset disabled={busy} className="card stack min-w-0">
 <h2>Backup & restore</h2><p>Records stay on this device. Clearing app data or uninstalling can erase them. JSON and CSV are unencrypted. Use a password-protected backup for transfers.</p>
 {android&&<><p>Last saved backup · {last?new Date(last.time).toLocaleString()+' · '+(last.size/1024).toFixed(1)+' KB':'None yet'}<br/>Weekly reminder · {reminder}</p><p>Choose Save to keep a local copy. Share opens the Android chooser, including Drive if installed. Shared copies can’t be verified here.</p></>}
 <div className="chips"><button onClick={()=>exportFile('csv')}>Export CSV</button><button onClick={()=>exportFile('json')}>Full JSON export</button></div>
 <Field type="password" label="Backup password (at least 10 characters)" value={pw} on={password}/>
 <button className="primary" disabled={pw.length<10} onClick={()=>exportFile('encrypted')}>Export encrypted backup</button>
 {android&&<button className="tint" disabled={pw.length<10} onClick={()=>exportFile('encrypted',true)}>Share encrypted backup</button>}
 {android?<button className="tint" onClick={()=>restore()}>Choose backup to restore</button>:<label>Restore JSON or encrypted backup<input type="file" accept=".json" onChange={e=>{const f=e.target.files?.[0];if(f)void restore(f);e.target.value=''}}/></label>}
 {busy&&<p role="status">Processing file…</p>}</fieldset>
}
