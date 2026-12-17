import type { SaveGame } from '../../types'
export interface GameSaveRepository {
  load(): Promise<SaveGame | null>
  save(value: SaveGame | null): Promise<void>
}
export interface LeaderboardGateway {
  fetch(season: number): Promise<{ club: string; points: number }[]>
}
