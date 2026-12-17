import { useEffect, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Crown,
  Flame,
  History,
  Info,
  ListOrdered,
  MapPin,
  Play,
  RefreshCw,
  Trophy,
  X,
} from 'lucide-react'
import { leagueMult, leagueNames, leagueShorts } from '../data'
import { onboardCopy, prepNoteCopy } from '../data/flavorCopy'
import { byeOf, fixtures, leagueOf, maxRounds, roundsOf, table } from '../engine/leagueScheduler'
import { counter, team } from '../engine/rating'
import { ambientWeather, matchFlavor } from '../engine/matchFlavor'
import {
  allowance,
  allowances,
  arenaEntryAt,
  arenaJoinedLabel,
  buyTries,
  eligibleRanks,
  getArenaCooldownMs,
  leaderboardEntries,
  rivals,
  shuffleRivals,
} from '../engine/arena'
import { nowMs } from '../state/clock'
import { commit } from '../state/gameStore'
import { shouldShowOnboard, uiPrefs, useUiPrefs } from '../state/uiPrefs'
import type { Report, SaveGame } from '../types'
import { Crest } from './Art'
import { Modal, Pager } from './Management'
import { Lines } from './Lineup'

function formatCooldown(ms: number) {
  const seconds = Math.ceil(ms / 1000)
  return [Math.floor(seconds / 60), seconds % 60].map((x) => String(x).padStart(2, '0')).join(':')
}

function Preparation({
  g,
  start,
  go,
}: {
  g: SaveGame
  start: () => void
  go: (n: number) => void
}) {
  const [details, open] = useState(false)
  const ui = useUiPrefs()
  const l = leagueOf(g),
    done = g.round > maxRounds(g)
  const f = fixtures(g.divisions[l]!, g.round).find((m) => !m.home || !m.away)
  const me = team(g, 0),
    opponent = f && team(g, f.home || f.away)
  const host = f && team(g, f.home),
    awayTeam = f && team(g, f.away)
  const c = opponent ? counter(me.style, opponent.style) : 1
  const flavor = host && awayTeam ? matchFlavor(host, awayTeam, g.round, l) : null
  const weather = ambientWeather(g.seed + g.round)
  const showOnboard = shouldShowOnboard(g, ui)
  const ob = onboardCopy(ui.tone, g.club.district)
  const note =
    opponent && f && host
      ? prepNoteCopy(ui.tone, {
          stadium: host.stadium,
          weather,
          flavor,
          counter: c,
          opponentStyle: opponent.style,
          isHome: !f.home,
        })
      : null

  return (
    <div className="prepCol">
      {showOnboard && (
        <div className="onboardBanner" role="region" aria-label="首战引导">
          <span className="obBadge">{ob.badge}</span>
          <span className="obText">{ob.text}</span>
          <button type="button" className="obGoBtn" onClick={() => go(4)}>
            去球探 →
          </button>
          <button
            type="button"
            className="obCloseBtn"
            aria-label="关闭引导"
            onClick={() => uiPrefs.dismissOnboard(String(g.seed))}
          >
            <X size={14} />
          </button>
        </div>
      )}

      <section className="prep panel">
        <div className="prepHead">
          <strong className="round">
            <span className="roundTag tabular">{done ? '收官' : 'R' + g.round}</span>
            {leagueNames[l]} · {done ? '赛季收官' : '第 ' + g.round + ' 轮'}
          </strong>
          {opponent && host && (
            <small className="prepVenue">
              <MapPin size={12} /> {host.stadium}
              {opponent.coach ? ' · 主帅 ' + opponent.coach : ' · ' + weather}
            </small>
          )}
        </div>

        {opponent && f && host && awayTeam ? (
          <>
            <button className="duel" aria-label="对手四线对比" onClick={() => open(true)}>
              <div className="duelTeam">
                <Crest club={host} />
                <span>
                  <strong>{host.name}</strong>
                  <small className="tabular">
                    OVR {host.ovr}
                    {host.id !== 0 && <ChevronRight />}
                  </small>
                </span>
              </div>
              <div className="duelVs">
                <b>VS</b>
                <span className="duelHint">点击看四线对比 ›</span>
              </div>
              <div className="duelTeam">
                <Crest club={awayTeam} />
                <span>
                  <strong>{awayTeam.name}</strong>
                  <small className="tabular">
                    OVR {awayTeam.ovr}
                    {awayTeam.id !== 0 && <ChevronRight />}
                  </small>
                </span>
              </div>
            </button>

            <div className="prepIntel">
              {flavor ? (
                <span className="intelChip goldChip tabular">
                  <Flame size={12} /> {flavor.label} · 票房 +{Math.round(flavor.bonusRate * 100)}%
                </span>
              ) : (
                <span className="intelChip">{!f.home ? '主场 +3%' : '客场'}</span>
              )}
              {flavor ? (
                <span className="intelChip">{!f.home ? '主场 +3%' : '客场'}</span>
              ) : (
                <span className="intelChip">{opponent.style}</span>
              )}
              <span className={'intelChip ' + (c < 1 ? 'red' : c > 1 ? 'green' : '')}>
                {c === 1 ? '战术相同' : c > 1 ? '克制 +12%' : '被克 −6%'}
              </span>
            </div>

            {note && (
              <div className="prepNote">
                <div className="prepNoteBody">
                  <strong>{note.title}：</strong>
                  <span>{note.text}</span>
                </div>
              </div>
            )}

            {details && (
              <Modal close={() => open(false)}>
                <h2>四线战力对比</h2>
                <p>
                  {me.name} 对阵 {opponent.name}
                </p>
                <Lines me={me} opponent={opponent} />
                <p>
                  {me.style} · {opponent.style} · {host.stadium}
                  {opponent.coach ? ' · 主帅 ' + opponent.coach : ''}
                </p>
              </Modal>
            )}
          </>
        ) : (
          <p className="prepEmpty">
            {done ? '本赛季最终排名 #' + g.award?.rank : '轮空休整 · 推进可获社区免费次数'}
          </p>
        )}
        <button className="primary kickoffBtn" onClick={start}>
          {done
            ? '赛季颁奖总结'
            : !f
              ? '轮空推进 0⚡'
              : g.stamina < 10
                ? '精力不足 · 恢复精力'
                : '开始比赛 -10⚡'}
        </button>
      </section>
    </div>
  )
}

const tierRule = (i: number) =>
  i === 0 ? '前 2 升级 · 无降级' : i === 4 ? '夺冠封王 · 后 2 降级' : '2 升 2 降'

function TierModal({
  g,
  viewing,
  myLeague,
  onPick,
  close,
}: {
  g: SaveGame
  viewing: number
  myLeague: number
  onPick: (i: number) => void
  close: () => void
}) {
  return (
    <Modal className="tierModal" close={close}>
      <div className="tierHead">
        <h2>岛城五级联赛阶梯</h2>
        <p>青丙至职业巅峰 · 常规 2 升 2 降 · 点击切换浏览</p>
      </div>
      <div className="tierPyramid">
        {[4, 3, 2, 1, 0].map((i) => {
          const isMine = i === myLeague
          const isViewing = i === viewing
          const count = g.divisions[i]!.length
          return (
            <button
              type="button"
              key={i}
              className={
                'tierItem' +
                (i === 4 ? ' masterTier' : '') +
                (isViewing ? ' activeTier' : '') +
                (isMine ? ' myTier' : '')
              }
              onClick={() => {
                onPick(i)
                close()
              }}
            >
              <span className="tierBadge">
                {i === 4 && <Crown size={13} />}
                {leagueShorts[i]}
              </span>
              <div className="tierInfo">
                <div className="tierTitleRow">
                  <strong>{leagueNames[i]}</strong>
                  {isMine && <em className="meTag">当前所在</em>}
                </div>
                <small>
                  {count} 队 · {tierRule(i)}
                </small>
              </div>
              <b className="tierMult tabular">×{leagueMult[i]}</b>
            </button>
          )
        })}
      </div>
    </Modal>
  )
}

export function League({
  g,
  start,
  go,
  replay,
}: {
  g: SaveGame
  start: () => void
  go: (n: number) => void
  replay: (r: Report) => void
}) {
  const myLeague = leagueOf(g)
  const [l, set] = useState(myLeague),
    [tab, select] = useState(0),
    [page, to] = useState(0),
    [round, choose] = useState<number | null>(null),
    [tierOpen, setTierOpen] = useState(false)
  const ids = g.divisions[l]!,
    max = roundsOf(ids),
    r = Math.min(round ?? g.round, max),
    bye = byeOf(ids, r)
  const crossTier = l !== myLeague

  return (
    <div className="league">
      <Preparation g={g} start={start} go={go} />
      <section className="panel competition">
        <div className="compBar">
          <button
            type="button"
            className={'tierPill' + (l === 4 ? ' master' : '') + (crossTier ? ' cross' : '')}
            aria-label="切换联赛级次"
            onClick={() => setTierOpen(true)}
          >
            {l === 4 && <Crown size={12} />}
            <span>
              {leagueShorts[l]}
              {crossTier ? '·跨级' : ''}
            </span>
            <ChevronDown size={13} />
          </button>
          <div className="switch">
            {['积分榜', '本轮赛程', '近期战报'].map((t, i) => (
              <button key={i} className={tab === i ? 'selected' : ''} onClick={() => select(i)}>
                {t}
              </button>
            ))}
          </div>
        </div>
        {tab === 0 ? (
          <div className="compScrollWrap">
            <div className="compScroll">
              <div className="table">
                <div className="tr head">
                  <span>#</span>
                  <span>
                    {leagueNames[l]}（{ids.length} 队）
                  </span>
                  {['赛', '胜', '平', '负', '净', '积分'].map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
                {table(g, l).map(({ id, wins, draws, losses, diff, pts }, i) => {
                  const t = team(g, id)
                  return (
                    <div className={'tr tabular ' + (id === 0 ? 'mine' : '')} key={id}>
                      <b
                        className={
                          i < 2 && l < 4
                            ? 'green'
                            : i >= ids.length - 2 && l > 0
                              ? 'red'
                              : !i && l === 4
                                ? 'gold'
                                : ''
                        }
                      >
                        {i + 1}
                      </b>
                      <span className="team">
                        <Crest club={t} />
                        <strong>{t.name}</strong>
                      </span>
                      <span>{wins + draws + losses}</span>
                      <span>{wins}</span>
                      <span>{draws}</span>
                      <span>{losses}</span>
                      <span>{diff}</span>
                      <b>{pts}</b>
                    </div>
                  )
                })}
              </div>
            </div>
            <div className="compScrollFade" aria-hidden="true" />
          </div>
        ) : tab === 1 ? (
          <div className="compPane">
            <div className="compScroll">
              <div className="fixtures">
                {fixtures(ids, r).map((f) => {
                  const result = g.results.find(
                    (x) => x.league === l && x.round === r && x.home === f.home,
                  )
                  return (
                    <div key={f.home} className="fixture tabular">
                      <span>{team(g, f.home).name}</span>
                      <b>{result?.goals.join(' : ') ?? 'VS'}</b>
                      <span>{team(g, f.away).name}</span>
                    </div>
                  )
                })}
                {bye !== null && <p>{team(g, bye).name} · 轮空</p>}
              </div>
            </div>
            <Pager page={r - 1} count={max} to={(i) => choose(i + 1)} label="轮次" />
          </div>
        ) : (
          <div className="compPane">
            <div className="compScroll">
              <div className="reports">
                {!g.reports.length ? (
                  <div className="emptyState">
                    <History />
                    <strong>暂无比赛战报</strong>
                    <p>完成任意一轮联赛后，可在这里重播 2D 精彩集锦与全场解说。</p>
                    <button type="button" className="ghost" onClick={() => select(0)}>
                      返回积分榜
                    </button>
                  </div>
                ) : (
                  g.reports.slice(page * 6, page * 6 + 6).map((rep) => (
                    <button key={rep.season + '-' + rep.round} className="tabular" onClick={() => replay(rep)}>
                      <small>
                        S{rep.season} · R{rep.round}
                      </small>
                      <span>
                        {rep.home ? '客' : '主'} · {team(g, rep.home || rep.away).name}
                      </span>
                      <b>{rep.events.at(-1)!.stats.goals.join(' : ')}</b>
                      <Play />
                    </button>
                  ))
                )}
              </div>
            </div>
            <Pager page={page} count={Math.ceil(g.reports.length / 6)} to={to} />
          </div>
        )}
      </section>
      {tierOpen && (
        <TierModal
          g={g}
          viewing={l}
          myLeague={myLeague}
          onPick={(i) => {
            set(i)
            choose(null)
            if (tab === 2) select(0)
          }}
          close={() => setTierOpen(false)}
        />
      )}
    </div>
  )
}

function LadderModal({ g, now, close }: { g: SaveGame; now: number; close: () => void }) {
  const entries = leaderboardEntries(g)
  const myPage = Math.floor((g.arena.rank - 1) / 10)
  const [page, setPage] = useState(0)
  const slice = entries.slice(page * 10, page * 10 + 10)
  return (
    <Modal className="ladderModal" close={close}>
      <div className="ladderHead">
        <h2>完整排名榜</h2>
        <p className="tabular">
          独立 100 席 · 当前 #{g.arena.rank} · 第 {page * 10 + 1}~{page * 10 + 10} 名
        </p>
      </div>
      <div className="ladderNav">
        <button className={'ghost' + (page === 0 ? ' pickedChip' : '')} onClick={() => setPage(0)}>
          Top 10
        </button>
        <button
          className={'ghost' + (page === myPage ? ' pickedChip' : '')}
          onClick={() => setPage(myPage)}
        >
          我的位置
        </button>
        <button className={'ghost' + (page === 9 ? ' pickedChip' : '')} onClick={() => setPage(9)}>
          尾席
        </button>
      </div>
      <div className="ladderTable">
        <div className="ladderRow head">
          <span>#</span>
          <span />
          <span>俱乐部 · 入榜顺序</span>
          <span>OVR</span>
        </div>
        {slice.map((entry) => {
          const cooling = !entry.isPlayer && getArenaCooldownMs(g, entry.id, now) > 0
          return (
            <div
              className={'ladderRow' + (entry.isPlayer ? ' mine' : '') + (cooling ? ' cooling' : '')}
              key={entry.id}
              data-rank={entry.rank}
              data-entry-id={entry.id}
            >
              <b className={entry.rank <= 3 ? 'gold' : entry.isPlayer ? 'green' : ''}>
                #{entry.rank}
              </b>
              <Crest club={entry} />
              <div className="ladderClub">
                <div className="ladderName">
                  <strong>{entry.name}</strong>
                  {entry.isPlayer && <span className="meTag">我</span>}
                  {cooling && <span className="coolTag">冷却中</span>}
                </div>
                <small>{arenaJoinedLabel(entry.joinedOrder, entry.isPlayer)}</small>
              </div>
              <b className="ladderOvr">{entry.ovr}</b>
            </div>
          )
        })}
      </div>
      <Pager page={page} count={10} to={setPage} />
    </Modal>
  )
}

export function Arena({ g, start }: { g: SaveGame; start: (rank: number) => void }) {
  const [rules, open] = useState(false),
    [ladderOpen, setLadderOpen] = useState(false)
  const [now, setNow] = useState(nowMs)
  const effectiveNow = Math.max(now, g.clockFloorMs)
  const hasCooldown = Object.values(g.arena.cooldowns).some((expiresAt) => expiresAt > effectiveNow)
  useEffect(() => {
    if (!hasCooldown) return
    const timer = window.setInterval(() => setNow(nowMs()), 1000)
    return () => window.clearInterval(timer)
  }, [hasCooldown])
  const a = g.arena,
    daily = allowance(a.rank),
    eligible = eligibleRanks(a.rank),
    list = rivals(a, effectiveNow)
  const canShuffle = eligible.length > 4
  const rangeText =
    a.rank === 1
      ? '已登顶 #1 · 可向 #2~#5 切磋卫冕（不降名次）'
      : eligible.length === 1
        ? '可挑战前 1 名 · #1'
        : `可挑战前 ${eligible.length} 名 · #${eligible[0]} ~ #${eligible.at(-1)}`
  return (
    <div className="arena">
      <div className="arenaLeft">
        <div className="rank panel">
          <div className="spread rankTop">
            <h2>
              <Trophy /> 岛城百强风云榜
            </h2>
            <div className="rankActions">
              <button className="ghost" onClick={() => setLadderOpen(true)}>
                <ListOrdered /> 完整排名榜
              </button>
              <button className="ghost" onClick={() => open(true)}>
                <Info /> 奖励规则
              </button>
            </div>
          </div>
          <div className="spread">
            <h1 className="tabular">#{a.rank}</h1>
            <p className="tabular">
              最高 #{a.bestRank}
              <br />
              每日津贴 {daily.coins} 币 + {daily.gems} 钻
            </p>
          </div>
          <div className="arenaRange tabular">{rangeText}</div>
        </div>
        <div className="arenaMetaRow">
          <span className="tabular">
            挑战次数 <b className="green">{a.triesLeft}</b> · 12:00 重置
          </span>
          <button
            className="ghost tabular"
            disabled={a.buysToday >= 3 || g.gems < 20}
            onClick={() => commit(buyTries)}
          >
            +3 次 · 20 钻 ({a.buysToday}/3)
          </button>
        </div>
        <button
          className="secondary"
          disabled={!canShuffle}
          onClick={() => commit((c) => shuffleRivals(c, nowMs()))}
        >
          <RefreshCw />{' '}
          {canShuffle
            ? '刷新对手（免费）'
            : a.rank === 1
              ? '卫冕切磋 · #2~#5'
              : '已展示全部可挑战对手'}
        </button>
      </div>

      <div className="rivals">
        {list.map((rank) => {
          const entry = arenaEntryAt(g, rank)
          const cooldownMs = getArenaCooldownMs(g, entry.id, effectiveNow)
          const cooling = cooldownMs > 0
          return (
            <article
              className={'panel' + (cooling ? ' cooling' : '')}
              key={rank}
              data-rank={rank}
              data-entry-id={entry.id}
            >
              <b>#{entry.rank}</b>
              <Crest club={entry} />
              <div className="rivalInfo">
                <div className="rivalHead">
                  <strong>{entry.name}</strong>
                  <span className="joinTag">
                    {arenaJoinedLabel(entry.joinedOrder, entry.isPlayer)}
                  </span>
                </div>
                <p className="tabular">
                  OVR {entry.ovr} · {entry.style}
                  {cooling && <span className="coolHint"> · 冷却中</span>}
                </p>
              </div>
              <button
                className={cooling ? 'secondary cooldownBtn' : 'primary'}
                disabled={!a.triesLeft || cooling}
                onClick={() => start(rank)}
              >
                {cooling ? '冷却 ' + formatCooldown(cooldownMs) : a.rank === 1 ? '切磋' : '挑战'}
              </button>
            </article>
          )
        })}
      </div>

      {ladderOpen && <LadderModal g={g} now={effectiveNow} close={() => setLadderOpen(false)} />}
      {rules && (
        <Modal close={() => open(false)}>
          <h2>排名赛奖励</h2>
          <p>独立 100 席排位 · 仅可挑战自己前 10 名 · 击败后与对手真实互换名次。</p>
          <p>同一对手挑战后需冷却 30 分钟，冷却期间可挑战前 10 名内其他对手。</p>
          <p>
            白沙湾足球基地（中立场）· 平局点球决胜 · 不消耗精力。胜得 600～3,000 币和 5 钻，负得
            300 币。
          </p>
          <h3>历史首次突破 · 纯逐名次累计 408 钻</h3>
          <p className="tabular">
            每名奖励（金币 / 钻石）
            <br />
            99～51 150 / 2 · 50～11 400 / 4 · 10～1 1,500 / 15
          </p>
          <h3>每日 12:00 津贴</h3>
          {allowances.map(([rank, coins, gems], i) => {
            const max = i ? allowances[i - 1]![0] - 1 : 100
            return (
              <div className="spread tabular" key={rank}>
                <span>#{max === rank ? rank : max + '～' + rank}</span>
                <b>
                  {coins} 币 + {gems} 钻
                </b>
              </div>
            )
          })}
        </Modal>
      )}
    </div>
  )
}
