import { create } from 'zustand'
import type { SaveGameV1 } from '../types'
import { DamagedSave, repository, SaveConflict } from './persistence/indexedDbRepo'

const repo = repository()
interface State {
  game: SaveGameV1 | null
  status: 'loading' | 'ready' | 'damaged' | 'conflict' | 'storage'
  pending: number
  message: string
}
export const useGame = create<State>(() => ({
  game: null,
  status: 'loading',
  pending: 0,
  message: '',
}))

function storageHint(error: unknown) {
  switch (error instanceof DOMException ? error.name : '') {
    case 'QuotaExceededError':
      return '本地存储空间不足，请释放空间后重试。'
    case 'SecurityError':
    case 'NotAllowedError':
      return '浏览器禁止访问存储，请允许本站保存数据。'
    default:
      return '请检查浏览器存储限制后重试。'
  }
}

export async function boot() {
  try {
    useGame.setState({ game: await repo.load(), status: 'ready', message: '' })
  } catch (error) {
    if (error instanceof DamagedSave) useGame.setState({ status: 'damaged' })
    else useGame.setState({ status: 'storage', message: '读取存档失败。' + storageHint(error) })
  }
}

export async function commit(change: SaveGameV1 | null | ((current: SaveGameV1) => SaveGameV1)) {
  const { status, pending, game: current } = useGame.getState()
  if (status !== 'ready' && status !== 'damaged') return
  if (typeof change === 'function' && !current) return
  const game = typeof change === 'function' ? change(current!) : change
  if (game === current && status === 'ready') return
  const writing = repo.save(game)
  useGame.setState({ game, pending: pending + 1, status: 'ready' })
  try {
    await writing
    useGame.setState((s) => ({ pending: s.pending - 1 }))
  } catch (error) {
    const conflict = error instanceof SaveConflict
    useGame.setState({
      status: conflict ? 'conflict' : 'storage',
      message: conflict
        ? '另一窗口已更新存档，已暂停游戏以保护进度。'
        : '存档写入失败，已暂停游戏。' + storageHint(error),
      pending: 0,
    })
  }
}
