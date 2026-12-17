import { audio, useAudio } from '../state/audio'
import { uiPrefs, useUiPrefs } from '../state/uiPrefs'
import { useState, useEffect } from 'react'
import {
  AlertTriangle,
  Binoculars,
  BookOpen,
  ChevronDown,
  Download,
  Gem,
  MapPin,
  Palette,
  Settings,
  Shirt,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import type { Report, SaveGame } from '../types'
import {
  DISCLAIMER,
  districtCards,
  districtDefaultColors,
  districtMeta,
  districts,
  leagueNames,
  leagueShorts,
  palette,
  realPlayers,
} from '../data'
import { isDuplicateClubName } from '../engine/matchFlavor'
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
import { buyStamina, staminaPrice } from '../engine/dailyEngine'
import { arenaReward, challenge, settleArena, type ArenaReport } from '../engine/arena'
import { useGame, commit } from '../state/gameStore'
import { nowMs } from '../state/clock'
import { migrate } from '../state/persistence/migrations'
import { summary } from '../state/persistence/indexedDbRepo'
import { Crest, ResourceIcon, StadiumSilhouette } from './Art'
import { Lineup } from './Lineup'
import { League, Arena } from './Competitions'
import { Scout, Market, Academy, Modal } from './Management'
import { CodexModal } from './CodexModal'
import { Live, Summary } from './Live'

const pages = ['阵容', '赛事', '球探引援']
const icons = [Shirt, Trophy, Binoculars]
const tabs = ['战术布阵', '球员养成', '联赛', '排名赛', '球探', '转会']

const qingdaoPresets: readonly { name: string; colors: [string, string] }[] = [
  { name: '海牛焰橙白', colors: ['#e65100', '#f4f7fb'] },
  { name: '海牛橙蓝', colors: ['#e65100', '#1962b9'] },
  { name: '西海岸绿金', colors: ['#157a5b', '#f0be67'] },
  { name: '海浪蓝白', colors: ['#1962b9', '#ffffff'] },
  { name: '红狮赤金', colors: ['#c63a43', '#efb345'] },
  { name: '碧海青金', colors: ['#183b5e', '#e3b04b'] },
]

function amount(n: number) {
  return n >= 100000 ? (n / 10000).toFixed(1) + '万' : n.toLocaleString()
}

function Setup({ restore, onCreated }: { restore: () => void; onCreated: () => void }) {
  const [name, setName] = useState('市南新军FC'),
    [district, choose] = useState('市南')
  const [colors, setColors] = useState<[string, string]>(() => [
    districtDefaultColors[0]![0],
    districtDefaultColors[0]![1],
  ])
  const [colorTouched, setColorTouched] = useState(false)
  const [colorOpen, setColorOpen] = useState(false)
  const duplicate = isDuplicateClubName(name)
  const distIdx = Math.max(0, districts.indexOf(district))
  const districtCard = districtCards[distIdx] ?? ''
  const meta = districtMeta[distIdx] ?? districtMeta[0]!

  const updateColorManually = (next: [string, string]) => {
    setColorTouched(true)
    setColors(next)
  }

  return (
    <div className="setup">
      <form
        className="panel setupGrid"
        onSubmit={(e) => {
          e.preventDefault()
          if (!duplicate && name.trim() && colors[0] !== colors[1]) {
            onCreated()
            void commit(
              newGame(
                { name: name.trim(), district, colors },
                crypto.getRandomValues(new Uint32Array(1))[0]!,
              ),
            )
          }
        }}
      >
        <div className="setupLeft">
          <div className="setupTitle">
            <Crest club={{ name, district, colors, stadium: meta.stadium }} />
            <div>
              <h1>青岛足球经理</h1>
              <p className="subtitle">岛城绿茵传奇</p>
              <p className="tagline">从青丙免报名费草根出发 · 冲击岛城职业巅峰</p>
            </div>
          </div>
          <label>
            俱乐部名称
            <input maxLength={16} required value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          {duplicate && (
            <p className="red">该俱乐部已在岛城联赛征战，请加专属后缀（如「新海牛FC」）</p>
          )}
          <div>
            <h3>选择落户区市</h3>
            <div className="districts">
              {districts.map((d, idx) => (
                <button
                  className={district === d ? 'active' : ''}
                  type="button"
                  key={d}
                  onClick={() => {
                    if (!name.trim() || name === district + '新军FC') setName(d + '新军FC')
                    choose(d)
                    if (!colorTouched) {
                      const def = districtDefaultColors[idx]!
                      setColors([def[0], def[1]])
                    }
                  }}
                >
                  {d}
                </button>
              ))}
            </div>
            <p className="districtCard">{districtCard}</p>
          </div>

          <div className="mobileStadiumCard">
            <StadiumSilhouette kind={meta.silhouette} accent={colors[0]} />
            <div className="mobileStadiumInfo">
              <strong>
                <MapPin size={12} /> {meta.stadium}
              </strong>
              <small className="tabular">
                {meta.coords} · {meta.landmark}
              </small>
            </div>
          </div>

          <button
            type="button"
            className="colorTrigger"
            aria-label="定制队徽配色"
            onClick={() => setColorOpen(true)}
          >
            <span className="colorTriggerLeft">
              <Crest club={{ name, district, colors, stadium: meta.stadium }} />
              <span className="swatchPair">
                <i style={{ background: colors[0] }} />
                <i style={{ background: colors[1] }} />
              </span>
              <span>队徽配色 · {colorTouched ? '自定义' : meta.presetName}</span>
            </span>
            <span className="colorTriggerRight">
              <Palette size={14} /> 定制 <ChevronDown size={14} />
            </span>
          </button>

          {colors[0] === colors[1] && <p className="red">请选择不同的主副色</p>}
          <p className="setupStarter tabular">16 名球员 · 3,000 币 · 100 钻石 · 100 精力</p>
          <button
            className="primary"
            disabled={duplicate || !name.trim() || colors[0] === colors[1]}
          >
            创建俱乐部
          </button>
          <button type="button" className="ghost" onClick={restore}>
            从备份恢复
          </button>
          <small className="disclaimer">{DISCLAIMER}</small>
        </div>

        <aside className="setupRight" aria-label="青岛十区主场名片">
          <div className="stadiumCertHead">
            <strong>2026 青岛城市联赛注册表</strong>
            <span className="tabular">{meta.coords}</span>
          </div>
          <div className="stadiumStage">
            <StadiumSilhouette kind={meta.silhouette} accent={colors[0]} />
          </div>
          <div className="stadiumTitleBlock">
            <h2>{meta.stadium}</h2>
            <p>{districtCard}</p>
          </div>
          <div className="stadiumSpecs">
            <div className="stadiumSpec">
              <small>落户行政区</small>
              <strong>{meta.name}</strong>
            </div>
            <div className="stadiumSpec">
              <small>球场风貌</small>
              <strong>{meta.built}</strong>
            </div>
            <div className="stadiumSpec">
              <small>周边青岛地标</small>
              <strong>{meta.landmark}</strong>
            </div>
            <div className="stadiumSpec">
              <small>当前队徽方案</small>
              <strong>{colorTouched ? '自主定制双色' : meta.presetName}</strong>
            </div>
          </div>
          <div className="antiClashNote">
            智能避撞色已启用：默认主副色与同区青丙对手鲜明区隔，主客场 2D 球场清晰对峙。
          </div>
        </aside>
      </form>

      {colorOpen && (
        <Modal className="colorModal" close={() => setColorOpen(false)}>
          <h2>定制队徽配色</h2>
          <div className="colorPreview">
            <Crest club={{ name, district, colors, stadium: meta.stadium }} />
            <div className="colorPreviewInfo">
              <strong>{name.trim() || '岛城新军FC'}</strong>
              <small>{district} · 主客双色盾徽实时预览</small>
            </div>
          </div>

          <div className="presetSection">
            <h3>青岛经典预设</h3>
            <div className="presetGrid">
              {qingdaoPresets.map((preset) => {
                const picked =
                  colors[0].toLowerCase() === preset.colors[0].toLowerCase() &&
                  colors[1].toLowerCase() === preset.colors[1].toLowerCase()
                return (
                  <button
                    type="button"
                    key={preset.name}
                    className={'presetBtn' + (picked ? ' pickedPreset' : '')}
                    onClick={() => updateColorManually([preset.colors[0], preset.colors[1]])}
                  >
                    <span className="swatchPair">
                      <i style={{ background: preset.colors[0] }} />
                      <i style={{ background: preset.colors[1] }} />
                    </span>
                    <span>{preset.name}</span>
                  </button>
                )
              })}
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
                    updateColorManually(next)
                  }}
                />
              </label>
              {palette.map((v) => (
                <button
                  type="button"
                  key={v}
                  style={{ background: v }}
                  aria-label={(i ? '副色' : '主色') + v}
                  className={c.toLowerCase() === v.toLowerCase() ? 'picked' : ''}
                  onClick={() => updateColorManually(i ? [colors[0], v] : [v, colors[1]])}
                />
              ))}
            </div>
          ))}
          {colors[0] === colors[1] && <p className="red">请选择不同的主副色</p>}
          <button
            type="button"
            className="primary"
            disabled={colors[0] === colors[1]}
            onClick={() => setColorOpen(false)}
          >
            完成配色
          </button>
        </Modal>
      )}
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
  const prefs = useAudio()
  const ui = useUiPrefs()
  const [next, set] = useState<SaveGame | null | undefined>(),
    [error, fail] = useState('')
  return (
    <Modal close={close}>
      <h2>存档设置</h2>
      <div className="actions">
        {(['music', 'effects'] as const).map((k) => (
          <button
            className="secondary"
            key={k}
            role="switch"
            aria-checked={prefs[k]}
            onClick={() => audio.change(k)}
          >
            {k === 'music' ? '背景音乐' : '音效'} · {prefs[k] ? '开' : '关'}
          </button>
        ))}
      </div>
      <button className="ghost" onClick={() => audio.change('muted')}>
        {prefs.muted ? '解除全局静音' : '全局静音'}
      </button>

      <div className="toneSection">
        <div className="toneSectionHead">
          <strong>氛围文案风格</strong>
          <small>作用于引导、便签与赛后复盘</small>
        </div>
        <div className="toneSegment" role="group" aria-label="氛围文案风格">
          <button
            type="button"
            aria-pressed={ui.tone === 'qingdao'}
            onClick={() => uiPrefs.setTone('qingdao')}
          >
            青岛看球风
          </button>
          <button
            type="button"
            aria-pressed={ui.tone === 'standard'}
            onClick={() => uiPrefs.setTone('standard')}
          >
            标准书面语
          </button>
        </div>
      </div>

      <p>本机自动保存 · 导入和重置会替换当前存档</p>
      {g && <Export g={g} />}
      <label className="secondary">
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
      <small className="disclaimer">{DISCLAIMER}</small>
    </Modal>
  )
}

interface Playback {
  r: Report
  history: boolean
  done: boolean
  arena?: ArenaReport
  reward?: ReturnType<typeof arenaReward>
}

export function App() {
  const { game: g, status, pending, message } = useGame()
  const audioPrefs = useAudio()
  const [page, show] = useState(2),
    [settings, open] = useState(false),
    [dialog, setDialog] = useState(''),
    [developTarget, setDevelopTarget] = useState<{ idx: number; seq: number } | null>(null)
  const [live, play] = useState<Playback | null>(null)
  const [now, tick] = useState(nowMs)
  useEffect(() => {
    const timer = window.setInterval(() => tick(nowMs()), 500)
    return () => window.clearInterval(timer)
  }, [])
  const go = (n: number) => {
    show(n)
    setDevelopTarget(null)
  }
  if (status === 'loading')
    return (
      <div className="setup">
        <div className="panel loadingCard" aria-live="polite">
          <Crest brand />
          <div>
            <h2>青岛足球经理</h2>
            <p className="tagline">岛城绿茵传奇 · 正在载入 {summary()}</p>
          </div>
          <div className="loadingBars" aria-hidden="true">
            <div className="loadingBar" />
            <div className="loadingBar short" />
          </div>
        </div>
      </div>
    )
  if (status === 'conflict' || status === 'storage')
    return (
      <div className="setup">
        <div className="panel pad stack">
          <AlertTriangle size={34} className="gold" />
          <h2>存档读写已暂停</h2>
          <p role="alert">{message}</p>
          {g && <p>重新载入会丢失未保存的进度，建议先导出存档备份。</p>}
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
          <SettingsPanel
            g={null}
            close={() => {
              open(false)
              go(2)
            }}
          />
        ) : (
          <div className="panel pad stack">
            <AlertTriangle size={34} className="red" />
            <h2>存档异常保护</h2>
            <p>本地存档损坏或版本不支持，已停止自动写入以防覆盖备份。</p>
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
        <Setup restore={() => open(true)} onCreated={() => go(2)} />
        {settings && (
          <SettingsPanel
            g={null}
            close={() => {
              open(false)
              go(2)
            }}
          />
        )}
      </>
    )

  if (live) {
    const { r, history, arena } = live
    return live.done ? (
      <Summary
        g={g}
        r={r}
        history={history}
        arena={arena}
        reward={live.reward}
        exit={(n) => {
          play(null)
          go(n)
        }}
      />
    ) : (
      <Live
        g={g}
        r={r}
        history={history}
        finish={() => {
          if (arena) void commit((current) => settleArena(current, arena, nowMs()))
          else if (!history) void commit((current) => settle(current, r))
          play({ ...live, done: true })
        }}
      />
    )
  }
  const l = leagueOf(g),
    section = Math.floor(page / 2)
  const myOvr = team(g, 0).ovr
  const curDistrictMeta =
    districtMeta[Math.max(0, districts.indexOf(g.club.district))] ?? districtMeta[0]!
  const dot =
    !g.captain ||
    g.free > 0 ||
    Object.values(g.scout.tasks).some((t) => t && t.completesAtMs <= Math.max(now, g.clockFloorMs))
  const start = () => {
    const done = g.round > maxRounds(g)
    if (isPlayerBye(g)) {
      void commit(settleBye)
      if (g.round === maxRounds(g)) play({ r: g.reports[0]!, done: true, history: false })
      else setDialog('bye')
    } else if (!done && g.stamina < 10) setDialog('stamina')
    else play({ r: done ? g.reports[0]! : preview(g), done, history: false })
  }
  const close = () => setDialog('')
  return (
    <div className="shell">
      <header className="topbar">
        <Crest club={g.club} />
        <div className="identity">
          <div className="identityLine">
            <b>{g.club.name}</b>
            <span className="venuePlate">
              <MapPin size={12} /> {g.club.district} · {g.club.stadium}
            </span>
          </div>
          <small className="tabular">
            {leagueShorts[l]} · {g.round > maxRounds(g) ? '收官' : 'R' + g.round}
          </small>
        </div>
        <div className="resources tabular">
          <button key={'coin' + g.coins} aria-label="金币" onClick={() => setDialog('gems')}>
            <ResourceIcon kind="coin" />
            {amount(g.coins)}
          </button>
          <button key={'gems' + g.gems} aria-label="钻石" onClick={() => setDialog('gems')}>
            <Gem />
            {amount(g.gems)}
            <b>+</b>
          </button>
          <button
            key={'sta' + g.stamina}
            aria-label="恢复精力"
            onClick={() => setDialog('stamina')}
          >
            <Zap />
            <span>
              {g.stamina}/100<small>12:00重置</small>
            </span>
            <b>+</b>
          </button>
        </div>
        <button
          className={'icon' + (audioPrefs.muted ? ' isMuted' : '')}
          aria-label={audioPrefs.muted ? '取消静音' : '静音'}
          title={audioPrefs.muted ? '取消静音' : '静音'}
          onClick={() => audio.change('muted')}
        >
          {audioPrefs.muted ? <VolumeX /> : <Volume2 />}
        </button>
        <button
          className="icon"
          aria-label="存档设置"
          title={pending ? '保存中' : '存档设置'}
          onClick={() => open(true)}
        >
          <Settings />
        </button>
      </header>
      <nav>
        <div className="brand">
          <span className="brandKicker">MATCHDAY LIVE</span>
          <h2>青岛足球经理</h2>
          <small>岛城绿茵传奇</small>
        </div>
        {pages.map((name, i) => {
          const Icon = icons[i]!
          return (
            <button key={name} className={section === i ? 'current' : ''} onClick={() => go(i * 2)}>
              <Icon />
              {name}
              {i === 2 && dot && <i className="dot" />}
            </button>
          )
        })}
        <div className="railFooter">
          <strong>
            <MapPin size={12} /> {g.club.district} · {g.club.stadium}
          </strong>
          <small className="tabular">{curDistrictMeta.coords}</small>
          <small>青丙免报名费起航</small>
        </div>
      </nav>
      <main className="workspace">
        <div className="subbar">
          <div className="tabs">
            {[section * 2, section * 2 + 1].map((i) => (
              <button
                key={i}
                aria-label={tabs[i]}
                className={page === i ? 'active' : ''}
                onClick={() => go(i)}
              >
                {tabs[i]}
                {i === 3 && <small className="tabular">剩余 {g.arena.triesLeft} 次</small>}
                {i === 4 && dot && <i className="dot" />}
              </button>
            ))}
          </div>
          {section === 1 ? (
            <div className="subbarRight">
              <div className="metrics desktopMetricsInLeague tabular">
                <ResourceIcon kind="badge" />
                <span>突破徽章</span>
                <strong>{amount(g.badges)}</strong>
                <b>OVR {myOvr}</b>
              </div>
              <button className="ghost codexBtn tabular" onClick={() => setDialog('codex')}>
                <BookOpen size={14} /> 图鉴 {g.unlockedRealIds.length}/{realPlayers.length}
              </button>
            </div>
          ) : (
            <div className="metrics tabular">
              <ResourceIcon kind="badge" />
              <span className="badgeLabelDesktop">突破徽章</span>
              <span className="badgeLabelMobile">徽章</span>
              <strong>{amount(g.badges)}</strong>
              <b>OVR {myOvr}</b>
            </div>
          )}
        </div>
        {page === 0 ? (
          <Lineup
            g={g}
            develop={(i) => {
              setDevelopTarget((prev) => ({ idx: i, seq: (prev?.seq ?? 0) + 1 }))
              show(1)
            }}
          />
        ) : page === 1 ? (
          <Academy
            key={developTarget ? `dev-${developTarget.seq}` : 'academy'}
            g={g}
            initialModal={developTarget?.idx ?? null}
          />
        ) : page === 2 ? (
          <League
            g={g}
            start={start}
            go={go}
            replay={(r) => play({ r, history: true, done: false })}
          />
        ) : page === 3 ? (
          <Arena
            g={g}
            start={(rank) => {
              const r = challenge(g, rank, nowMs())
              if (r) play({ r, arena: r, reward: arenaReward(g, r), history: false, done: false })
            }}
          />
        ) : page === 4 ? (
          <Scout g={g} go={go} now={now} openCodex={() => setDialog('codex')} />
        ) : (
          <Market g={g} />
        )}
      </main>
      {settings && (
        <SettingsPanel
          g={g}
          close={() => {
            open(false)
            go(2)
          }}
        />
      )}
      {dialog === 'codex' && (
        <CodexModal g={g} close={close} onScout={() => go(4)} />
      )}
      {dialog === 'stamina' && (
        <Modal close={close}>
          <h2>恢复精力</h2>
          <h1 className="gold tabular">{g.stamina} / 100</h1>
          <p>每天中午 12:00 补至 100，保留溢出精力。仅联赛出赛消耗 10 点。</p>
          <p>不足 100 时可购买，首购 20 钻，此后每次 30 钻。</p>
          <button
            className="primary"
            disabled={g.stamina >= 100 || g.gems < staminaPrice(g)}
            onClick={() => {
              void commit(buyStamina)
              close()
            }}
          >
            恢复 50 精力 · {staminaPrice(g)} 钻
          </button>
        </Modal>
      )}
      {dialog === 'gems' && (
        <Modal close={close}>
          <h2>俱乐部资产</h2>
          <p className="tabular">
            金币 {g.coins.toLocaleString()} · 钻石 {g.gems.toLocaleString()} · 突破徽章 {g.badges}
          </p>
          <p>联赛升级、排名赛获胜、刷新历史排名与每日津贴均可获得钻石。</p>
          <button
            className="primary"
            onClick={() => {
              go(3)
              close()
            }}
          >
            前往排名赛
          </button>
        </Modal>
      )}
      {dialog === 'bye' && (
        <Modal close={close}>
          <h2>
            {leagueNames[l]} · 第 {g.round - 1} 轮轮空
          </h2>
          {g.results
            .filter((r) => r.round === g.round - 1 && r.league === l)
            .map((r) => (
              <p className="spread tabular" key={r.home}>
                {team(g, r.home).name}
                <b>{r.goals.join(' : ')}</b>
                {team(g, r.away).name}
              </p>
            ))}
          <p>社区球探免费 +1 · 市场已刷新 · 精力消耗 0</p>
          <button className="primary" onClick={close}>
            继续备战
          </button>
        </Modal>
      )}
      {g.dailyNotice && !settings && !dialog && (
        <Modal>
          <h2>每日排位津贴</h2>
          <p className="tabular">
            金币 +{g.dailyNotice.coins} · 钻石 +{g.dailyNotice.gems}
          </p>
          <p>精力、挑战次数和球探额度已重置</p>
          <button className="primary" onClick={() => commit((c) => ({ ...c, dailyNotice: null }))}>
            收下
          </button>
        </Modal>
      )}
    </div>
  )
}
