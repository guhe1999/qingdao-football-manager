import { describe, expect, it, vi } from 'vitest'
import { newGame, preview, settle } from '../src/engine/leagueScheduler'
import { simulate } from '../src/engine/matchSimulator'
import * as replay from '../src/engine/goalReplay'
import { nativeTeam, team } from '../src/engine/rating'
import { migrate } from '../src/state/persistence/migrations'
import type { HighlightOutcome, MatchEvent } from '../src/types'

const baseGame = newGame(
  { name: '市南新军FC', district: '市南', colors: ['#1962b9', '#efb345'] },
  2026,
)

describe('V0.3.1 精彩进攻回合 HighlightClip 引擎与存档契约', () => {
  it('改变回放流 replayRng 消耗量对主胜负流、比分、解说与评分 100% 零漂移', () => {
    const origGoal = replay.createGoalClip
    const origHighlight = replay.createHighlightClip
    for (let seed = 0; seed < 30; seed++) {
      const before = simulate(team(baseGame, 0), nativeTeam(24), seed)
      const spyGoal = vi.spyOn(replay, 'createGoalClip').mockImplementation((t, i, rng) => {
        for (let k = 0; k < 37; k++) rng()
        return origGoal(t, i, rng)
      })
      const spyHl = vi
        .spyOn(replay, 'createHighlightClip')
        .mockImplementation((atk, idx, outcome, side, rng, def, base) => {
          for (let k = 0; k < 41; k++) rng()
          return origHighlight(atk, idx, outcome, side, rng, def, base)
        })
      const after = simulate(team(baseGame, 0), nativeTeam(24), seed)
      spyGoal.mockRestore()
      spyHl.mockRestore()

      const strip = (evs: MatchEvent[]) =>
        evs.map((e) => ({ ...e, goal: undefined, highlight: undefined }))
      expect(strip(after)).toEqual(strip(before))
    }
  })

  it('覆盖 goal/save/post/miss 四种结局，attackSide 与攻守演员归属 100% 精确，场均 5~6 段且非进球不重叠', () => {
    const counts: Record<HighlightOutcome, number> = { goal: 0, save: 0, post: 0, miss: 0 }
    let totalHighlights = 0
    const matches = 120
    const home = team(baseGame, 0)
    const away = nativeTeam(24)

    for (let seed = 0; seed < matches; seed++) {
      const events = simulate(home, away, seed)
      let prevHighlightMs = -replay.replayLength
      for (const e of events) {
        if (e.kind === 'goal') {
          expect(e.highlight).toBeDefined()
          expect(e.highlight!.outcome).toBe('goal')
          expect(e.goal).toBeDefined()
          expect(e.highlight!.template).toBe(e.goal!.template)
          expect(e.highlight!.shooter).toEqual(e.goal!.scorer)
          expect(e.highlight!.assist).toEqual(e.goal!.assist)
        }
        if (!e.highlight) continue
        const hl = e.highlight
        counts[hl.outcome]++
        totalHighlights++

        const attackTeam = hl.attackSide === 0 ? home : away
        const defendTeam = hl.attackSide === 0 ? away : home
        expect(hl.shooter.number).not.toBe(hl.assist.number)
        expect(attackTeam.lineup.map((p) => p.name)).toContain(hl.shooter.name)
        expect(attackTeam.lineup.map((p) => p.name)).toContain(hl.assist.name)

        if (hl.outcome === 'goal') {
          expect(e.kind).toBe('goal')
          expect(hl.attackSide).toBe(e.side)
        } else if (hl.outcome === 'save') {
          expect(e.kind).toBe('save')
          // save 事件的 event.side 是守方，attackSide 必须指向攻方（相反方向）
          expect(hl.attackSide).toBe(e.side === 0 ? 1 : 0)
          expect(hl.keeper).toBeDefined()
          expect(hl.keeper!.name).toBe(defendTeam.lineup[10]!.name)
          expect(e.virtualTimeMs - prevHighlightMs).toBeGreaterThanOrEqual(replay.replayLength)
        } else {
          expect(e.kind).toBe('attack')
          expect(hl.attackSide).toBe(e.side)
          expect(e.virtualTimeMs - prevHighlightMs).toBeGreaterThanOrEqual(replay.replayLength)
        }
        prevHighlightMs = e.virtualTimeMs
      }
    }

    expect(counts.goal).toBeGreaterThan(100)
    expect(counts.save).toBeGreaterThan(50)
    expect(counts.post).toBeGreaterThan(30)
    expect(counts.miss).toBeGreaterThan(50)

    const avg = totalHighlights / matches
    expect(avg).toBeGreaterThanOrEqual(4.8)
    expect(avg).toBeLessThanOrEqual(6.5)
  })

  it('replayFrame 在 0.70 前保留悬念，在 0.70..1.00 分别呈现 goal/save/post/miss 四种收尾轨迹', () => {
    const base = {
      attackSide: 0 as const,
      template: 'through_one_on_one' as const,
      shooter: { name: '宿茂臻', number: 9 },
      assist: { name: '曲波', number: 11 },
      keeper: { name: '牟鹏飞', number: 28 },
    }

    for (const outcome of ['goal', 'save', 'post', 'miss'] as const) {
      const clip = { ...base, outcome }
      const pre = replay.replayFrame(clip, 1800) // progress = 0.5625 < 0.70
      expect(pre.reveal).toBe(0)
      expect(pre.shake).toBe(0)
      expect(pre.deflectArc).toBe('')

      const post = replay.replayFrame(clip, 2720) // progress = 0.85 >= 0.70
      expect(post.reveal).toBeGreaterThan(0)
      if (outcome === 'goal') {
        expect(post.ball).toEqual(replay.templates[clip.template].end)
        expect(post.deflectArc).toBe('')
        expect(Math.abs(replay.replayFrame(clip, 2320).shake)).toBeGreaterThan(0)
      } else if (outcome === 'save') {
        expect(post.shake).toBe(0)
        expect(post.deflectArc).not.toBe('')
        expect(post.end[0]).toBe(91.5)
        expect(post.ball[0]).toBeLessThan(post.end[0])
      } else if (outcome === 'post') {
        expect(post.shake).toBe(0)
        expect(post.deflectArc).not.toBe('')
        expect(post.end[0]).toBe(95)
        expect([27, 37]).toContain(post.end[1])
        expect(post.ball[0]).toBeLessThan(95)
      } else {
        expect(post.shake).toBe(0)
        expect(post.deflectArc).not.toBe('')
        expect(post.end[0]).toBe(95)
        expect(post.ball[0]).toBeGreaterThan(95)
      }
    }
  })

  it('resolveHighlightClip 兼容历史无 highlight 字段的旧战报，并保持确定性', () => {
    const home = team(baseGame, 0)
    const away = nativeTeam(24)
    const events = simulate(home, away, 7)

    const goalEv = events.find((e) => e.kind === 'goal')!
    const legacyGoal: MatchEvent = { ...goalEv, goal: undefined, highlight: undefined }
    const resolvedGoal = replay.resolveHighlightClip(legacyGoal, home, away)!
    expect(resolvedGoal.outcome).toBe('goal')
    expect(resolvedGoal.attackSide).toBe(legacyGoal.side)
    expect(resolvedGoal).toEqual(replay.resolveHighlightClip(legacyGoal, home, away))

    const saveEv = events.find((e) => e.kind === 'save')!
    const legacySave: MatchEvent = { ...saveEv, highlight: undefined }
    const resolvedSave = replay.resolveHighlightClip(legacySave, home, away)!
    expect(resolvedSave.outcome).toBe('save')
    expect(resolvedSave.attackSide).toBe(legacySave.side === 0 ? 1 : 0)
    expect(resolvedSave.keeper).toBeDefined()

    const startEv = events[0]!
    expect(replay.resolveHighlightClip(startEv, home, away)).toBeUndefined()
  })

  it('SaveGameV4 零升版序列化完整保留 highlight 字段并拦截非法 highlight', () => {
    const rep = preview(baseGame)
    expect(rep.events.some((e) => Boolean(e.highlight))).toBe(true)
    const settled = settle(baseGame, rep)
    expect(settled.version).toBe(4)

    const roundTrip = migrate(JSON.parse(JSON.stringify(settled)))
    expect(roundTrip).toEqual(settled)
    expect(roundTrip.reports[0]!.events.filter((e) => e.highlight).length).toBe(
      rep.events.filter((e) => e.highlight).length,
    )

    // 兼容不含 highlight 的老 V4 战报
    const legacyV4 = JSON.parse(JSON.stringify(settled))
    for (const ev of legacyV4.reports[0].events) delete ev.highlight
    expect(migrate(legacyV4).version).toBe(4)

    // 拒绝非法 highlight（attackSide 方向错误 / 射手助攻同号）
    const badSaveHighlight = JSON.parse(JSON.stringify(settled))
    const targetSave = badSaveHighlight.reports[0].events.find(
      (e: MatchEvent) => e.highlight?.outcome === 'save',
    )
    if (targetSave) {
      targetSave.highlight.attackSide = targetSave.side // 错误：save 的 attackSide 不能等于守方 side
      expect(() => migrate(badSaveHighlight)).toThrow()
    }

    const badSameNo = JSON.parse(JSON.stringify(settled))
    const anyHl = badSameNo.reports[0].events.find((e: MatchEvent) => Boolean(e.highlight))
    anyHl.highlight.assist.number = anyHl.highlight.shooter.number
    expect(() => migrate(badSameNo)).toThrow()
  })
})
