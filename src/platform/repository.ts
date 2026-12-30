import type {Tx} from '../model'
export interface Change{key:string;value?:string;entries?:Tx[];removed?:string[];replace?:boolean;wipe?:boolean}
export interface Repository{
 read(key:string):Promise<string|undefined>
 page(offset:number,start?:string,end?:string,kind?:string):Promise<Tx[]>
 commit(change:Change):Promise<void>
}
