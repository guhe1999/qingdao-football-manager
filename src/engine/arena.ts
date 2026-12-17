import type { LeaderboardEntry, Pair, Player, Report, Reward, SaveGame, Team } from '../types'
import { arenaClubs, districts, given, palette, styles, surnames, venues } from '../data'
import { rows, team } from './rating'
import { mulberry32, nextSeed } from './rng'
import { simulate } from './matchSimulator'

export const LADDER_SIZE = 100
export const ARENA_COOLDOWN_MS = 30 * 60 * 1000

export function getArenaCooldownMs(g: SaveGame, entryId: number, nowMs: number): number {
  const expiresAt = g.arena.cooldowns[String(entryId)] ?? 0
  if (!expiresAt) return 0
  const effectiveNow = Math.max(nowMs, g.clockFloorMs)
  return Math.max(0, expiresAt - effectiveNow)
}

export function pruneArenaCooldowns(
  cooldowns: Record<string, number>,
  effectiveNow: number,
): Record<string, number> {
  const entries = Object.entries(cooldowns)
  if (entries.every(([, expiresAt]) => expiresAt > effectiveNow)) return cooldowns
  const next: Record<string, number> = {}
  for (const [id, expiresAt] of entries) {
    if (expiresAt > effectiveNow) next[id] = expiresAt
  }
  return next
}

export function createLadder(playerRank = LADDER_SIZE): number[] {
  const list = Array.from({ length: LADDER_SIZE - 1 }, (_, i) => i + 1)
  list.splice(playerRank - 1, 0, 0)
  return list
}

export function isValidLadder(ladder: readonly number[], rank: number): boolean {
  if (ladder.length !== LADDER_SIZE) return false
  if (rank < 1 || rank > LADDER_SIZE || ladder[rank - 1] !== 0) return false
  const seen = new Set<number>()
  for (const id of ladder) {
    if (!Number.isInteger(id) || id < 0 || id >= LADDER_SIZE || seen.has(id)) return false
    seen.add(id)
  }
  return seen.size === LADDER_SIZE
}

export function arenaJoinedLabel(joinedOrder: number, isPlayer: boolean): string {
  return isPlayer ? '第100位入榜 · 最新加入' : `第${joinedOrder}位入榜`
}

export function arenaPlayerOvr(entryId: number): number {
  return Math.round(370 + ((99 - entryId) * 1580) / 98)
}

export function arenaPlayerTeam(entryId: number): Team {
  const [districtIdx, name] = arenaClubs[entryId - 1]!
  const total = arenaPlayerOvr(entryId)
  const style = styles[(entryId * 2 + districtIdx) % 3]!
  const primary = palette[entryId % 6]!
  const altIndex = (entryId + 2 + Math.floor(entryId / 6)) % palette.length
  const secondary =
    palette[altIndex] === primary ? palette[(altIndex + 1) % palette.length]! : palette[altIndex]!
  const lineup = rows('4-3-3')
    .flat()
    .map(
      (role, i): Player => ({
        role,
        name: surnames[(entryId * 7 + i) % surnames.length]! + given[(entryId + 3 * i) % given.length]!,
        base: Math.floor(total / 11) + (i < total % 11 ? 1 : 0),
        grade: 'R',
        level: 1,
        stars: 1,
        spent: 0,
        skill: '',
      }),
    )
  const avg = total / 11
  const shift = (entryId % 9) - 4
  const lines = {
    ATK: Math.round(avg + shift),
    MID: Math.round(avg),
    DEF: Math.round(avg - shift),
    GK: Math.round(avg),
  }
  return {
    id: entryId,
    name,
    ovr: total,
    district: districts[districtIdx]!,
    stadium: venues[districtIdx]!,
    style,
    colors: [primary, secondary],
    lines,
    lineup,
  }
}

export function arenaOpponent(g: SaveGame, targetRank: number): Team {
  const id = g.arena.ladder[targetRank - 1]!
  return id === 0 ? team(g, 0) : arenaPlayerTeam(id)
}

export function arenaEntryAt(g: SaveGame, rank: number): LeaderboardEntry {
  const id = g.arena.ladder[rank - 1]!
  if (id === 0) {
    const me = team(g, 0)
    return {
      id: 0,
      name: me.name,
      district: me.district,
      colors: me.colors,
      rank,
      ovr: me.ovr,
      style: me.style,
      joinedOrder: LADDER_SIZE,
      isPlayer: true,
    }
  }
  const npc = arenaPlayerTeam(id)
  return {
    id,
    name: npc.name,
    district: npc.district,
    colors: npc.colors,
    rank,
    ovr: npc.ovr,
    style: npc.style,
    joinedOrder: id,
    isPlayer: false,
  }
}

export function leaderboardEntries(g: SaveGame): LeaderboardEntry[] {
  return g.arena.ladder.map((_, i) => arenaEntryAt(g, i + 1))
}

export function eligibleRanks(rank: number): number[] {
  if (rank <= 1) return []
  const start = Math.max(1, rank - 10)
  return Array.from({ length: rank - start }, (_, i) => start + i)
}

function pickRanks(pool: readonly number[], count: number, rng: () => number): number[] {
  if (pool.length <= count) return [...pool]
  const available = [...pool]
  return Array.from(
    { length: count },
    () => available.splice(Math.floor(rng() * available.length), 1)[0]!,
  )
}

export function rivals(
  {
    rank,
    rivalSeed,
    ladder,
    cooldowns,
  }: Pick<SaveGame['arena'], 'rank' | 'rivalSeed' | 'ladder' | 'cooldowns'>,
  nowMs = 0,
): number[] {
  if (rank === 1) return [2, 3, 4, 5]
  const pool = eligibleRanks(rank)
  if (pool.length <= 4) return [...pool].sort((a, b) => b - a)
  const rng = mulberry32(rivalSeed)
  const ready: number[] = []
  const cooling: number[] = []
  for (const r of pool) {
    const entryId = ladder[r - 1]
    const expiresAt = entryId ? (cooldowns[String(entryId)] ?? 0) : 0
    if (expiresAt > nowMs) cooling.push(r)
    else ready.push(r)
  }
  if (ready.length >= 4) return pickRanks(ready, 4, rng).sort((a, b) => b - a)
  return [...ready, ...pickRanks(cooling, 4 - ready.length, rng)].sort((a, b) => b - a)
}

export function shuffleRivals(g: SaveGame, nowMs = g.clockFloorMs): SaveGame {
  const effectiveNow = Math.max(nowMs, g.clockFloorMs)
  const currentKey = rivals(g.arena, effectiveNow).join(',')
  let seed = nextSeed(g.arena.rivalSeed)
  if (eligibleRanks(g.arena.rank).length > 4) {
    for (let i = 0; i < 16; i++) {
      if (rivals({ ...g.arena, rivalSeed: seed }, effectiveNow).join(',') !== currentKey) break
      seed = nextSeed(seed)
    }
  }
  return { ...g, arena: { ...g.arena, rivalSeed: seed } }
}

export function buyTries(g: SaveGame): SaveGame {
  const a = g.arena
  if (g.gems < 20 || a.buysToday >= 3) return g
  return {
    ...g,
    gems: g.gems - 20,
    arena: { ...a, buysToday: a.buysToday + 1, triesLeft: a.triesLeft + 3 },
  }
}

export function firstBreak(bestRank: number, rank: number): Reward {
  let coins = 0,
    gems = 0
  for (let i = bestRank - 1; i >= rank; i--) {
    coins += i > 50 ? 150 : i > 10 ? 400 : 1500
    gems += i > 50 ? 2 : i > 10 ? 4 : 15
  }
  return { coins, gems }
}

export const allowances = [
  [76, 1000, 25],
  [51, 2000, 35],
  [26, 3500, 50],
  [11, 5500, 70],
  [4, 8000, 90],
  [3, 12000, 110],
  [2, 12000, 130],
  [1, 12000, 150],
] as const

export function allowance(rank: number): Reward {
  const [, coins, gems] = allowances.find(([min]) => rank >= min)!
  return { coins, gems }
}

export function shootout(seed: number) {
  const rng = mulberry32(seed ^ 0x50454e53)
  const score: Pair = [0, 0]
  let rounds = 0
  do {
    score[0] += Number(rng() < 0.75)
    score[1] += Number(rng() < 0.75)
    rounds++
  } while (rounds < 5 || score[0] === score[1])
  return { rounds, score }
}

export interface ArenaReport extends Report {
  targetRank: number
  targetId: number
  seed: number
  penalties: ReturnType<typeof shootout> | null
}

export function challenge(
  g: SaveGame,
  targetRank: number,
  nowMs = g.clockFloorMs,
): ArenaReport | null {
  const effectiveNow = Math.max(nowMs, g.clockFloorMs)
  if (!g.arena.triesLeft || !rivals(g.arena, effectiveNow).includes(targetRank)) return null
  const targetId = g.arena.ladder[targetRank - 1]
  if (!targetId || getArenaCooldownMs(g, targetId, effectiveNow) > 0) return null
  const us = team(g, 0),
    them = arenaPlayerTeam(targetId)
  const events = simulate(us, them, g.seed, true)
  const [a, b] = events.at(-1)!.stats.goals
  return {
    home: 0,
    away: targetId,
    league: -1,
    season: g.season,
    round: g.round,
    styles: [us.style, them.style],
    events,
    seed: g.seed,
    targetRank,
    targetId,
    penalties: a === b ? shootout(g.seed) : null,
  }
}

export function arenaReward(g: SaveGame, r: ArenaReport) {
  const [a, b] = r.penalties?.score ?? r.events.at(-1)!.stats.goals
  const won = a > b
  const swapped = won && r.targetRank < g.arena.rank
  const rank = swapped ? r.targetRank : g.arena.rank
  const bonus = firstBreak(g.arena.bestRank, rank)
  return {
    won,
    swapped,
    prevRank: g.arena.rank,
    rank,
    bonus,
    coins: (won ? 600 + Math.round(((99 - r.targetRank) * 2400) / 98) : 300) + bonus.coins,
    gems: (won ? 5 : 0) + bonus.gems,
  }
}

export function settleArena(g: SaveGame, r: ArenaReport, nowMs = g.clockFloorMs): SaveGame {
  const effectiveNow = Math.max(nowMs, g.clockFloorMs)
  const legalRanks = g.arena.rank === 1 ? [2, 3, 4, 5] : eligibleRanks(g.arena.rank)
  if (
    g.seed !== r.seed ||
    !g.arena.triesLeft ||
    !legalRanks.includes(r.targetRank) ||
    g.arena.ladder[r.targetRank - 1] !== r.targetId ||
    getArenaCooldownMs(g, r.targetId, effectiveNow) > 0
  )
    return g
  const { swapped, rank, coins, gems } = arenaReward(g, r)
  let ladder = g.arena.ladder
  if (swapped) {
    ladder = [...g.arena.ladder]
    const prevIdx = g.arena.rank - 1
    const nextIdx = r.targetRank - 1
    ladder[prevIdx] = ladder[nextIdx]!
    ladder[nextIdx] = 0
  }
  const cooldowns = {
    ...pruneArenaCooldowns(g.arena.cooldowns, effectiveNow),
    [String(r.targetId)]: effectiveNow + ARENA_COOLDOWN_MS,
  }
  return {
    ...g,
    seed: nextSeed(g.seed),
    clockFloorMs: effectiveNow,
    coins: g.coins + coins,
    gems: g.gems + gems,
    arena: {
      ...g.arena,
      rank,
      bestRank: Math.min(g.arena.bestRank, rank),
      triesLeft: g.arena.triesLeft - 1,
      rivalSeed: nextSeed(g.arena.rivalSeed),
      ladder,
      cooldowns,
    },
  }
}
