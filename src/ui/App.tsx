import { useState } from 'react'
import {
  Home,
  Network,
  Trophy,
  Search,
  ArrowRightLeft,
  Medal,
  Settings,
  Download,
  Upload,
  Shield,
} from 'lucide-react'
import type { Report, SaveGame } from '../types'
import { districts, leagues, palette, clubs } from '../data'
import {
  isPlayerBye,
  leagueOf,
  maxRounds,
  newGame,
  preview,
  settle,
  settleBye,
} from '../engine/leagueScheduler'
import { team } from '../engine/rating'
import { useGame, commit } from '../state/gameStore'
import { migrate } from '../state/persistence/migrations'
import { summary } from '../state/persistence/indexedDbRepo'
import { Crest, ResourceIcon } from './Art'
import { Lineup, Lobby } from './Lineup'
import { League, Scout, Market, Academy, Modal } from './Management'
import { Live, Summary } from './Live'
const pages = ['备战大厅', '阵容战术', '联赛榜单', '球探招募', '转会市场', '球员养成']
const icons = [Home, Network, Trophy, Search, ArrowRightLeft, Medal]
function Setup({ restore }: { restore: () => void }) {
  const [name, setName] = useState('市南新军FC'),
    [district, choose] = useState('市南')
  const [colors, setColors] = useState<[string, string]>([palette[0]!, palette[1]!])
  const duplicate = clubs.some((c) => c[1] === name.trim())
  return (
    <div className="setup">
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault()
          if (!duplicate && name.trim() && colors[0] !== colors[1])
            commit(
              newGame(
                { name: name.trim(), district, colors },
                crypto.getRandomValues(new Uint32Array(1))[0]!,
              ),
            )
        }}
      >
        <div className="setupTitle">
          <Crest club={{ name, district, colors, stadium: '' }} />
          <div>
            <h1>青岛足球经理</h1>
            <p className="subtitle">岛城绿茵传奇</p>
            <p className="tagline">从青岛丙级联赛出发</p>
          </div>
        </div>
        <label>
          俱乐部名称
          <input maxLength={14} required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        {duplicate && <p className="red">已有同名俱乐部</p>}
        <div>
          <h3>选择落户区市</h3>
          <div className="districts">
            {districts.map((d) => (
              <button
                className={district === d ? 'active' : ''}
                type="button"
                key={d}
                onClick={() => {
                  if (!name.trim() || name === district + '新军FC') setName(d + '新军FC')
                  choose(d)
                }}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
        {colors.map((c, i) => (
          <div className="colors" key={i}>
            <label>
              {i ? '副色' : '主色'}
              <input
                type="color"
                value={c}
                onChange={(e) => {
                  const next: [string, string] = [...colors]
                  next[i] = e.target.value
                  setColors(next)
                }}
              />
            </label>
            {palette.map((v) => (
              <button
                type="button"
                key={v}
                style={{ background: v }}
                aria-label={(i ? '副色' : '主色') + v}
                className={c === v ? 'picked' : ''}
                onClick={() => setColors(i ? [colors[0], v] : [v, colors[1]])}
              />
            ))}
          </div>
        ))}
        {colors[0] === colors[1] && <p className="red">请选择不同的主副色</p>}
        <p>16 名球员 · 3,000 币 · 精英首抽必得本区市 SR 队长</p>
        <button
          className="primary goldEdge"
          disabled={duplicate || !name.trim() || colors[0] === colors[1]}
        >
          创建俱乐部
        </button>
        <button type="button" className="green" onClick={restore}>
          从备份恢复
        </button>
      </form>
    </div>
  )
}
function Export({ g }: { g: SaveGame }) {
  return (
    <button
      className="secondary"
      onClick={() => {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([JSON.stringify(g)], { type: 'application/json' }))
        a.download = '青岛足球经理.qdfm.json'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      }}
    >
      <Download />
      导出存档
    </button>
  )
}
function SettingsPanel({ g, close }: { g: SaveGame | null; close: () => void }) {
  const [next, set] = useState<SaveGame | null | undefined>(),
    [error, fail] = useState('')
  return (
    <Modal close={close}>
      <h2>存档设置</h2>
      <p>本机自动保存 · 导入和重置会替换当前存档</p>
      {g && <Export g={g} />}
      <label className="secondary cursor-pointer">
        <Upload />
        导入 .qdfm.json
        <input
          type="file"
          hidden
          accept=".json"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            try {
              if (file.size > 5000000) throw Error()
              set(migrate(JSON.parse(await file.text())))
              fail('')
            } catch {
              set(undefined)
              fail('无法导入，请检查文件版本与完整性。')
            }
          }}
        />
      </label>
      {(g || useGame.getState().status === 'damaged') && (
        <button
          className="secondary danger"
          onClick={() => {
            set(null)
            fail('')
          }}
        >
          重置游戏
        </button>
      )}
      {error && <p className="red">{error}</p>}
      {next !== undefined && (
        <>
          <p>
            {next
              ? '即将载入 ' + next.club.name + ' 第 ' + next.season + ' 赛季'
              : '将永久删除本地进度，建议先导出备份。'}
          </p>
          <button
            className="primary"
            onClick={() => {
              commit(next)
              close()
            }}
          >
            {next ? '确认覆盖' : '确认删除全部进度'}
          </button>
        </>
      )}
    </Modal>
  )
}
export function App() {
  const { game: g, status, pending, message } = useGame()
  const [page, show] = useState(1),
    [settings, open] = useState(false),
    [guide, guideOpen] = useState(true)
  const [live, play] = useState<{ r: Report; history: boolean; done: boolean } | null>(null)
  const [byeSummary, setByeSummary] = useState<{ round: number; league: number } | null>(null)
  const go = (n: number) => {
    show(n)
    window.scrollTo(0, 0)
  }
  if (status === 'loading') return <div className="setup">正在加载 {summary()}</div>
  if (status === 'conflict' || status === 'storage')
    return (
      <div className="setup">
        <div className="panel pad stack">
          <p role="alert">{message}</p>
          {g && <p>重新载入会丢失未保存的进度，建议先导出存档。</p>}
          <button className="primary" onClick={() => location.reload()}>
            重新载入
          </button>
          {g && <Export g={g} />}
        </div>
      </div>
    )
  if (status === 'damaged')
    return (
      <div className="setup">
        {settings ? (
          <SettingsPanel g={null} close={() => open(false)} />
        ) : (
          <div className="panel pad stack">
            本地存档损坏或版本不支持，已停止自动写入。
            <button className="secondary" onClick={() => open(true)}>
              从备份恢复或重置
            </button>
          </div>
        )}
      </div>
    )
  if (!g)
    return (
      <>
        <Setup restore={() => open(true)} />
        {settings && <SettingsPanel g={null} close={() => open(false)} />}
      </>
    )
  const props = {
    g,
    go,
    start: () => {
      const total = maxRounds(g)
      if (g.round === total + 1) {
        window.scrollTo(0, 0)
        play({ r: g.reports[0]!, history: false, done: true })
        return
      }
      if (isPlayerBye(g)) {
        const byeRound = g.round
        const byeLeague = leagueOf(g)
        const wasLast = byeRound === total
        commit(settleBye(g))
        if (wasLast) {
          window.scrollTo(0, 0)
          play({ r: g.reports[0]!, history: false, done: true })
        } else {
          setByeSummary({ round: byeRound, league: byeLeague })
        }
        return
      }
      window.scrollTo(0, 0)
      play({ r: preview(g), history: false, done: false })
    },
  }
  if (live)
    return (
      <>
        {!live.done ? (
          <Live
            g={g}
            r={live.r}
            history={live.history}
            finish={() => {
              if (!live.history) commit(settle(g, live.r))
              play({ ...live, done: true })
            }}
          />
        ) : (
          <Summary
            g={g}
            r={live.r}
            history={live.history}
            exit={(n) => {
              play(null)
              go(n)
            }}
          />
        )}
      </>
    )
  const first = guide && !g.captain && g.round === 1 && g.season === 1
  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <Crest brand />
          <div className="brandText">
            <h1>青岛足球经理</h1>
            <span className="brandSub">岛城绿茵传奇</span>
          </div>
        </div>
        <div className="clubInfo">
          <b>{g.club.name}</b>
          <span>
            青岛{leagues[leagueOf(g)]}级{' '}
            {g.round > maxRounds(g)
              ? '赛季结束'
              : isPlayerBye(g)
                ? `第${g.round}轮（轮空）`
                : `第${g.round}轮`}
          </span>
        </div>
        <div className="resources">
          <div>
            <ResourceIcon kind="coin" />
            <span>
              金币<b>{g.coins.toLocaleString()}</b>
            </span>
          </div>
          <div>
            <ResourceIcon kind="badge" />
            <span>
              突破徽章<b>{g.badges}</b>
            </span>
          </div>
          <div>
            <ResourceIcon kind="fire" />
            <span>
              总战力<b>OVR {team(g, 0).ovr}</b>
            </span>
          </div>
          <button
            className="icon"
            aria-label="存档设置"
            title={pending ? '保存中' : '存档设置'}
            onClick={() => open(true)}
          >
            <Settings />
          </button>
        </div>
      </header>
      <nav>
        {pages.map((s, i) => {
          const Icon = icons[i]!
          return (
            <button key={s} onClick={() => go(i)} className={page === i ? 'active' : ''}>
              <Icon />
              {s}
              {i === 3 && (g.free > 0 || !g.captain) && <i />}
            </button>
          )
        })}
      </nav>
      <main className="workspace">
        {
          [
            <Lobby {...props} />,
            <Lineup {...props} />,
            <League g={g} replay={(r) => play({ r, history: true, done: false })} />,
            <Scout {...props} />,
            <Market {...props} />,
            <Academy {...props} />,
          ][page]
        }
      </main>
      {settings && (
        <SettingsPanel
          g={g}
          close={() => {
            go(1)
            open(false)
          }}
        />
      )}
      {byeSummary && (
        <Modal close={() => setByeSummary(null)}>
          <h2>本轮轮空小结</h2>
          <p>
            青岛{leagues[byeSummary.league]}级 · 第 {byeSummary.round} 轮同组赛果
          </p>
          <div className="byeModalFixtures">
            {g.results
              .filter((r) => r.round === byeSummary.round && r.league === byeSummary.league)
              .map((r) => {
                const h = team(g, r.home),
                  a = team(g, r.away)
                return (
                  <div className="fixture" key={r.home}>
                    <span className="team">
                      <Crest club={h} />
                      {h.name}
                    </span>
                    <b>{r.goals.join(' : ')}</b>
                    <span className="team">
                      <Crest club={a} />
                      {a.name}
                    </span>
                  </div>
                )
              })}
          </div>
          <div className="rewards">
            <span>
              本轮状态 <b>轮空休整（+0 币）</b>
            </span>
            <span>
              社区球探 <b>免费 +1</b>
            </span>
            <span>
              转会市场 <b>已免费刷新</b>
            </span>
          </div>
          <button className="primary" onClick={() => setByeSummary(null)}>
            继续备战
          </button>
          <button
            className="secondary"
            onClick={() => {
              setByeSummary(null)
              go(3)
            }}
          >
            前往球探招募
          </button>
        </Modal>
      )}
      {first && (
        <Modal close={() => guideOpen(false)}>
          <Shield size={45} className="green mx-auto" />
          <h2>欢迎执教，{g.club.name}</h2>
          <p>
            首次精英招募必得{g.club.district}专属 SR
            队长。招募后点击「一键最优上阵」，再开始首轮联赛。
          </p>
          <button
            className="primary"
            onClick={() => {
              guideOpen(false)
              go(3)
            }}
          >
            前往球探招募 · 2,400 币
          </button>
          <button className="secondary" onClick={() => guideOpen(false)}>
            先调整阵容
          </button>
        </Modal>
      )}
    </div>
  )
}
