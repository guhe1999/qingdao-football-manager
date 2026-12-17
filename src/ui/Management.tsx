import { audio } from '../state/audio'
import { useState, type ReactNode } from 'react'
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  Filter,
  Gem,
  Info,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react'
import type { Grade, Player, Pool, Role, SaveGame } from '../types'
import { attributes, captains, colors, grades, pools, positions, realPlayers, roles } from '../data'
import { attributesOf, ovr } from '../engine/rating'
import { cost, refund, starCost, train } from '../engine/progression'
import {
  accelerateScout,
  asking,
  buyQuota,
  claimScout,
  dispatchScout,
  drawCost,
  quotaPrices,
  refresh,
  refreshCost,
  remaining,
  scoutDuration,
  sign,
  softChance,
  speedPrice,
} from '../engine/scoutEngine'
import { commit } from '../state/gameStore'
import { nowMs } from '../state/clock'
import { Portrait, tint } from './Art'

export function Modal({
  children,
  close,
  className = '',
}: {
  children: ReactNode
  close?: () => void
  className?: string
}) {
  return (
    <div className="overlay">
      <div
        role="dialog"
        aria-modal="true"
        className={'panel modal' + (className ? ' ' + className : '')}
      >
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

export function Pager({
  page,
  count,
  to,
  label = '页',
}: {
  page: number
  count: number
  to: (i: number) => void
  label?: string
}) {
  return (
    <div className="pager">
      <button disabled={!page} aria-label={'上一' + label} onClick={() => to(page - 1)}>
        <ChevronLeft />
      </button>
      {label === '轮次' ? '第 ' + (page + 1) + ' 轮' : page + 1 + ' / ' + Math.max(1, count)}
      <button disabled={page + 1 >= count} aria-label={'下一' + label} onClick={() => to(page + 1)}>
        <ChevronRight />
      </button>
    </div>
  )
}

function countdown(ms: number) {
  const seconds = Math.ceil(ms / 1000)
  return [Math.floor(seconds / 60), seconds % 60].map((x) => String(x).padStart(2, '0')).join(':')
}

const poolNames = {
  community: '市长杯·社区青训',
  elite: '青超·十区争霸',
  legend: '职业殿堂·岛城名宿',
}

export function Scout({
  g,
  go,
  now,
  openCodex,
}: {
  g: SaveGame
  go: (n: number) => void
  now: number
  openCodex: () => void
}) {
  const [info, open] = useState<Pool | null>(null),
    [prize, set] = useState<NonNullable<ReturnType<typeof claimScout>>['rewards'] | null>(null)
  return (
    <div className="scouts">
      <div className="spread">
        <h2>球探引援</h2>
        <button className="ghost codexBtn" onClick={openCodex}>
          <BookOpen size={14} /> 图鉴 {g.unlockedRealIds.length}/{realPlayers.length}
        </button>
      </div>
      {(['community', 'elite', 'legend'] as const).map((key, i) => {
        const Icon = [Compass, ShieldCheck, Crown][i]!
        const task = g.scout.tasks[key],
          left = remaining(g, key, now),
          fee = speedPrice(g, key, now)
        const quota = g.scout.quotaLeft[key],
          locked = key === 'legend' && !g.milestones[0]
        const debut = !g.captain && key === 'elite'
        function send(n: 1 | 5) {
          const price = drawCost(g, key, n)
          return (
            <button
              key={n}
              className={n === 1 ? 'primary' : 'secondary'}
              disabled={quota < n || price > g.coins || locked}
              onClick={() => commit((c) => dispatchScout(c, key, n, nowMs()))}
            >
              {n === 1 ? '派出寻访' : '五连'} · {price ? price.toLocaleString() + ' 币' : '免费'}
            </button>
          )
        }
        return (
          <article className={'panel scout ' + key + (task ? ' busy' : '')} key={key}>
            <div className="spread">
              <div className="scoutTitle">
                <div className="medal">
                  <Icon />
                </div>
                <div>
                  <h2>
                    {poolNames[key]}{' '}
                    <button aria-label={poolNames[key] + '概率'} onClick={() => open(key)}>
                      <Info />
                    </button>
                  </h2>
                  <p>
                    {i === 0
                      ? '免费券 × ' + g.free
                      : i === 1
                        ? debut
                          ? g.club.district + '专属 SR 队长'
                          : 'SR+ ' + g.pity.elite + '/10 · SSR ' + g.pity.orange + '/30'
                        : 'UR ' +
                          g.pity.legend +
                          '/35 · 下抽 ' +
                          (g.pity.legend === 34 ? 100 : softChance(g.pity.legend)) +
                          '%'}
                  </p>
                </div>
              </div>
              <span className="quota">余 {quota} 抽</span>
            </div>
            {task ? (
              <>
                <div className="timer">
                  <strong>{countdown(left)}</strong>
                  <div>
                    <progress value={task.durationMs - left} max={task.durationMs} />
                    <p>
                      {left ? '正在外出寻访' : '球探已归来'} · {task.players.length} 人
                    </p>
                  </div>
                </div>
                {left ? (
                  <button
                    className="speed"
                    disabled={fee > g.gems}
                    onClick={() => commit((c) => accelerateScout(c, key, nowMs()))}
                  >
                    立即加速 · <Gem /> {fee}
                    {task.debut ? ' 免费' : ''}
                  </button>
                ) : (
                  <button
                    className="primary"
                    onClick={() =>
                      commit((c) => {
                        const result = claimScout(c, key, nowMs())
                        if (!result) return c
                        audio.sound(
                          grades[Math.max(...result.rewards.map((x) => grades.indexOf(x.player.grade)))]!,
                        )
                        set(result.rewards)
                        return result.game
                      })
                    }
                  >
                    揭晓球员
                  </button>
                )}
              </>
            ) : (
              <>
                <p>
                  {pools[key].rule} · {scoutDuration(key, 1, debut) / 1000}秒
                  {key !== 'community' && ' / ' + scoutDuration(key, 5, debut) / 1000 + '秒'}
                </p>
                {locked ? (
                  <div className="locked">首次升入乙级解锁</div>
                ) : quota ? (
                  <div className="actions">
                    {send(1)}
                    {key !== 'community' && send(5)}
                  </div>
                ) : (
                  <button
                    className="secondary"
                    disabled={g.gems < quotaPrices[key]}
                    onClick={() => commit((c) => buyQuota(c, key))}
                  >
                    恢复 5 抽 · {quotaPrices[key]} 钻
                  </button>
                )}
              </>
            )}
          </article>
        )
      })}
      {info && (
        <Modal close={() => open(null)}>
          <h2>{poolNames[info]} · 基础概率</h2>
          <p>{pools[info].rule}</p>
          {grades.map((grade, i) => (
            <div className="spread" key={grade}>
              <b style={{ color: colors[grade] }}>{grade}</b>
              {pools[info].odds[i]}%
            </div>
          ))}
          <p>
            传奇第 20 抽起每抽增加 4 个百分点。首次精英必得区市专属 SR 队长。重复球员按品质转为 1 /
            2 / 6 / 18 / 50 枚突破徽章。
          </p>
          <p>额度用完可花 {quotaPrices[info]} 钻补 5 抽。</p>
        </Modal>
      )}
      {prize && (
        <Modal close={() => set(null)}>
          <h2>招募结果</h2>
          {prize.map(({ player: p, duplicate }, i) => (
            <div className={'spread prize ' + p.grade} style={tint(colors[p.grade])} key={i}>
              <Portrait p={p} />
              <div className="prizeInfo">
                <strong style={{ color: colors[p.grade] }}>
                  {p.grade} {p.name}
                  {p.shirtNo ? ' #' + p.shirtNo : ''}
                </strong>
                <small>
                  {positions[p.role]}
                  {p.clubTag ? ' · ' + p.clubTag : ''}
                  {p.skill ? ' · ' + p.skill : ''}
                </small>
                {p.bio && <small className="prizeBio">{p.bio}</small>}
              </div>
              <span className="prizeState">
                {duplicate ? '徽章 +' + duplicate : captains.includes(p.name) ? '专属队长' : '加入替补'}
              </span>
            </div>
          ))}
          <button className="primary" onClick={() => go(0)}>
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

export function Market({ g }: { g: SaveGame }) {
  return (
    <div className="marketPage">
      <div className="spread">
        <h2>转会市场</h2>
        <button className="ghost" disabled={g.coins < refreshCost(g)} onClick={() => commit(refresh)}>
          <RefreshCw /> 刷新 · {refreshCost(g)} 币
        </button>
      </div>
      <div className="market">
        {g.market.map((p) => (
          <article key={p.name} className="panel" style={tint(colors[p.grade])}>
            <div className="playerHero">
              <Portrait p={p} />
              <div>
                <strong>
                  {p.grade} {p.name}
                  {p.shirtNo ? ' #' + p.shirtNo : ''}
                </strong>
                <p>
                  {positions[p.role]} · OVR {ovr(p)}
                  {p.clubTag ? ' · ' + p.clubTag : ''}
                </p>
              </div>
            </div>
            <Features p={p} />
            <button
              className="primary"
              disabled={g.coins < asking(p) || g.roster.some((x) => x.name === p.name)}
              onClick={() => commit((c) => sign(c, p))}
            >
              签约 · {asking(p).toLocaleString()} 币
            </button>
          </article>
        ))}
      </div>
      <p>每轮免费更新 6 人 · 手动刷新每次涨价 300 币，上限 1,500 币</p>
    </div>
  )
}

const orderedGrades: Grade[] = ['UR', 'SSR', 'SR', 'R', 'N']

function PlayerDetailModal({
  g,
  idx,
  close,
  onReleased,
}: {
  g: SaveGame
  idx: number
  close: () => void
  onReleased: () => void
}) {
  const [flash, setFlash] = useState(0)
  const [confirmRelease, setConfirmRelease] = useState(false)
  const p = g.roster[idx]
  if (!p) return null
  const fee = starCost(p)
  const attrs = attributesOf(p)
  const maxAttr = Math.max(120, ...attrs)

  return (
    <Modal className="playerModal" close={close}>
      <div className="playerModalTop">
        <h3>球员详情与养成</h3>
      </div>
      <div
        key={`hero-${p.level}-${p.stars}-${flash}`}
        className={'playerModalHero' + (flash ? ' flash' : '')}
        style={tint(colors[p.grade])}
      >
        <Portrait p={p} />
        <div className="playerModalTitle">
          <div className="playerModalName">
            <span className="gradeTag" style={{ color: colors[p.grade], borderColor: colors[p.grade] }}>
              {p.grade}
            </span>
            <h2>
              {p.name}
              {p.shirtNo ? ` #${p.shirtNo}` : ''}
            </h2>
          </div>
          <div className="playerModalMeta">
            <span>{idx < 11 ? '首发' : '替补'}</span>
            <span>{positions[p.role]}</span>
            <b className="gold tabular">OVR {ovr(p)}</b>
            <span>Lv.{p.level}</span>
            <span className="gold">{'★'.repeat(p.stars)}</span>
          </div>
          <div className="playerModalTags">
            <span>{p.clubTag || '岛城青训'}</span>
            {p.skill && <span className="gold">绝技 · {p.skill}</span>}
          </div>
        </div>
      </div>

      <p className="playerBioFull">
        {p.bio || '出身青岛本土绿茵梯队，球风硬朗务实，正随队征战岛城联赛。'}
      </p>

      <div className="attrBars">
        {attrs.map((v, i) => (
          <div key={attributes[i]} className="attrRow">
            <span className="attrKey">{attributes[i]}</span>
            <div className="attrTrack">
              <i style={{ width: Math.min(100, (v / maxAttr) * 100) + '%' }} />
            </div>
            <b className="tabular">{v}</b>
          </div>
        ))}
      </div>

      <div className="playerModalRes">
        <span>金币 {g.coins.toLocaleString()}</span>
        <span>突破徽章 {g.badges}</span>
      </div>

      <div className="actions playerModalActions">
        <button
          type="button"
          className="primary"
          disabled={p.level === 30 || g.coins < cost(p)}
          onClick={() => {
            audio.sound('level')
            setFlash((n) => n + 1)
            setConfirmRelease(false)
            void commit((c) => train(c, idx, 'level'))
          }}
        >
          {p.level === 30 ? '满级' : '升级 · ' + cost(p) + ' 币'}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={p.stars === 5 || g.coins < fee.coins || g.badges < fee.badges}
          onClick={() => {
            audio.sound('star')
            setFlash((n) => n + 1)
            setConfirmRelease(false)
            void commit((c) => train(c, idx, 'star'))
          }}
        >
          {p.stars === 5 ? '满星' : '升星 · ' + fee.badges + '徽章+' + fee.coins + '币'}
        </button>
      </div>

      {confirmRelease ? (
        <div className="releaseConfirm">
          <p>
            确认解雇 {p.name}？返还身价与 80% 升级经费共 <b>{refund(p)} 币</b>（升星不退）。
          </p>
          <div className="actions">
            <button type="button" className="secondary" onClick={() => setConfirmRelease(false)}>
              取消
            </button>
            <button
              type="button"
              className="secondary red"
              onClick={() => {
                void commit((c) => train(c, idx, 'release'))
                onReleased()
              }}
            >
              确认解雇
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="ghost releaseBtn"
          disabled={idx < 11}
          onClick={() => setConfirmRelease(true)}
        >
          {idx < 11 ? '首发阵容保护 · 不可解雇' : '解雇球员 · 返还 +' + refund(p) + ' 币'}
        </button>
      )}
    </Modal>
  )
}

export function Academy({
  g,
  initialModal = null,
}: {
  g: SaveGame
  initialModal?: number | null
}) {
  const [roleFilter, setRoleFilter] = useState<'' | Role>('')
  const [gradeFilter, setGradeFilter] = useState<'' | Grade>('')
  const [filterOpen, setFilterOpen] = useState(false)
  const [page, to] = useState(initialModal !== null ? Math.floor(initialModal / 8) : 0)
  const [modalIdx, setModalIdx] = useState<number | null>(initialModal)

  const list = g.roster
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => (!roleFilter || p.role === roleFilter) && (!gradeFilter || p.grade === gradeFilter))
  const totalPages = Math.max(1, Math.ceil(list.length / 8))
  const safePage = Math.min(page, totalPages - 1)

  const filterLabel =
    !roleFilter && !gradeFilter
      ? '全部'
      : [roleFilter ? positions[roleFilter] : '', gradeFilter].filter(Boolean).join('·')

  return (
    <div className="academy">
      <div className="spread academyHead">
        <div className="academyCount">
          <strong>一线队 {g.roster.length} 人</strong>
          {(roleFilter || gradeFilter) && <small>符合 {list.length} 人</small>}
        </div>
        <button
          type="button"
          className={'ghost filterBtn' + (roleFilter || gradeFilter ? ' activeFilter' : '')}
          onClick={() => setFilterOpen(true)}
        >
          <Filter size={13} />
          <span>筛选: {filterLabel}</span>
          <ChevronDown size={13} />
        </button>
      </div>

      {list.length ? (
        <div className="roster">
          {list.slice(safePage * 8, safePage * 8 + 8).map(({ p: q, i }) => (
            <button
              type="button"
              className="panel rosterCard"
              style={tint(colors[q.grade])}
              key={q.name + '-' + i}
              onClick={() => setModalIdx(i)}
            >
              <Portrait p={q} />
              <div className="rosterInfo">
                <strong>
                  {q.grade} {q.name}
                  {q.shirtNo ? ` #${q.shirtNo}` : ''}
                </strong>
                <p>
                  {i < 11 ? '首发' : '替补'}·{positions[q.role]} · OVR {ovr(q)}
                </p>
                <small>
                  Lv.{q.level} <span className="gold">{'★'.repeat(q.stars)}</span>
                  {q.clubTag ? ` · ${q.clubTag}` : ''}
                </small>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="panel rosterEmpty">
          <p>当前筛选条件下暂无球员</p>
          <button
            type="button"
            className="ghost"
            onClick={() => {
              setRoleFilter('')
              setGradeFilter('')
              to(0)
            }}
          >
            重置筛选
          </button>
        </div>
      )}

      <Pager page={safePage} count={totalPages} to={to} />

      {filterOpen && (
        <Modal className="filterModal" close={() => setFilterOpen(false)}>
          <h2>球员双维筛选</h2>
          <div className="filterGroup">
            <h3>按位置</h3>
            <div className="filterChips">
              {(['', ...roles] as const).map((r) => (
                <button
                  type="button"
                  key={r || 'all'}
                  className={'ghost' + (roleFilter === r ? ' pickedChip' : '')}
                  onClick={() => {
                    setRoleFilter(r)
                    to(0)
                  }}
                >
                  {r ? positions[r] : '全部'}
                </button>
              ))}
            </div>
          </div>
          <div className="filterGroup">
            <h3>按品质</h3>
            <div className="filterChips">
              <button
                type="button"
                className={'ghost' + (gradeFilter === '' ? ' pickedChip' : '')}
                onClick={() => {
                  setGradeFilter('')
                  to(0)
                }}
              >
                全部
              </button>
              {orderedGrades.map((gr) => (
                <button
                  type="button"
                  key={gr}
                  className={'ghost' + (gradeFilter === gr ? ' pickedChip' : '')}
                  style={gradeFilter === gr ? undefined : { color: colors[gr] }}
                  onClick={() => {
                    setGradeFilter(gr)
                    to(0)
                  }}
                >
                  {gr}
                </button>
              ))}
            </div>
          </div>
          <div className="actions">
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setRoleFilter('')
                setGradeFilter('')
                to(0)
              }}
            >
              重置
            </button>
            <button type="button" className="primary" onClick={() => setFilterOpen(false)}>
              查看 {list.length} 人
            </button>
          </div>
        </Modal>
      )}

      {modalIdx !== null && g.roster[modalIdx] && (
        <PlayerDetailModal
          g={g}
          idx={modalIdx}
          close={() => setModalIdx(null)}
          onReleased={() => {
            setModalIdx(null)
            to(0)
          }}
        />
      )}
    </div>
  )
}
