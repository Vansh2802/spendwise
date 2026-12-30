import {useEffect,useState} from 'react'
import {useApp,Field,Check,Pick} from '../ui'
import {security,type Security} from './lifecycle'
import {setPreference} from '../store'
import {device} from './device'
import {configure,permission,reminderLabels,rules,type Rules,type Topic} from './reminders'
export function NativeSettings(){
 const {d,notify}=useApp(),[auth,set]=useState<Security>(),[r,change]=useState<Rules>(),[granted,allowed]=useState(false)
 useEffect(()=>{security().then(set);rules().then(change);permission().then(allowed)},[])
 async function secure(biometric:boolean,minutes:number){
 try{if(biometric!==auth?.biometric)await device.authenticate()
 await setPreference('security',JSON.stringify({biometric,minutes}))
 set({biometric,minutes});window.dispatchEvent(new Event('security-change'))
 }catch{notify('Device authentication was cancelled or unavailable. Check your device screen lock.')}}
 async function update(next:Rules,enable=false){
 try{if(enable&&!granted){if(!await permission(true)){notify('Permission denied. Enable notifications in Android app settings.');return}allowed(true)}
 await configure(d,next);change(next);window.dispatchEvent(new Event('reminder-change'))
 }catch{notify('Scheduling failed. Check Android notification settings.')}}
 return <><section className="card stack"><h2>Device lock</h2>{auth&&<><Check label="Biometrics or device screen lock" value={auth.biometric} on={b=>secure(b,auth.minutes)}/><Pick label="Lock after inactivity" options={[1,2,5,15,30].map(n=>[String(n),n+' minutes'])} value={String(auth.minutes)} on={v=>secure(auth.biometric,+v)}/></>}<p>Enable a PIN or device lock to use the timer. Recent app previews and screenshots are blocked.</p></section>
 {r&&<section className="card"><h2>Local reminders</h2><p>Optional and private. Android may delay delivery to conserve battery. Open the app each cycle to refresh due dates.</p>
 {!!r.enabled.length&&!granted&&<p>Notifications disabled in Android settings.</p>}
 <Field label="Reminder time" type="time" value={r.time} on={time=>{if(time)void update({...r,time})}}/>
 {(Object.keys(reminderLabels) as Topic[]).map(k=><Check key={k} label={reminderLabels[k]} value={r.enabled.includes(k)} on={b=>update({...r,enabled:b?[...r.enabled,k]:r.enabled.filter(t=>t!==k)},b)}/>)}</section>}</>
}
