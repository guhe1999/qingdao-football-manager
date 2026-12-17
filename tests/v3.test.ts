import {describe,it,expect,vi} from 'vitest'
import {goalTemplates,grades} from '../src/data'
import {newGame,preview,settle,settleBye,advance,maxRounds,isPlayerBye} from '../src/engine/leagueScheduler'
import {simulate,duration} from '../src/engine/matchSimulator'
import * as replay from '../src/engine/goalReplay'
import {team} from '../src/engine/rating'
import {ARENA_COOLDOWN_MS,arenaEntryAt,arenaJoinedLabel,arenaOpponent,arenaPlayerTeam,arenaReward,challenge,createLadder,eligibleRanks,getArenaCooldownMs,isValidLadder,leaderboardEntries,pruneArenaCooldowns,settleArena,shuffleRivals,allowance,buyTries,rivals,firstBreak,shootout} from '../src/engine/arena'
import {accelerateScout,claimScout,dispatchScout,speedPrice,sign,buyQuota,remaining} from '../src/engine/scoutEngine'
import {syncDailyReset,buyStamina} from '../src/engine/dailyEngine'
import {getLocalNoonKey} from '../src/state/clock'
import {migrate} from '../src/state/persistence/migrations'
import {localLeaderboardGateway} from '../src/state/persistence/repository'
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
 const strip=(r:typeof before)=>r.events.map(e=>({...e,goal:undefined,highlight:undefined}))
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
 it('独立 100 名玩家名称 100% 唯一，玩家入榜排最后一位 #100，OVR 平滑递升',async()=>{
 const entries=leaderboardEntries(g)
 expect(entries).toHaveLength(100)
 expect(new Set(entries.map(e=>e.id)).size).toBe(100)
 expect(new Set(entries.map(e=>e.name)).size).toBe(100)
 expect(g.arena.rank).toBe(100)
 expect(g.arena.ladder).toEqual(createLadder(100))
 expect(g.arena.ladder[99]).toBe(0)
 expect(entries[99]).toMatchObject({id:0,rank:100,joinedOrder:100,isPlayer:true,name:g.club.name})
 expect(arenaJoinedLabel(entries[99]!.joinedOrder,entries[99]!.isPlayer)).toBe('第100位入榜 · 最新加入')
 expect(arenaJoinedLabel(entries[0]!.joinedOrder,entries[0]!.isPlayer)).toBe('第1位入榜')
 expect(arenaPlayerTeam(99).ovr).toBe(370)
 expect(arenaPlayerTeam(1).ovr).toBe(1950)
 for(let id=1;id<99;id++)expect(arenaPlayerTeam(id).ovr).toBeGreaterThanOrEqual(arenaPlayerTeam(id+1).ovr)
 for(const e of entries)expect(e.colors[0]).not.toBe(e.colors[1])
 const gw=localLeaderboardGateway(()=>g)
 const fetched=await gw.fetch(g.season)
 expect(fetched).toEqual(entries)
 })
 it('挑战池严格为 [max(1, rank-10), rank-1]，刷新不越界且换组合，#1 卫冕与 #2~#5 边界精确',()=>{
 expect(eligibleRanks(100)).toEqual([90,91,92,93,94,95,96,97,98,99])
 expect(eligibleRanks(6)).toEqual([1,2,3,4,5])
 expect(eligibleRanks(3)).toEqual([1,2])
 expect(eligibleRanks(2)).toEqual([1])
 expect(eligibleRanks(1)).toEqual([])
 expect(rivals({...g.arena,rank:1})).toEqual([2,3,4,5])
 expect(rivals({...g.arena,rank:2})).toEqual([1])
 expect(rivals({...g.arena,rank:3})).toEqual([2,1])
 expect(rivals({...g.arena,rank:4})).toEqual([3,2,1])
 expect(rivals({...g.arena,rank:5})).toEqual([4,3,2,1])
 for(let rank=6;rank<=100;rank++){
  const pool=new Set(eligibleRanks(rank))
  const list=rivals({...g.arena,rank})
  expect(list).toHaveLength(4)
  expect(new Set(list).size).toBe(4)
  expect(list.every(r=>pool.has(r))).toBe(true)
 }
 let cur=g
 for(let i=0;i<15;i++){
  const prev=rivals(cur.arena)
  cur=shuffleRivals(cur)
  const next=rivals(cur.arena)
  expect(next.every(r=>r>=90&&r<=99)).toBe(true)
  expect(next.join(',')).not.toBe(prev.join(','))
 }
 expect(challenge(g,89)).toBeNull()
 let s=g
 for(let i=0;i<4;i++)s=buyTries(s)
 expect(s).toMatchObject({gems:40,arena:{buysToday:3,triesLeft:14}})
 expect(challenge({...g,arena:{...g.arena,triesLeft:0}},rivals(g.arena)[0]!)).toBeNull()
 })
 it('战胜 #95 后玩家升 #95 且原 #95 对手真实掉到 #100，#1 卫冕切磋不降名次',()=>{
 let ready=g
 while(!rivals(ready.arena).includes(95))ready=shuffleRivals(ready)
 const strongRoster=ready.roster.map(p=>({...p,base:140,level:30,stars:5}))
 const orig95=arenaEntryAt(ready,95)
 expect(orig95.id).toBe(95)
 let wonState:SaveGame|null=null
 for(let seed=0;seed<50;seed++){
  const candidate={...ready,seed,roster:strongRoster}
  const rep=challenge(candidate,95)!
  const rew=arenaReward(candidate,rep)
  if(rew.won){
   expect(rew.swapped).toBe(true)
   wonState=settleArena(candidate,rep)
   break
  }
 }
 expect(wonState).not.toBeNull()
 expect(wonState!.arena.rank).toBe(95)
 expect(wonState!.arena.bestRank).toBe(95)
 expect(wonState!.arena.ladder[94]).toBe(0)
 expect(wonState!.arena.ladder[99]).toBe(95)
 expect(isValidLadder(wonState!.arena.ladder,95)).toBe(true)
 expect(arenaEntryAt(wonState!,95)).toMatchObject({id:0,rank:95,isPlayer:true,name:g.club.name})
 expect(arenaEntryAt(wonState!,100)).toMatchObject({id:95,rank:100,isPlayer:false,name:orig95.name,ovr:orig95.ovr})
 expect(migrate(JSON.parse(JSON.stringify(wonState)))).toEqual(wonState)
 // #1 defense: win or lose against #2 keeps rank #1 and ladder unchanged
 const champ:SaveGame={...g,arena:{...g.arena,rank:1,bestRank:1,ladder:createLadder(1)}}
 const champRep=challenge(champ,2)!
 expect(champRep).not.toBeNull()
 const afterChamp=settleArena(champ,champRep)
 expect(afterChamp.arena.rank).toBe(1)
 expect(afterChamp.arena.ladder).toEqual(champ.arena.ladder)
 })
 it('无主场加成、平局点球决胜与突然死亡可复现，结算不写联赛战报',()=>{
 let ready=g
 while(!rivals(ready.arena).includes(99))ready=shuffleRivals(ready)
 const outcomes=new Set()
 let extra=false
 for(let seed=0;seed<160;seed++){
 const s={...ready,seed},r=challenge(s,99)!
 expect(r.events).toEqual(simulate(team(s,0),arenaOpponent(s,99),seed,true))
 if(!r.penalties)continue
 expect(r.penalties).toEqual(shootout(seed))
 expect(r.penalties.score[0]).not.toBe(r.penalties.score[1])
 if(r.penalties.rounds>5)extra=true
 const reward=arenaReward(s,r),next=settleArena(s,r)
 outcomes.add(reward.won)
 expect(next.arena.rank).toBe(reward.won?99:100)
 expect(next.arena.bestRank).toBe(next.arena.rank)
 expect(next.arena.ladder[reward.won?98:99]).toBe(0)
 expect(next.arena.ladder[reward.won?99:98]).toBe(99)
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
 it('单对手 30 分钟冷却：胜负均按 entryId 写入、换位后依然拦截、到期解除并防时钟回拨',()=>{
  expect(ARENA_COOLDOWN_MS).toBe(30*60*1000)
  const t0=new Date(2027,2,10,11,50).getTime()
  // 1) 战胜 #95 换位：对手 entryId=95 掉到 #100，仍按 entryId=95 写入 30 分钟冷却
  let ready=g
  while(!rivals(ready.arena,t0).includes(95))ready=shuffleRivals(ready,t0)
  const strongRoster=ready.roster.map(p=>({...p,base:140,level:30,stars:5}))
  let wonState:SaveGame|null=null
  for(let seed=0;seed<50;seed++){
   const candidate={...ready,seed,roster:strongRoster}
   const rep=challenge(candidate,95,t0)!
   if(arenaReward(candidate,rep).won){
    // 仅挑战预览不写入冷却
    expect(candidate.arena.cooldowns).toEqual({})
    wonState=settleArena(candidate,rep,t0)
    break
   }
  }
  expect(wonState).not.toBeNull()
  expect(wonState!.clockFloorMs).toBe(t0)
  expect(wonState!.arena.rank).toBe(95)
  expect(wonState!.arena.ladder[99]).toBe(95)
  expect(wonState!.arena.cooldowns).toEqual({'95':t0+ARENA_COOLDOWN_MS})
  expect(getArenaCooldownMs(wonState!,95,t0)).toBe(ARENA_COOLDOWN_MS)
  // 防时钟回拨：nowMs < clockFloorMs 时不提前解锁
  expect(getArenaCooldownMs(wonState!,95,t0-600000)).toBe(ARENA_COOLDOWN_MS)
  expect(getArenaCooldownMs(wonState!,95,0)).toBe(ARENA_COOLDOWN_MS)
  // 即使对手 entryId=95 处于玩家前方新名次（如 #94），依然被 challenge 与 settleArena 拦截；而其他对手不受影响
  const swappedAheadLadder=[...wonState!.arena.ladder]
  const idAt94=swappedAheadLadder[93]!
  swappedAheadLadder[93]=95
  swappedAheadLadder[99]=idAt94
  const movedState:SaveGame={
   ...wonState!,
   arena:{...wonState!.arena,ladder:swappedAheadLadder,cooldowns:{'95':t0+ARENA_COOLDOWN_MS}},
  }
  expect(challenge(movedState,94,t0+1000)).toBeNull()
  const forgedRep={...challenge({...movedState,arena:{...movedState.arena,cooldowns:{}}},94,t0+1000)!}
  expect(settleArena(movedState,forgedRep,t0+1000)).toBe(movedState)
  // 2) 战败也按 entryId 写入 30 分钟冷却，且冷却中不可再次发起或结算
  let loseReady=g
  while(!rivals(loseReady.arena,t0).includes(90))loseReady=shuffleRivals(loseReady,t0)
  const weakRoster=loseReady.roster.map(p=>({...p,base:10,level:1,stars:1}))
  let lostState:SaveGame|null=null
  for(let seed=0;seed<50;seed++){
   const candidate={...loseReady,seed,roster:weakRoster}
   const rep=challenge(candidate,90,t0)!
   if(!arenaReward(candidate,rep).won){
    lostState=settleArena(candidate,rep,t0)
    break
   }
  }
  expect(lostState).not.toBeNull()
  expect(lostState!.arena.rank).toBe(100)
  expect(lostState!.arena.cooldowns).toEqual({'90':t0+ARENA_COOLDOWN_MS})
  expect(getArenaCooldownMs(lostState!,90,t0+ARENA_COOLDOWN_MS-1)).toBe(1)
  expect(challenge(lostState!,90,t0+ARENA_COOLDOWN_MS-1)).toBeNull()
  // 3) 跨中午 12:00 同步不清空未到期冷却；到期后（+30 分钟）自动解除并清理
  const anchored=syncDailyReset(lostState!,t0,getLocalNoonKey(t0))
  const noon=new Date(2027,2,10,12,0).getTime()
  const afterNoon=syncDailyReset(anchored,noon,getLocalNoonKey(noon))
  expect(afterNoon.arena.triesLeft).toBe(5)
  expect(afterNoon.arena.cooldowns).toEqual({'90':t0+ARENA_COOLDOWN_MS})
  expect(getArenaCooldownMs(afterNoon,90,noon)).toBe(t0+ARENA_COOLDOWN_MS-noon)
  // 回拨时钟早于 noon（clockFloorMs 已推进到 noon），仍按 effectiveNow=noon 锁定
  expect(getArenaCooldownMs(afterNoon,90,t0)).toBe(t0+ARENA_COOLDOWN_MS-noon)
  const expiredAt=t0+ARENA_COOLDOWN_MS
  expect(getArenaCooldownMs(afterNoon,90,expiredAt)).toBe(0)
  const cleaned=syncDailyReset(afterNoon,expiredAt,getLocalNoonKey(expiredAt))
  expect(cleaned.arena.cooldowns).toEqual({})
  expect(pruneArenaCooldowns({'90':expiredAt,'91':expiredAt+1},expiredAt)).toEqual({'91':expiredAt+1})
  let canAgain=cleaned
  while(!rivals(canAgain.arena,expiredAt).includes(90))canAgain=shuffleRivals(canAgain,expiredAt)
  expect(challenge(canAgain,90,expiredAt)).not.toBeNull()
 })
 it('rivals 优先挑选未冷却对手，不足 4 人或全部冷却时自动补齐且永不越界',()=>{
  const now=100000
  // 6 人在冷却（#90..#95），剩余 4 人未冷却（#96..#99）：必须全部展示未冷却的 4 人
  const sixCooling=Object.fromEntries([90,91,92,93,94,95].map(id=>[String(id),now+ARENA_COOLDOWN_MS]))
  expect(rivals({...g.arena,cooldowns:sixCooling},now)).toEqual([99,98,97,96])
  // 8 人在冷却（#90..#97），仅剩 #98 #99 未冷却：必须包含 98 与 99，再补齐 2 个冷却中对手，且均在 90..99 内
  const eightCooling=Object.fromEntries([90,91,92,93,94,95,96,97].map(id=>[String(id),now+ARENA_COOLDOWN_MS]))
  const mixed=rivals({...g.arena,cooldowns:eightCooling},now)
  expect(mixed).toHaveLength(4)
  expect(new Set(mixed).size).toBe(4)
  expect(mixed).toContain(98)
  expect(mixed).toContain(99)
  expect(mixed.every(r=>r>=90&&r<=99)).toBe(true)
  // 全部 10 人冷却：依然返回 4 名 90..99 对手，不空列表，且全部不可发起挑战
  const allCooling=Object.fromEntries([90,91,92,93,94,95,96,97,98,99].map(id=>[String(id),now+ARENA_COOLDOWN_MS]))
  const fullState:SaveGame={...g,clockFloorMs:now,arena:{...g.arena,cooldowns:allCooling}}
  const fallback=rivals(fullState.arena,now)
  expect(fallback).toHaveLength(4)
  expect(new Set(fallback).size).toBe(4)
  expect(fallback.every(r=>r>=90&&r<=99)).toBe(true)
  for(const rank of fallback)expect(challenge(fullState,rank,now)).toBeNull()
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
 for(const e of s.reports.flatMap(r=>r.events)){delete e.goal;delete e.highlight}
 const old={...s,version:2,award:{...s.award,change:0},milestones:[true,true,true]}
 const next=migrate(old)
 expect(next).toMatchObject({version:4,seed:old.seed,gems:370,coins:old.coins,stamina:100,award:{change:1,gems:0}})
 expect(next.results.filter(f=>f.league<3)).toEqual(old.results)
 expect(next.reports).toEqual(old.reports)
 expect(next.results).toHaveLength(296)
 expect(migrate(old)).toEqual(next)
 expect(migrate(next)).toEqual(next)
 expect(advance(next).divisions[3]).toContain(0)
 })
 it('兼容缺少 ladder 与 cooldowns 的旧 V3 存档与 v1 → v2 → v3 完整迁移',()=>{
 const legacyV3=JSON.parse(JSON.stringify({...g,arena:{...g.arena,rank:95,bestRank:92}}))
 delete legacyV3.arena.ladder
 delete legacyV3.arena.cooldowns
 const healed=migrate(legacyV3)
 expect(healed.arena.rank).toBe(95)
 expect(healed.arena.bestRank).toBe(92)
 expect(healed.arena.ladder).toEqual(createLadder(95))
 expect(healed.arena.ladder[94]).toBe(0)
 expect(healed.arena.cooldowns).toEqual({})
 expect(isValidLadder(healed.arena.ladder,95)).toBe(true)
 const v1={
  version:1,seed:g.seed,season:1,round:1,club:g.club,
  divisions:[[0,1,2,3,4,5,6,7],[8,9,10,11,12,13,14,15],[16,17,18,19,20,21,22,23]],
  results:[],reports:[],roster:g.roster,formation:g.formation,style:g.style,
  coins:g.coins,badges:g.badges,free:g.free,market:g.market,refreshes:g.refreshes,
  pity:g.pity,captain:g.captain,milestones:[false,false,false],award:null,
 }
 const fromV1=migrate(v1)
 expect(fromV1.version).toBe(4)
 expect(fromV1.arena.rank).toBe(100)
 expect(fromV1.arena.ladder).toEqual(createLadder(100))
 expect(fromV1.arena.ladder[99]).toBe(0)
 expect(fromV1.arena.cooldowns).toEqual({})
 })
 it('拒绝非法队伍、重复赛果、伪造任务、非法 ladder/cooldowns、排位和无效日期',()=>{
 const s=dispatchScout(settle(g,preview(g)),'elite',1,1000)
 const dupLadder=[...s.arena.ladder];dupLadder[0]=dupLadder[1]!
 const mismatchLadder=createLadder(95)
 for(const patch of [
 {lastNoonKey:'2026-02-30'},{stamina:151},{arena:{...s.arena,rank:0}},
 {arena:{...s.arena,ladder:s.arena.ladder.slice(0,99)}},
 {arena:{...s.arena,ladder:dupLadder}},
 {arena:{...s.arena,ladder:mismatchLadder}},
 {arena:{...s.arena,ladder:null}},
 {arena:{...s.arena,cooldowns:null}},
 {arena:{...s.arena,cooldowns:[]}},
 {arena:{...s.arena,cooldowns:{'0':1000}}},
 {arena:{...s.arena,cooldowns:{'100':1000}}},
 {arena:{...s.arena,cooldowns:{'01':1000}}},
 {arena:{...s.arena,cooldowns:{abc:1000}}},
 {arena:{...s.arena,cooldowns:{'99':-1}}},
 {arena:{...s.arena,cooldowns:{'99':1.5}}},
 {arena:{...s.arena,cooldowns:{'99':Number.NaN}}},
 {arena:{...s.arena,cooldowns:{'99':Number.POSITIVE_INFINITY}}},
 {divisions:[...s.divisions.slice(0,4),s.divisions[3]]},
 {results:[...s.results,s.results[0]]},
 {scout:{...s.scout,tasks:{...s.scout.tasks,elite:{...s.scout.tasks.elite,durationMs:1}}}}
 ])expect(()=>migrate({...s,...patch})).toThrow()
 })
})
