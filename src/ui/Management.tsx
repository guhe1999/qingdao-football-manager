import { useState } from 'react'
import {
  RefreshCw,
  LockKeyhole,
  Star,
  Compass,
  Search,
  Telescope,
  Play,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { Report, SaveGame, Player } from '../types'
import {
  attributes,
  captains,
  colors,
  districts,
  grades,
  leagues,
  pools,
  positions,
  roles,
} from '../data'
import { byeOf, fixtures, leagueOf, roundsOf, table } from '../engine/leagueScheduler'
import { attributesOf, ovr, team } from '../engine/rating'
import { cost, starCost, refund, train } from '../engine/progression'
import {
  asking,
  draw,
  drawCost,
  refresh,
  refreshCost,
  sign,
  softChance,
} from '../engine/scoutEngine'
import { commit } from '../state/gameStore'
import { Crest, PlayerCard, Portrait, tint } from './Art'
import type { PageProps } from './Lineup'
export function Modal({ children, close }: { children: ReactNode; close?: () => void }) {
  return (
    <div className="overlay">
      <div role="dialog" aria-modal="true" className="panel modal">
        {close && (
          <button className="icon close" aria-label="关闭" onClick={close}>
            <X />
          </button>
        )}
        {children}
      </div>
    </div>
  )
}
export function League({ g, replay }: { g: SaveGame; replay: (r: Report) => void }) {
  const [l, set] = useState(leagueOf(g)),
    [round, choose] = useState(Math.min(g.round, roundsOf(g.divisions[leagueOf(g)]!)))
  const tabMax = roundsOf(g.divisions[l]!),
    shownRound = Math.min(round, tabMax),
    standings = table(g, l),
    byeId = byeOf(g.divisions[l]!, shownRound)
  const logo = (id: number) => {
    const t = team(g, id)
    return (
      <span className="team">
        <Crest club={t} />
        {t.name}
      </span>
    )
  }
  return (
    <div className="stack">
      <div className="spread">
        <h1>联赛榜单</h1>
        <div className="tabs">
          {leagues.map((s, i) => (
            <button
              className={i === l ? 'active' : ''}
              onClick={() => {
                set(i)
                choose((cur) => Math.min(cur, roundsOf(g.divisions[i]!)))
              }}
              key={s}
            >
              青岛{s}级
            </button>
          ))}
        </div>
      </div>
      <div className="leagueGrid">
        <div className="panel pad">
          <h2 className="headed">
            积分榜 <small>第 {g.season} 赛季</small>
          </h2>
          <table>
            <thead>
              <tr>
                {['#', '俱乐部', '赛', '胜', '平', '负', '进', '失', '净', '积分'].map((s, i) => (
                  <th key={s} className={i === 6 || i === 7 ? 'hideSmall' : ''}>
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {standings.map((t, i) => (
                <tr key={t.id} className={t.id === 0 ? 'mine' : ''}>
                  <td
                    className={
                      i < 2 && l < 2 ? 'green' : i >= standings.length - 2 && l > 0 ? 'red' : ''
                    }
                  >
                    {i + 1}
                  </td>
                  <td>{logo(t.id)}</td>
                  <td>{t.wins + t.draws + t.losses}</td>
                  <td>{t.wins}</td>
                  <td>{t.draws}</td>
                  <td>{t.losses}</td>
                  <td className="hideSmall">{t.scored}</td>
                  <td className="hideSmall">{t.against}</td>
                  <td>{t.diff}</td>
                  <td>{t.pts}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="legend">
            {l < 2 && <span className="green">前两名升级 </span>}
            {l > 0 && <span className="red">末两名降级 </span>}积分相同依次比较净胜球、进球、队号
          </p>
        </div>
        <div className="stack">
          <div className="panel pad">
            <div className="spread">
              <h2>赛程</h2>
              <div className="flex items-center gap-2">
                <button
                  className="icon"
                  aria-label="上轮"
                  disabled={shownRound <= 1}
                  onClick={() => choose(shownRound - 1)}
                >
                  <ChevronLeft />
                </button>
                第 {shownRound} 轮
                <button
                  className="icon"
                  aria-label="下轮"
                  disabled={shownRound >= tabMax}
                  onClick={() => choose(shownRound + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
            {g.round > tabMax && <p className="byeNotice">本组 {tabMax} 轮已完赛</p>}
            {fixtures(g.divisions[l]!, shownRound).map((f) => {
              const r = g.results.find(
                (r) => r.round === shownRound && r.league === l && r.home === f.home,
              )
              return (
                <div className="fixture" key={f.home}>
                  {logo(f.home)}
                  <b>{r ? r.goals.join(' : ') : 'VS'}</b>
                  {logo(f.away)}
                </div>
              )
            })}
            {byeId !== null && (
              <div className="byeRow">
                <span>本轮轮空：</span>
                {logo(byeId)}
              </div>
            )}
          </div>
          <div className="panel pad">
            <h2 className="headed">
              球队战报 <small>最近 50 场</small>
            </h2>
            <div className="reports">
              {g.reports.length === 0 ? (
                <p>完赛后可在此回放文字直播</p>
              ) : (
                g.reports.map((r) => (
                  <button key={r.season + '-' + r.round} className="note" onClick={() => replay(r)}>
                    <span>
                      S{r.season} · R{r.round} {r.home ? '客' : '主'} vs{' '}
                      {team(g, r.home || r.away).name}
                    </span>
                    <b>{r.events.at(-1)!.stats.goals.join(' : ')}</b>
                    <Play size={15} />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
export function Scout({ g, go }: PageProps) {
  const [prize, set] = useState<{ player: Player; duplicate: number }[] | null>(null)
  const d = districts.indexOf(g.club.district)
  return (
    <div className="stack">
      <h1>球探招募</h1>
      <div className="banner">
        <div>
          <h2>{g.captain ? '岛城球探网络' : `新任经理专属 · ${g.club.district}队长`}</h2>
          <p>
            {g.captain
              ? '每轮联赛结束后，获得 1 次免费社区球探。'
              : `首次十区市精英招募必得 SR ${captains[d]}，五连同享。`}
          </p>
        </div>
        <Compass size={62} />
      </div>
      <div className="scouts">
        {(['community', 'elite', 'legend'] as const).map((key, i) => {
          const pool = pools[key],
            locked = key === 'legend' && !g.milestones[0],
            Icon = [Search, Telescope, Star][i]!
          const button = (n: 1 | 5) => {
            const fee = drawCost(g, key, n)
            return (
              <button
                className={n === 1 ? 'primary' : 'secondary'}
                disabled={locked || g.coins < fee}
                onClick={() => {
                  commit((current) => {
                    const result = draw(current, key, n)
                    if (!result) return current
                    set(result.rewards)
                    return result.game
                  })
                }}
              >
                {n === 1 ? '招募一次' : '招募五连'} {fee ? fee.toLocaleString() + ' 币' : '免费'}
              </button>
            )
          }
          return (
            <div
              key={key}
              className="panel scout"
              style={tint(['#10b981', '#a855f7', '#f59e0b'][i]!)}
            >
              <div className="scoutArt">
                <Icon strokeWidth={1.45} />
              </div>
              <h2>{pool.name}</h2>
              <p>{pool.rule}</p>
              <div className="odds">
                {grades.map((r, j) => (
                  <div style={{ color: colors[r] }} key={r}>
                    {r}
                    <b>{pool.odds[j]}%</b>
                  </div>
                ))}
              </div>
              <div className="pity">
                {i === 0 ? (
                  '免费次数 ' + g.free + ' · 常规 600 币'
                ) : i === 1 ? (
                  `SR+ ${g.pity.elite}/10  SSR ${g.pity.orange}/30`
                ) : locked ? (
                  <>
                    <LockKeyhole size={16} /> 首次升乙后解锁
                  </>
                ) : (
                  `UR ${g.pity.legend}/35 下抽 ${g.pity.legend === 34 ? 100 : softChance(g.pity.legend)}%`
                )}
              </div>
              {button(1)}
              {i !== 0 && button(5)}
            </div>
          )
        })}
      </div>
      <p>
        同名球员自动折算通用突破徽章（N 1 / R 2 / SR 6 / SSR 18 / UR
        50）。表内为基础概率，保底触发后对应计数归零，传奇从第 20 抽起每抽增加 4 个百分点。
      </p>
      {prize && (
        <Modal close={() => set(null)}>
          <h2>招募结果</h2>
          <div className="prizes">
            {prize.map(({ player, duplicate }, i) => (
              <div key={i}>
                <PlayerCard p={player} />
                <p>
                  {duplicate
                    ? '徽章 +' + duplicate
                    : player.name === captains[d]
                      ? '专属队长'
                      : '加入替补'}
                </p>
              </div>
            ))}
          </div>
          <button className="primary" onClick={() => go(1)}>
            前往阵容上阵
          </button>
          <button className="secondary" onClick={() => set(null)}>
            继续招募
          </button>
        </Modal>
      )}
    </div>
  )
}
function Features({ p }: { p: Player }) {
  return (
    <div className="features">
      {attributesOf(p).map((v, i) => (
        <div key={i}>
          {attributes[i]}
          <b>{v}</b>
        </div>
      ))}
    </div>
  )
}
export function Market({ g }: PageProps) {
  return (
    <div className="stack">
      <div className="spread">
        <h1>转会市场</h1>
        <button
          className="secondary"
          disabled={g.coins < refreshCost(g)}
          onClick={() => commit(refresh)}
        >
          <RefreshCw size={16} /> 刷新 · {refreshCost(g)} 币
        </button>
      </div>
      <p>每轮免费更新 6 位自由球员。手动刷新每次涨价 300 币，上限 1,500 币，下轮恢复。</p>
      <div className="market">
        {g.market.map((p) => (
          <div className="panel pad stack" key={p.name}>
            <div className="flex items-center gap-4">
              <PlayerCard p={p} />
              <div>
                <h2>{p.name}</h2>
                <p>
                  {positions[p.role]} · {p.skill || '基础训练'}
                </p>
              </div>
            </div>
            <Features p={p} />
            <button
              disabled={g.coins < asking(p) || g.roster.some((x) => x.name === p.name)}
              className="primary"
              onClick={() => commit((current) => sign(current, p))}
            >
              签约 · {asking(p).toLocaleString()} 币
            </button>
          </div>
        ))}
      </div>
      {!g.market.length && <p>本轮已全部签约，可手动刷新或等待下一轮。</p>}
    </div>
  )
}
export function Academy({ g }: PageProps) {
  const [choice, choose] = useState(0),
    [confirm, set] = useState(false),
    [filter, select] = useState('')
  const p = g.roster[choice]!,
    fee = starCost(p)
  return (
    <div className="stack">
      <div className="spread">
        <h1>球员养成</h1>
        <div className="tabs">
          {['', ...roles].map((r) => (
            <button
              key={r}
              className={filter === r ? 'active' : ''}
              onClick={() => {
                select(r)
                const i = g.roster.findIndex((p) => !r || r === p.role)
                if (i >= 0) choose(i)
              }}
            >
              {r ? positions[r as Player['role']] : '全部'}
            </button>
          ))}
        </div>
      </div>
      <div className="leagueGrid academy">
        <div className="panel pad roster">
          <h2 className="headed">
            一线队 <small>{g.roster.length} 人</small>
          </h2>
          <div className="rosterList">
            {g.roster.map((q, i) =>
              !filter || q.role === filter ? (
                <button
                  key={q.name}
                  onClick={() => choose(i)}
                  className={choice === i ? 'chosen' : ''}
                  style={tint(colors[q.grade])}
                >
                  <Portrait p={q} />
                  <b>{q.grade}</b>
                  <strong>{q.name}</strong>
                  <span>{positions[q.role]}</span>
                  <span>Lv.{q.level}</span>
                  <span>OVR {ovr(q)}</span>
                  <small>{i < 11 ? '首发' : '替补'}</small>
                </button>
              ) : null,
            )}
          </div>
        </div>
        <div className="panel pad stack detail" style={tint(colors[p.grade])}>
          <div className="playerHero">
            <Portrait p={p} />
            <div>
              <h1>{p.name}</h1>
              <p>
                {p.grade} · {positions[p.role]} OVR {ovr(p)}
              </p>
              <b>
                {'★'.repeat(p.stars)}
                {'☆'.repeat(5 - p.stars)}
              </b>
            </div>
          </div>
          <Features p={p} />
          <p>
            招牌技 {p.skill || '无'} · 等级 {p.level} / 30
          </p>
          <button
            className="primary"
            disabled={p.level === 30 || g.coins < cost(p)}
            onClick={() => commit((current) => train(current, choice, 'level'))}
          >
            {p.level === 30 ? '已满级' : `升级至 Lv.${p.level + 1} · ${cost(p)} 币`}
          </button>
          <button
            className="secondary"
            disabled={p.stars === 5 || g.coins < fee.coins || g.badges < fee.badges}
            onClick={() => commit((current) => train(current, choice, 'star'))}
          >
            {p.stars === 5 ? '已满星' : `升星 +10% · ${fee.badges} 徽章 + ${fee.coins} 币`}
          </button>
          <p>解雇返还固定身价与已投升级经费的 80%，升星费用不退。</p>
          <button className="secondary danger" disabled={choice < 11} onClick={() => set(true)}>
            {choice < 11 ? '首发保护 · 请先换至替补' : '解雇 · 返还 ' + refund(p) + ' 币'}
          </button>
        </div>
      </div>
      {confirm && (
        <Modal close={() => set(false)}>
          <h2>确认解雇{p.name}？</h2>
          <p>将返还 {refund(p)} 币，操作无法撤销。</p>
          <button
            className="secondary danger"
            onClick={() => {
              commit((current) => train(current, choice, 'release'))
              set(false)
              choose(0)
              select('')
            }}
          >
            确认解雇
          </button>
        </Modal>
      )}
    </div>
  )
}
