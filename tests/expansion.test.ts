import { describe, it, expect, beforeEach } from 'vitest'
import 'fake-indexeddb/auto'
import { del, set } from 'idb-keyval'
import { clubs } from '../src/data'
import {
  advance,
  byeOf,
  fixtures,
  isPlayerBye,
  leagueOf,
  maxRounds,
  newGame,
  preview,
  roundsOf,
  settle,
  settleBye,
  table,
} from '../src/engine/leagueScheduler'
import { best, team } from '../src/engine/rating'
import { draw,play } from './helpers'
import { refresh, refreshCost } from '../src/engine/scoutEngine'
import { train } from '../src/engine/progression'
import { migrate } from '../src/state/persistence/migrations'
import { repository } from '../src/state/persistence/indexedDbRepo'
import type { Pair, SaveGame, SaveGameV1 } from '../src/types'

function start(name = '市南新军FC', district = '市南', seed = 2026) {
  return newGame({ district, name, colors: ['#1962b9', '#efb345'] }, seed)
}

function buildV1Save(roundsPlayed: number): SaveGameV1 {
  const base = start('市南天泰FC', '市南', 749)
  let s: SaveGame = {
    ...base,milestones:[false,false,false],
    divisions: [
      [0, 1, 2, 3, 4, 5, 6, 7],
      [8, 9, 10, 11, 12, 13, 14, 15],
      [16, 17, 18, 19, 20, 21, 22, 23],
    ],
  }
  for (let i = 0; i < roundsPlayed; i++) {
    s = play(s, preview(s))
  }
  return { ...s, version: 1 }
}

function finishSeason(initial: SaveGame, force?: 'win' | 'loss'): SaveGame {
  let s = initial
  while (s.round <= maxRounds(s)) {
    if (isPlayerBye(s)) {
      s = settleBye(s)
    } else {
      const r = preview(s)
      if (force) {
        const win = force === 'win'
        const goals: Pair = (r.home === 0) === win ? [4, 0] : [0, 4]
        const last = r.events.at(-1)!.stats
        last.goals = goals
        last.target = [Math.max(last.target[0], goals[0]), Math.max(last.target[1], goals[1])]
        last.shots = [Math.max(last.shots[0], last.target[0]), Math.max(last.shots[1], last.target[1])]
      }
      s = play(s, r)
    }
  }
  return s
}

describe('扩军 41 队与 9/8/8/8/8 赛程不变量', () => {
  it('原生 24 队槽位保留，id=24 市南栈桥海风入丙级，全量防撞名与市南双回合德比', () => {
    const g = start()
    expect(g.version).toBe(4)
    expect(clubs).toHaveLength(40)
    expect(clubs[23]).toEqual([0, '市南栈桥海风', 488])
    expect(team(g, 1).name).toBe('市北海泊河')
    expect(team(g, 23).name).toBe('青岛半岛')
    expect(team(g, 24)).toMatchObject({
      id: 24,
      name: '市南栈桥海风',
      district: '市南',
      stadium: '天泰体育场',
      ovr: 488,
    })
    expect(g.divisions).toEqual([
      [0, 1, 2, 3, 4, 5, 6, 7, 24],
      [8, 9, 10, 11, 12, 13, 14, 15],
      [16, 17, 18, 19, 20, 21, 22, 23], [25,26,27,28,29,30,31,32],[33,34,35,36,37,38,39,40],
    ])
    for (const [, clubName] of clubs) {
      expect(clubs.some((c) => c[1] === clubName)).toBe(true)
    }
    expect(clubs.some((c) => c[1] === '市南栈桥海风')).toBe(true)
    expect(clubs.some((c) => c[1] === '市南新军FC')).toBe(false)

    // 首季市南双回合德比：第 1 轮主场，第 10 轮客场
    const r1 = fixtures(g.divisions[0]!, 1).find((f) => f.home === 0 || f.away === 0)!
    const r10 = fixtures(g.divisions[0]!, 10).find((f) => f.home === 0 || f.away === 0)!
    expect(r1).toEqual({ home: 0, away: 24 })
    expect(r10).toEqual({ home: 24, away: 0 })
  })

  it('9 队 18 轮 72 场不变量：无重无漏、每队 8 主 8 客 + 2 轮轮空、玩家第 6/15 轮轮空', () => {
    const ids = [0, 1, 2, 3, 4, 5, 6, 7, 24]
    expect(roundsOf(ids)).toBe(18)
    expect(roundsOf([8, 9, 10, 11, 12, 13, 14, 15])).toBe(14)

    const seenPairs = new Set<string>()
    const homeCount = new Map<number, number>(ids.map((id) => [id, 0]))
    const awayCount = new Map<number, number>(ids.map((id) => [id, 0]))
    const byeRounds = new Map<number, number[]>(ids.map((id) => [id, []]))

    for (let r = 1; r <= 18; r++) {
      const roundFixtures = fixtures(ids, r)
      const bye = byeOf(ids, r)
      expect(roundFixtures).toHaveLength(4)
      expect(bye).not.toBeNull()
      byeRounds.get(bye!)!.push(r)

      const participants = new Set<number>([bye!])
      for (const f of roundFixtures) {
        expect(f.home).not.toBe(f.away)
        const key = `${f.home}-${f.away}`
        expect(seenPairs.has(key)).toBe(false)
        seenPairs.add(key)
        participants.add(f.home)
        participants.add(f.away)
        homeCount.set(f.home, homeCount.get(f.home)! + 1)
        awayCount.set(f.away, awayCount.get(f.away)! + 1)
      }
      expect(participants.size).toBe(9)
    }

    expect(seenPairs.size).toBe(72)
    for (const id of ids) {
      expect(homeCount.get(id)).toBe(8)
      expect(awayCount.get(id)).toBe(8)
      expect(byeRounds.get(id)).toHaveLength(2)
      expect(byeRounds.get(id)![1]! - byeRounds.get(id)![0]!).toBe(9)
    }
    expect(byeRounds.get(0)).toEqual([6, 15])
    expect(byeOf(ids, 1)).not.toBe(0)
    expect(byeOf(ids, 18)).not.toBe(0)
  })

  it('轮空推进幂等：金币 +0、free +1、市场刷新且重置刷新费、首发轮换不因轮空跳槽', () => {
    let s = start()
    for (let r = 1; r <= 5; r++) {
      expect(isPlayerBye(s)).toBe(false)
      s = play(s, preview(s))
    }
    expect(s.round).toBe(6)
    expect(isPlayerBye(s)).toBe(true)
    // 玩家前 5 场真实比赛已免费升级了 0..4 号首发
    expect(s.roster.slice(0, 5).every((p) => p.level === 2)).toBe(true)
    expect(s.roster[5]!.level).toBe(1)

    // 先手动刷新一次转会市场抬高刷新费
    s = refresh(s)
    expect(refreshCost(s)).toBe(600)
    const beforeCoins = s.coins
    const beforeFree = s.free
    const beforeMarket = s.market.map((p) => p.name)
    const beforeReportsLen = s.reports.length

    // 执行轮空推进
    const afterBye = settleBye(s)
    expect(afterBye.round).toBe(7)
    expect(afterBye.coins).toBe(beforeCoins)
    expect(afterBye.free).toBe(beforeFree + 1)
    expect(refreshCost(afterBye)).toBe(300)
    expect(afterBye.market.map((p) => p.name)).not.toEqual(beforeMarket)
    expect(afterBye.reports).toHaveLength(beforeReportsLen)
    expect(afterBye.award).toMatchObject({
      match: 0,
      ticket: 0,
      bonus: 0,
      milestone: 0,
      change: 0,
      growth: [],
    })
    expect(afterBye.results).toHaveLength(120)
    expect(migrate(JSON.parse(JSON.stringify(afterBye)))).toEqual(afterBye)

    // 幂等性：重复调用 settleBye 与对轮空调用 settle 均不改变状态
    expect(settleBye(afterBye)).toBe(afterBye)
    expect(settle(s, { ...preview(start()), round: 6 })).toBe(s)

    // 第 7 轮比赛后应轮换到 5 号首发（不因第 6 轮轮空跳过！）
    const afterR7 = settle(afterBye, preview(afterBye))
    expect(afterR7.roster[5]!.level).toBe(2)
  })

  it('乙/甲 R14 结束自动补齐丙级 R15..R18，总 results = 296 且丙级每队完赛 16 场', () => {
    const s1Done = finishSeason(start(), 'win')
    expect(s1Done.round).toBe(19)
    expect(s1Done.results).toHaveLength(296)
    expect(s1Done.award?.rank).toBe(1)
    expect(s1Done.award?.bonus).toBe(6600)

    const s2Start = advance(s1Done)
    expect(leagueOf(s2Start)).toBe(1)
    expect(maxRounds(s2Start)).toBe(14)

    let s2 = s2Start
    for (let r = 1; r <= 13; r++) {
      s2 = play(s2, preview(s2))
      expect(s2.results).toHaveLength(r * 20)
    }
    expect(s2.round).toBe(14)
    const s2End = play(s2, preview(s2))
    expect(s2End.round).toBe(15)
    expect(s2End.results).toHaveLength(296)
    const cTable = table(s2End, 0)
    expect(cTable).toHaveLength(9)
    cTable.forEach((row) => expect(row.wins + row.draws + row.losses).toBe(16))
    expect(migrate(JSON.parse(JSON.stringify(s2End)))).toEqual(s2End)
  })

  it('末轮轮空兜底：若 0 号队位于第 18 轮轮空位仍能正确发放赛季奖励并收官', () => {
    // 构造一个 0 号在 divisions[0][3] 的场景（offset=8 => (8+4)%9=3 => R9/R18 轮空）
    const base = start()
    let s: SaveGame = {
      ...base,
      divisions: [[1, 2, 3, 0, 4, 5, 6, 7, 24], ...base.divisions.slice(1)],
    }
    while (s.round < 18) {
      s = isPlayerBye(s) ? settleBye(s) : play(s, preview(s))
    }
    expect(s.round).toBe(18)
    expect(isPlayerBye(s)).toBe(true)
    const beforeCoins = s.coins
    const ended = settleBye(s)
    expect(ended.round).toBe(19)
    expect(ended.results).toHaveLength(296)
    expect(ended.award!.match).toBe(0)
    expect(ended.award!.ticket).toBe(0)
    expect(ended.award!.bonus).toBeGreaterThanOrEqual(1800)
    expect(ended.coins).toBe(beforeCoins + ended.award!.bonus + ended.award!.milestone)
    expect(migrate(JSON.parse(JSON.stringify(ended)))).toEqual(ended)
    // 跨季 advance 后，若留在丙级，0 号被置回 divisions[0][0]
    const next = advance(ended)
    if (leagueOf(next) === 0) expect(next.divisions[0]![0]).toBe(0)
  })

  it('10 赛季自动仿真 9/8/8/8/8 恒定守恒、无负债、50 战报跨季往返校验', () => {
    let s = start('崂山海浪FC', '崂山', 9988)
    for (let idx = 0; idx < 10; idx++) {
      expect(s.divisions.map((d) => d.length)).toEqual([9, 8, 8, 8, 8])
      expect(new Set(s.divisions.flat()).size).toBe(41)
      if (leagueOf(s) === 0) expect(s.divisions[0]![0]).toBe(0)
      while (s.round <= maxRounds(s)) {
        s = isPlayerBye(s) ? settleBye(s) : play(s, preview(s))
        s = draw(s, 'community', 1)!.game
        if (s.coins >= 2400) s = draw(s, 'elite', 1)!.game
        s = train({ ...s, roster: best(s.roster, s.formation) }, 0, 'level')
        expect(s.coins).toBeGreaterThanOrEqual(0)
        // 每轮均通过 migrate 校验
        if (s.round === 7 || s.round === maxRounds(s) + 1) {
          expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s)
        }
      }
      expect(s.results).toHaveLength(296)
      s = advance(s)
    }
    expect(s.reports).toHaveLength(50)
    expect(migrate(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
})

describe('v1 → v2 → v3 迁移、跨季扩军与坏档拦截', () => {
  beforeEach(async () => {
    await del('qdfm.v1')
  })

  it.each([
    ['R1 开局', 0],
    ['R6 季中', 5],
    ['R15 收官', 14],
  ])('v1 存档（%s）无缝迁至 v3 并平滑跨季扩军为 9/8/8/8/8', (_, played) => {
    const v1 = buildV1Save(played)
    const v2 = migrate(JSON.parse(JSON.stringify(v1)))
    expect(v2.version).toBe(4)
    expect(v2.divisions.map((d) => d.length)).toEqual([8, 8, 8, 8, 8])
    expect(v2.round).toBe(played + 1)
    expect(maxRounds(v2)).toBe(14)

    // 继续跑完过渡季
    const finished = finishSeason(v2, 'loss')
    expect(finished.round).toBe(15)
    expect(finished.results).toHaveLength(280)
    expect(migrate(JSON.parse(JSON.stringify(finished)))).toEqual(finished)

    // 跨季 advance 自动补入 id=24 市南栈桥，变为 9/8/8/8/8 且 0 置首
    const expanded = advance(finished)
    expect(expanded.season).toBe(2)
    expect(expanded.round).toBe(1)
    expect(expanded.divisions.map((d) => d.length)).toEqual([9, 8, 8, 8, 8])
    expect(expanded.divisions.flat()).toContain(24)
    expect(expanded.divisions[0]![0]).toBe(0)
    expect(migrate(JSON.parse(JSON.stringify(expanded)))).toEqual(expanded)
  })

  it('IndexedDB 槽位 Key 保持 qdfm.v1，可直接读取并迁移既有 v1 存档', async () => {
    const v1 = buildV1Save(5)
    await set('qdfm.v1', { revision: 'legacy-rev-001', value: v1 })
    const repo = repository()
    const loaded = await repo.load()
    expect(loaded).not.toBeNull()
    expect(loaded!.version).toBe(4)
    expect(loaded!.round).toBe(6)
    expect(loaded!.divisions.map((d) => d.length)).toEqual([8, 8, 8, 8, 8])
  })

  it('非法版本、越界字段、篡改时钟与非法分组全部拦截', () => {
    const s = settle(start(), preview(start()))
    expect(() => migrate({ ...s, version: 0 })).toThrow()
    expect(() => migrate({ ...s, version: 5 })).toThrow()
    expect(() => migrate({ ...s, award: { ...s.award!, rank: 10 } })).toThrow()
    expect(() =>
      migrate({
        ...s,
        divisions: [
          [0, 1, 2, 3, 4, 5, 6, 7, 24],
          [8, 9, 10, 11, 12, 13, 14, 15, 16],
          [17, 18, 19, 20, 21, 22, 23],
        ],
      }),
    ).toThrow()

    // 篡改 v1 坏档在迁移时同样拦截
    const badV1 = buildV1Save(5)
    badV1.reports[0]!.events[2]!.virtualTimeMs = 0
    expect(() => migrate(badV1)).toThrow()

    // 篡改 v2 战报时钟与赛季连续性拦截
    const badV2 = structuredClone(s)
    badV2.reports[0]!.events[2]!.virtualTimeMs = 0
    expect(() => migrate(badV2)).toThrow()
    expect(() => migrate({ ...s, season: 2 })).toThrow()
  })
})
