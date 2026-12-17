import {syncDailyReset} from '../engine/dailyEngine'
import type {SaveGame} from '../types'
export function getLocalNoonKey(nowMs:number){
 const d=new Date(nowMs-12*3600_000)
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
export const nowMs=()=>Date.now()
export function anchored(g:SaveGame,now=nowMs()){
 return syncDailyReset(g,now,getLocalNoonKey(now))
}
