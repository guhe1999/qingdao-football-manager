import type {Pool,SaveGame} from '../src/types'
import {claimScout,dispatchScout} from '../src/engine/scoutEngine'
import {syncDailyReset} from '../src/engine/dailyEngine'
import {settle} from '../src/engine/leagueScheduler'
export function draw(g:SaveGame,pool:Pool,n:1|5){
 const next=dispatchScout(g,pool,n,g.clockFloorMs)
 return next===g?null:claimScout(next,pool,next.scout.tasks[pool]!.completesAtMs)
}
export function play(g:SaveGame,report:Parameters<typeof settle>[1]){
 const key=String(g.season*20+g.round)
 const next=syncDailyReset(g,g.clockFloorMs,'2026-'+String(Math.floor(Number(key)/28)+1).padStart(2,'0')+'-'+String(Number(key)%28+1).padStart(2,'0'))
 return settle(next,report)
}
