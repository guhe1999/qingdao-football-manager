import { grades, prices } from '../data'
import type { Player, SaveGameV1 } from '../types'
export const value = (p: Player) => prices[grades.indexOf(p.grade)]!
export const refund = (p: Player) => value(p) + Math.floor(p.spent * 0.8)
export const cost = (p: Player) => 50 + p.level * 10 + grades.indexOf(p.grade) * 20
export const starCost = (p: Player) => ({ badges: 4 * p.stars, coins: 700 * p.stars })
export function train(g: SaveGameV1, index: number, action: 'level' | 'star' | 'release') {
  const p = g.roster[index]
  if (!p) return g
  const roster = [...g.roster]
  if (action === 'release') {
    if (index < 11) return g
    roster.splice(index, 1)
    return { ...g, roster, coins: g.coins + refund(p) }
  }
  const star = action === 'star',
    fee = star ? starCost(p) : { coins: cost(p), badges: 0 }
  if ((star ? p.stars >= 5 : p.level >= 30) || g.badges < fee.badges || g.coins < fee.coins)
    return g
  roster[index] = star
    ? { ...p, stars: p.stars + 1 }
    : { ...p, level: p.level + 1, spent: p.spent + fee.coins }
  return { ...g, roster, coins: g.coins - fee.coins, badges: g.badges - fee.badges }
}
