import {
  badges,
  captains,
  districts,
  given,
  grades,
  pools,
  realPlayersByGrade,
  roles,
  skills,
  surnames,
} from '../data'
import type { Grade, Player, Pool, RealPlayerTemplate, Role, SaveGame, ScoutTask } from '../types'
import { mulberry32, nextSeed, pick } from './rng'
import { value } from './progression'

export function fromTemplate(tpl: RealPlayerTemplate): Player {
  return {
    name: tpl.name,
    role: tpl.role,
    grade: tpl.grade,
    level: 1,
    stars: 1,
    spent: 0,
    base: tpl.base,
    skill: tpl.skill,
    realId: tpl.realId,
    shirtNo: tpl.shirtNo,
    clubTag: tpl.clubTag,
    bio: tpl.bio,
  }
}

export function prospect(index: number, rarity: number, role: Role): Player {
  const baseName =
    surnames[index % surnames.length]! + given[Math.floor(index / surnames.length) % given.length]!
  const name = captains.includes(baseName) ? baseName[0] + '海川' : baseName
  return {
    name,
    role,
    grade: grades[rarity]!,
    level: 1,
    stars: 1,
    spent: 0,
    base: [36, 46, 60, 77, 96][rarity]! + (index % 7),
    skill: rarity >= 2 ? skills[index % 10]! : '',
    shirtNo: (index % 30) + 1,
    clubTag: '市长杯青训',
  }
}

function addUnlocked(current: readonly string[], additions: readonly Player[]): string[] {
  const set = new Set(current)
  let changed = false
  for (const p of additions) {
    if (p.realId && !set.has(p.realId)) {
      set.add(p.realId)
      changed = true
    }
  }
  return changed ? [...set] : [...current]
}

function rollHybridPlayer(
  rng: () => number,
  tier: number,
  ownedIds: ReadonlySet<string>,
  ownedNames: ReadonlySet<string>,
): Player {
  const grade: Grade = grades[tier]!
  const poolList = realPlayersByGrade[grade]
  const unowned = poolList.filter((t) => !ownedIds.has(t.realId) && !ownedNames.has(t.name))
  const owned = poolList.filter((t) => ownedIds.has(t.realId) || ownedNames.has(t.name))
  const isHighTier = tier >= 2 // SR / SSR / UR: 100% real named players
  const branch = rng()

  if (unowned.length > 0) {
    if (isHighTier) {
      if (owned.length > 0 && branch >= 0.85) return fromTemplate(pick(rng, owned))
      return fromTemplate(pick(rng, unowned))
    }
    if (branch < 0.75) return fromTemplate(pick(rng, unowned))
    if (branch < 0.9) return fromTemplate(pick(rng, owned.length > 0 ? owned : unowned))
    const idx = Math.floor(rng() * surnames.length * given.length)
    return prospect(idx, tier, pick(rng, roles))
  }

  // All real players of this grade are already owned
  if (isHighTier) {
    return fromTemplate(pick(rng, poolList))
  }
  if (branch < 0.6) return fromTemplate(pick(rng, poolList))
  const idx = Math.floor(rng() * surnames.length * given.length)
  return prospect(idx, tier, pick(rng, roles))
}

export const softChance = (count: number) => Math.min(100, 3 + Math.max(0, count - 18) * 4)
export function drawCost(g: SaveGame, pool: Pool, n: 1 | 5) {
  return pool === 'community' ? (g.free > 0 ? 0 : 600) : pools[pool].cost * (n === 5 ? 4.5 : 1)
}
export const quotaPrices = { community: 15, elite: 25, legend: 40 }
export function buyQuota(g: SaveGame, pool: Pool): SaveGame {
  const fee = quotaPrices[pool],
    { quotaLeft, buysToday } = g.scout
  if (g.gems < fee || quotaLeft[pool] > 0 || (pool === 'legend' && !g.milestones[0])) return g
  return {
    ...g,
    gems: g.gems - fee,
    scout: {
      ...g.scout,
      quotaLeft: { ...quotaLeft, [pool]: 5 },
      buysToday: { ...buysToday, [pool]: buysToday[pool] + 1 },
    },
  }
}
export function scoutDuration(pool: Pool, n: number, debut: boolean) {
  return (
    1000 * (pool === 'community' ? 45 : pool === 'elite' ? (debut ? 10 : n === 1 ? 90 : 180) : n === 1 ? 180 : 300)
  )
}
function replaceTask(g: SaveGame, pool: Pool, task: ScoutTask | null): SaveGame {
  return { ...g, scout: { ...g.scout, tasks: { ...g.scout.tasks, [pool]: task } } }
}
export function dispatchScout(g: SaveGame, pool: Pool, n: 1 | 5, nowMs: number): SaveGame {
  const cost = drawCost(g, pool, n)
  if (
    g.scout.tasks[pool] ||
    g.scout.quotaLeft[pool] < n ||
    g.coins < cost ||
    (pool === 'legend' && !g.milestones[0]) ||
    (pool === 'community' && n !== 1)
  )
    return g
  const pity = { ...g.pity },
    players: Player[] = []
  const ownedIds = new Set(g.roster.map((p) => p.realId).filter((x): x is string => Boolean(x)))
  const ownedNames = new Set(g.roster.map((p) => p.name))
  let seed = g.seed,
    captain = g.captain
  for (let i = 0; i < n; i++) {
    seed = nextSeed(seed)
    const rng = mulberry32(seed)
    let roll = rng() * 100
    let tier = pools[pool].odds.findIndex((chance) => (roll -= chance) < 0)
    if (pool === 'legend') {
      if (pity.legend >= 34 || rng() * 100 < softChance(pity.legend)) tier = 4
      else tier = rng() < 27 / 97 ? 3 : 2
      pity.legend = tier === 4 ? 0 : pity.legend + 1
    }
    if (pool === 'elite') {
      if (pity.orange >= 29) tier = 3
      else if (pity.elite >= 9) tier = Math.max(2, tier)
      if (!captain) tier = 2
      pity.elite = tier >= 2 ? 0 : pity.elite + 1
      pity.orange = tier >= 3 ? 0 : pity.orange + 1
    }
    let player: Player
    if (pool === 'elite' && !captain) {
      const d = districts.indexOf(g.club.district)
      player = {
        name: captains[d]!,
        role: 'ATK',
        grade: 'SR',
        base: 68,
        level: 1,
        stars: 1,
        spent: 0,
        skill: skills[d]!,
        shirtNo: 10,
        clubTag: g.club.district.replace('新区', '') + '青训队长',
        bio: `${g.club.district}本土青训领衔队长`,
      }
      captain = true
    } else {
      player = rollHybridPlayer(rng, tier, ownedIds, ownedNames)
    }
    players.push(player)
  }
  const debut = pool === 'elite' && !g.captain
  const durationMs = scoutDuration(pool, n, debut),
    clockFloorMs = Math.max(nowMs, g.clockFloorMs)
  return replaceTask(
    {
      ...g,
      seed,
      captain,
      pity,
      clockFloorMs,
      coins: g.coins - cost,
      free: g.free - Number(pool === 'community' && g.free > 0),
      scout: {
        ...g.scout,
        quotaLeft: { ...g.scout.quotaLeft, [pool]: g.scout.quotaLeft[pool] - n },
      },
    },
    pool,
    { players, debut, durationMs, completesAtMs: clockFloorMs + durationMs },
  )
}
export function remaining(g: SaveGame, pool: Pool, nowMs: number) {
  return Math.max(0, (g.scout.tasks[pool]?.completesAtMs ?? 0) - Math.max(nowMs, g.clockFloorMs))
}
export function speedPrice(g: SaveGame, pool: Pool, nowMs: number) {
  return g.scout.tasks[pool]?.debut
    ? 0
    : Math.ceil(remaining(g, pool, nowMs) / 30000) * { community: 2, elite: 3, legend: 4 }[pool]
}
export function accelerateScout(g: SaveGame, pool: Pool, nowMs: number): SaveGame {
  const fee = speedPrice(g, pool, nowMs),
    task = g.scout.tasks[pool]
  if (!task || !remaining(g, pool, nowMs) || g.gems < fee) return g
  const clockFloorMs = Math.max(g.clockFloorMs, nowMs)
  return replaceTask({ ...g, gems: g.gems - fee, clockFloorMs }, pool, {
    ...task,
    completesAtMs: clockFloorMs,
  })
}
export function claimScout(g: SaveGame, pool: Pool, nowMs: number) {
  const task = g.scout.tasks[pool]
  if (!task || remaining(g, pool, nowMs)) return null
  const roster = [...g.roster]
  let total = g.badges
  const rewards = task.players.map((player) => {
    const duplicate = roster.some((p) => p.name === player.name)
      ? badges[grades.indexOf(player.grade)]!
      : 0
    if (duplicate) total += duplicate
    else roster.push(player)
    return { player, duplicate }
  })
  const unlockedRealIds = addUnlocked(g.unlockedRealIds, task.players)
  return {
    game: replaceTask(
      {
        ...g,
        clockFloorMs: Math.max(nowMs, g.clockFloorMs),
        roster,
        badges: total,
        unlockedRealIds,
      },
      pool,
      null,
    ),
    rewards,
  }
}
export const refreshCost = (g: SaveGame) => Math.min(1500, 300 * (1 + g.refreshes))
export function refresh(g: SaveGame, free = false) {
  const fee = free ? 0 : refreshCost(g)
  if (g.coins < fee) return g
  const seed = nextSeed(g.seed),
    rng = mulberry32(seed),
    market: Player[] = []
  const existing = new Set([...g.roster, ...g.market].map((p) => p.name))
  for (const role of [...roles, pick(rng, roles), pick(rng, roles)]) {
    const roll = rng()
    const gradeIdx = roll < 0.18 ? 0 : roll < 0.66 ? 1 : roll < 0.95 ? 2 : 3
    const grade = grades[gradeIdx]!
    const realPool = realPlayersByGrade[grade]
    const roleMatches = realPool.filter((t) => t.role === role && !existing.has(t.name))
    const anyMatches = realPool.filter((t) => !existing.has(t.name))
    let p: Player | null = null
    if (gradeIdx >= 2 || rng() < 0.75) {
      if (roleMatches.length > 0) p = fromTemplate(pick(rng, roleMatches))
      else if (gradeIdx >= 2 && anyMatches.length > 0) p = fromTemplate(pick(rng, anyMatches))
    }
    if (!p) {
      const size = surnames.length * given.length
      let index = Math.floor(rng() * size)
      p = prospect(index, gradeIdx, role)
      for (let i = 0; i < size && existing.has(p.name); i++) p = prospect(++index % size, gradeIdx, role)
      if (existing.has(p.name)) {
        const original = p.name
        for (let serial = 2; existing.has(p.name); serial++) p = { ...p, name: original + serial }
      }
    }
    existing.add(p.name)
    market.push(p)
  }
  return { ...g, seed, market, coins: g.coins - fee, refreshes: free ? 0 : g.refreshes + 1 }
}
export const asking = (p: Player) => value(p) * 3
export function sign(g: SaveGame, p: Player) {
  if (!g.market.includes(p) || g.roster.some((x) => x.name === p.name) || g.coins < asking(p))
    return g
  return {
    ...g,
    roster: [...g.roster, p],
    market: g.market.filter((x) => x !== p),
    coins: g.coins - asking(p),
    unlockedRealIds: addUnlocked(g.unlockedRealIds, [p]),
  }
}
