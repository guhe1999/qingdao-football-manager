import { createStore, get } from 'idb-keyval'
import type { GameSaveRepository } from './repository'
import type { SaveGameV1 } from '../../types'
import { migrate } from './migrations'

type Slot = { revision: string; value: SaveGameV1 | null }
const key = 'qdfm.v1'
const store = createStore('keyval-store', 'keyval')

export class SaveConflict extends Error {}
export class DamagedSave extends Error {}

// Revisions are opaque strings. getRandomValues also works on HTTP origins.
function newRevision() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function summary() {
  try {
    return String(JSON.parse(localStorage.getItem(key) ?? '{}').name ?? '')
  } catch {
    return ''
  }
}

function cacheSummary({ value, revision }: Slot) {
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
    // Only IndexedDB determines whether the save succeeded.
  }
}

function replace(expected: string | undefined, next: Slot) {
  return store(
    'readwrite',
    (objectStore) =>
      new Promise<void>((resolve, reject) => {
        const tx = objectStore.transaction
        let failure: unknown
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(failure ?? tx.error)
        // A request error bubbles before tx.error is populated.
        tx.onerror = (event) => {
          failure ??= (event.target as IDBRequest).error
        }
        const read = objectStore.get(key)
        read.onsuccess = () => {
          // Keep the CAS synchronous inside this active transaction, including on Safari.
          try {
            if (read.result?.revision !== expected) throw new SaveConflict()
            objectStore.put(next, key)
          } catch (error) {
            failure = error
            tx.abort()
          }
        }
      }),
  )
}

export function repository(): GameSaveRepository {
  let revision: string | undefined
  let ready = false
  let tail: Promise<unknown> = Promise.resolve()

  const read = () => get<Slot>(key, store)
  async function write(value: SaveGameV1 | null) {
    if (!ready) throw Error('尚未读取本地存档')
    const next = { revision: newRevision(), value: value ? migrate(value) : null }
    await replace(revision, next)
    revision = next.revision
    cacheSummary(next)
  }

  return {
    async load() {
      // A failed write blocks its queued successors until an explicit reload.
      const reading = tail.then(read, read)
      tail = reading
      const slot = await reading
      revision = slot?.revision
      ready = true
      if (slot === undefined) return null
      if (typeof revision !== 'string') throw new DamagedSave()
      try {
        return slot.value === null ? null : migrate(slot.value)
      } catch {
        throw new DamagedSave()
      }
    },
    save(value) {
      const writing = tail.then(() => write(value))
      tail = writing
      return writing
    },
  }
}
