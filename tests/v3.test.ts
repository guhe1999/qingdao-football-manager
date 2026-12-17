import {describe,it,expect,vi} from 'vitest'
import {goalTemplates,grades} from '../src/data'
import {newGame,preview,settle,settleBye,advance,maxRounds,isPlayerBye} from '../src/engine/leagueScheduler'
import {simulate,duration} from '../src/engine/matchSimulator'
import * as replay from '../src/engine/goalReplay'
import {team} from '../src/engine/rating'
import {arenaOpponent,arenaReward,challenge,settleArena,shuffleRivals,allowance,buyTries,rivals,firstBreak,shootout} from '../src/engine/arena'
import {accelerateScout,claimScout,dispatchScout,speedPrice,sign,buyQuota,remaining} from '../src/engine/scoutEngine'
import {syncDailyReset,buyStamina} from '../src/engine/dailyEngine'
import {getLocalNoonKey} from '../src/state/clock'
import {migrate} from '../src/state/persistence/migrations'
import type {SaveGame} from '../src/types'
const g=newGame({name:'海鸥',district:'市南',colors:['#ff0000','#ffffff']},0)
const rich={...g,coins:500000,milestones:[true,false,false,false,false]}
describe('虚拟回放',()=>{
 it('六套模板均命中，进球者与助攻来自同队，历史事件可补齐',()=>{
 const seen=new Set()
 for(let seed=0;seed<100;seed++){
 const r=preview({...g,seed})
 for(const e of r.events.filter(e=>e.kind==='goal')){
 const t=team(g,e.side?r.away:r.home)
 const clip=replay.resolveGoalClip(e,t)
 expect(e.text).toContain(clip.scorer.name)
 expect(clip.scorer.number).not.toBe(clip.assist.number)
 expect(t.lineup.map(p=>p.name)).toContain(clip.assist.name)
 const old={...e,goal:undefined}
 expect(replay.resolveGoalClip(old,t)).toEqual(replay.resolveGoalClip(old,t))
 expect(replay.resolveGoalClip(old,t).scorer.name).toBe(clip.scorer.name)
 seen.add(clip.template)
 expect(replay.replayFrame(clip,0).ball).toEqual(replay.templates[clip.template].from)
 expect(replay.replayFrame(clip,1216).ball).toEqual(replay.templates[clip.template].shot)
 expect(replay.replayFrame(clip,2304).ball).toEqual(replay.templates[clip.template].end)
 expect(replay.replayFrame(clip,4000).progress).toBe(1)
 }}
 expect(seen).toEqual(new Set(goalTemplates))
 expect(duration).toBe(58000)
 })
 it('改变回放随机数消耗量不影响主时钟、比分或解说',()=>{
 const before=preview(g)
 const make=replay.createGoalClip
 const spy=vi.spyOn(replay,'createGoalClip').mockImplementation((t,i,rng)=>{for(let n=0;n<50;n++)rng();return make(t,i,rng)})
 const after=preview(g)
 spy.mockRestore()
 expect(before.events.filter(e=>e.goal)).toHaveLength(2)
 const strip=(r:typeof before)=>r.events.map(e=>({...e,goal:undefined}))
 expect(strip(before)).toEqual(strip(after))
 })
})
describe('本地正午与精力',()=>{
 it('跨年锚定、正午重置、溢出保留、回拨与多日幂等',()=>{
 const a=new Date(2027,0,1,12).getTime()
 expect(getLocalNoonKey(a-1)).toBe('2026-12-31')
 expect(getLocalNoonKey(a)).toBe('2027-01-01')
 const prior=syncDailyReset({...g,stamina:140,staminaBuysToday:2,arena:{...g.arena,triesLeft:0,buysToday:3},scout:{...g.scout,quotaLeft:{community:0,elite:1,legend:2},buysToday:{community:2,elite:4,legend:5}}},a-1,getLocalNoonKey(a-1))
 expect(prior.gems).toBe(100)
 expect(prior.arena.triesLeft).toBe(0)
 const next=syncDailyReset(prior,a,getLocalNoonKey(a))
 expect(next).toMatchObject({stamina:140,staminaBuysToday:0,arena:g.arena,scout:g.scout,gems:125,coins:4000,dailyNotice:{coins:1000,gems:25}})
 expect(syncDailyReset(next,a-1,getLocalNoonKey(a-1))).toBe(next)
 expect(syncDailyReset(next,a,getLocalNoonKey(a))).toBe(next)
 expect(syncDailyReset({...next,stamina:0},a+5*86400000,'2027-01-06')).toMatchObject({stamina:100,gems:150})
 })
 it('预览零消耗，结算幂等，精力不足、轮空与每日两档价格',()=>{
 const r=preview(g),next=settle(g,r)
 expect(g.stamina).toBe(100)
 expect(next.stamina).toBe(90)
 expect(settle(next,r)).toBe(next)
 const low={...g,stamina:9}
 expect(settle(low,r)).toBe(low)
 expect(settleBye({...low,round:6}).stamina).toBe(9)
 expect(buyStamina(g)).toBe(g)
 expect(buyStamina(next)).toMatchObject({stamina:140,gems:80})
 expect(buyStamina(buyStamina(low))).toMatchObject({stamina:109,gems:50})
 })
})
describe('百强榜',()=>{
 it('全部席位可生成四名不同对手，换批、费用与上下界',()=>{
 for(let rank=1;rank<=100;rank++){
 const list=rivals({...g.arena,rank})
 expect(new Set(list).size).toBe(4)
 expect(list.every(i=>i>=1&&i<=100&&i!==rank)).toBe(true)
 }
 expect(arenaOpponent(99,0).ovr).toBe(370)
 expect(arenaOpponent(1,0).ovr).toBe(1950)
 expect(shuffleRivals(g).arena.rivalSeed).not.toBe(g.arena.rivalSeed)
 let s=g
 for(let i=0;i<4;i++)s=buyTries(s)
 expect(s).toMatchObject({gems:40,arena:{buysToday:3,triesLeft:14}})
 expect(challenge({...g,arena:{...g.arena,triesLeft:0}},99)).toBeNull()
 })
 it('无主场加成、平局点球决胜与突然死亡可复现，结算不写联赛战报',()=>{
 const outcomes=new Set()
 let extra=false
 for(let seed=0;seed<160;seed++){
 const s={...g,seed},r=challenge(s,99)!
 expect(r.events).toEqual(simulate(team(s,0),arenaOpponent(99,seed),seed,true))
 if(!r.penalties)continue
 expect(r.penalties).toEqual(shootout(seed))
 expect(r.penalties.score[0]).not.toBe(r.penalties.score[1])
 if(r.penalties.rounds>5)extra=true
 const reward=arenaReward(s,r),next=settleArena(s,r)
 outcomes.add(reward.won)
 expect(next.arena.rank).toBe(reward.won?99:100)
 expect(next.arena.bestRank).toBe(next.arena.rank)
 expect(next.gems).toBe(reward.won?107:100)
 expect(next.coins).toBe(reward.won?3750:3300)
 expect(next.arena.triesLeft).toBe(4)
 expect(next.stamina).toBe(100)
 expect(next.reports).toBe(g.reports)
 expect(settleArena(next,r)).toBe(next)
 }
 expect(extra).toBe(true)
 expect(outcomes.size).toBe(2)
 })
 it('首破逐名只发一次，登顶共 408 钻，津贴各档边界',()=>{
 expect(firstBreak(100,1)).toEqual({coins:38350,gems:408})
 expect(firstBreak(51,50)).toEqual({coins:400,gems:4})
 expect(firstBreak(11,10)).toEqual({coins:1500,gems:15})
 expect(firstBreak(9,10)).toEqual({coins:0,gems:0})
 expect([100,76,75,51,50,26,25,11,10,4,3,2,1].map(i=>allowance(i).gems)).toEqual([25,25,35,35,50,50,70,70,90,90,110,130,150])
 expect(allowance(1).coins).toBe(12000)
 })
})
describe('球探任务槽',()=>{
 it('独立并行、派出时预扣、新手零费、离线揭晓且不可重复',()=>{
 const a=dispatchScout({...rich,free:1},'community',1,1000)
 const b=dispatchScout(a,'elite',1,900)
 const c=dispatchScout(b,'legend',5,1000)
 expect(c.seed).not.toBe(g.seed)
 expect(c.roster).toBe(g.roster)
 expect(c).toMatchObject({coins:461600,free:0,captain:true,scout:{quotaLeft:{community:9,elite:9,legend:5}}})
 expect(c.scout.tasks.elite?.completesAtMs).toBe(11000)
 expect(remaining(c,'elite',0)).toBe(10000)
 expect(speedPrice(c,'elite',2000)).toBe(0)
 expect(speedPrice(c,'legend',1000)).toBe(40)
 expect(speedPrice(c,'community',16000)).toBe(2)
 expect(dispatchScout(c,'elite',5,2000)).toBe(c)
 expect(claimScout(c,'legend',300999)).toBeNull()
 const d=accelerateScout(c,'elite',2000)
 expect(d.gems).toBe(100)
 expect(claimScout(d,'elite',2000)!.rewards[0]!.player.name).toBe('林海峰')
 const loaded=migrate(JSON.parse(JSON.stringify(c)))
 const claimed=claimScout(loaded,'legend',301000)!
 expect(claimed.rewards).toHaveLength(5)
 expect(claimScout(claimed.game,'legend',401000)).toBeNull()
 })
 it('等待时转会签入同名，揭晓改发徽章与保底计数不变',()=>{
 const a=dispatchScout(rich,'community',1,200)
 const p=a.scout.tasks.community!.players[0]!
 const signed=sign({...a,market:[p]},p)
 const after=claimScout(signed,'community',45200)!.game
 expect(after.roster).toHaveLength(17)
 expect(after.badges).toBe([1,2,6,18,50][grades.indexOf(p.grade)])
 expect(after.pity).toEqual(a.pity)
 })
 it.each([['elite',25,18],['legend',40,40]] as const)('%s 五连额度、加速付费和恢复', (pool,fee,accel)=>{
 let a={...rich,captain:true}
 for(let i=0;i<2;i++){
 a=dispatchScout(a,pool,5,0)
 expect(speedPrice(a,pool,0)).toBe(accel)
 a=claimScout(accelerateScout(a,pool,0),pool,0)!.game
 }
 expect(dispatchScout(a,pool,1,0)).toBe(a)
 const b=buyQuota({...a,gems:100},pool)
 expect(b.gems).toBe(100-fee)
 expect(b.scout.quotaLeft[pool]).toBe(5)
 expect(migrate(b)).toEqual(b)
 })
})
describe('v2 → v3',()=>{
 it('甲级收官修正，保留旧结果、战报、种子和资源，补齐 112 场',()=>{
 const ids=g.divisions.slice(0,3).map(d=>d.map(id=>id===0?16:id===16?0:id))
 let s:SaveGame={...g,divisions:ids}
 while(s.round<=maxRounds(s)){
 if(isPlayerBye(s)){s=settleBye(s);continue}
 const r=preview(s)
 const stat=r.events.at(-1)!.stats
 stat.goals=r.home?[0,3]:[3,0]
 stat.target=stat.shots=[5,5]
 s=settle({...s,stamina:100},r)
 }
 for(const e of s.reports.flatMap(r=>r.events))delete e.goal
 const old={...s,version:2,award:{...s.award,change:0},milestones:[true,true,true]}
 const next=migrate(old)
 expect(next).toMatchObject({version:3,seed:old.seed,gems:370,coins:old.coins,stamina:100,award:{change:1,gems:0}})
 expect(next.results.filter(f=>f.league<3)).toEqual(old.results)
 expect(next.reports).toEqual(old.reports)
 expect(next.results).toHaveLength(296)
 expect(migrate(old)).toEqual(next)
 expect(migrate(next)).toEqual(next)
 expect(advance(next).divisions[3]).toContain(0)
 })
 it('拒绝非法队伍、重复赛果、伪造任务、排位和无效日期',()=>{
 const s=dispatchScout(settle(g,preview(g)),'elite',1,1000)
 for(const patch of [
 {lastNoonKey:'2026-02-30'},{stamina:151},{arena:{...s.arena,rank:0}},
 {divisions:[...s.divisions.slice(0,4),s.divisions[3]]},
 {results:[...s.results,s.results[0]]},
 {scout:{...s.scout,tasks:{...s.scout.tasks,elite:{...s.scout.tasks.elite,durationMs:1}}}}
 ])expect(()=>migrate({...s,...patch})).toThrow()
 })
})
