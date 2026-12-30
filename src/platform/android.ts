import {registerPlugin} from '@capacitor/core'
import type {Repository,Change} from './repository'
import type {Tx} from '../model'
const sql=registerPlugin<{read(opts:{key:string}):Promise<{value?:string}>;commit(change:Change):Promise<void>;page(opts:{offset:number;start?:string;end?:string;kind?:string}):Promise<{items:Tx[]}>}>('PrivateLedger')
export const repository:Repository={
 read:async key=>(await sql.read({key})).value,
 commit:change=>sql.commit(change),
 page:async(offset,start,end,kind)=>(await sql.page({offset,start,end,kind})).items
}
