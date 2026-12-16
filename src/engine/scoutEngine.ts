import { badges, captains, districts, given, grades, pools, roles, skills, surnames } from '../data'
import type { Player, Pool, Role, SaveGameV1 } from '../types'
import { mulberry32, nextSeed, pick } from './rng'
import { value } from './progression'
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
  }
}
export const softChance = (count: number) => Math.min(100, 3 + Math.max(0, count - 18) * 4)
export function drawCost(g: SaveGameV1, pool: Pool, n: 1 | 5) {
  return pool === 'community' ? (g.free > 0 ? 0 : 600) : pools[pool].cost * (n === 5 ? 4.5 : 1)
}
export function draw(g: SaveGameV1, pool: Pool, n: 1 | 5) {
  const cost = drawCost(g, pool, n)
  if (
    g.coins < cost ||
    (pool === 'legend' && !g.milestones[0]) ||
    (pool === 'community' && n !== 1)
  )
    return null
  const pity = { ...g.pity },
    roster = [...g.roster],
    rewards: { player: Player; duplicate: number }[] = []
  let seed = g.seed,
    captain = g.captain,
    tokens = g.badges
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
    const idx = Math.floor(rng() * surnames.length * given.length)
    let player = prospect(idx, tier, pick(rng, roles))
    if (pool === 'elite' && !captain) {
      const d = districts.indexOf(g.club.district)
      player = { ...player, name: captains[d]!, base: 68, role: 'ATK', skill: skills[d]! }
      captain = true
    }
    const duplicate = roster.some((p) => p.name === player.name) ? badges[tier]! : 0
    if (duplicate) tokens += duplicate
    else roster.push(player)
    rewards.push({ player, duplicate })
  }
  return {
    game: {
      ...g,
      seed,
      roster,
      coins: g.coins - cost,
      free: g.free - Number(pool === 'community' && g.free > 0),
      badges: tokens,
      captain,
      pity,
    },
    rewards,
  }
}

export const refreshCost = (g: SaveGameV1) => Math.min(1500, 300 * (1 + g.refreshes))
export function refresh(g: SaveGameV1, free = false) {
  const fee = free ? 0 : refreshCost(g)
  if (g.coins < fee) return g
  const seed = nextSeed(g.seed),
    rng = mulberry32(seed),
    market: Player[] = []
  const existing = new Set([...g.roster, ...g.market].map((p) => p.name))
  for (const role of [...roles, pick(rng, roles), pick(rng, roles)]) {
    const roll = rng()
    const grade = roll < 0.18 ? 0 : roll < 0.66 ? 1 : roll < 0.95 ? 2 : 3
    const size = surnames.length * given.length
    let index = Math.floor(rng() * size)
    let p = prospect(index, grade, role)
    for (let i = 0; i < size && existing.has(p.name); i++) p = prospect(++index % size, grade, role)
    if (existing.has(p.name)) {
      const original = p.name
      for (let serial = 2; existing.has(p.name); serial++) p = { ...p, name: original + serial }
    }
    existing.add(p.name)
    market.push(p)
  }
  return { ...g, seed, market, coins: g.coins - fee, refreshes: free ? 0 : g.refreshes + 1 }
}
export const asking = (p: Player) => value(p) * 3
export function sign(g: SaveGameV1, p: Player) {
  if (!g.market.includes(p) || g.roster.some((x) => x.name === p.name) || g.coins < asking(p))
    return g
  return {
    ...g,
    roster: [...g.roster, p],
    market: g.market.filter((x) => x !== p),
    coins: g.coins - asking(p),
  }
}
