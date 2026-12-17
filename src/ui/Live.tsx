import { useEffect, useRef, useState } from 'react'
import {
  Pause,
  Play,
  FastForward,
  SkipForward,
  Radio,
  Maximize,
  Minimize,
  Trophy,
} from 'lucide-react'
import type { Report, SaveGame } from '../types'
import { leagues } from '../data'
import { counter, team } from '../engine/rating'
import { duration } from '../engine/matchSimulator'
import { advance, leagueOf, maxRounds } from '../engine/leagueScheduler'
import { commit } from '../state/gameStore'
import { ReplayController, visible } from '../state/replayController'
import { Crest } from './Art'
import { Modal } from './Management'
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
  const [clock] = useState(() => new ReplayController(performance.now()))
  const [time, set] = useState(0),
    [speed, setSpeed] = useState<1 | 3 | 6>(1),
    [paused, pause] = useState(false),
    [expanded, expand] = useState(false)
  const finished = useRef(false)
  useEffect(() => {
    let frame = 0
    const tick = (now: number) => {
      const value = clock.time(now)
      set(value)
      if (value < duration) frame = requestAnimationFrame(tick)
      else if (!finished.current) {
        finished.current = true
        finish()
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [clock, finish])
  const home = team(g, r.home),
    away = team(g, r.away)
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
  }
  return (
    <section className={'live ' + (expanded ? 'expanded' : '')}>
      <header className="spread">
        <h1>
          青岛<span className="green">足球</span>经理
        </h1>
        <div className="flex items-center gap-4">
          <span className="red">
            <Radio size={19} /> {history ? '战报回放' : '文字直播'}
          </span>
          <button className="icon" aria-label="切换宽屏" onClick={() => expand(!expanded)}>
            {expanded ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </header>
      <main>
        <div className="scoreboard">
          <span className="clock">{minute}′</span>
          <div className="scoreTeam">
            <Crest club={home} />
            <b>{home.name}</b>
          </div>
          <div className="score">{stats.goals.join(' : ')}</div>
          <div className="scoreTeam away">
            <b>{away.name}</b>
            <Crest club={away} />
          </div>
          <p>
            主场 · {home.stadium} · 青岛{leagues[r.league]}级 第 {r.round} 轮
          </p>
          <span className={'matchup ' + (c < 1 ? 'bad' : '')}>
            {r.styles[our]} {c === 1 ? '· 战术相同' : c > 1 ? '克制生效 +12%' : '受到克制 -6%'}
          </span>
        </div>
        <div className="panel controls">
          <div className="buttons">
            <button
              onClick={() => {
                clock.change(performance.now(), paused ? speed : 0)
                pause(!paused)
              }}
            >
              {paused ? <Play /> : <Pause />}
              {paused ? '继续' : '暂停'}
            </button>
            {([1, 3, 6] as const).map((s, i) => (
              <button
                className={speed === s ? 'active goldEdge' : ''}
                key={s}
                onClick={() => switchSpeed(s)}
              >
                {s === 1 ? <Play /> : <FastForward />}
                {s}x<span> ({[60, 20, 10][i]}秒)</span>
              </button>
            ))}
            <button onClick={() => clock.skip()}>
              <SkipForward />
              跳过至终场
            </button>
          </div>
          <div className="timeline">
            <div style={{ width: (time / duration) * 100 + '%' }} />
            {feed
              .filter((e) => e.kind === 'goal')
              .map((e) => (
                <b key={e.minute} style={{ left: (e.minute / 90) * 100 + '%' }}>
                  ⚽<small>{e.minute}′</small>
                </b>
              ))}
            <span>0′</span>
            <span>90′</span>
          </div>
        </div>
        <div className="liveGrid">
          <div className="panel feed">
            <h2>
              <i />
              实时文字播报
            </h2>
            <div className="events">
              {feed
                .slice()
                .reverse()
                .map((e) => (
                  <article key={e.virtualTimeMs} className={e.kind + ' side' + e.side}>
                    <b>{e.minute}′</b>
                    <span>{e.text}</span>
                  </article>
                ))}
            </div>
          </div>
          <div className="liveSide">
            <div className="panel stats">
              <h2>实时比赛数据</h2>
              {(['possession', 'shots', 'target', 'corners', 'cards'] as const).map((k, i) => {
                const [a, b] = stats[k]
                return (
                  <div key={k}>
                    <div className="spread">
                      <b>
                        {a}
                        {!i ? '%' : ''}
                      </b>
                      {['控球率', '射门', '射正', '角球', '黄牌'][i]}
                      <b>
                        {b}
                        {!i ? '%' : ''}
                      </b>
                    </div>
                    <div className="statbar">
                      <i style={{ width: (a + b ? a / (a + b) : 0.5) * 100 + '%' }} />
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="panel ratings">
              <h2>本场关键球员评分</h2>
              <div>
                {last.ratings.map((q) => (
                  <div key={q.name}>
                    <strong>{q.name}</strong>
                    <b>{q.score.toFixed(1)}</b>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </section>
  )
}
export function Summary({
  g,
  r,
  history,
  exit,
}: {
  g: SaveGame
  r: Report
  history: boolean
  exit: (n: number) => void
}) {
  const award = g.award,
    season = g.round === maxRounds(g) + 1 && !history,
    byeEnd = season && award?.match === 0 && award?.ticket === 0
  const [a, b] = r.events.at(-1)!.stats.goals,
    result = r.home ? b - a : a - b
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
                青岛{leagues[leagueOf(g)]}级 · 第 {award.rank} 名 ·{' '}
                {award.change > 0
                  ? '成功升级'
                  : award.change < 0
                    ? '降级'
                    : award.rank === 1
                      ? '冠军'
                      : '保级'}
              </h3>
              <p>
                排名奖励 +{award.bonus} 币{' '}
                {award.milestone > 0 && ` · 首次里程碑 +${award.milestone} 币`}
              </p>
              <button
                className="primary"
                onClick={() => {
                  commit(advance(g))
                  exit(1)
                }}
              >
                开启下一赛季
              </button>
            </>
          )}
        </>
      )}
      {!byeEnd && (
        <details className="finalEvents">
          <summary>全场解说 · {r.events.length} 条</summary>
          {r.events.map((e) => (
            <p key={e.virtualTimeMs}>
              {e.minute}′ {e.text}
            </p>
          ))}
        </details>
      )}
      <button
        className={season ? 'secondary' : 'primary'}
        onClick={() => exit(history || season ? 2 : 1)}
      >
        {history || season ? '返回联赛榜单' : '返回阵容战术'}
      </button>
      {!history && !season && (
        <button className="secondary" onClick={() => exit(3)}>
          前往球探招募
        </button>
      )}
    </Modal>
  )
}
