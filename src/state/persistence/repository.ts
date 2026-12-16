import type { SaveGameV1 } from '../../types'
export interface GameSaveRepository {
  load(): Promise<SaveGameV1 | null>
  save(value: SaveGameV1 | null): Promise<void>
}
export interface LeaderboardGateway {
  fetch(season: number): Promise<{ club: string; points: number }[]>
}
