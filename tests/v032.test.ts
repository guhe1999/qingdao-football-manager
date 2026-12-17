import { afterEach, describe, expect, it } from 'vitest'
import {
  attributes,
  districtDefaultColors,
  districtMeta,
  districts,
  palette,
  realClubs,
} from '../src/data'
import {
  onboardCopy,
  prepNoteCopy,
  summaryNoteCopy,
  type CopyTone,
} from '../src/data/flavorCopy'
import { replayLength, revealAt } from '../src/engine/goalReplay'
import { newGame } from '../src/engine/leagueScheduler'
import { deriveLiveDisplayState } from '../src/engine/liveDisplay'
import { duration, simulate } from '../src/engine/matchSimulator'
import { nativeTeam, team } from '../src/engine/rating'
import { createUiPrefs, shouldShowOnboard, UI_PREFS_KEY } from '../src/state/uiPrefs'
import type { HighlightOutcome, MatchEvent, MatchFlavor } from '../src/types'

const baseGame = newGame(
  { name: '市南新军FC', district: '市南', colors: ['#e65100', '#f4f7fb'] },
  2026,
)

const SPOILER_RE = /进球|破门|得分|扑出|扑救|中柱|立柱|门柱|横梁|偏出|滑门|边网/

function findEventForOutcome(outcome: HighlightOutcome): {
  events: MatchEvent[]
  event: MatchEvent
  index: number
  home: ReturnType<typeof team>
  away: ReturnType<typeof nativeTeam>
} {
  const home = team(baseGame, 0)
  const away = nativeTeam(24)
  for (let seed = 0; seed < 80; seed++) {
    const events = simulate(home, away, seed)
    const index = events.findIndex(
      (e) => e.highlight?.outcome === outcome && e.virtualTimeMs + replayLength < duration,
    )
    if (index > 0) {
      return { events, event: events[index]!, index, home, away }
    }
  }
  throw new Error(`No event found for outcome ${outcome}`)
}

describe('V0.3.2 直播 2D 零剧透悬念同步 deriveLiveDisplayState', () => {
  it('revealAt 唯一真值源为 0.72，且 goal/save/post/miss 在 < revealAt 均锁分锁解说、>= revealAt 同帧揭晓', () => {
    expect(revealAt).toBe(0.72)

    for (const outcome of ['goal', 'save', 'post', 'miss'] as const) {
      const { events, event, index, home, away } = findEventForOutcome(outcome)
      const prevStats = events[index - 1]!.stats

      // 悬念期（50% < 0.72）
      const suspenseTime = event.virtualTimeMs + replayLength * 0.5
      const pre = deriveLiveDisplayState(events, suspenseTime, home, away)
      expect(pre.isSuspense).toBe(true)
      expect(pre.displayStats).toEqual(prevStats)
      expect(pre.revealedHighlights).not.toContain(event)
      expect(pre.suspenseHighlights).toContain(event)
      expect(pre.activeRevealed).toBe(false)

      const preItem = pre.displayFeed.find((item) => item.event.virtualTimeMs === event.virtualTimeMs)!
      expect(preItem.suspense).toBe(true)
      expect(preItem.event.kind).toBe('attack')
      expect(preItem.event.text).not.toMatch(SPOILER_RE)

      // 揭晓瞬间（72% === revealAt）
      const revealTime = event.virtualTimeMs + replayLength * revealAt
      const post = deriveLiveDisplayState(events, revealTime, home, away)
      expect(post.revealedHighlights).toContain(event)
      expect(post.suspenseHighlights).not.toContain(event)
      expect(post.activeRevealed).toBe(true)
      if (!post.isSuspense) {
        expect(post.displayStats).toEqual(event.stats)
      }
      const postItem = post.displayFeed.find((item) => item.event.virtualTimeMs === event.virtualTimeMs)!
      expect(postItem.suspense).toBe(false)
      expect(postItem.event.text).toBe(event.text)
    }
  })

  it('手动点选历史筹码重播（manual）仅驱动 2D 画面，绝不回退主比分、统计与右侧解说流', () => {
    const home = team(baseGame, 0)
    const away = nativeTeam(24)
    let targetEvents: MatchEvent[] | null = null
    let firstGoal: MatchEvent | null = null
    let laterGoal: MatchEvent | null = null

    for (let seed = 0; seed < 80; seed++) {
      const events = simulate(home, away, seed)
      const goals = events.filter((e) => e.kind === 'goal')
      if (goals.length >= 2 && goals[1]!.virtualTimeMs + replayLength < duration) {
        targetEvents = events
        firstGoal = goals[0]!
        laterGoal = goals[1]!
        break
      }
    }
    expect(targetEvents).not.toBeNull()

    const nowTime = laterGoal!.virtualTimeMs + replayLength + 200
    const baseline = deriveLiveDisplayState(targetEvents!, nowTime, home, away)
    const manualReplay = deriveLiveDisplayState(targetEvents!, nowTime + 600, home, away, {
      event: firstGoal!,
      at: nowTime,
    })

    expect(manualReplay.isManualActive).toBe(true)
    expect(manualReplay.activeHighlight).toBe(firstGoal)
    expect(manualReplay.activeElapsed).toBe(600)
    // 主比分与统计绝不回退到第一粒进球前
    expect(manualReplay.displayStats.goals).toEqual(baseline.displayStats.goals)
    expect(manualReplay.isSuspense).toBe(false)
  })

  it('skip 跳至 duration（time >= duration）终场比分与末条事件 100% 一致且无悬念残留', () => {
    const home = team(baseGame, 0)
    const away = nativeTeam(24)
    for (let seed = 0; seed < 20; seed++) {
      const events = simulate(home, away, seed)
      const finalState = deriveLiveDisplayState(events, duration, home, away)
      expect(finalState.isSuspense).toBe(false)
      expect(finalState.suspenseHighlights).toEqual([])
      expect(finalState.displayStats).toEqual(events.at(-1)!.stats)
      expect(finalState.displayFeed.every((x) => !x.suspense)).toBe(true)
    }
  })
})

describe('V0.3.2 界面偏好存储 uiPrefs 与首局引导规则', () => {
  const originalStorage = globalThis.localStorage

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalStorage,
      configurable: true,
      writable: true,
    })
  })

  it('默认 tone=qingdao，切换持久化到 qdfm.ui.v1，重置新 seed 后首局引导自动恢复', () => {
    const store = new Map<string, string>()
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      },
    })

    const prefs = createUiPrefs()
    expect(prefs.get()).toEqual({ tone: 'qingdao', onboardDismissedSeed: '' })
    expect(shouldShowOnboard(baseGame, prefs.get())).toBe(true)

    prefs.setTone('standard')
    expect(JSON.parse(store.get(UI_PREFS_KEY)!).tone).toBe('standard')

    // 重建实例验证持久化读取
    const reloaded = createUiPrefs()
    expect(reloaded.get().tone).toBe('standard')

    reloaded.dismissOnboard(String(baseGame.seed))
    expect(shouldShowOnboard(baseGame, reloaded.get())).toBe(false)

    // 换新存档 seed 后引导重新展示
    const nextSeedGame = { ...baseGame, seed: baseGame.seed + 99 }
    expect(shouldShowOnboard(nextSeedGame, reloaded.get())).toBe(true)
    // 已签队长或进入第 2 轮后不再展示
    expect(shouldShowOnboard({ ...nextSeedGame, captain: true }, reloaded.get())).toBe(false)
    expect(shouldShowOnboard({ ...nextSeedGame, round: 2 }, reloaded.get())).toBe(false)
  })

  it('localStorage 抛错（隐私模式/配额受限）时自动降级到内存副本且不崩溃', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: () => {
          throw new Error('SecurityError')
        },
        setItem: () => {
          throw new Error('QuotaExceededError')
        },
        removeItem: () => {
          throw new Error('SecurityError')
        },
      },
    })

    const prefs = createUiPrefs()
    expect(prefs.get().tone).toBe('qingdao')
    expect(() => prefs.setTone('standard')).not.toThrow()
    expect(prefs.get().tone).toBe('standard')
    expect(() => prefs.dismissOnboard('42')).not.toThrow()
    expect(prefs.get().onboardDismissedSeed).toBe('42')
  })
})

describe('V0.3.2 青岛十区主场数据、智能避撞色与中文化四维校验', () => {
  it('十区 districtDefaultColors 均为合法 6 位 Hex、主副色互异、且 100% 避开同区 L0 对手主色', () => {
    expect(districtMeta).toHaveLength(10)
    expect(districtDefaultColors).toHaveLength(10)
    expect(districts).toHaveLength(10)

    const hexRe = /^#[0-9a-f]{6}$/i
    const l0Ids = [1, 2, 3, 4, 5, 6, 7, 24]

    districtDefaultColors.forEach(([primary, secondary], distIdx) => {
      expect(primary).toMatch(hexRe)
      expect(secondary).toMatch(hexRe)
      expect(primary.toLowerCase()).not.toBe(secondary.toLowerCase())

      const sameDistrictL0 = l0Ids
        .map((id) => realClubs.find((c) => c.id === id)!)
        .filter((c) => c.district === distIdx)

      for (const club of sameDistrictL0) {
        const oppPrimary = nativeTeam(club.id).colors[0]
        expect(primary.toLowerCase()).not.toBe(oppPrimary.toLowerCase())
      }
    })
  })

  it('四维属性全面中文化，且 palette 数组顺序与长度保持不可变', () => {
    expect(attributes).toEqual(['射门', '传球', '防守', '门将'])
    expect(palette).toEqual([
      '#1962b9',
      '#efb345',
      '#db3c50',
      '#12b981',
      '#c6ebff',
      '#8b5aca',
      '#14243a',
      '#ffffff',
    ])
  })
})

describe('V0.3.2 双语气氛围文案 flavorCopy 契约', () => {
  const tones: CopyTone[] = ['qingdao', 'standard']
  const derbyFlavor: MatchFlavor = { kind: 'derby', label: '市南同区德比', bonusRate: 0.15 }
  const beerFlavor: MatchFlavor = { kind: 'beerfest', label: '啤酒节狂欢夜赛', bonusRate: 0.2 }

  it('双语气全场景输出非空，德比与啤酒节文案均明确写出票房/门票加成', () => {
    for (const tone of tones) {
      const ob = onboardCopy(tone, '市南')
      expect(ob.badge.length).toBeGreaterThan(0)
      expect(ob.text.length).toBeGreaterThan(0)

      const derbyNote = prepNoteCopy(tone, {
        stadium: '天泰体育场',
        weather: '海风微拂',
        flavor: derbyFlavor,
        counter: 1,
        opponentStyle: '传控渗透',
        isHome: true,
      })
      expect(derbyNote.title.length).toBeGreaterThan(0)
      expect(derbyNote.text).toMatch(/票房|门票/)
      expect(derbyNote.text).toMatch(/\+15%/)

      const beerNote = prepNoteCopy(tone, {
        stadium: '天泰体育场',
        weather: '海风微拂',
        flavor: beerFlavor,
        counter: 1.12,
        opponentStyle: '防守反击',
        isHome: true,
      })
      expect(beerNote.text).toMatch(/票房|门票/)
      expect(beerNote.text).toMatch(/\+20%/)

      const plainNote = prepNoteCopy(tone, {
        stadium: '弘诚体育场',
        weather: '夜风凉爽',
        flavor: null,
        counter: 0.94,
        opponentStyle: '边路快攻',
        isHome: false,
      })
      expect(plainNote.text.length).toBeGreaterThan(0)

      for (const result of ['win', 'draw', 'loss'] as const) {
        const sum = summaryNoteCopy(tone, {
          result,
          district: '市南',
          opponentName: '市南栈桥海风',
          hasCaptain: false,
        })
        expect(sum.title.length).toBeGreaterThan(0)
        expect(sum.text.length).toBeGreaterThan(0)
      }
    }
  })
})
