import { get, update } from 'idb-keyval'
import type { GameSaveRepository } from './repository'
import type { SaveGameV1 } from '../../types'
import { migrate } from './migrations'
type Slot = { revision: string; value: SaveGameV1 | null }
const key = 'qdfm.v1'
export function summary() {
  try {
    return String(JSON.parse(localStorage.getItem(key) ?? '{}').name ?? '')
  } catch {
    return ''
  }
}
export function repository(): GameSaveRepository {
  let revision: string | undefined
  let ready = false
  return {
    async load() {
      const slot = await get<Slot>(key)
      revision = slot?.revision
      ready = true
      if (slot === undefined) return null
      if (typeof revision !== 'string') throw Error('存档头损坏')
      return slot.value === null ? null : migrate(slot.value)
    },
    async save(value) {
      if (!ready) throw Error('尚未读取本地存档')
      const next = crypto.randomUUID()
      const checked = value ? migrate(value) : null
      await update<Slot>(key, (old) => {
        if (old?.revision !== revision) throw Error('另一窗口已更新存档，请刷新')
        return { revision: next, value: checked }
      })
      revision = next
      try {
        if (value)
          localStorage.setItem(
            key,
            JSON.stringify({
              name: value.club.name,
              season: value.season,
              round: value.round,
              coins: value.coins,
              revision,
            }),
          )
        else localStorage.removeItem(key)
      } catch {
        /* IndexedDB is authoritative when browser summaries are disabled. */
      }
    },
  }
}
