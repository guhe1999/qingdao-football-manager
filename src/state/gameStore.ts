import {audio} from './audio'
import {anchored} from './clock'
import { create } from 'zustand'
import type { SaveGame } from '../types'
import { DamagedSave, repository, SaveConflict } from './persistence/indexedDbRepo'

const repo = repository()
interface State {
  game: SaveGame | null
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
    await syncClock()
  } catch (error) {
    if (error instanceof DamagedSave) useGame.setState({ status: 'damaged' })
    else useGame.setState({ status: 'storage', message: '读取存档失败。' + storageHint(error) })
  }
}

export async function commit(change: SaveGame | null | ((current: SaveGame) => SaveGame)) {
  const { status, pending, game: current } = useGame.getState()
  if (status !== 'ready' && status !== 'damaged') return
  if (typeof change === 'function' && !current) return
  const game = typeof change === 'function' ? change(anchored(current!)) : change && anchored(change)
  if (game === current && status === 'ready') return
  if(current&&game&&typeof change==='function'){
    if(game.coins>current.coins)audio.sound('coins')
    if(game.gems>current.gems)audio.sound('gems')
  }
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

export function syncClock(){
 const {game,status}=useGame.getState()
 if(status!=='ready'||!game) return
 const next=anchored(game)
 // Avoid writing the entire history on every idle tick.
 if(
  next.lastNoonKey!==game.lastNoonKey||
  next.arena.cooldowns!==game.arena.cooldowns||
  Object.values(game.scout.tasks).some(t=>t && t.completesAtMs>game.clockFloorMs)||
  Object.values(game.arena.cooldowns).some(t=>t>game.clockFloorMs)
 )return commit(next)
 if(next!==game) useGame.setState({game:next})
}
