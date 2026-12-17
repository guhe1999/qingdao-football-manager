import { createGoalClip, createHighlightClip, replayLength } from './goalReplay'
import {
  landmarks,
  playByPlay,
  qdNeutralStarts,
  qdSkillCalls,
  qdStarts,
  skills,
  saves,
  finishes,
} from '../data'
import type { Kind, MatchEvent, Stats, Team } from '../types'
import { counter } from './rating'
import { mulberry32, pick } from './rng'
export const duration = 58000
export function simulate(home: Team, away: Team, seed: number, neutral = false, flavorTag?: string) {
  // Commentary uses its own stream so changing a phrase never changes a result.
  const replayRng=mulberry32(seed ^ 0x5245504c)
  const flavor = mulberry32(seed ^ 0x21d721)
  const rng = mulberry32(seed),
    teams = [home, away] as const
  const power = teams.map((t, i) => {
    const l = t.lines
    return (
      (l.ATK * 0.33 + l.MID * 0.31 + l.DEF * 0.24 + l.GK * 0.12) *
      counter(t.style, teams[1 - i]!.style) *
      (i === 0 && !neutral ? 1.03 : 1)
    )
  })
  const share = 1 / (1 + (power[1]! / power[0]!) ** 3.4)
  const stat: Stats = {
    goals: [0, 0],
    possession: [50, 50],
    shots: [0, 0],
    target: [0, 0],
    corners: [0, 0],
    cards: [0, 0],
  }
  const events: MatchEvent[] = [],
    own = away.id === 0 ? 1 : 0,
    scores = teams[own].lineup.map(() => 6)
  const nonGoalGapMs = replayLength * 2
  let lastHighlightMs = -nonGoalGapMs
  function emit(minute: number, kind: Kind, side: 0 | 1 | null, text: string) {
    const ratings = scores
      .map((score, i) => ({
        name: teams[own].lineup[i]!.name,
        score: Math.min(10, Math.round(score * 10) / 10),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
    events.push({
      minute,
      virtualTimeMs: Math.round((minute * duration) / 90),
      kind,
      side,
      text,
      stats: {
        goals: [...stat.goals],
        possession: [...stat.possession],
        shots: [...stat.shots],
        target: [...stat.target],
        corners: [...stat.corners],
        cards: [...stat.cards],
      },
      ratings,
    })
  }
  const corners = [Math.floor(flavor() * 5), 10 + Math.floor(flavor() * 3)]
  const cardAt = 5 + Math.floor(flavor() * 3),
    skillAt = 8 + Math.floor(flavor() * 2),
    saveAt = 13 + Math.floor(flavor() * 3)
  const score = () => stat.goals.join(' - ')
  const landmark = pick(rng, landmarks)
  const startText = neutral
    ? pick(flavor, qdNeutralStarts)
    : pick(flavor, qdStarts)
        .replace('{landmark}', landmark)
        .replace('{stadium}', home.stadium)
        .replace('{extra}', flavorTag ? `本场焦点：${flavorTag}！` : '')
  emit(0, 'start', null, startText)
  for (let i = 0; i < 16; i++) {
    if (i === 8) emit(45, 'half', null, `上半场结束 · ${home.name} ${score()} ${away.name}`)
    const minute = Math.floor(i * 5.625) + 2 + Math.floor(rng() * 3)
    const side = rng() < share ? 0 : 1,
      other = side === 0 ? 1 : 0,
      t = teams[side]
    const a = Math.floor(rng() * 6),
      player = t.lineup[a]!,
      keeper = teams[other].lineup[10]!
    const update = (idx: number, amount: number) => {
      scores[idx] = scores[idx]! + amount
    }
    const possession = Math.round(50 + 32 * (share - 0.5) + rng() * 8 - 4)
    stat.possession = [possession, 100 - possession]
    if (corners.includes(i)) {
      stat.corners[side]++
      emit(minute - 1, 'corner', side, `${t.name}赢得角球，${player.name}举手示意，皮球旋向后点。`)
    }
    if (i === cardAt) {
      stat.cards[other]++
      if (other === own) update(7, -0.4)
      emit(
        minute - 1,
        'yellow',
        other,
        `${teams[other].lineup[7]!.name}拉倒带球突破的${player.name}，裁判出示黄牌！`,
      )
    }
    if (i === skillAt) {
      const star = t.lineup.find((p) => p.skill) ?? player
      const skillName = star.skill || pick(flavor, skills)
      emit(
        minute - 1,
        'skill',
        side,
        pick(flavor, qdSkillCalls).replace('{name}', star.name).replace('{skill}', skillName),
      )
    }
    if (i === saveAt) {
      stat.shots[side]++
      stat.target[side]++
      if (other === own) update(10, 0.6)
      emit(minute - 1, 'save', other, `神扑！${keeper.name}飞身单掌托出近距离头球！`)
    }
    stat.shots[side]++
    const chance = rng()
    if (chance < 2.42 / 16) {
      stat.goals[side]++
      stat.target[side]++
      if (side === own) update(a, 1.7)
      else update(10, -0.3)
      emit(
        minute,
        'goal',
        side,
        `进球！${player.name}${player.skill ? '发动【' + player.skill + '】' : ''}${pick(flavor, finishes)}，${t.name}得分！ ${score()}`,
      )
      const cur = events.at(-1)!
      const goalClip = createGoalClip(t, a, replayRng)
      cur.goal = goalClip
      cur.highlight = createHighlightClip(t, a, 'goal', side, replayRng, teams[other], goalClip)
      lastHighlightMs = cur.virtualTimeMs
    } else if (chance < 0.42) {
      stat.target[side]++
      if (other === own) update(10, 0.5)
      emit(
        minute,
        'save',
        other,
        `${keeper.name}${pick(flavor, saves).replace('{name}', player.name)}`,
      )
      const cur = events.at(-1)!
      if (replayRng() < 0.45 && cur.virtualTimeMs - lastHighlightMs >= nonGoalGapMs) {
        cur.highlight = createHighlightClip(t, a, 'save', side, replayRng, teams[other])
        lastHighlightMs = cur.virtualTimeMs
      }
    } else {
      if (side === own) update(a, 0.2)
      const text = player.name + pick(rng, playByPlay)
      emit(minute, 'attack', side, text)
      const cur = events.at(-1)!
      const isNearMiss = /滑门而过|边网/.test(text)
      const isWoodwork = /立柱|门柱|横梁/.test(text)
      const hitChance = replayRng() < 0.18
      if (
        (isNearMiss || isWoodwork || hitChance) &&
        cur.virtualTimeMs - lastHighlightMs >= nonGoalGapMs
      ) {
        const outcome = isNearMiss ? 'miss' : isWoodwork ? 'post' : 'miss'
        cur.highlight = createHighlightClip(t, a, outcome, side, replayRng, teams[other])
        lastHighlightMs = cur.virtualTimeMs
      }
    }
  }
  emit(90, 'end', null, `全场结束 · ${home.name} ${score()} ${away.name}`)
  return events
}
