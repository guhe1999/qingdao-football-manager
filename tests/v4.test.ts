import { describe, it, expect } from 'vitest'
import {
  arenaClubs,
  captains,
  chronicleCards,
  districtCards,
  districts,
  grades,
  legacyVenues,
  realClubs,
  realPlayerById,
  realPlayers,
  realPlayersByGrade,
  starters,
  venues,
} from '../src/data'
import {
  displayNpcClubName,
  formatPitchName,
  isDuplicateClubName,
  matchFlavor,
} from '../src/engine/matchFlavor'
import {
  advance,
  newGame,
  preview,
  settle,
} from '../src/engine/leagueScheduler'
import { simulate } from '../src/engine/matchSimulator'
import { nativeTeam, team } from '../src/engine/rating'
import {
  accelerateScout,
  claimScout,
  dispatchScout,
  refresh,
  sign,
} from '../src/engine/scoutEngine'
import {
  ARENA_COOLDOWN_MS,
  arenaEntryAt,
  arenaPlayerTeam,
  createLadder,
} from '../src/engine/arena'
import { migrate } from '../src/state/persistence/migrations'
import type { SaveGame } from '../src/types'

const g = newGame({ name: '市南新军FC', district: '市南', colors: ['#1962b9', '#efb345'] }, 2026)

describe('V0.3 数据完整性与合规契约', () => {
  it('40 支联赛队 ID 1..40 连续、无重名、OVR 严格落在 382~1920，L3/L4 全员具备真实首发班底', () => {
    expect(realClubs).toHaveLength(40)
    expect(realClubs.map((c) => c.id)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1))
    expect(new Set(realClubs.map((c) => c.name)).size).toBe(40)
    for (const c of realClubs) {
      expect(c.district).toBeGreaterThanOrEqual(0)
      expect(c.district).toBeLessThan(districts.length)
      expect(c.name.length).toBeGreaterThanOrEqual(4)
      expect(c.name.length).toBeLessThanOrEqual(8)
      expect(c.ovr).toBeGreaterThanOrEqual(382)
      expect(c.ovr).toBeLessThanOrEqual(1920)
      if (c.id >= 25) {
        expect(c.signatureLineup).toHaveLength(11)
      }
      if (c.signatureLineup) {
        expect(c.signatureLineup).toHaveLength(11)
        for (const realId of c.signatureLineup) {
          expect(realPlayerById[realId], `missing realId ${realId} in ${c.name}`).toBeDefined()
        }
      }
    }
    expect(realClubs[23]).toMatchObject({ id: 24, district: 0, name: '市南栈桥海风', ovr: 488 })
    expect(realClubs[31]).toMatchObject({ id: 32, name: '平度永大', coach: '宋黎辉', ovr: 1500 })
    expect(realClubs[32]).toMatchObject({ id: 33, name: '青岛复力', coach: '殷铁生', ovr: 1550 })
    expect(realClubs[33]).toMatchObject({ id: 34, name: '青岛红狮', coach: '张洋', ovr: 1600 })
    expect(realClubs[36]).toMatchObject({ id: 37, name: '青岛西海岸', coach: '郑智', ovr: 1760 })
    expect(realClubs[37]).toMatchObject({ id: 38, name: '青岛海牛', coach: '米兰·里斯蒂奇', ovr: 1815 })
    expect(realClubs[39]).toMatchObject({ id: 40, name: '青岛02黄金一代', ovr: 1920 })
  })

  it('99 支百强排名赛俱乐部 100% 唯一且十区名片与赛纪卡齐备', () => {
    expect(arenaClubs).toHaveLength(99)
    expect(new Set(arenaClubs.map((c) => c[1])).size).toBe(99)
    for (const [d, name] of arenaClubs) {
      expect(d).toBeGreaterThanOrEqual(0)
      expect(d).toBeLessThan(districts.length)
      expect(name.length).toBeGreaterThanOrEqual(3)
      expect(name.length).toBeLessThanOrEqual(12)
    }
    expect(arenaClubs[0]![1]).toBe('青岛02黄金一代')
    expect(arenaClubs[1]![1]).toBe('青岛海牛')
    expect(arenaClubs[2]![1]).toBe('青岛西海岸')
    expect(districtCards).toHaveLength(10)
    expect(chronicleCards).toHaveLength(4)
  })

  it('110+ 名具名真实球员全部合法、全位置覆盖、无重名且数值严守品阶区间', () => {
    expect(realPlayers.length).toBeGreaterThanOrEqual(110)
    expect(new Set(realPlayers.map((p) => p.realId)).size).toBe(realPlayers.length)
    expect(new Set(realPlayers.map((p) => p.name)).size).toBe(realPlayers.length)
    const baseBands: Record<string, [number, number]> = {
      N: [36, 42],
      R: [46, 52],
      SR: [60, 66],
      SSR: [77, 83],
      UR: [96, 102],
    }
    for (const p of realPlayers) {
      expect(p.name.length).toBeGreaterThanOrEqual(2)
      expect(p.name.length).toBeLessThanOrEqual(6)
      expect(p.shirtNo).toBeGreaterThanOrEqual(1)
      expect(p.shirtNo).toBeLessThanOrEqual(99)
      expect(p.clubTag.length).toBeGreaterThanOrEqual(2)
      expect(p.clubTag.length).toBeLessThanOrEqual(8)
      expect(p.skill.length).toBeLessThanOrEqual(6)
      expect(p.bio.length).toBeGreaterThanOrEqual(4)
      expect(p.bio.length).toBeLessThanOrEqual(30)
      const [lo, hi] = baseBands[p.grade]!
      expect(p.base).toBeGreaterThanOrEqual(lo)
      expect(p.base).toBeLessThanOrEqual(hi)
      expect(captains).not.toContain(p.name)
      expect(starters).not.toContain(p.name)
    }
    for (const gr of grades) {
      const rolesCovered = new Set(realPlayersByGrade[gr].map((p) => p.role))
      expect(rolesCovered).toEqual(new Set(['ATK', 'MID', 'DEF', 'GK']))
    }
  })
})

describe('V0.3 混合抽卡、AI 真实投影与地方特色机制', () => {
  it('SR/SSR/UR 100% 产出真实具名球员，未持有优先生效，claim/sign 幂等点亮图鉴，200 次 N/R 兜底零异常', () => {
    let cur: SaveGame = {
      ...g,
      coins: 9_000_000,
      gems: 9999,
      captain: true,
      milestones: [true, true, true, true, false],
    }
    // 连抽 60 次传奇五连（300 张 SR/SSR/UR），全部必须有 realId
    for (let i = 0; i < 60; i++) {
      cur = { ...cur, scout: { ...cur.scout, quotaLeft: { community: 10, elite: 10, legend: 10 } } }
      cur = dispatchScout(cur, 'legend', 5, i * 1000)
      cur = accelerateScout(cur, 'legend', i * 1000)
      const res = claimScout(cur, 'legend', i * 1000)!
      for (const { player } of res.rewards) {
        expect(['SR', 'SSR', 'UR']).toContain(player.grade)
        expect(player.realId).toBeDefined()
        expect(realPlayerById[player.realId!]).toBeDefined()
      }
      cur = res.game
    }
    // 图鉴已解锁列表严格去重且覆盖大量 SR/SSR/UR
    expect(new Set(cur.unlockedRealIds).size).toBe(cur.unlockedRealIds.length)
    expect(cur.unlockedRealIds.length).toBeGreaterThanOrEqual(50)
    expect(cur.badges).toBeGreaterThan(0)

    // 连抽 200 次社区球探（N/R 为主，含抽满后兜底）零异常
    for (let i = 0; i < 200; i++) {
      cur = { ...cur, scout: { ...cur.scout, quotaLeft: { community: 10, elite: 10, legend: 10 } } }
      cur = dispatchScout(cur, 'community', 1, 100000 + i * 1000)
      cur = accelerateScout(cur, 'community', 100000 + i * 1000)
      const res = claimScout(cur, 'community', 100000 + i * 1000)!
      expect(res.rewards).toHaveLength(1)
      cur = res.game
    }
    expect(new Set(cur.unlockedRealIds).size).toBe(cur.unlockedRealIds.length)

    // 转会市场签约具名球星也点亮图鉴，且 SR/SSR 必为具名
    let marketGame = { ...g, coins: 999999 }
    for (let i = 0; i < 20; i++) {
      marketGame = refresh(marketGame)
      for (const p of marketGame.market) {
        if (p.grade === 'SR' || p.grade === 'SSR') {
          expect(p.realId).toBeDefined()
        }
      }
    }
    const namedTarget = marketGame.market.find((p) => p.realId)!
    expect(namedTarget).toBeDefined()
    const signed = sign(marketGame, namedTarget)
    expect(signed.unlockedRealIds).toContain(namedTarget.realId!)
  })

  it('对阵海牛、复力、02黄金一代时进球事件与 2D 回放演员出自真实班底且带真实球衣号', () => {
    for (const clubId of [33, 38, 40]) {
      const opp = nativeTeam(clubId)
      const clubDef = realClubs[clubId - 1]!
      const expectedNames = new Set(clubDef.signatureLineup!.map((id) => realPlayerById[id]!.name))
      const expectedNumbers = new Map(
        clubDef.signatureLineup!.map((id) => [realPlayerById[id]!.name, realPlayerById[id]!.shirtNo]),
      )
      let goalSeen = 0
      for (let seed = 0; seed < 30 && goalSeen < 5; seed++) {
        const events = simulate(opp, team(g, 0), seed)
        for (const e of events) {
          if (e.kind === 'goal' && e.side === 0 && e.goal) {
            goalSeen++
            expect(expectedNames.has(e.goal.scorer.name)).toBe(true)
            expect(e.goal.scorer.number).toBe(expectedNumbers.get(e.goal.scorer.name))
            expect(expectedNames.has(e.goal.assist.name)).toBe(true)
          }
        }
      }
      expect(goalSeen).toBeGreaterThan(0)
    }
  })

  it('formatPitchName、防撞名与老档消歧、德比/啤酒节单场票房加成（不叠加封顶 +20%）精确', () => {
    expect(formatPitchName('内尔松·卢斯')).toBe('卢斯')
    expect(formatPitchName('斯特兰德贝里')).toBe('斯特兰德')
    expect(formatPitchName('阿布都合力力')).toBe('阿布都合')
    expect(formatPitchName('安杰尔科维奇')).toBe('安杰尔科')
    expect(formatPitchName('宿茂臻')).toBe('宿茂臻')
    expect(formatPitchName('曲波')).toBe('曲波')

    expect(isDuplicateClubName('青岛海牛')).toBe(true)
    expect(isDuplicateClubName('西海岸新区队')).toBe(true)
    expect(isDuplicateClubName('海大鱼山联')).toBe(true)
    expect(isDuplicateClubName('新海牛FC')).toBe(false)
    expect(displayNpcClubName('青岛海牛', '青岛海牛')).toBe('青岛海牛(本队)')
    expect(displayNpcClubName('青岛海牛', '市南新军FC')).toBe('青岛海牛')

    const me = team(g, 0) // 市南
    // 1) 经典宿命战 +20%
    expect(matchFlavor(me, nativeTeam(38), 1, 4)).toMatchObject({ kind: 'classic', bonusRate: 0.2 })
    expect(matchFlavor(me, nativeTeam(34), 1, 4)).toMatchObject({ kind: 'classic', bonusRate: 0.2 })
    expect(matchFlavor(me, nativeTeam(33), 1, 4)).toMatchObject({ kind: 'classic', bonusRate: 0.2 })
    expect(matchFlavor(me, nativeTeam(40), 1, 4)).toMatchObject({ kind: 'classic', bonusRate: 0.2 })
    // 2) 同区市德比 +15%（id=24 市南栈桥海风）
    expect(matchFlavor(me, nativeTeam(24), 1, 0)).toMatchObject({ kind: 'derby', bonusRate: 0.15 })
    // 3) 盛夏啤酒节夜赛 R7/R8 +20%（不叠加，取代同区 15% 取 max 20%）
    expect(matchFlavor(me, nativeTeam(1), 7, 0)).toMatchObject({ kind: 'beerfest', bonusRate: 0.2 })
    expect(matchFlavor(me, nativeTeam(24), 8, 0)).toMatchObject({ kind: 'beerfest', bonusRate: 0.2 })
    // 4) 排名赛（league=-1）无加成
    expect(matchFlavor(me, arenaPlayerTeam(2), 7, -1)).toBeNull()

    // 实战结算验证第 1 轮对 id=24（市南同区德比 +15%）写入 flavorBonus
    const rep = preview(g)
    expect(rep.away).toBe(24)
    const after = settle(g, rep)
    expect(after.award?.flavorLabel).toContain('同区德比')
    const baseMatchTicket = after.award!.match + after.award!.ticket
    expect(after.award?.flavorBonus).toBe(Math.round(baseMatchTicket * 0.15))
    expect(after.coins - g.coins).toBe(baseMatchTicket + after.award!.flavorBonus!)
  })
})

describe('SaveGameV4 迁移兼容（V1 / V2 / V3 → V4）与防撞名消歧', () => {
  it('携带旧球场名、玩家同名「青岛海牛」与 30 分钟冷却的 V3 存档无损迁至 V4', () => {
    const base = newGame({ name: '青岛海牛', district: '市北', colors: ['#e65100', '#ffffff'] }, 77)
    const now = new Date(2026, 11, 17, 15, 0).getTime()
    const v3 = {
      ...base,
      version: 3 as const,
      club: { ...base.club, stadium: legacyVenues[1]! }, // 旧球场名 '海泊河体育场'
      clockFloorMs: now,
      roster: [...base.roster, { ...base.roster[0]!, name: '宿茂臻', grade: 'UR' as const, base: 102 }],
      arena: {
        ...base.arena,
        rank: 95,
        bestRank: 90,
        ladder: createLadder(95),
        cooldowns: { '2': now + ARENA_COOLDOWN_MS },
      },
    }
    delete (v3 as Record<string, unknown>).unlockedRealIds
    const migrated = migrate(JSON.parse(JSON.stringify(v3)))
    expect(migrated.version).toBe(4)
    expect(migrated.club.stadium).toBe(venues[1]) // 自动升级为 '弘诚体育场'
    expect(migrated.unlockedRealIds).toContain('ur_sumaozhen')
    expect(migrated.arena.rank).toBe(95)
    expect(migrated.arena.bestRank).toBe(90)
    expect(migrated.arena.cooldowns).toEqual({ '2': now + ARENA_COOLDOWN_MS })
    // 老档玩家恰为「青岛海牛」时，联赛与百强榜中的 NPC 自动消歧
    expect(team(migrated, 38).name).toBe('青岛海牛(本队)')
    expect(arenaEntryAt(migrated, 2).name).toBe('青岛海牛(本队)')
    expect(migrate(migrated)).toEqual(migrated)
  })

  it('携带旧球场名的 V1 存档级联迁至 V4 并跨季无异常', () => {
    const base = newGame({ name: '西海岸青训FC', district: '西海岸新区', colors: ['#1565c0', '#f59e0b'] }, 42)
    const v1 = {
      version: 1,
      seed: base.seed,
      season: 1,
      round: 1,
      club: { ...base.club, stadium: legacyVenues[4]! }, // 旧球场名 '大学城体育场'
      divisions: [
        [0, 1, 2, 3, 4, 5, 6, 7],
        [8, 9, 10, 11, 12, 13, 14, 15],
        [16, 17, 18, 19, 20, 21, 22, 23],
      ],
      results: [],
      reports: [],
      roster: base.roster,
      formation: base.formation,
      style: base.style,
      coins: base.coins,
      badges: base.badges,
      free: base.free,
      market: base.market,
      refreshes: base.refreshes,
      pity: base.pity,
      captain: base.captain,
      milestones: [false, false, false],
      award: null,
    }
    const migrated = migrate(v1)
    expect(migrated.version).toBe(4)
    expect(migrated.club.stadium).toBe('西海岸大学城体育场')
    expect(migrated.unlockedRealIds).toEqual([])
    expect(advance(migrated)).toBe(migrated)
  })

  it('拒绝未来版本 version=5 与重复 unlockedRealIds', () => {
    expect(() => migrate({ ...g, version: 5 })).toThrow()
    expect(() => migrate({ ...g, unlockedRealIds: ['ur_sumaozhen', 'ur_sumaozhen'] })).toThrow()
  })
})
