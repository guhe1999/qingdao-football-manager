import { arenaClubs, qdWeathers, realClubs } from '../data'
import type { MatchFlavor, Team } from '../types'

const CLASSIC_RIVALS: Readonly<Record<string, string>> = {
  青岛海牛: '岛城中超德比',
  青岛西海岸: '岛城中超德比',
  青岛红狮: '老天泰职业战',
  青岛复力: '青超巅峰战',
  平度永大: '青超巅峰战',
  青岛02黄金一代: '02足协杯致敬战',
}

export function formatPitchName(name: string): string {
  if (name.includes('·')) {
    const tail = name.slice(name.lastIndexOf('·') + 1)
    return tail.length > 4 ? tail.slice(0, 4) : tail
  }
  return name.length > 4 ? name.slice(0, 4) : name
}

export function displayNpcClubName(npcName: string, playerClubName?: string): string {
  const trimmed = playerClubName?.trim()
  if (trimmed && npcName === trimmed) return npcName + '(本队)'
  return npcName
}

export function isDuplicateClubName(input: string): boolean {
  const trimmed = input.trim()
  if (!trimmed) return false
  return realClubs.some((c) => c.name === trimmed) || arenaClubs.some((c) => c[1] === trimmed)
}

export function ambientWeather(seed: number): string {
  return qdWeathers[Math.abs(seed) % qdWeathers.length]!
}

function stripDisambiguation(name: string): string {
  return name.endsWith('(本队)') ? name.slice(0, -4) : name
}

export function matchFlavor(home: Team, away: Team, round: number, league: number): MatchFlavor | null {
  if (league < 0) return null
  const opponent = home.id === 0 ? away : away.id === 0 ? home : null
  if (!opponent) return null
  const cleanName = stripDisambiguation(opponent.name)
  const classicLabel = CLASSIC_RIVALS[cleanName]
  if (classicLabel) {
    return { kind: 'classic', label: classicLabel, bonusRate: 0.2 }
  }
  if (round === 7 || round === 8) {
    return { kind: 'beerfest', label: '啤酒节狂欢夜赛', bonusRate: 0.2 }
  }
  if (home.district === away.district) {
    const shortDistrict = home.district.replace('新区', '')
    return { kind: 'derby', label: `${shortDistrict}同区德比`, bonusRate: 0.15 }
  }
  return null
}
