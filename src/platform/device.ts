import {Capacitor,registerPlugin,type PluginListenerHandle} from '@capacitor/core'
export const android=Capacitor.getPlatform()==='android'
type Document={name:string,text:string}
export const device=registerPlugin<{
 authenticate():Promise<void>
 theme(opts:{dark:boolean}):Promise<void>
 saveDocument(opts:Document):Promise<{size:number}>
 share(opts:Document):Promise<void>
 pick():Promise<{text:string}>
 clearExports():Promise<void>
 addListener(name:'shortcut',cb:(event:{action:string})=>void):Promise<PluginListenerHandle>
}>('SpendDevice')
export function setTheme(dark:boolean){
 if(android)void device.theme({dark})
}
export function feedback(){
 if(android)void import('@capacitor/haptics').then(({Haptics,ImpactStyle})=>Haptics.impact({style:ImpactStyle.Light})).catch(()=>{})
}
