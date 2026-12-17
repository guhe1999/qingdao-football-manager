import type {Pair, Report, Reward, SaveGame} from '../types'
import {nativeTeam,team} from './rating'
import {mulberry32,nextSeed} from './rng'
import {simulate} from './matchSimulator'

export function arenaOpponent(rank:number, seed:number){
  const rng=mulberry32(seed ^ Math.imul(rank,0x45d9f3b))
  return nativeTeam(1+Math.floor(rng()*40),Math.round(370+(99-rank)*1580/98))
}
export function rivals({rank,rivalSeed}: SaveGame['arena']){
  const rng=mulberry32(rivalSeed)
  const ranks=Array.from({length:Math.min(12,rank-1)},(_,i)=>rank-1-i)
  while(ranks.length<4) ranks.push(rank+1+ranks.length-(rank-1))
  return Array.from({length:4},()=>ranks.splice(Math.floor(rng()*ranks.length),1)[0]!).sort((a,b)=>b-a)
}
export function shuffleRivals(g:SaveGame):SaveGame{
 return {...g,arena:{...g.arena,rivalSeed:nextSeed(g.arena.rivalSeed)}}
}
export function buyTries(g:SaveGame):SaveGame {
 const a=g.arena
 if(g.gems<20||a.buysToday>=3) return g
 return {...g,gems:g.gems-20,arena:{...a,buysToday:a.buysToday+1,triesLeft:a.triesLeft+3}}
}
export function firstBreak(bestRank:number, rank:number):Reward{
 let coins=0,gems=0
 for(let i=bestRank-1;i>=rank;i--){
  coins+=i>50?150:i>10?400:1500
  gems+=i>50?2:i>10?4:15
 }
 return {coins,gems}
}
export const allowances = [
 [76,1000,25],[51,2000,35],[26,3500,50],[11,5500,70],[4,8000,90],[3,12000,110],[2,12000,130],[1,12000,150]
] as const
export function allowance(rank:number):Reward{
 const [,coins,gems]=allowances.find(([min])=>rank>=min)!
 return {coins,gems}
}
export function shootout(seed:number){
 const rng=mulberry32(seed ^ 0x50454e53)
 const score:Pair=[0,0]
 let rounds=0
 do{
  score[0]+=Number(rng()<0.75)
  score[1]+=Number(rng()<0.75)
  rounds++
 }while(rounds<5 || score[0]===score[1])
 return {rounds,score}
}
export interface ArenaReport extends Report {
 targetRank:number
 seed:number
 penalties:ReturnType<typeof shootout>|null
}
export function challenge(g:SaveGame,targetRank:number):ArenaReport|null{
 if(!g.arena.triesLeft || !rivals(g.arena).includes(targetRank)) return null
 const us=team(g,0), them=arenaOpponent(targetRank,g.seed)
 const events=simulate(us,them,g.seed,true)
 const [a,b]=events.at(-1)!.stats.goals
 return {home:0,away:them.id,league:-1,season:g.season,round:g.round,styles:[us.style,them.style],events,seed:g.seed,targetRank,penalties:a===b?shootout(g.seed):null}
}
export function arenaReward(g:SaveGame,r:ArenaReport){
 const [a,b]=r.penalties?.score ?? r.events.at(-1)!.stats.goals
 const won=a>b
 const rank=won? Math.min(g.arena.rank,r.targetRank):g.arena.rank
 const bonus=firstBreak(g.arena.bestRank,rank)
 return {won,rank,bonus,coins:(won?600+Math.round((99-r.targetRank)*2400/98):300)+bonus.coins,gems:(won?5:0)+bonus.gems}
}
export function settleArena(g:SaveGame,r:ArenaReport):SaveGame{
 if(g.seed!==r.seed||!g.arena.triesLeft||!rivals(g.arena).includes(r.targetRank))return g
 const {rank,coins,gems}=arenaReward(g,r)
 return {...g,seed:nextSeed(g.seed),coins:g.coins+coins,gems:g.gems+gems,
 arena:{...g.arena,rank,bestRank:Math.min(g.arena.bestRank,rank),triesLeft:g.arena.triesLeft-1,rivalSeed:nextSeed(g.arena.rivalSeed)}}
}
