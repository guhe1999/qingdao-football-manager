import { create } from 'zustand'
import type { SaveGameV1 } from '../types'
import { repository } from './persistence/indexedDbRepo'
const repo = repository()
interface State {
  game: SaveGameV1 | null
  status: 'loading' | 'ready' | 'damaged' | 'conflict'
  pending: number
}
export const useGame = create<State>(() => ({ game: null, status: 'loading', pending: 0 }))
export async function boot() {
  try {
    useGame.setState({ game: await repo.load(), status: 'ready' })
  } catch {
    useGame.setState({ status: 'damaged' })
  }
}
let queue = Promise.resolve()
export function commit(game: SaveGameV1 | null) {
  const { status, pending } = useGame.getState()
  if (status === 'loading' || status === 'conflict') return
  useGame.setState({ game, pending: pending + 1, status: 'ready' })
  queue = queue.then(async () => {
    if (useGame.getState().status === 'conflict') return
    try {
      await repo.save(game)
      useGame.setState((s) => ({ pending: s.pending - 1 }))
    } catch {
      useGame.setState({ status: 'conflict' })
    }
  })
}
