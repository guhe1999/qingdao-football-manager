export type Role = 'ATK' | 'MID' | 'DEF' | 'GK'
export type Grade = 'N' | 'R' | 'SR' | 'SSR' | 'UR'
export type Formation = '4-4-2' | '4-3-3' | '4-2-3-1' | '3-5-2' | '5-3-2' | '4-5-1'
export type Style = '传控渗透' | '防守反击' | '边路快攻'
export type Lines = Record<Role, number>
export type Pool = 'community' | 'elite' | 'legend'
export interface Player {
  name: string
  role: Role
  grade: Grade
  base: number
  level: number
  stars: number
  spent: number
  skill: string
}
export interface Club {
  name: string
  district: string
  colors: [string, string]
  stadium: string
}
export interface Team extends Club {
  id: number
  style: Style
  lines: Lines
  ovr: number
  lineup: Player[]
}
export interface Fixture {
  home: number
  away: number
}
export interface Result extends Fixture {
  round: number
  league: number
  goals: [number, number]
}
export type Pair = [number, number]
export interface Stats {
  goals: Pair
  possession: Pair
  shots: Pair
  target: Pair
  corners: Pair
  cards: Pair
}
export type Kind =
  'start' | 'half' | 'end' | 'goal' | 'save' | 'corner' | 'yellow' | 'skill' | 'attack'
export interface MatchEvent {
  minute: number
  virtualTimeMs: number
  kind: Kind
  side: 0 | 1 | null
  text: string
  stats: Stats
  ratings: { name: string; score: number }[]
}
export interface Report extends Fixture {
  season: number
  round: number
  league: number
  events: MatchEvent[]
  styles: [Style, Style]
}
export interface Award {
  match: number
  ticket: number
  bonus: number
  milestone: number
  rank: number
  change: number
  growth: string[]
}
export interface SaveGameBase {
  seed: number
  club: Club
  season: number
  round: number
  divisions: number[][]
  results: Result[]
  reports: Report[]
  roster: Player[]
  formation: Formation
  style: Style
  coins: number
  badges: number
  free: number
  market: Player[]
  refreshes: number
  pity: { elite: number; orange: number; legend: number }
  captain: boolean
  milestones: boolean[]
  award: Award | null
}
export interface SaveGameV1 extends SaveGameBase {
  version: 1
}
export interface SaveGameV2 extends SaveGameBase {
  version: 2
}
export type SaveGame = SaveGameV2
