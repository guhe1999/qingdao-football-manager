import { z } from 'zod'
import { captains, districts, formations, grades, roles, styles, venues } from '../../data'
import type { SaveGameV1 } from '../../types'
import { fixtures } from '../../engine/leagueScheduler'
const int = z.int().nonnegative()
const name = z.string().trim().min(1).max(14)
const color = z.string().regex(/^#[a-fA-F0-9]{6}$/)
const team = int.max(23),
  league = int.max(2),
  round = int.min(1).max(14)
const player = z.object({
  name: name.max(7),
  role: z.enum(roles),
  grade: z.enum(grades),
  base: int.min(1).max(150),
  level: int.min(1).max(30),
  stars: int.min(1).max(5),
  spent: int.max(10000),
  skill: z.string().max(12),
})
const pair = z.tuple([int, int])
const event = z.object({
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
  ratings: z.array(z.object({ name, score: z.number().min(0).max(10) })).length(3),
})
const fixture = z.object({ home: team, away: team, round, league })
const report = fixture
  .extend({
    season: int.positive(),
    styles: z.tuple([z.enum(styles), z.enum(styles)]),
    events: z.array(event).min(19).max(24),
  })
  .refine(
    (r) =>
      (r.home === 0) !== (r.away === 0) &&
      r.events[0]?.virtualTimeMs === 0 &&
      r.events.at(-1)?.virtualTimeMs === 58000 &&
      r.events.every((e, i) => {
        const s = e.stats
        return (
          (!i || e.virtualTimeMs > r.events[i - 1]!.virtualTimeMs) &&
          s.possession[0] + s.possession[1] === 100 &&
          s.goals.every((v, k) => v <= s.target[k]! && s.target[k]! <= s.shots[k]!)
        )
      }),
  )
const schema = z
  .object({
    version: z.literal(1),
    seed: int.max(4294967295),
    season: int.positive(),
    round: int.min(1).max(15),
    club: z.object({
      name,
      district: z.enum(districts),
      colors: z.tuple([color, color]),
      stadium: z.enum(venues),
    }),
    divisions: z.array(z.array(team).length(8)).length(3),
    results: z.array(fixture.extend({ goals: pair })).max(168),
    reports: z.array(report).max(50),
    roster: z.array(player).min(11).max(5000),
    formation: z.enum(formations),
    style: z.enum(styles),
    coins: int,
    badges: int,
    free: int,
    market: z.array(player).max(6),
    refreshes: int,
    pity: z.object({ elite: int.max(9), orange: int.max(29), legend: int.max(34) }),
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
      g.club.stadium !== venues[districts.indexOf(g.club.district)]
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
const current = 1
const migrations: Record<number, (old: unknown) => unknown> = {}
export function migrate(raw: unknown): SaveGameV1 {
  let version = z.object({ version: int }).parse(raw).version
  while (version < current) {
    const step = migrations[version++]
    if (!step) throw Error('暂不支持这个存档版本')
    raw = step(raw)
  }
  return schema.parse(raw)
}
