import { audio, useAudio } from '../state/audio'
import { ChevronDown, Shield, Trophy, Volume2, VolumeX, Wind, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { HighlightOutcome, MatchEvent, Report, SaveGame } from '../types'
import { leagueNames } from '../data'
import { counter, team } from '../engine/rating'
import { duration } from '../engine/matchSimulator'
import { replayLength, resolveHighlightClip, revealAt } from '../engine/goalReplay'
import { advance, leagueOf, maxRounds } from '../engine/leagueScheduler'
import { arenaPlayerTeam, type ArenaReport, type arenaReward } from '../engine/arena'
import { commit } from '../state/gameStore'
import { ReplayController, visible } from '../state/replayController'
import { Crest } from './Art'
import { Pitch2D } from './Pitch2D'
import { Modal } from './Management'

function ChipIcon({ outcome }: { outcome: HighlightOutcome }) {
  if (outcome === 'goal') return <span aria-hidden="true">⚽</span>
  if (outcome === 'save') return <Shield size={11} />
  if (outcome === 'post') return <Zap size={11} />
  return <Wind size={11} />
}

export function Live({
  g,
  r,
  history,
  finish,
}: {
  g: SaveGame
  r: Report
  history: boolean
  finish: () => void
}) {
  const prefs = useAudio()
  useEffect(() => {
    audio.setTrack('live')
    audio.sound('start')
    return () => audio.setTrack('lobby')
  }, [])
  const [clock] = useState(() => new ReplayController(performance.now()))
  const [time, set] = useState(0),
    [speed, setSpeed] = useState<1 | 3 | 6>(1),
    [paused, pause] = useState(false),
    [menuOpen, setMenuOpen] = useState(false),
    [manual, replay] = useState<{ event: MatchEvent; at: number } | null>(null)
  const finished = useRef(false)
  const lastSoundKey = useRef('')
  const speedDockRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (!speedDockRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  useEffect(() => {
    let frame = 0
    const tick = (now: number) => {
      const value = clock.time(now)
      set(value)
      if (value < duration) frame = requestAnimationFrame(tick)
      else if (!finished.current) {
        finished.current = true
        audio.sound('end')
        finish()
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [clock, finish])

  const matchTeam = (id: number) =>
    r.league < 0 && id !== 0 ? arenaPlayerTeam(id, g.club.name) : team(g, id)
  const home = matchTeam(r.home),
    away = matchTeam(r.away)
  const opponentTeam = r.home === 0 ? away : home
  const venueLabel = r.league < 0 ? '白沙湾足球基地' : home.stadium
  const feed = visible(r.events, time),
    last = feed.at(-1)!,
    stats = last.stats
  const minute = Math.max(last.minute, Math.floor((time * 90) / duration))
  const our = r.home === 0 ? 0 : 1,
    c = counter(r.styles[our], r.styles[1 - our]!)
  const switchSpeed = (s: 1 | 3 | 6) => {
    clock.change(performance.now(), s)
    setSpeed(s)
    pause(false)
    setMenuOpen(false)
  }
  const togglePause = () => {
    clock.change(performance.now(), paused ? speed : 0)
    pause(!paused)
    setMenuOpen(false)
  }
  const skipMatch = () => {
    setMenuOpen(false)
    clock.skip()
  }

  const hasCuratedHighlights = r.events.some((e) => Boolean(e.highlight))
  const highlights = feed.filter((e) => (hasCuratedHighlights ? Boolean(e.highlight) : e.kind === 'goal'))
  const activeHighlight =
    manual && time - manual.at >= 0 && time - manual.at < replayLength
      ? manual.event
      : highlights
          .slice()
          .reverse()
          .find((e) => time - e.virtualTimeMs >= 0 && time - e.virtualTimeMs <= replayLength)
  const elapsed =
    time -
    (manual && activeHighlight === manual.event
      ? manual.at
      : (activeHighlight?.virtualTimeMs ?? 0))

  const activeClip = activeHighlight ? resolveHighlightClip(activeHighlight, home, away) : undefined
  const activeRevealed = Boolean(activeClip && elapsed / replayLength >= revealAt)
  const activeKey = activeHighlight
    ? `${activeHighlight.virtualTimeMs}-${manual && activeHighlight === manual.event ? manual.at : 'auto'}`
    : ''

  useEffect(() => {
    if (activeClip?.outcome === 'goal' && activeRevealed && activeKey !== lastSoundKey.current) {
      lastSoundKey.current = activeKey
      audio.sound(activeClip.attackSide === our ? 'home' : 'away')
    }
  }, [activeClip, activeRevealed, activeKey, our])

  return (
    <section className="live">
      <header className="panel scoreboard">
        <div className="spread">
          <span>
            {history ? '战报回放' : r.league < 0 ? '排名赛 · 白沙湾基地' : leagueNames[r.league] + ' · R' + r.round}{' '}
            · {venueLabel}
            {opponentTeam.coach ? ' · ' + opponentTeam.coach : ''}
          </span>
          <div className="spread">
            <button
              className="mute"
              aria-label={prefs.muted ? '取消静音' : '静音'}
              onClick={() => audio.change('muted')}
            >
              {prefs.muted ? <VolumeX /> : <Volume2 />}
            </button>
            <b className="clock">{minute}′</b>
          </div>
        </div>
        <div className="scores">
          <Crest club={home} />
          <strong>{home.name}</strong>
          <b>{stats.goals.join(' - ')}</b>
          <strong>{away.name}</strong>
          <Crest club={away} />
        </div>
        <small className={c < 1 ? 'red' : 'green'}>
          {r.styles[our]} · {c === 1 ? '战术相同' : c > 1 ? '战术克制 +12%' : '被克制 −6%'}
        </small>
      </header>
      <Pitch2D
        home={home}
        away={away}
        event={last}
        time={time}
        minute={minute}
        highlightEvent={activeHighlight}
        elapsed={elapsed}
        overlay={
          <div className="speedDock" ref={speedDockRef}>
            <button
              type="button"
              className={
                'speedBadge' + (paused ? ' isPaused' : '') + (menuOpen ? ' isOpen' : '')
              }
              aria-label={paused ? '播放控制：已暂停' : `播放控制：${speed}x`}
              aria-haspopup="true"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <span>{paused ? '已暂停' : `${speed}x`}</span>
              <ChevronDown size={12} className="speedCaret" />
            </button>
            {menuOpen && (
              <div className="speedMenu" role="group" aria-label="比赛播放控制">
                {([1, 3, 6] as const).map((s) => (
                  <button
                    type="button"
                    aria-pressed={speed === s && !paused}
                    className={speed === s && !paused ? 'active' : ''}
                    key={s}
                    onClick={() => switchSpeed(s)}
                  >
                    {s}x
                  </button>
                ))}
                <span className="speedSep" aria-hidden="true" />
                <button
                  type="button"
                  className={'speedPause' + (paused ? ' isResume' : '')}
                  onClick={togglePause}
                >
                  {paused ? '继续' : '暂停'}
                </button>
                <button type="button" className="speedSkip" onClick={skipMatch}>
                  跳过本场
                </button>
              </div>
            )}
          </div>
        }
      />
      <div className="controls panel">
        <div className="timeline">
          <i style={{ width: (time / duration) * 100 + '%' }} />
          {highlights.map((e) => {
            const outcome = e.highlight?.outcome ?? 'goal'
            return (
              <span
                key={e.virtualTimeMs}
                className={'tMark ' + (outcome === 'goal' ? 'tGoal' : 'tChance')}
                style={{ left: (e.virtualTimeMs / duration) * 100 + '%' }}
              />
            )
          })}
        </div>
        <div className="chips">
          {!highlights.length && <small>精彩回合后可点选回放</small>}
          {highlights.map((e) => {
            const outcome = e.highlight?.outcome ?? 'goal'
            const isCurrent = activeHighlight === e
            return (
              <button
                key={e.virtualTimeMs}
                className={
                  (outcome === 'goal' ? 'chipGoal' : 'chipChance') + (isCurrent ? ' chipActive' : '')
                }
                onClick={() => replay({ event: e, at: time })}
              >
                <ChipIcon outcome={outcome} /> {e.minute}′
              </button>
            )
          })}
        </div>
      </div>
      <div className="panel feed">
        {feed
          .slice(-4)
          .reverse()
          .map((e) => (
            <article
              key={e.virtualTimeMs}
              className={e.kind + (e.highlight && e.kind !== 'goal' ? ' chance' : '')}
            >
              <b>{e.minute}′</b>
              <span>{e.text}</span>
            </article>
          ))}
      </div>
      <div className="panel stats">
        {(['possession', 'shots', 'target'] as const).map((key, i) => {
          const [a, b] = stats[key]
          return (
            <div key={key}>
              <div className="spread">
                {['控球', '射门', '射正'][i]}
                <b>{i === 0 ? a + '%' : a + ' - ' + b}</b>
              </div>
              <div className="statbar">
                <i style={{ width: (a + b ? a / (a + b) : 0.5) * 100 + '%' }} />
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function Summary({
  g,
  r,
  history,
  arena,
  reward,
  exit,
}: {
  g: SaveGame
  r: Report
  history: boolean
  arena: ArenaReport | undefined
  reward: ReturnType<typeof arenaReward> | undefined
  exit: (n: number) => void
}) {
  const award = g.award,
    season = g.round === maxRounds(g) + 1 && !history,
    byeEnd = season && award?.match === 0 && award?.ticket === 0
  const [a, b] = r.events.at(-1)!.stats.goals,
    result = r.home ? b - a : a - b
  if (arena && reward) {
    const rival = arenaPlayerTeam(r.away, g.club.name)
    return (
      <Modal>
        <Trophy className="gold" />
        <h2>
          {reward.won ? '挑战成功' : '挑战失利'} · #{g.arena.rank}
        </h2>
        <h3>
          {g.club.name} {a} : {b} {rival.name}
        </h3>
        {reward.swapped ? (
          <p className="green">
            与 {rival.name} 互换排名：#{reward.prevRank} → #{g.arena.rank}
          </p>
        ) : reward.won && g.arena.rank === 1 ? (
          <p className="gold">卫冕切磋获胜 · 稳居榜首 #1</p>
        ) : null}
        {arena.penalties && (
          <p>
            点球决胜 · {arena.penalties.rounds} 轮 · {arena.penalties.score.join(' : ')}
          </p>
        )}
        <p>
          共获得 {reward.coins} 币 · {reward.gems} 钻
        </p>
        {reward.bonus.gems > 0 && (
          <p className="gold">
            含首次突破 +{reward.bonus.coins} 币 · +{reward.bonus.gems} 钻
          </p>
        )}
        <button className="primary" onClick={() => exit(3)}>
          返回排名赛
        </button>
      </Modal>
    )
  }
  return (
    <Modal>
      <Trophy size={44} className="gold mx-auto" />
      <h2>
        {history
          ? '回放结束'
          : season
            ? '赛季颁奖总结'
            : result > 0
              ? '全场胜利'
              : result === 0
                ? '握手言和'
                : '惜败对手'}
      </h2>
      {byeEnd ? (
        <p>末轮轮空休整 · 赛季正式收官</p>
      ) : (
        <div className="finalScore">
          {team(g, r.home).name}{' '}
          <b>
            {a} : {b}
          </b>{' '}
          {team(g, r.away).name}
        </div>
      )}
      {!history && award && (
        <>
          <div className="rewards">
            {byeEnd ? (
              <span>
                本轮状态 <b>轮空休整（+0 币）</b>
              </span>
            ) : (
              <>
                <span>
                  {result > 0 ? '胜利' : result === 0 ? '平局' : '参赛'}奖励{' '}
                  <b>+{award.match} 币</b>
                </span>
                <span>
                  主场门票 <b>+{award.ticket} 币</b>
                </span>
                {award.flavorBonus && award.flavorBonus > 0 ? (
                  <span className="gold">
                    {award.flavorLabel ?? '焦点票房'} <b>+{award.flavorBonus} 币</b>
                  </span>
                ) : null}
              </>
            )}
            <span>
              社区球探 <b>免费 +1</b>
            </span>
            {byeEnd ? (
              <span>
                转会市场 <b>已免费刷新</b>
              </span>
            ) : (
              <span>
                球员成长 <b>{award.growth.join('、') || '本轮已满级'}</b>
              </span>
            )}
          </div>
          {season && (
            <>
              <h3>
                {leagueNames[leagueOf(g)]} · 第 {award.rank} 名 ·{' '}
                {award.change > 0
                  ? '成功升级'
                  : award.change < 0
                    ? '降级'
                    : award.rank === 1
                      ? '冠军'
                      : '保级'}
              </h3>
              <p>
                排名奖励 +{award.bonus} 币 · 钻石 +{award.gems}{' '}
                {award.milestone > 0 && ` · 首次里程碑 +${award.milestone} 币`}
              </p>
              <button
                className="primary"
                onClick={() => {
                  commit(advance)
                  exit(2)
                }}
              >
                开启下一赛季
              </button>
            </>
          )}
        </>
      )}
      {!byeEnd && (
        <>
          <div className="spread">
            {r.events.at(-1)!.ratings.map((p) => (
              <span key={p.name}>
                {p.name} {p.score.toFixed(1)}
              </span>
            ))}
          </div>
          <details className="finalEvents">
            <summary>全场解说 · {r.events.length} 条</summary>
            {r.events.map((e) => (
              <p key={e.virtualTimeMs}>
                {e.minute}′ {e.text}
              </p>
            ))}
          </details>
        </>
      )}
      <button className={season ? 'secondary' : 'primary'} onClick={() => exit(2)}>
        返回联赛
      </button>
      {!history && !season && (
        <button className="secondary" onClick={() => exit(4)}>
          前往球探招募
        </button>
      )}
    </Modal>
  )
}
