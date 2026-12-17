import {
  starters, topGems, milestoneGems, leagueMult, upperDivisions,
  venues,
  districts,
  roles,
  matchPrizes,
  topBonuses,
  milestonePrizes,
} from '../data'
import type { Club, Fixture, Report, Result, SaveGame, Player } from '../types'
import { initialDaily } from './dailyEngine'
import { refresh } from './scoutEngine'
import { rows, team } from './rating'
import { simulate } from './matchSimulator'
import { matchFlavor } from './matchFlavor'
import { nextSeed } from './rng'

const starterShirts = [11, 9, 7, 10, 8, 6, 3, 4, 5, 2, 1, 12, 14, 15, 16, 18]

export function newGame(club: Omit<Club, 'stadium'>, seed: number): SaveGame {
  const slots = [...rows('4-3-3').flat(), ...roles, 'MID' as const]
  const districtTag = club.district.replace('新区', '') + '青训'
  const roster = starters.map((name, i): Player => ({
    name,
    role: slots[i]!,
    base: [46, 49, 44, 43, 40, 38, 37, 36, 36, 35, 38, 37, 36, 35, 34, 36][i]!,
    grade: i === 1 ? 'SR' : i === 0 || i === 2 || i === 3 ? 'R' : 'N',
    stars: 1,
    level: 1,
    spent: 0,
    skill: i === 1 ? '碧海凌空' : '',
    shirtNo: starterShirts[i]!,
    clubTag: i === 1 ? '市长杯青苗' : districtTag,
  }))
  return refresh(
    {
      version: 4, ...initialDaily(),
      unlockedRealIds: [],
      seed,
      club: { ...club, stadium: venues[districts.indexOf(club.district)]! },
      season: 1,
      round: 1,
      divisions: [
        [0, 1, 2, 3, 4, 5, 6, 7, 24],
        [8, 9, 10, 11, 12, 13, 14, 15],
        [16, 17, 18, 19, 20, 21, 22, 23], ...upperDivisions(),
      ],
      results: [],
      reports: [],
      roster,
      formation: '4-3-3',
      style: '传控渗透',
      coins: 3000,
      badges: 0,
      free: 0,
      market: [],
      refreshes: 0,
      pity: { elite: 0, orange: 0, legend: 0 },
      captain: false,
      milestones: [false,false,false,false,false],
      award: null,
    },
    true,
  )
}

export function roundsOf(ids: number[]): number {
  const n = ids.length
  return n % 2 === 0 ? (n - 1) * 2 : n * 2
}

export function byeOf(ids: number[], round: number): number | null {
  const n = ids.length
  if (n % 2 === 0 || round < 1 || round > roundsOf(ids)) return null
  const offset = (round - 1) % n
  return ids[(offset + Math.floor(n / 2)) % n]!
}

export function fixtures(ids: number[], round: number): Fixture[] {
  const n = ids.length
  if (round < 1 || round > roundsOf(ids)) return []
  if (n % 2 === 0) {
    const half = n - 1
    const offset = (round - 1) % half
    const ring = [ids[0]!, ...ids.slice(1 + offset), ...ids.slice(1, 1 + offset)]
    return Array.from({ length: n / 2 }, (_, i) => {
      const a = ring[i]!,
        b = ring[n - 1 - i]!
      return ((offset + i) % 2 === 0) !== round > half ? { home: a, away: b } : { home: b, away: a }
    })
  }
  const offset = (round - 1) % n
  return Array.from({ length: (n - 1) / 2 }, (_, k) => {
    const a = ids[(offset + k) % n]!,
      b = ids[(offset + n - 1 - k) % n]!
    return (k % 2 === 0) !== round > n ? { home: a, away: b } : { home: b, away: a }
  })
}

export const leagueOf = (g: Pick<SaveGame,'divisions'>) => g.divisions.findIndex((ids) => ids.includes(0))

export const maxRounds = (g: SaveGame) => roundsOf(g.divisions[leagueOf(g)]!)

export function isPlayerBye(g: SaveGame): boolean {
  const l = leagueOf(g)
  return g.round <= maxRounds(g) && byeOf(g.divisions[l]!, g.round) === 0
}

export function preview(g: SaveGame): Report {
  const { season, round, seed } = g,
    league = leagueOf(g)
  const f = fixtures(g.divisions[league]!, round).find((x) => !x.home || !x.away)!
  const h = team(g, f.home),
    a = team(g, f.away)
  const flavor = matchFlavor(h, a, round, league)
  return {
    ...f,
    season,
    round,
    league,
    events: simulate(h, a, seed, false, flavor?.label),
    styles: [h.style, a.style],
  }
}

export function table(g: SaveGame, league: number) {
  return g.divisions[league]!.map((id) => {
    let wins = 0,
      draws = 0,
      losses = 0,
      scored = 0,
      against = 0
    for (const f of g.results) {
      if (f.home !== id && f.away !== id) continue
      const [a, b] = f.home === id ? f.goals : [f.goals[1], f.goals[0]]
      scored += a
      against += b
      if (a > b) wins++
      else if (a === b) draws++
      else losses++
    }
    return {
      id,
      wins,
      draws,
      losses,
      scored,
      against,
      diff: scored - against,
      pts: wins * 3 + draws,
    }
  }).sort((a, b) => b.pts - a.pts || b.diff - a.diff || b.scored - a.scored || a.id - b.id)
}

function simulateExtraRounds(g: SaveGame, results: Result[], startSeed: number, afterRound: number) {
  let seed = startSeed
  const maxAll = Math.max(...g.divisions.map(roundsOf))
  for (let extra = afterRound + 1; extra <= maxAll; extra++) {
    g.divisions.forEach((ids, league) => {
      if (extra > roundsOf(ids)) return
      for (const f of fixtures(ids, extra)) {
        seed = nextSeed(seed)
        const events = simulate(team(g, f.home), team(g, f.away), seed)
        results.push({ ...f, league, round: extra, goals: events.at(-1)!.stats.goals })
      }
    })
  }
  return seed
}

function seasonEndRewards(g: SaveGame, results: Result[], level: number, isLast: boolean) {
  const teamCount = g.divisions[level]!.length
  const rank = table({ ...g, results }, level).findIndex((t) => t.id === 0) + 1
  const milestones = [...g.milestones]
  const bonus = isLast
    ? (1800 + (teamCount - rank) * 600) * leagueMult[level]! +
      (topBonuses[level]![rank - 1] ?? 0)
    : 0
  const change = !isLast
    ? 0
    : rank <= 2 && level < 4
      ? 1
      : rank > teamCount - 2 && level > 0
        ? -1
        : 0
  let gems = isLast ? topGems[level]![rank-1] ?? 0 : 0
  let milestone = 0
  if (isLast && (change === 1 || (level === 4 && rank === 1)) && !milestones[level]) {
    gems += milestoneGems[level]!
    milestone = milestonePrizes[level]!
    milestones[level] = true
  }
  return { rank, bonus, change, milestone, gems, milestones }
}

export function settle(g: SaveGame, report: Report): SaveGame {
  const total = maxRounds(g)
  if (g.stamina < 10 || report.league !== leagueOf(g) || !fixtures(g.divisions[report.league]!,g.round).some(f=>f.home===report.home && f.away===report.away && (!f.home || !f.away)) || g.round > total || isPlayerBye(g) || report.round !== g.round || report.season !== g.season)
    return g
  const { round, divisions } = g,
    results: Result[] = [...g.results]
  const playedBefore = g.results.filter((r) => r.home === 0 || r.away === 0).length
  let seed = g.seed
  divisions.forEach((ids, league) => {
    if (round > roundsOf(ids)) return
    for (const f of fixtures(ids, round)) {
      seed = nextSeed(seed)
      const events =
        f.home && f.away ? simulate(team(g, f.home), team(g, f.away), seed) : report.events
      results.push({ ...f, league, round, goals: events.at(-1)!.stats.goals })
    }
  })
  const isLast = round === total
  if (isLast) seed = simulateExtraRounds(g, results, seed, round)
  const home = report.home === 0,
    level = report.league
  const [a, b] = report.events.at(-1)!.stats.goals
  const result = home ? a - b : b - a
  const match = matchPrizes[Math.sign(result) + 1]! * leagueMult[level]!
  const ticket = home ? 400 * leagueMult[level]! : 0
  const flavor = matchFlavor(team(g, report.home), team(g, report.away), round, level)
  const flavorBonus = flavor ? Math.round((match + ticket) * flavor.bonusRate) : 0
  const { rank, bonus, change, milestone, gems, milestones } = seasonEndRewards(g, results, level, isLast)
  const growth: string[] = []
  const roster = g.roster.map((p, i) => {
    if (i >= 11 || p.level === 30 || i !== playedBefore % 11) return p
    growth.push(p.name + ' Lv.' + (p.level + 1))
    return { ...p, level: p.level + 1 }
  })
  return refresh(
    {
      ...g,
      results,
      seed,
      round: round + 1,
      roster,
      stamina:g.stamina-10, reports: [report, ...g.reports].slice(0, 50),
      milestones, gems:g.gems+gems,
      coins: g.coins + match + ticket + flavorBonus + bonus + milestone,
      free: g.free + 1,
      award: {
        gems,
        match,
        ticket,
        bonus,
        milestone,
        rank,
        change,
        growth,
        ...(flavor && flavorBonus > 0 ? { flavorLabel: flavor.label, flavorBonus } : {}),
      },
    },
    true,
  )
}

export function settleBye(g: SaveGame): SaveGame {
  if (!isPlayerBye(g)) return g
  const total = maxRounds(g),
    { round, divisions } = g,
    results: Result[] = [...g.results]
  let seed = g.seed
  divisions.forEach((ids, league) => {
    if (round > roundsOf(ids)) return
    for (const f of fixtures(ids, round)) {
      seed = nextSeed(seed)
      const events = simulate(team(g, f.home), team(g, f.away), seed)
      results.push({ ...f, league, round, goals: events.at(-1)!.stats.goals })
    }
  })
  const isLast = round === total
  if (isLast) seed = simulateExtraRounds(g, results, seed, round)
  const level = leagueOf(g)
  const { rank, bonus, change, milestone, gems, milestones } = seasonEndRewards(g, results, level, isLast)
  return refresh(
    {
      ...g,
      results,
      seed,
      round: round + 1,
      milestones, gems:g.gems+gems,
      coins: g.coins + bonus + milestone,
      free: g.free + 1,
      award: { gems, match: 0, ticket: 0, bonus, milestone, rank, change, growth: [] },
    },
    true,
  )
}

export function advance(g: SaveGame): SaveGame {
  if (g.round !== maxRounds(g) + 1) return g
  const divisions: number[][] = g.divisions.map(()=>[])
  for (const l of g.divisions.keys()) {
    const standings = table(g, l)
    const n = standings.length
    standings.forEach(({ id }, i) => {
      const dest = i < 2 && l < 4 ? l + 1 : i >= n - 2 && l > 0 ? l - 1 : l
      divisions[dest]!.push(id)
    })
  }
  if (!divisions.flat().includes(24)) divisions[0]!.push(24)
  const playerIdx = divisions[0]!.indexOf(0)
  if (playerIdx > 0) {
    divisions[0]!.splice(playerIdx, 1)
    divisions[0]!.unshift(0)
  }
  return { ...g, divisions, season: g.season + 1, round: 1, results: [], award: null }
}
