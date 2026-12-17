import { describe, it, expect } from 'vitest'
import 'fake-indexeddb/auto'
import { captains, districts, formations, grades, styles } from '../src/data'
import {
  advance,
  byeOf,
  fixtures,
  isPlayerBye,
  leagueOf,
  maxRounds,
  newGame,
  preview,
  settle,
  settleBye,
  table,
} from '../src/engine/leagueScheduler'
import { best, counter, effective, fit, rows, team } from '../src/engine/rating'
import { simulate, duration } from '../src/engine/matchSimulator'
import { draw,play } from './helpers'
import { claimScout, dispatchScout, prospect, refresh, refreshCost, sign, softChance } from '../src/engine/scoutEngine'
import { train, value } from '../src/engine/progression'
import { ReplayController, visible } from '../src/state/replayController'
import { migrate } from '../src/state/persistence/migrations'
import { repository } from '../src/state/persistence/indexedDbRepo'
import type { SaveGame, Pair } from '../src/types'
function start(district = '市南') {
  return newGame({ district, name: '海鸥', colors: ['#00f0fe', '#fef0af'] }, 749)
}
const g = start(),
  me = team(g, 0)
describe('阵容和比赛', () => {
  it('初始阵容与适性', () => {
    expect(g.roster).toHaveLength(16)
    expect(me.ovr).toBe(442)
    expect(fit('ATK', 'ATK')).toBe(1)
    expect(fit('ATK', 'MID')).toBe(0.85)
    expect(fit('ATK', 'DEF')).toBe(0.55)
    expect(fit('DEF', 'GK')).toBe(0.55)
    expect(team(g, 23)).toMatchObject({ name: '青岛半岛', ovr: 1150, stadium: '白沙湾足球基地' })
  })
  it.each(formations)('最优上阵 %s 无可增益的单次交换', (f) => {
    const roster = best(g.roster, f),
      s = rows(f).flat()
    expect(new Set(roster).size).toBe(16)
    const score = (i: number, j: number) => (s[j] ? effective(roster[i]!, s[j]!) : 0)
    for (let i = 0; i < 11; i++)
      for (let j = 0; j < 16; j++)
        expect(score(i, i) + score(j, j)).toBeGreaterThanOrEqual(score(i, j) + score(j, i))
  })
  it('同一 seed 字节级复现及快照边界', () => {
    const events = preview(g).events
    expect(JSON.stringify(events)).toBe(JSON.stringify(preview(g).events))
    expect(events.length).toBeGreaterThanOrEqual(19)
    expect(events.length).toBeLessThanOrEqual(24)
    expect(events[0]!.virtualTimeMs).toBe(0)
    expect(events.at(-1)!.virtualTimeMs).toBe(58000)
    for (const k of ['start', 'half', 'end', 'yellow', 'corner', 'save', 'skill'])
      expect(events.some((e) => e.kind === k)).toBe(true)
    events.forEach((e, i) => {
      const prefix = events.slice(0, i + 1)
      expect(e.virtualTimeMs).toBeGreaterThan(events[i - 1]?.virtualTimeMs ?? -1)
      expect(e.stats.possession[0] + e.stats.possession[1]).toBe(100)
      for (const side of [0, 1] as const) {
        expect(e.stats.goals[side]).toBe(
          prefix.filter((p) => p.kind === 'goal' && p.side === side).length,
        )
        expect(e.stats.shots[side]).toBeGreaterThanOrEqual(e.stats.target[side])
      }
    })
  })
  it('均势局进球期望和三档克制胜率', () => {
    const count = 2400,
      wins = [0, 0, 0]
    let goals = 0
    const before = performance.now()
    for (let i = 0; i < count; i++)
      for (const [k, s] of ['防守反击', '传控渗透', '边路快攻'].entries()) {
        const [a, b] = simulate({ ...me, style: s as typeof me.style }, me, i).at(-1)!.stats.goals
        if (a > b) wins[k] = wins[k]! + 1
        if (k === 1) goals += a + b
      }
    const ms = (performance.now() - before) / (count * 3)
    console.info({ wins, goals: goals / count, ms })
    expect(ms).toBeLessThan(2)
    expect(wins[0]!).toBeLessThan(wins[1]!)
    expect(wins[1]!).toBeLessThan(wins[2]!)
    expect(Math.abs(goals / count - 2.42)).toBeLessThan(0.1)
    styles.forEach((s, i) => {
      expect(counter(s, styles[(i + 1) % 3]!)).toBe(1.12)
      expect(counter(s, styles[(i + 2) % 3]!)).toBe(0.94)
    })
  })
  it('暂停与 500 次变速锚点不漂移，跳过无漏播', () => {
    const clock = new ReplayController(0),
      events = preview(g).events
    let t = 0
    for (let i = 0; i < 500; i++) {
      const s = ([0, 6, 3, 1] as const)[i % 4]!
      clock.change(i * 10, s)
      t += 10 * s
      expect(clock.time(i * 10 + 10)).toBe(t)
      expect(visible(events, t).every((e) => e.virtualTimeMs <= t)).toBe(true)
    }
    clock.skip()
    expect(visible(events, clock.time(6000))).toEqual(events)
    for (const s of [1, 3, 6] as const) {
      const c = new ReplayController(1)
      c.change(1, s)
      expect(c.time(1 + Math.ceil(duration / s))).toBe(duration)
      expect(c.time(1 + Math.ceil(duration / s) - 1)).toBeLessThan(duration)
    }
  })
})
describe('球探、市场和成长', () => {
  it('十区市首次精英单抽及五连锁定队长', () => {
    for (const [i, d] of districts.entries())
      for (const n of [1, 5] as const) {
        const a = draw({ ...start(d), coins: 10800 }, 'elite', n)!
        expect(a.rewards[0]!.player).toMatchObject({ name: captains[i], role: 'ATK', grade: 'SR' })
        expect(a.game.coins).toBe(n === 1 ? 8400 : 0)
      }
  })
  it('普通和市场姓名库不包含专属队长', () => {
    const names = Array.from({ length: 600 }, (_, i) => prospect(i, 1, 'GK').name)
    expect(new Set(names).size).toBe(600)
    expect(names.some((n) => captains.includes(n))).toBe(false)
  })
  it('社区先用免费次数，不更改保底，买不起无法抽取', () => {
    const result = draw({ ...g, free: 1, coins: 0 }, 'community', 1)!
    expect(result.game.free).toBe(0)
    expect(result.game.pity).toEqual(g.pity)
    expect(draw(result.game, 'community', 1)).toBeNull()
    expect(draw(g, 'community', 1)!.game.coins).toBe(2400)
  })
  it('10 紫、30 橙、传奇解锁与 20 软 35 硬', () => {
    const rich = { ...g, coins: 50000, captain: true, pity: { elite: 9, orange: 28, legend: 34 } }
    const first = draw(rich, 'elite', 1)!
    expect(grades.indexOf(first.rewards[0]!.player.grade)).toBeGreaterThanOrEqual(2)
    expect(
      draw({ ...rich, pity: { ...rich.pity, orange: 29 } }, 'elite', 1)!.rewards[0]!.player.grade,
    ).toBe('SSR')
    expect(draw(rich, 'legend', 1)).toBeNull()
    const pulls = draw({ ...rich, milestones: [true, false, false] }, 'legend', 5)!
    expect(pulls.game.coins).toBe(14000)
    expect(pulls.rewards[0]!.player.grade).toBe('UR')
    expect(softChance(18)).toBe(3)
    expect(softChance(19)).toBe(7)
  })
  it.each(['elite', 'legend', 'community'] as const)('%s 重复球员转徽章', (pool) => {
    const rich = { ...g, coins: 50000, captain: true, milestones: [true, false, false, false, false] }
    const dispatched = dispatchScout(rich, pool, 1, rich.clockFloorMs)
    const p = dispatched.scout.tasks[pool]!.players[0]!
    const withExisting = { ...dispatched, roster: dispatched.roster.concat(p) }
    const result = claimScout(withExisting, pool, dispatched.scout.tasks[pool]!.completesAtMs)!
    expect(result.game.roster).toHaveLength(17)
    expect(result.game.badges).toBe([1, 2, 6, 18, 50][grades.indexOf(p.grade)])
  })
  it('市场递增、换轮还原、签约不可重复', () => {
    let a = { ...g, coins: 100000 }
    for (const fee of [300, 600, 900, 1200, 1500, 1500]) {
      expect(refreshCost(a)).toBe(fee)
      a = refresh(a)
    }
    const p = a.market[0]!,
      signed = sign(a, p)
    expect(signed.market).toHaveLength(5)
    expect(sign(signed, p)).toBe(signed)
    expect(refreshCost(settle(a, preview(a)))).toBe(300)
  })
  it('等级星级封顶，首发保护、解雇精确 80% 且升星不退', () => {
    let a = { ...g, coins: 100000, badges: 1000 }
    for (let i = 0; i < 32; i++) {
      a = train(a, 11, 'level')
      a = train(a, 11, 'star')
    }
    const p = a.roster[11]!
    expect([p.level, p.stars]).toEqual([30, 5])
    expect(train(a, 1, 'release')).toBe(a)
    expect(train(a, 11, 'release').coins - a.coins).toBe(value(p) + p.spent * 0.8)
  })
})
function season(initial: SaveGame, win: boolean) {
  let s = initial
  const total = maxRounds(s)
  for (let i = 0; i < total; i++) {
    if (isPlayerBye(s)) {
      s = settleBye(s)
      continue
    }
    const r = preview(s)
    const goals: Pair = (r.home === 0) === win ? [5, 0] : [0, 5]
    r.events.at(-1)!.stats.goals = goals
    s = settle({...s,stamina:100}, r)
  }
  return s
}
describe('联赛与存档', () => {
  it('双循环、每轮赛程与结算幂等', () => {
    const games8 = Array.from({ length: 14 }, (_, i) => fixtures(g.divisions[1]!, i + 1))
    games8.forEach((round) => expect(new Set(round.flatMap((f) => [f.home, f.away])).size).toBe(8))
    expect(new Set(games8.flat().map((f) => f.home + '-' + f.away)).size).toBe(56)
    const games9 = Array.from({ length: 18 }, (_, i) => fixtures(g.divisions[0]!, i + 1))
    games9.forEach((round, idx) => {
      const bye = byeOf(g.divisions[0]!, idx + 1)!
      expect(new Set([...round.flatMap((f) => [f.home, f.away]), bye]).size).toBe(9)
    })
    expect(new Set(games9.flat().map((f) => f.home + '-' + f.away)).size).toBe(72)
    const r = preview(g),
      next = settle(g, r)
    expect(next.results).toHaveLength(20)
    expect(settle(next, r)).toBe(next)
  })
  it('全败保底收入与升级、降级、一次性奖金', () => {
    const lost = season(g, false)
    // 基础保底 11400 + 同区市德比(+15%)与啤酒节夜赛(+20%, 不叠加)票房加成 540 = 11940
    expect(lost.coins - g.coins).toBe(11940)
    expect(lost.free).toBe(18)
    const won = season(g, true)
    expect(won.award?.milestone).toBe(6000)
    const b = advance(won)
    expect(leagueOf(b)).toBe(1)
    expect(leagueOf(advance(season(b, false)))).toBe(0)
    const next = season(b, true)
    expect(next.award?.milestone).toBe(18000)
    const top = season(advance(next), true)
    expect(leagueOf(top)).toBe(2)
    expect(top.award?.milestone).toBe(36000)
 const pro=season(advance(top),true)
 expect(pro.award).toMatchObject({milestone:75000,gems:220,bonus:87000})
 const master=season(advance(pro),true)
 expect(master.award).toMatchObject({milestone:150000,gems:400,bonus:219000,change:0})
 expect(season(advance(master),true).award).toMatchObject({milestone:0,gems:100,bonus:219000})
  })
  it('十季循环、滚动 50 份战报、无负债或非有限值', () => {
    let s = start()
    let totalPlayed = 0
    for (let seasonIdx = 0; seasonIdx < 10; seasonIdx++) {
      const rounds = maxRounds(s)
      for (let r = 1; r <= rounds; r++) {
        if (isPlayerBye(s)) {
          s = settleBye(s)
        } else {
          s = play(s, preview(s))
          totalPlayed++
        }
        s = draw(s, 'community', 1)!.game
        if (s.coins >= 2400) s = draw(s, 'elite', 1)!.game
        s = train({ ...s, roster: best(s.roster, s.formation) }, 0, 'level')
        expect(s.coins).toBeGreaterThanOrEqual(0)
        expect(team(s, 0).ovr).toBeGreaterThan(0)
      }
      expect(s.results).toHaveLength(296)
      expect(s.reports).toHaveLength(Math.min(totalPlayed, 50))
      const updated = advance(migrate(JSON.parse(JSON.stringify(s))))
      expect(updated.divisions.map((d) => d.length)).toEqual([9, 8, 8, 8, 8])
      for (const l of [0, 1, 2,3,4]) {
        const ids = table(s, l)
        expect(updated.divisions[l]!.filter((id) => s.divisions[l]!.includes(id))).toHaveLength(
          l === 0 ? 7 : l < 4 ? 4 : 6,
        )
        if (l < 4)
          expect(updated.divisions[l + 1]).toEqual(
            expect.arrayContaining(ids.slice(0, 2).map((t) => t.id)),
          )
      }
      expect(updated.season).toBe(seasonIdx + 2)
      s = updated
    }
  })
  it('JSON 往返和损坏、未来版本拒绝', () => {
    const s = settle(g, preview(g))
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s)
    for (const patch of [
      { version: 5 },
      { version: 0 },
      { coins: -5 },
      { roster: [prospect(0, 0, 'ATK')] },
      { divisions: [] },
      { results: [] },
      { reports: [] },
    ])
      expect(() => migrate({ ...s, ...patch })).toThrow()
  })
  it('破损的历史赛季、队长及比赛时钟拒绝导入', () => {
    const s = settle(g, preview(g))
    const broken = structuredClone(s)
    broken.reports[0]!.events[2]!.virtualTimeMs = 0
    expect(() => migrate(broken)).toThrow()
    expect(() => migrate({ ...s, season: 2 })).toThrow()
    expect(() => migrate({ ...s, pity: { elite: 0, orange: 4, legend: 0 } })).toThrow()
  })
  it('IndexedDB 旧写冲突与重置墓碑', async () => {
    const a = repository(),
      b = repository()
    await a.load()
    await b.load()
    await a.save(g)
    await expect(b.save(g)).rejects.toThrow()
    expect(await b.load()).toEqual(g)
    await a.save(null)
    await expect(b.save(g)).rejects.toThrow()
    expect(await b.load()).toBeNull()
  })
})
