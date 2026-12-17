import { useState } from 'react'
import { ArrowRightLeft, Target, MapPin, ChevronRight, Coffee } from 'lucide-react'
import type { SaveGame, Team } from '../types'
import { formations, styles, roles, positions } from '../data'
import { fixtures, isPlayerBye, leagueOf, maxRounds, table } from '../engine/leagueScheduler'
import { best, counter, fit, rows, team } from '../engine/rating'
import { commit } from '../state/gameStore'
import { Crest, FieldLines, PlayerCard } from './Art'
export type PageProps = { g: SaveGame; go: (n: number) => void; start: () => void }
export function MatchButton({ g, start }: Pick<PageProps, 'g' | 'start'>) {
  const finished = g.round === maxRounds(g) + 1
  const bye = isPlayerBye(g)
  return (
    <button className="primary goldEdge w-full" onClick={start}>
      {finished ? '赛季颁奖总结' : bye ? '推进本轮（轮空休整）' : '开始比赛（文字直播）'}
    </button>
  )
}
function Intel({ g, start }: PageProps) {
  const total = maxRounds(g)
  if (g.round === total + 1)
    return (
      <aside className="panel intel">
        <h2>联赛收官</h2>
        <p>本赛季 {total} 轮比赛已结束</p>
        <MatchButton g={g} start={start} />
      </aside>
    )
  if (isPlayerBye(g)) {
    const roundFixtures = fixtures(g.divisions[leagueOf(g)]!, g.round)
    return (
      <aside className="panel intel">
        <h2 className="headed">本轮轮空休整</h2>
        <div className="tip neutral">
          <Coffee size={18} />第 {g.round} 轮本队轮空休整，无需出战
        </div>
        <div className="inset brief">
          <h3>同组本轮其余对阵</h3>
          <div className="byeFixtures">
            {roundFixtures.map((f) => {
              const h = team(g, f.home),
                a = team(g, f.away)
              return (
                <div className="fixture" key={f.home}>
                  <span className="team">
                    <Crest club={h} />
                    {h.name}
                  </span>
                  <b>VS</b>
                  <span className="team">
                    <Crest club={a} />
                    {a.name}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
        <div className="inset brief">
          <h3>轮空休整说明</h3>
          <div>推进后后台结算同组 4 场比赛 · 免费社区球探 +1</div>
          <div>转会市场免费刷新 · 比赛与门票奖励 0 币</div>
        </div>
        <MatchButton g={g} start={start} />
      </aside>
    )
  }
  const f = fixtures(g.divisions[leagueOf(g)]!, g.round).find((m) => !m.home || !m.away)!
  const opponent = team(g, f.home || f.away),
    me = team(g, 0),
    home = f.home === 0
  const c = counter(g.style, opponent.style)
  const recent = g.reports
    .slice(0, 5)
    .reverse()
    .map((r) => {
      const [a, b] = r.events.at(-1)!.stats.goals
      return Math.sign(r.home ? b - a : a - b)
    })
  return (
    <aside className="panel intel">
      <h2 className="headed">下轮对手情报</h2>
      <div className="opponent inset">
        <Crest club={opponent} />
        <div>
          <h2>{opponent.name}</h2>
          <p>
            OVR {opponent.ovr} · {opponent.style}
          </p>
        </div>
      </div>
      <div className={'tip ' + (c === 1 ? 'neutral' : c < 1 ? 'negative' : '')}>
        <Target size={18} />
        {c === 1
          ? '战术相同 · ' + g.style
          : c > 1
            ? '战术克制！ ' + g.style + ' 克 ' + opponent.style + ' (+12%)'
            : '被克制 · ' + opponent.style + ' 克 ' + g.style + ' (-6%)'}
      </div>
      <Lines me={me} opponent={opponent} />
      <div className="inset brief">
        <h3>赛前战力简报</h3>
        <div>
          近期状态{' '}
          {recent.length
            ? recent.map((x, i) => (
                <b key={i} className={x === 0 ? '' : x > 0 ? 'green' : 'red'}>
                  {x === 0 ? '平' : x > 0 ? '胜' : '负'}{' '}
                </b>
              ))
            : '赛季首秀'}
        </div>
        <div>
          {home ? '主场 +3%' : '客场'} · {home ? g.club.stadium : opponent.stadium}
        </div>
      </div>
      <MatchButton g={g} start={start} />
    </aside>
  )
}
function Lines({ me, opponent }: { me: Team; opponent: Team }) {
  return (
    <div className="lines">
      {roles.map((r, i) => {
        const a = me.lines[r],
          b = opponent.lines[r],
          max = Math.max(60, a, b) * 1.14
        return (
          <div key={r}>
            <p>
              {['锋线', '中场', '防线', '门将'][i]} {r}
            </p>
            <div className="compare">
              {a}
              <div>
                <i style={{ width: (a / max) * 50 + '%' }} />
                <i style={{ width: (b / max) * 50 + '%' }} />
              </div>
              {b}
            </div>
          </div>
        )
      })}
    </div>
  )
}
export function Lineup(props: PageProps) {
  const { g } = props
  const [selected, select] = useState<number | null>(null)
  const lines = rows(g.formation),
    slots = lines.flat(),
    p = selected === null ? null : g.roster[selected]
  const swap = (i: number) => {
    if (selected === null) {
      select(i)
      return
    }
    if (selected !== i) {
      commit((current) => {
        const roster = [...current.roster]
        roster[i] = current.roster[selected]!
        roster[selected] = current.roster[i]!
        return { ...current, roster }
      })
    }
    select(null)
  }
  const card = (i: number) => {
    const player = g.roster[i]!,
      role = slots[i] ?? player.role
    return (
      <PlayerCard
        key={player.name}
        p={player}
        selected={selected === i}
        role={role}
        penalty={fit(player.role, role)}
        onClick={() => swap(i)}
      />
    )
  }
  return (
    <div className="lineupGrid">
      <div className="panel board">
        <div className="boardTools">
          <div>
            {formations.map((f) => (
              <button
                key={f}
                className={g.formation === f ? 'active goldEdge' : ''}
                onClick={() => {
                  select(null)
                  commit((current) => ({ ...current, formation: f }))
                }}
              >
                {f}
              </button>
            ))}
          </div>
          <div>
            {styles.map((s) => (
              <button
                key={s}
                className={g.style === s ? 'active' : ''}
                onClick={() => commit((current) => ({ ...current, style: s }))}
              >
                {s}
              </button>
            ))}
          </div>
          <button
            className="outlineGold"
            onClick={() => {
              select(null)
              commit((current) => ({ ...current, roster: best(current.roster, current.formation) }))
            }}
          >
            一键最优上阵
          </button>
        </div>
        <div className={'pitch ' + (lines.length === 5 ? 'compact' : '')}>
          <FieldLines />
          {lines.map((line, i) => (
            <div
              key={i}
              className="pitchRow"
              style={{ width: line.length === 3 ? '76%' : line.length === 2 ? '58%' : '100%' }}
            >
              {line.map((_, k) => (
                <div key={k} className={i === 0 && line.length === 3 && k !== 1 ? 'wing' : ''}>
                  {card(k + lines.slice(0, i).flat().length)}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="benchHead">
          <b>
            <ArrowRightLeft size={16} /> 替补 {g.roster.length - 11}
          </b>
          <span>
            {p
              ? `${p.name} · ${positions[p.role]} 点另一人交换，再点取消`
              : '点击球员换位 · 本职 100% / 相邻 85% / 跨线 55%'}
          </span>
        </div>
        <div className="bench">{g.roster.slice(11).map((_, i) => card(11 + i))}</div>
      </div>
      <Intel {...props} />
    </div>
  )
}
export function Lobby(props: PageProps) {
  const { g, go } = props,
    l = leagueOf(g),
    rank = table(g, l).findIndex((t) => !t.id) + 1
  return (
    <div className="lineupGrid">
      <div className="stack">
        <div className="panel hero">
          <Crest club={g.club} />
          <h1>{g.club.name}</h1>
          <p>
            <MapPin size={16} /> {g.club.district} · {g.club.stadium}
          </p>
          <div className="metrics">
            <div>
              联赛排名<b>#{rank}</b>
            </div>
            <div>
              总战力<b>{team(g, 0).ovr}</b>
            </div>
            <div>
              当前阵型<b>{g.formation}</b>
            </div>
          </div>
          <button className="primary" onClick={() => go(1)}>
            调整阵容与战术 <ChevronRight />
          </button>
        </div>
        <div className="panel pad">
          <h2 className="headed">经理备忘录</h2>
          <button className="note" onClick={() => go(3)}>
            {g.captain
              ? `社区球探可免费招募 ${g.free} 次`
              : `首抽精英必得${g.club.district}专属 SR 队长`}
            <ChevronRight />
          </button>
          <button className="note" onClick={() => go(5)}>
            训练球员，提升四线战力
            <ChevronRight />
          </button>
          <button className="note" onClick={() => go(2)}>
            查看三组联赛排名与战报
            <ChevronRight />
          </button>
        </div>
      </div>
      <Intel {...props} />
    </div>
  )
}
