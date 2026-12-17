import type { LeaderboardEntry, SaveGame } from '../../types'
import { leaderboardEntries } from '../../engine/arena'

export interface GameSaveRepository {
  load(): Promise<SaveGame | null>
  save(value: SaveGame | null): Promise<void>
}
export interface LeaderboardGateway {
  fetch(season: number): Promise<LeaderboardEntry[]>
}
export function localLeaderboardGateway(getGame: () => SaveGame | null): LeaderboardGateway {
  return {
    async fetch() {
      const game = getGame()
      return game ? leaderboardEntries(game) : []
    },
  }
}
