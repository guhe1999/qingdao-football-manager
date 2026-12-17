import type {SaveGame} from '../types'
import {allowance,createLadder,pruneArenaCooldowns} from './arena'

const counts=(n:number)=>({community:n,elite:n,legend:n})
const scoutQuota=()=>({quotaLeft:counts(10),buysToday:counts(0)})
export function initialDaily(gems=100){
 return {gems,stamina:100,staminaBuysToday:0,lastNoonKey:'',clockFloorMs:0,dailyNotice:null,
 arena:{rank:100,bestRank:100,triesLeft:5,buysToday:0,rivalSeed:0,ladder:createLadder(100),cooldowns:{}},
 scout:{...scoutQuota(),tasks:{community:null,elite:null,legend:null}}}
}
export function syncDailyReset(g:SaveGame,nowMs:number,noonKey:string):SaveGame{
 const clockFloorMs=Math.max(g.clockFloorMs,nowMs)
 const cooldowns=pruneArenaCooldowns(g.arena.cooldowns,clockFloorMs)
 const arena=cooldowns===g.arena.cooldowns?g.arena:{...g.arena,cooldowns}
 if(noonKey<=g.lastNoonKey) return clockFloorMs===g.clockFloorMs&&arena===g.arena?g:{...g,clockFloorMs,arena}
 const anchored={...g,lastNoonKey:noonKey,clockFloorMs,arena}
 if(!g.lastNoonKey)return anchored
 const dailyNotice=allowance(g.arena.rank)
 return {...anchored,stamina:Math.max(g.stamina,100),staminaBuysToday:0,
 arena:{...arena,triesLeft:5,buysToday:0},scout:{...g.scout,...scoutQuota()},
 gems:g.gems+dailyNotice.gems,coins:g.coins+dailyNotice.coins,dailyNotice}
}
export const staminaPrice=(g:SaveGame)=>g.staminaBuysToday?30:20
export function buyStamina(g:SaveGame):SaveGame {
 const fee=staminaPrice(g)
 if(g.stamina>=100||g.gems<fee)return g
 return {...g,gems:g.gems-fee,stamina:Math.min(150,g.stamina+50),staminaBuysToday:g.staminaBuysToday+1}
}
