import { z } from 'zod'
import {
  upperDivisions,
  milestoneGems,
  goalTemplates,
  captains,
  districts,
  formations,
  grades,
  legacyVenues,
  realPlayerByName,
  roles,
  styles,
  venues,
} from '../../data'
import { initialDaily } from '../../engine/dailyEngine'
import { createLadder, isValidLadder } from '../../engine/arena'
import { simulate } from '../../engine/matchSimulator'
import { nextSeed } from '../../engine/rng'
import { team } from '../../engine/rating'
import { scoutDuration } from '../../engine/scoutEngine'
import type { SaveGame, SaveGameBase, SaveGameV3 } from '../../types'
import { fixtures, leagueOf, roundsOf } from '../../engine/leagueScheduler'

const int = z.int().nonnegative()
const clubName = z.string().trim().min(1).max(16)
const playerName = z.string().trim().min(1).max(12)
const color = z.string().regex(/^#[a-fA-F0-9]{6}$/)
const league = int.max(2)
const allVenues = Array.from(new Set([...venues, ...legacyVenues])) as [string, ...string[]]

function matchesDistrictVenue(district: string, stadium: string, allowLegacy: boolean) {
  const idx = districts.indexOf(district)
  if (idx < 0) return false
  return stadium === venues[idx] || (allowLegacy && stadium === legacyVenues[idx])
}

const player = z.object({
  name: playerName,
  role: z.enum(roles),
  grade: z.enum(grades),
  base: int.min(1).max(150),
  level: int.min(1).max(30),
  stars: int.min(1).max(5),
  spent: int.max(10000),
  skill: z.string().max(16),
  realId: z.string().max(40).optional(),
  shirtNo: int.min(1).max(99).optional(),
  clubTag: z.string().max(12).optional(),
  bio: z.string().max(40).optional(),
})
const pair = z.tuple([int, int])
const actor = z.object({ name: playerName, number: int.min(1).max(99) })
const highlightSchema = z.object({
  outcome: z.enum(['goal', 'save', 'post', 'miss']),
  attackSide: z.union([z.literal(0), z.literal(1)]),
  template: z.enum(goalTemplates),
  shooter: actor,
  assist: actor,
  keeper: actor.optional(),
})
const event = z.object({
  goal: z
    .object({
      template: z.enum(goalTemplates),
      scorer: actor,
      assist: actor,
    })
    .optional(),
  highlight: highlightSchema.optional(),
  minute: int.max(90),
  virtualTimeMs: int.max(58000),
  kind: z.enum(['start', 'half', 'end', 'goal', 'save', 'corner', 'yellow', 'skill', 'attack']),
  side: z.union([z.literal(0), z.literal(1), z.null()]),
  text: z.string().max(160),
  stats: z.object({
    goals: pair,
    possession: pair,
    shots: pair,
    target: pair,
    corners: pair,
    cards: pair,
  }),
  ratings: z.array(z.object({ name: playerName, score: z.number().min(0).max(10) })).length(3),
})
const clubSchemaLegacy = z.object({
  name: clubName,
  district: z.enum(districts),
  colors: z.tuple([color, color]),
  stadium: z.enum(allVenues),
})
const clubSchemaV4 = z.object({
  name: clubName,
  district: z.enum(districts),
  colors: z.tuple([color, color]),
  stadium: z.enum(venues),
})
const pitySchema = z.object({ elite: int.max(9), orange: int.max(29), legend: int.max(34) })

function validReportEvents(r: {
  home: number
  away: number
  events: z.infer<typeof event>[]
}) {
  return (
    (r.home === 0) !== (r.away === 0) &&
    r.events[0]?.virtualTimeMs === 0 &&
    r.events.at(-1)?.virtualTimeMs === 58000 &&
    r.events.every((e, i) => {
      const s = e.stats
      return (
        (!e.goal || (e.kind === 'goal' && e.goal.assist.number !== e.goal.scorer.number)) &&
        (!e.highlight ||
          (e.highlight.assist.number !== e.highlight.shooter.number &&
            ((e.highlight.outcome === 'goal' &&
              e.kind === 'goal' &&
              e.side === e.highlight.attackSide) ||
              (e.highlight.outcome === 'save' &&
                e.kind === 'save' &&
                e.side !== null &&
                e.side !== e.highlight.attackSide) ||
              ((e.highlight.outcome === 'post' || e.highlight.outcome === 'miss') &&
                e.kind === 'attack' &&
                e.side === e.highlight.attackSide)))) &&
        (e.kind !== 'goal' || e.side !== null) &&
        (!i || e.virtualTimeMs > r.events[i - 1]!.virtualTimeMs) &&
        s.possession[0] + s.possession[1] === 100 &&
        s.goals.every((v, k) => v <= s.target[k]! && s.target[k]! <= s.shots[k]!)
      )
    })
  )
}

const teamV1 = int.max(23),
  roundV1 = int.min(1).max(14)
const fixtureV1 = z.object({ home: teamV1, away: teamV1, round: roundV1, league })
const reportV1 = fixtureV1
  .extend({
    season: int.positive(),
    styles: z.tuple([z.enum(styles), z.enum(styles)]),
    events: z.array(event).min(19).max(24),
  })
  .refine(validReportEvents)

const schemaV1 = z
  .object({
    version: z.literal(1),
    seed: int.max(4294967295),
    season: int.positive(),
    round: int.min(1).max(15),
    club: clubSchemaLegacy,
    divisions: z.array(z.array(teamV1).length(8)).length(3),
    results: z.array(fixtureV1.extend({ goals: pair })).max(168),
    reports: z.array(reportV1).max(50),
    roster: z.array(player).min(11).max(5000),
    formation: z.enum(formations),
    style: z.enum(styles),
    coins: int,
    badges: int,
    free: int,
    market: z.array(player).max(6),
    refreshes: int,
    pity: pitySchema,
    captain: z.boolean(),
    milestones: z.array(z.boolean()).length(3),
    award: z
      .object({
        match: int,
        ticket: int,
        bonus: int,
        milestone: int,
        rank: int.min(1).max(8),
        change: z.int().min(-1).max(1),
        growth: z.array(z.string().max(32)).max(11),
      })
      .nullable(),
  })
  .refine((g) => {
    if (g.divisions.length !== 3 || g.divisions.some((d) => d.length !== 8)) return false
    if (
      new Set(g.divisions.flat()).size !== 24 ||
      new Set(g.roster.map((p) => p.name)).size !== g.roster.length ||
      !matchesDistrictVenue(g.club.district, g.club.stadium, true)
    )
      return false
    if (
      !g.captain &&
      (g.pity.elite || g.pity.orange || g.roster.some((p) => captains.includes(p.name)))
    )
      return false
    if (
      g.reports.some(
        (r, i) => (r.season - 1) * 14 + r.round !== (g.season - 1) * 14 + g.round - 1 - i,
      )
    )
      return false
    if (
      g.results.length !== (g.round - 1) * 12 ||
      Boolean(g.award) !== g.round > 1 ||
      g.reports.length !== Math.min(50, (g.season - 1) * 14 + g.round - 1)
    )
      return false
    return g.results.every((f, i) => {
      const r = Math.floor(i / 12) + 1,
        l = Math.floor((i % 12) / 4)
      const expected = fixtures(g.divisions[l]!, r)[i % 4]!
      if (r !== f.round || l !== f.league || expected.home !== f.home || expected.away !== f.away)
        return false
      if (f.home && f.away) return true
      const rep = g.reports[g.round - 1 - r]!
      return (
        rep.season === g.season &&
        rep.round === r &&
        rep.home === f.home &&
        rep.away === f.away &&
        rep.league === l &&
        String(rep.events.at(-1)!.stats.goals) === String(f.goals)
      )
    })
  })

const seq8Desc = Array.from({ length: 14 }, (_, i) => 14 - i)
const seq9DescList = Array.from({ length: 9 }, (_, b) =>
  Array.from({ length: 18 }, (_, i) => 18 - i).filter((r) => r !== b + 1 && r !== b + 10),
)

function matchesSeasonSchedule(roundsDesc: number[], divLeague: number, truncated: boolean) {
  const matches = (seq: number[]) =>
    (truncated ? roundsDesc.length <= seq.length : roundsDesc.length === seq.length) &&
    roundsDesc.every((r, i) => r === seq[i])
  if (divLeague > 0) return matches(seq8Desc)
  return matches(seq8Desc) || seq9DescList.some(matches)
}

const teamV2 = int.max(24),
  roundV2 = int.min(1).max(18)
const fixtureV2 = z.object({ home: teamV2, away: teamV2, round: roundV2, league })
const reportV2 = fixtureV2
  .extend({
    season: int.positive(),
    styles: z.tuple([z.enum(styles), z.enum(styles)]),
    events: z.array(event).min(19).max(24),
  })
  .refine(validReportEvents)

const schemaV2 = z
  .object({
    version: z.literal(2),
    seed: int.max(4294967295),
    season: int.positive(),
    round: int.min(1).max(19),
    club: clubSchemaLegacy,
    divisions: z.array(z.array(teamV2).min(8).max(9)).length(3),
    results: z.array(fixtureV2.extend({ goals: pair })).max(184),
    reports: z.array(reportV2).max(50),
    roster: z.array(player).min(11).max(5000),
    formation: z.enum(formations),
    style: z.enum(styles),
    coins: int,
    badges: int,
    free: int,
    market: z.array(player).max(6),
    refreshes: int,
    pity: pitySchema,
    captain: z.boolean(),
    milestones: z.array(z.boolean()).length(3),
    award: z
      .object({
        match: int,
        ticket: int,
        bonus: int,
        milestone: int,
        rank: int.min(1).max(9),
        change: z.int().min(-1).max(1),
        growth: z.array(z.string().max(32)).max(11),
      })
      .nullable(),
  })
  .refine((g) => validSchedule(g, true))

function validSchedule(g: SaveGameBase, allowLegacyVenue: boolean) {
  if (g.divisions.slice(1).some((d) => d.length !== 8)) return false
  const flat = g.divisions.flat()
  if (new Set(flat).size !== flat.length) return false
  if (g.divisions[0]!.length === 8 && flat.includes(24)) return false
  if (
    new Set(g.roster.map((p) => p.name)).size !== g.roster.length ||
    !matchesDistrictVenue(g.club.district, g.club.stadium, allowLegacyVenue)
  )
    return false
  if (
    !g.captain &&
    (g.pity.elite || g.pity.orange || g.roster.some((p) => captains.includes(p.name)))
  )
    return false

  const playerLeague = leagueOf(g)
  if (playerLeague < 0) return false
  const totalRounds = roundsOf(g.divisions[playerLeague]!)
  if (g.round > totalRounds + 1) return false
  if (Boolean(g.award) !== g.round > 1) return false
  if (g.award && g.award.rank > g.divisions[playerLeague]!.length) return false

  const maxAll = Math.max(...g.divisions.map(roundsOf))
  const settledLimit = g.round === totalRounds + 1 ? maxAll : g.round - 1
  const expectedResults: { round: number; league: number; home: number; away: number }[] = []
  for (let r = 1; r <= settledLimit; r++) {
    for (let l = 0; l < g.divisions.length; l++) {
      if (r > roundsOf(g.divisions[l]!)) continue
      for (const f of fixtures(g.divisions[l]!, r))
        expectedResults.push({ round: r, league: l, home: f.home, away: f.away })
    }
  }
  if (g.results.length !== expectedResults.length) return false
  for (let i = 0; i < g.results.length; i++) {
    const f = g.results[i]!,
      exp = expectedResults[i]!
    if (f.round !== exp.round || f.league !== exp.league || f.home !== exp.home || f.away !== exp.away)
      return false
  }

  const currentPlayerResults = g.results.filter((f) => !f.home || !f.away).reverse()
  if (g.reports.length < currentPlayerResults.length) return false
  for (let i = 0; i < currentPlayerResults.length; i++) {
    const rep = g.reports[i]!,
      f = currentPlayerResults[i]!
    if (
      rep.season !== g.season ||
      rep.round !== f.round ||
      rep.league !== f.league ||
      rep.home !== f.home ||
      rep.away !== f.away ||
      String(rep.events.at(-1)!.stats.goals) !== String(f.goals)
    )
      return false
  }

  const hist = g.reports.slice(currentPlayerResults.length)
  if (g.season === 1) return hist.length === 0
  if (hist.length === 0 || hist[0]!.season !== g.season - 1) return false

  const groups: { season: number; league: number; rounds: number[] }[] = []
  for (const r of hist) {
    if (r.season >= g.season) return false
    const last = groups.at(-1)
    if (!last || last.season !== r.season) {
      if (last && last.season - 1 !== r.season) return false
      groups.push({ season: r.season, league: r.league, rounds: [r.round] })
    } else {
      if (last.league !== r.league) return false
      last.rounds.push(r.round)
    }
  }
  if (g.reports.length < 50 && groups.at(-1)!.season !== 1) return false
  return groups.every((group, idx) => {
    const truncated = idx === groups.length - 1 && g.reports.length === 50
    return matchesSeasonSchedule(group.rounds, group.league, truncated)
  })
}

const fixtureV3 = fixtureV2.extend({ home: int.max(40), away: int.max(40), league: int.max(4) })
const reportV3 = fixtureV3
  .extend({
    season: int.positive(),
    styles: z.tuple([z.enum(styles), z.enum(styles)]),
    events: z.array(event).min(19).max(24),
  })
  .refine(validReportEvents)
const task = z
  .object({
    players: z.array(player).min(1).max(5),
    completesAtMs: int,
    durationMs: int,
    debut: z.boolean(),
  })
  .nullable()
const counts = z.object({ community: int, elite: int, legend: int })
const rank = int.min(1).max(100)

const arenaSchema = z
  .object({
    rank,
    bestRank: rank,
    triesLeft: int.max(14),
    buysToday: int.max(3),
    rivalSeed: int.max(4294967295),
    ladder: z.array(int.max(99)).length(100).optional(),
    cooldowns: z.record(z.string().regex(/^[1-9]\d?$/), int).optional(),
  })
  .transform((a) => ({
    ...a,
    ladder: a.ladder ?? createLadder(a.rank),
    cooldowns: a.cooldowns ?? {},
  }))

function validV3Plus(g: SaveGameV3 | SaveGame) {
  const { arena, scout } = g
  if (
    arena.bestRank > arena.rank ||
    arena.triesLeft > 5 + 3 * arena.buysToday ||
    !isValidLadder(arena.ladder, arena.rank)
  )
    return false
  return (['community', 'elite', 'legend'] as const).every((pool) => {
    const t = scout.tasks[pool]
    if (scout.quotaLeft[pool] > (scout.buysToday[pool] ? 5 : 10)) return false
    if (!t) return true
    if ((pool === 'legend' && !g.milestones[0]) || (pool === 'elite' && !g.captain)) return false
    if (t.debut && (pool !== 'elite' || t.players[0]!.name !== captains[districts.indexOf(g.club.district)]))
      return false
    const n = t.players.length
    return (
      (n === 1 || (n === 5 && pool !== 'community')) &&
      t.durationMs === scoutDuration(pool, n, t.debut) &&
      t.completesAtMs <= g.clockFloorMs + t.durationMs
    )
  })
}

const v3Shape = {
  ...schemaV2.shape,
  version: z.literal(3),
  divisions: z.array(z.array(int.max(40)).min(8).max(9)).length(5),
  reports: z.array(reportV3).max(50),
  results: z.array(fixtureV3.extend({ goals: pair })).max(296),
  milestones: z.array(z.boolean()).length(5),
  award: schemaV2.shape.award.unwrap().extend({ gems: int }).nullable(),
  gems: int,
  stamina: int.max(150),
  staminaBuysToday: int,
  lastNoonKey: z.union([z.literal(''), z.iso.date()]),
  clockFloorMs: int,
  arena: arenaSchema,
  scout: z.object({
    tasks: z.object({ community: task, elite: task, legend: task }),
    quotaLeft: counts,
    buysToday: counts,
  }),
  dailyNotice: z.object({ coins: int, gems: int }).nullable(),
}

export const schemaV3 = z
  .object(v3Shape)
  .refine((g) => validSchedule(g, true))
  .refine((g) => validV3Plus(g as SaveGameV3))

export const schemaV4 = z
  .object({
    ...v3Shape,
    version: z.literal(4),
    club: clubSchemaV4,
    award: schemaV2.shape.award
      .unwrap()
      .extend({
        gems: int,
        flavorLabel: z.string().max(32).optional(),
        flavorBonus: int.optional(),
      })
      .nullable(),
    unlockedRealIds: z
      .array(z.string().max(40))
      .max(500)
      .refine((ids) => new Set(ids).size === ids.length),
  })
  .refine((g) => validSchedule(g, false))
  .refine((g) => validV3Plus(g as SaveGame))

function upgradeV2(raw: unknown): SaveGameV3 {
  const old = schemaV2.parse(raw)
  const gems = old.milestones.reduce((sum, earned, i) => sum + (earned ? milestoneGems[i]! : 0), 120)
  const promote = leagueOf(old) === 2 && old.round === 15 && old.award && old.award.rank <= 2
  const game: SaveGameV3 = {
    ...old,
    version: 3,
    ...initialDaily(gems),
    divisions: [...old.divisions, ...upperDivisions()],
    milestones: [...old.milestones, false, false],
    award: old.award ? { ...old.award, change: promote ? 1 : old.award.change, gems: 0 } : null,
  }
  const pseudoV4: SaveGame = { ...game, version: 4, unlockedRealIds: [] }
  let seed = old.seed ^ 0x56334d49
  for (let round = 1; round < old.round && round <= 14; round++) {
    for (const leagueIdx of [3, 4]) {
      for (const f of fixtures(game.divisions[leagueIdx]!, round)) {
        seed = nextSeed(seed)
        const events = simulate(team(pseudoV4, f.home), team(pseudoV4, f.away), seed)
        game.results.push({ ...f, league: leagueIdx, round, goals: events.at(-1)!.stats.goals })
      }
    }
  }
  game.results.sort((a, b) => a.round - b.round || a.league - b.league)
  return game
}

function upgradeV3(raw: unknown): SaveGame {
  const old = schemaV3.parse(raw)
  const districtIdx = districts.indexOf(old.club.district)
  const unlocked = new Set<string>()
  for (const p of old.roster) {
    const id = p.realId ?? realPlayerByName[p.name]?.realId
    if (id) unlocked.add(id)
  }
  return {
    ...old,
    version: 4,
    club: {
      ...old.club,
      stadium: venues[districtIdx]!,
    },
    unlockedRealIds: [...unlocked],
  }
}

const current = 4
const migrations: Record<number, (old: unknown) => unknown> = {
  3: upgradeV3,
  2: upgradeV2,
  1: (old) => ({ ...schemaV1.parse(old), version: 2 }),
}

export function migrate(raw: unknown): SaveGame {
  let version = z.object({ version: int }).parse(raw).version
  while (version < current) {
    const step = migrations[version++]
    if (!step) throw Error('暂不支持这个存档版本')
    raw = step(raw)
  }
  return schemaV4.parse(raw) as SaveGame
}
