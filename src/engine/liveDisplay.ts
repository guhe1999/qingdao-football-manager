import type { HighlightClip, MatchEvent, Stats, Team } from '../types'
import { replayLength, resolveHighlightClip, revealAt } from './goalReplay'
import { duration } from './matchSimulator'

export interface ManualReplay {
  event: MatchEvent
  at: number
}

export interface DisplayFeedItem {
  event: MatchEvent
  suspense: boolean
}

export interface LiveDisplayState {
  displayStats: Stats
  displayLast: MatchEvent
  displayFeed: DisplayFeedItem[]
  isSuspense: boolean
  minute: number
  autoHighlight: MatchEvent | undefined
  activeHighlight: MatchEvent | undefined
  activeClip: HighlightClip | undefined
  activeElapsed: number
  activeRevealed: boolean
  isManualActive: boolean
  revealedHighlights: MatchEvent[]
  suspenseHighlights: MatchEvent[]
}

const revealOffsetMs = replayLength * revealAt

function revealTimeOf(e: MatchEvent): number {
  return Math.min(duration, e.virtualTimeMs + revealOffsetMs)
}

function suspenseCommentary(clip: HighlightClip | undefined): string {
  const shooter = clip?.shooter.name
  if (!shooter) return '前场打出极具威胁的渗透配合，起脚攻门直奔球门…'
  if (clip.template === 'corner_header') {
    return `${shooter} 禁区内高高跃起甩头攻门，皮球直奔球门…`
  }
  if (clip.template === 'through_one_on_one') {
    return `${shooter} 反越位单刀突入禁区，面对门将起脚推射…`
  }
  if (clip.template === 'arc_long_shot') {
    return `${shooter} 禁区弧顶迎球怒射，皮球带着下坠直奔球门…`
  }
  if (clip.template === 'cut_inside_curler') {
    return `${shooter} 边路内切兜出弧线球，皮球高速旋向远角…`
  }
  return `${shooter} 禁区前起脚打门，皮球直奔球门…`
}

export function deriveLiveDisplayState(
  events: MatchEvent[],
  time: number,
  home: Team,
  away: Team,
  manual?: ManualReplay | null,
): LiveDisplayState {
  const clampedTime = Math.max(0, Math.min(duration, time))
  const rawFeed = events.filter((e) => e.virtualTimeMs <= clampedTime)
  const fallback = events[0]!
  const lastRaw = rawFeed.at(-1) ?? fallback

  const hasCuratedHighlights = events.some((e) => Boolean(e.highlight))
  const isHighlight = (e: MatchEvent) => (hasCuratedHighlights ? Boolean(e.highlight) : e.kind === 'goal')

  const visibleHighlights = rawFeed.filter(isHighlight)
  const revealedHighlights: MatchEvent[] = []
  const suspenseHighlights: MatchEvent[] = []

  for (const e of visibleHighlights) {
    if (clampedTime >= revealTimeOf(e)) revealedHighlights.push(e)
    else suspenseHighlights.push(e)
  }

  const isSuspense = clampedTime < duration && suspenseHighlights.length > 0

  let displayStats: Stats = lastRaw.stats
  if (isSuspense) {
    const firstSuspense = suspenseHighlights[0]!
    const idx = events.indexOf(firstSuspense)
    displayStats = idx > 0 ? events[idx - 1]!.stats : fallback.stats
  }

  const suspenseSet = new Set(suspenseHighlights)
  const displayFeed: DisplayFeedItem[] = rawFeed.map((e) => {
    if (!suspenseSet.has(e)) return { event: e, suspense: false }
    const clip = resolveHighlightClip(e, home, away)
    return {
      suspense: true,
      event: {
        ...e,
        kind: 'attack',
        text: suspenseCommentary(clip),
        stats: displayStats,
      },
    }
  })

  const displayLast: MatchEvent =
    displayFeed.length > 0
      ? { ...displayFeed.at(-1)!.event, stats: displayStats }
      : { ...fallback, stats: displayStats }

  const autoHighlight =
    clampedTime < duration
      ? visibleHighlights
          .slice()
          .reverse()
          .find((e) => clampedTime >= e.virtualTimeMs && clampedTime <= e.virtualTimeMs + replayLength)
      : undefined

  const isManualActive = Boolean(
    manual && clampedTime - manual.at >= 0 && clampedTime - manual.at < replayLength,
  )
  const activeHighlight = isManualActive ? manual!.event : autoHighlight
  const activeElapsed = isManualActive
    ? clampedTime - manual!.at
    : activeHighlight
      ? clampedTime - activeHighlight.virtualTimeMs
      : 0

  const activeClip = activeHighlight ? resolveHighlightClip(activeHighlight, home, away) : undefined
  const activeRevealed = Boolean(
    activeClip && (activeElapsed >= revealOffsetMs || (!isManualActive && clampedTime >= duration)),
  )
  const minute = Math.max(displayLast.minute, Math.floor((clampedTime * 90) / duration))

  return {
    displayStats,
    displayLast,
    displayFeed,
    isSuspense,
    minute,
    autoHighlight,
    activeHighlight,
    activeClip,
    activeElapsed,
    activeRevealed,
    isManualActive,
    revealedHighlights,
    suspenseHighlights,
  }
}
