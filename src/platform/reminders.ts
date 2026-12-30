import type {LocalNotificationSchema,Schedule} from '@capacitor/local-notifications'
import {calculate,date,dueIn,type Data,shift} from '../model'
import {android} from './device'
import {preference,setPreference} from '../store'
export const reminderLabels={daily:'Daily expense log',bills:'Bills and commitments',sip:'SIP contributions',debt:'Debt instalments',incoming:'Expected payments',goal:'Savings deadlines',cool:'Think Twice completion',reset:'New budget cycle',backup:'Weekly backup'}
export type Topic=keyof typeof reminderLabels
export type Rules={time:string;enabled:Topic[]}
export async function rules():Promise<Rules>{return JSON.parse(await preference('rules')||'{"time":"19:00","enabled":[]}')}
export function makeSchedule(d:Data,r:Rules,now=new Date()){
 const items:LocalNotificationSchema[]=[]
 const [hour,minute]=r.time.split(':').map(Number)
 const add=(topic:Topic,schedule:Schedule)=>{
 if(!r.enabled.includes(topic)||schedule.at&&schedule.at<=now)return
 items.push({id:300+items.length,title:'SpendWise',body:topic==='daily'?'Take a moment to log your day.':topic==='backup'?'Time to save a private backup.':'You have a reminder to review.',channelId:'private',schedule,isExactNotification:false})
 }
 const at=(topic:Topic,s:string)=>add(topic,{at:new Date(s+'T'+r.time)})
 add('daily',{on:{hour,minute}})
 add('backup',{on:{weekday:1,hour,minute}})
 const m=d.active||d.start,a=calculate(d,m)
 for(const p of a.plans)if(p.rem&&(p.essential||p.fixed||!p.repeat))at('bills',p.due)
 for(const f of a.funds)if(f.remaining){
 if(f.type==='Debt'&&f.rem)at('debt',dueIn(f.due,m,d.payday))
 if(f.type==='Receivable')at('incoming',f.due)
 if(f.type==='Goal')at('goal',f.due)
 }
 if(a.sip)at('sip',dueIn('2000-01-'+String(d.salaryDay||d.payday).padStart(2,'0'),m,d.payday))
 for(let i=1;i<=6;i++)at('reset',date(shift(m,i),d.payday))
 for(const w of d.wish||[])if(!w.decision)add('cool',{at:new Date(w.until)})
 return items.sort((x,y)=>(x.schedule?.at?.getTime()||0)-(y.schedule?.at?.getTime()||0)).slice(0,160)
}
export async function permission(request=false){
 if(!android)return false
 const {LocalNotifications:n}=await import('@capacitor/local-notifications')
 return (await (request?n.requestPermissions():n.checkPermissions())).display==='granted'
}
let pending=Promise.resolve()
export function schedule(d?:Data){
 if(!android||d?.demo)return Promise.resolve()
 const job=pending.then(async()=>{
 const {LocalNotifications:n}=await import('@capacitor/local-notifications')
 const r=await rules()
 const old=await n.getPending()
 if(old.notifications.length)await n.cancel({notifications:old.notifications.map(({id})=>({id}))})
 if(!d||!r.enabled.length||!await permission())return
 await n.createChannel({id:'private',name:'Private reminders',visibility:0,importance:3})
 const notifications=makeSchedule(d,r)
 if(notifications.length)await n.schedule({notifications})
 })
 pending=job.catch(()=>{})
 return job
}
export async function configure(d:Data,r:Rules){
 await setPreference('rules',JSON.stringify(r))
 await schedule(d)
}
