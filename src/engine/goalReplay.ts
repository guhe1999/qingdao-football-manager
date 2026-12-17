import { goalTemplates } from '../data'
import type {
  GoalClip,
  GoalTemplate,
  HighlightClip,
  HighlightOutcome,
  MatchEvent,
  Pair,
  Team,
} from '../types'
import { mulberry32, pick } from './rng'

const shirt = [11, 9, 7, 10, 8, 6, 3, 4, 5, 2, 1]

export function createGoalClip(team: Team, index: number, rng: () => number): GoalClip {
  const assistIdx = (index + 1 + Math.floor(rng() * 5)) % 6
  const scorerPlayer = team.lineup[index]!
  const assistPlayer = team.lineup[assistIdx]!
  const scorerNo = scorerPlayer.shirtNo ?? shirt[index]!
  let assistNo = assistPlayer.shirtNo ?? shirt[assistIdx]!
  if (assistNo === scorerNo)
    assistNo = shirt[assistIdx]! !== scorerNo ? shirt[assistIdx]! : (scorerNo % 99) + 1
  return {
    template: pick(rng, goalTemplates),
    scorer: { name: scorerPlayer.name, number: scorerNo },
    assist: { name: assistPlayer.name, number: assistNo },
  }
}

export function createHighlightClip(
  attack: Team,
  shooterIndex: number,
  outcome: HighlightOutcome,
  attackSide: 0 | 1,
  rng: () => number,
  defend?: Team,
  baseGoal?: GoalClip,
): HighlightClip {
  const base = baseGoal ?? createGoalClip(attack, shooterIndex, rng)
  const keeperPlayer = defend?.lineup[10]
  return {
    outcome,
    attackSide,
    template: base.template,
    shooter: { ...base.scorer },
    assist: { ...base.assist },
    ...(keeperPlayer
      ? { keeper: { name: keeperPlayer.name, number: keeperPlayer.shirtNo ?? 1 } }
      : {}),
  }
}

export function resolveGoalClip(event: MatchEvent, team: Team): GoalClip {
  if (event.goal) return event.goal
  // Older saves contain commentary but no lineup snapshot.
  const name = event.text
    .slice(3)
    .split(/发动|一脚|门前|倒地|迎球|反越位|借着|抢点|禁区|凌空/)[0]!
  const rng = mulberry32(event.virtualTimeMs ^ team.id ^ 0x5245504c)
  const index = team.lineup.findIndex((p) => p.name === name)
  const clip = createGoalClip(team, index < 0 ? Math.floor(rng() * 6) : index, rng)
  if (name) clip.scorer.name = name
  return clip
}

export function resolveHighlightClip(
  event: MatchEvent,
  home: Team,
  away: Team,
): HighlightClip | undefined {
  if (event.highlight) return event.highlight
  if (event.side === null) return undefined
  if (event.kind === 'goal') {
    const attackSide = event.side
    const attack = attackSide ? away : home
    const defend = attackSide ? home : away
    const base = resolveGoalClip(event, attack)
    const keeperPlayer = defend.lineup[10]
    return {
      outcome: 'goal',
      attackSide,
      template: base.template,
      shooter: base.scorer,
      assist: base.assist,
      ...(keeperPlayer
        ? { keeper: { name: keeperPlayer.name, number: keeperPlayer.shirtNo ?? 1 } }
        : {}),
    }
  }
  if (event.kind === 'save') {
    const attackSide: 0 | 1 = event.side === 0 ? 1 : 0
    const attack = attackSide ? away : home
    const defend = attackSide ? home : away
    const rng = mulberry32(event.virtualTimeMs ^ attack.id ^ 0x48494748)
    const found = attack.lineup.slice(0, 6).findIndex((p) => event.text.includes(p.name))
    const idx = found >= 0 ? found : Math.floor(rng() * 6)
    return createHighlightClip(attack, idx, 'save', attackSide, rng, defend)
  }
  if (event.kind === 'attack' && /立柱|门柱|横梁|滑门而过|边网/.test(event.text)) {
    const attackSide = event.side
    const attack = attackSide ? away : home
    const defend = attackSide ? home : away
    const rng = mulberry32(event.virtualTimeMs ^ attack.id ^ 0x48494748)
    const found = attack.lineup.slice(0, 6).findIndex((p) => event.text.startsWith(p.name))
    const idx = found >= 0 ? found : Math.floor(rng() * 6)
    const outcome: HighlightOutcome =
      /滑门而过|边网/.test(event.text)
        ? 'miss'
        : /立柱|门柱|横梁/.test(event.text)
          ? 'post'
          : 'miss'
    return createHighlightClip(attack, idx, outcome, attackSide, rng, defend)
  }
  return undefined
}

export const templates: Record<
  GoalTemplate,
  { name: string; from: Pair; shot: Pair; end: Pair; bend: number }
> = {
  wing_cross: { name: '边路传中', from: [68, 7], shot: [82, 33], end: [97, 28], bend: -2 },
  through_one_on_one: { name: '直塞单刀', from: [45, 38], shot: [81, 29], end: [97, 36], bend: 1 },
  arc_long_shot: { name: '弧顶远射', from: [47, 20], shot: [68, 32], end: [97, 28], bend: -6 },
  corner_header: { name: '角球头槌', from: [94, 3], shot: [85, 37], end: [97, 29], bend: -3 },
  counter_one_two: { name: '反击撞墙', from: [49, 48], shot: [77, 32], end: [97, 36], bend: -1 },
  cut_inside_curler: { name: '内切弧线', from: [55, 13], shot: [76, 21], end: [97, 35], bend: -7 },
}

export const clamp = (n: number) => Math.max(0, Math.min(1, n))
export const replayLength = 3200
export const revealAt = 0.72

export function replayFrame(clip: GoalClip | HighlightClip, elapsed: number) {
  const outcome: HighlightOutcome = 'outcome' in clip ? clip.outcome : 'goal'
  const progress = clamp(elapsed / replayLength)
  const { from, shot, end, bend } = templates[clip.template]
  const pass = clamp(progress / 0.38)
  const fire = progress >= revealAt ? 1 : clamp((progress - 0.38) / (revealAt - 0.38))
  const reveal = progress < revealAt ? 0 : clamp((progress - revealAt) / (1 - revealAt))
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t

  let impact: Pair = end
  let afterTarget: Pair = end
  if (outcome === 'save') {
    impact = [91.5, end[1]]
    afterTarget = [77, end[1] < 32 ? 12 : 52]
  } else if (outcome === 'post') {
    const postY = end[1] < 32 ? 27 : 37
    impact = [95, postY]
    afterTarget = [82, postY === 27 ? 16 : 48]
  } else if (outcome === 'miss') {
    const missY = end[1] < 32 ? 22.5 : 41.5
    impact = [95, missY]
    afterTarget = [99.5, missY < 32 ? 19.5 : 44.5]
  }

  let ball: Pair
  if (progress < 0.38) {
    ball = [lerp(from[0], shot[0], pass), lerp(from[1], shot[1], pass)]
  } else if (progress < revealAt || outcome === 'goal') {
    ball = [
      lerp(shot[0], impact[0], fire),
      lerp(shot[1], impact[1], fire) + 4 * bend * fire * (1 - fire),
    ]
  } else {
    ball = [lerp(impact[0], afterTarget[0], reveal), lerp(impact[1], afterTarget[1], reveal)]
  }

  const shotTip: Pair = progress < revealAt ? ball : impact
  const arc =
    'M' +
    shot.join(' ') +
    ' Q' +
    (shot[0] + shotTip[0]) / 2 +
    ' ' +
    (shot[1] + ((impact[1] - shot[1] + 4 * bend) * fire) / 2) +
    ' ' +
    shotTip.join(' ')
  const deflectArc =
    reveal > 0 && outcome !== 'goal' ? 'M' + impact.join(' ') + ' L' + ball.join(' ') : ''
  const shake =
    outcome === 'goal' && progress >= revealAt
      ? Math.sin((progress - revealAt) * 95) * (1 - progress) * 4
      : 0

  return {
    from,
    shot,
    end: impact,
    ball,
    arc,
    deflectArc,
    shake,
    pass,
    fire,
    progress,
    reveal,
    outcome,
  }
}
