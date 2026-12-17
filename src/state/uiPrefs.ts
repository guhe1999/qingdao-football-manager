import { useSyncExternalStore } from 'react'
import type { CopyTone } from '../data/flavorCopy'
import type { SaveGame } from '../types'

export interface UiPrefs {
  tone: CopyTone
  onboardDismissedSeed: string
}

export const UI_PREFS_KEY = 'qdfm.ui.v1'

const DEFAULT_PREFS: UiPrefs = {
  tone: 'qingdao',
  onboardDismissedSeed: '',
}

function readFromStorage(): UiPrefs {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_PREFS }
    const raw = localStorage.getItem(UI_PREFS_KEY)
    if (!raw) return { ...DEFAULT_PREFS }
    const parsed = JSON.parse(raw) as Partial<UiPrefs>
    return {
      tone: parsed.tone === 'standard' ? 'standard' : 'qingdao',
      onboardDismissedSeed:
        typeof parsed.onboardDismissedSeed === 'string' ? parsed.onboardDismissedSeed : '',
    }
  } catch {
    return { ...DEFAULT_PREFS }
  }
}

export function shouldShowOnboard(
  g: Pick<SaveGame, 'season' | 'round' | 'captain' | 'seed'>,
  prefs: UiPrefs,
): boolean {
  return (
    g.season === 1 &&
    g.round === 1 &&
    !g.captain &&
    prefs.onboardDismissedSeed !== String(g.seed)
  )
}

export function createUiPrefs() {
  let memPrefs: UiPrefs = readFromStorage()
  const listeners = new Set<() => void>()

  function persist(next: UiPrefs) {
    memPrefs = next
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(UI_PREFS_KEY, JSON.stringify(next))
      }
    } catch {
      // Fall back to in-memory prefs in private browsing or restricted storage.
    }
    listeners.forEach((fn) => fn())
  }

  return {
    get: (): UiPrefs => memPrefs,
    subscribe(fn: () => void) {
      listeners.add(fn)
      return () => {
        listeners.delete(fn)
      }
    },
    setTone(tone: CopyTone) {
      if (memPrefs.tone === tone) return
      persist({ ...memPrefs, tone })
    },
    dismissOnboard(seed: string) {
      if (memPrefs.onboardDismissedSeed === seed) return
      persist({ ...memPrefs, onboardDismissedSeed: seed })
    },
    resetForTest(initial?: Partial<UiPrefs>) {
      memPrefs = { ...DEFAULT_PREFS, ...initial }
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(UI_PREFS_KEY)
        }
      } catch {
        // Ignore storage errors during reset.
      }
      listeners.forEach((fn) => fn())
    },
    reloadFromStorageForTest() {
      memPrefs = readFromStorage()
      listeners.forEach((fn) => fn())
    },
  }
}

export const uiPrefs = createUiPrefs()

export function useUiPrefs(): UiPrefs {
  return useSyncExternalStore(uiPrefs.subscribe, uiPrefs.get, uiPrefs.get)
}
