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
  realId?: string | undefined
  shirtNo?: number | undefined
  clubTag?: string | undefined
  bio?: string | undefined
}
export interface RealPlayerTemplate {
  realId: string
  name: string
  role: Role
  grade: Grade
  base: number
  shirtNo: number
  clubTag: string
  skill: string
  bio: string
}
export interface RealClubDef {
  id: number
  district: number
  name: string
  ovr: number
  stadium: string
  colors?: [string, string]
  coach?: string | undefined
  signatureLineup?: readonly string[]
}
export interface MatchFlavor {
  kind: 'classic' | 'derby' | 'beerfest'
  label: string
  bonusRate: number
}
export interface ChronicleCard {
  title: string
  subtitle: string
  body: string
}
export type StadiumSilhouetteKind = 'tiantai' | 'qingchun' | 'diamond' | 'modern' | 'bowl' | 'park'
export interface DistrictMeta {
  name: string
  stadium: string
  coords: string
  built: string
  landmark: string
  presetName: string
  colors: [string, string]
  silhouette: StadiumSilhouetteKind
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
  coach?: string | undefined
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
export type GoalTemplate = 'wing_cross' | 'through_one_on_one' | 'arc_long_shot' | 'corner_header' | 'counter_one_two' | 'cut_inside_curler'
export type HighlightOutcome = 'goal' | 'save' | 'post' | 'miss'
export interface GoalClip {
  template: GoalTemplate
  scorer: {name:string; number:number}
  assist: {name:string; number:number}
}
export interface HighlightClip {
  outcome: HighlightOutcome
  attackSide: 0 | 1
  template: GoalTemplate
  shooter: { name: string; number: number }
  assist: { name: string; number: number }
  keeper?: { name: string; number: number } | undefined
}
export interface MatchEvent {
  goal?: GoalClip | undefined
  highlight?: HighlightClip | undefined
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
export interface ScoutTask {
  players: Player[]
  completesAtMs: number
  durationMs: number
  debut: boolean
}
export interface Reward {coins:number; gems:number}
export interface LeaderboardEntry {
  id: number
  name: string
  district: string
  colors: [string, string]
  rank: number
  ovr: number
  style: Style
  joinedOrder: number
  isPlayer: boolean
}
export interface SaveGameV3 extends SaveGameBase {
  version:3
  award:(Award & {gems:number}) | null
  gems:number
  stamina:number
  staminaBuysToday:number
  lastNoonKey:string
  clockFloorMs:number
  arena:{rank:number; bestRank:number; triesLeft:number; buysToday:number; rivalSeed:number; ladder:number[]; cooldowns:Record<string,number>}
  scout:{
    tasks:Record<Pool,ScoutTask|null>
    quotaLeft:Record<Pool,number>
    buysToday:Record<Pool,number>
  }
  dailyNotice:Reward|null
}
export interface SaveGameV4 extends Omit<SaveGameV3, 'version' | 'award'> {
  version: 4
  award: (Award & { gems: number; flavorLabel?: string | undefined; flavorBonus?: number | undefined }) | null
  unlockedRealIds: string[]
}
export type SaveGame = SaveGameV4
