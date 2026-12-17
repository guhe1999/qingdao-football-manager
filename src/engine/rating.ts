import type { Formation, Lines, Player, Role, SaveGame, Style, Team } from '../types'
import {
  districts,
  given,
  palette,
  realClubs,
  realPlayerById,
  roles,
  styles,
  surnames,
} from '../data'
import { displayNpcClubName } from './matchFlavor'

export function rows(formation: Formation): Role[][] {
  const numbers = formation.split('-').reverse().map(Number)
  return [
    ...numbers.map((n, i) =>
      Array<Role>(n).fill(i === 0 ? 'ATK' : i === numbers.length - 1 ? 'DEF' : 'MID'),
    ),
    ['GK' as const],
  ]
}
export function fit(role: Role, target: Role) {
  if (role === target) return 1
  if (role === 'GK' || target === 'GK') return 0.55
  return Math.abs(roles.indexOf(role) - roles.indexOf(target)) === 1 ? 0.85 : 0.55
}
export function counter(a: Style, b: Style) {
  return a === b ? 1 : styles[(styles.indexOf(a) + 1) % 3] === b ? 1.12 : 0.94
}
export function ovr(p: Player) {
  return Math.round((p.base + (p.level - 1) * 1.45) * (1 + (p.stars - 1) * 0.1))
}
export function attributesOf(p: Player) {
  const n = ovr(p)
  return roles.map((r) =>
    Math.round(
      n *
        (p.role === r
          ? 1
          : r === 'GK' || p.role === 'GK'
            ? 0.22
            : fit(p.role, r) === 0.85
              ? 0.89
              : 0.66),
    ),
  )
}
export function effective(p: Player, r: Role) {
  return Math.round(attributesOf(p)[roles.indexOf(r)]! * fit(p.role, r))
}
// Rectangular Hungarian assignment. Rows are slots, columns are available players.
export function best(roster: Player[], formation: Formation) {
  const slots = rows(formation).flat(),
    n = roster.length
  const costs = slots.map((r) => roster.map((p) => -effective(p, r)))
  const zeros = () => new Array<number>(n + 1).fill(0)
  const u = zeros(),
    v = zeros(),
    assigned = zeros(),
    prev = zeros()
  for (let i = 1; i <= slots.length; i++) {
    assigned[0] = i
    let j = 0
    const used = new Set<number>(),
      min = zeros().fill(Infinity)
    do {
      used.add(j)
      const row = assigned[j]!
      let delta = Infinity,
        next = 0
      for (let k = 1; k <= n; k++)
        if (!used.has(k)) {
          const c = costs[row - 1]![k - 1]! - u[row]! - v[k]!
          if (c < min[k]!) {
            min[k] = c
            prev[k] = j
          }
          if (min[k]! < delta) {
            delta = min[k]!
            next = k
          }
        }
      for (let k = 0; k <= n; k++) {
        const a = assigned[k]!
        if (used.has(k)) {
          u[a] = u[a]! + delta
          v[k] = v[k]! - delta
        } else min[k] = min[k]! - delta
      }
      j = next
    } while (assigned[j] !== 0)
    do {
      const from = prev[j]!
      assigned[j] = assigned[from]!
      j = from
    } while (j !== 0)
  }
  const sorted = slots.map((_, i) => roster[assigned.indexOf(i + 1, 1) - 1]!)
  return sorted.concat(roster.filter((p) => !sorted.includes(p)))
}
const defaultShirt = [11, 9, 7, 10, 8, 6, 3, 4, 5, 2, 1]

export function buildNpcLineup(
  id: number,
  total: number,
  signatureLineup?: readonly string[],
): Player[] {
  const slots = rows('4-3-3').flat()
  return slots.map((role, i): Player => {
    const base = Math.floor(total / 11) + (i < total % 11 ? 1 : 0)
    const realId = signatureLineup?.[i]
    const tpl = realId ? realPlayerById[realId] : undefined
    if (tpl) {
      return {
        role,
        name: tpl.name,
        base,
        grade: tpl.grade,
        level: 1,
        stars: 1,
        spent: 0,
        skill: tpl.skill,
        realId: tpl.realId,
        shirtNo: tpl.shirtNo,
        clubTag: tpl.clubTag,
        bio: tpl.bio,
      }
    }
    return {
      role,
      name: surnames[(id * 7 + i) % surnames.length]! + given[(id + 3 * i) % given.length]!,
      base,
      grade: 'R',
      level: 1,
      stars: 1,
      spent: 0,
      skill: '',
      shirtNo: defaultShirt[i]!,
    }
  })
}

export function team(g: SaveGame, id: number): Team {
  if (id === 0) {
    const slots = rows(g.formation).flat(),
      lineup = g.roster.slice(0, 11)
    const lines: Lines = { ATK: 0, MID: 0, DEF: 0, GK: 0 }
    lineup.forEach((p, i) => {
      const r = slots[i]!
      lines[r] += effective(p, r)
    })
    const total = Object.values(lines).reduce((a, b) => a + b, 0)
    for (const r of roles) lines[r] = Math.round(lines[r] / slots.filter((s) => s === r).length)
    return { ...g.club, id, style: g.style, lines, ovr: total, lineup }
  }
  return nativeTeam(id, undefined, g.club.name)
}
export function nativeTeam(id: number, rating?: number, playerClubName?: string): Team {
  const club = realClubs[id - 1]!
  const total = rating ?? club.ovr
  const style = styles[id % 3]!
  const lineup = buildNpcLineup(id, total, club.signatureLineup)
  const avg = total / 11,
    shift = (id % 9) - 4
  const lines = {
    ATK: Math.round(avg + shift),
    MID: Math.round(avg),
    DEF: Math.round(avg - shift),
    GK: Math.round(avg),
  }
  const primary = palette[id % 6]!
  const altIdx = (id + 2 + Math.floor(id / 6)) % palette.length
  const fallbackColors: [string, string] = [
    primary,
    palette[altIdx] === primary ? palette[(altIdx + 1) % palette.length]! : palette[altIdx]!,
  ]
  return {
    id,
    name: displayNpcClubName(club.name, playerClubName),
    ovr: total,
    district: districts[club.district]!,
    stadium: club.stadium,
    style,
    colors: club.colors ?? fallbackColors,
    lines,
    lineup,
    ...(club.coach ? { coach: club.coach } : {}),
  }
}
