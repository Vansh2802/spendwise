import {useEffect,useState,useRef} from 'react'
import {android,device,setTheme} from './device'
import {pin,preference} from '../store'
import type {Data} from '../model'
export interface Security{biometric:boolean;minutes:number;hash?:string}
export async function security():Promise<Security>{
 const [hash,config]=await Promise.all([pin(),preference('security')])
 const prefs=JSON.parse(config||'{}')
 return {hash,biometric:android&&!!prefs.biometric,minutes:prefs.minutes||5}
}
export function useDevice(d:Data,initial:Security,back:()=>boolean,shortcut:(action:string)=>void){
 const [auth,set]=useState(initial),[locked,lock]=useState(!!initial.hash||initial.biometric)
 const last=useRef(Date.now()),current=useRef({back,shortcut,locked,d})
 current.current={back,shortcut,locked,d}
 const [action,intent]=useState('')
 useEffect(()=>{setTheme(d.dark)},[d.dark])
 useEffect(()=>{if(!locked&&action&&d.setup&&!d.demo){intent('');current.current.shortcut(action)}},[locked,action,d.setup,d.demo])
 useEffect(()=>{
 const activity=()=>{last.current=Date.now()}
 const change=()=>{activity();security().then(set)}
 const check=()=>{if((auth.hash||auth.biometric)&&Date.now()-last.current>=auth.minutes*60000)lock(true)}
 const timer=setInterval(check,1000)
 window.addEventListener('security-change',change);window.addEventListener('pointerdown',activity);window.addEventListener('keydown',activity)
 window.addEventListener('focus',check)
 return ()=>{clearInterval(timer);window.removeEventListener('security-change',change);window.removeEventListener('pointerdown',activity);window.removeEventListener('keydown',activity);window.removeEventListener('focus',check)}
 },[auth])
 useEffect(()=>{
 if(!android)return
 const handles=Promise.all([device.addListener('shortcut',e=>intent(e.action)),import('@capacitor/app').then(({App})=>App.addListener('backButton',()=>{
 if(current.current.locked||!current.current.back())void App.minimizeApp()
 })),import('@capacitor/app').then(({App})=>App.addListener('resume',()=>{window.dispatchEvent(new Event('focus'))}))])
 return ()=>{void handles.then(list=>list.forEach(x=>void x.remove()))}
 },[])
 function unlock(){last.current=Date.now();lock(false)}
 return {auth,locked,unlock}
}
