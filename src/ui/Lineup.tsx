import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { ArrowRightLeft, ChevronDown, Sparkles } from 'lucide-react'
import type { Formation, Role, SaveGame, Style, Team } from '../types'
import { formations, positions, roles, styles } from '../data'
import { fixtures, leagueOf, maxRounds } from '../engine/leagueScheduler'
import { best, counter, fit, rows, team } from '../engine/rating'
import { commit } from '../state/gameStore'
import { FieldLines, PlayerCard } from './Art'
import { Modal } from './Management'

export function Lines({ me, opponent }: { me: Team; opponent: Team }) {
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

const styleBeats: Record<Style, Style> = {
  传控渗透: '防守反击',
  防守反击: '边路快攻',
  边路快攻: '传控渗透',
}

function TacticsModal({
  g,
  onSelectFormation,
  onSelectStyle,
  close,
}: {
  g: SaveGame
  onSelectFormation: (f: Formation) => void
  onSelectStyle: (s: Style) => void
  close: () => void
}) {
  const curOvr = team(g, 0).ovr
  const l = leagueOf(g)
  const done = g.round > maxRounds(g)
  const nextFix = !done
    ? fixtures(g.divisions[l]!, g.round).find((m) => !m.home || !m.away)
    : undefined
  const nextOpp = nextFix ? team(g, nextFix.home || nextFix.away) : null

  return (
    <Modal className="tacticsModal" close={close}>
      <div className="tacticsHead">
        <h2>阵型与战术板</h2>
        <p>当前 OVR {curOvr} · 点击即刻生效</p>
      </div>

      <div className="tacticsSection">
        <div className="spread tacticsLabel">
          <h3>选择阵型</h3>
          <small>实时预览切换后战力</small>
        </div>
        <div className="formationGrid">
          {formations.map((f) => {
            const previewOvr = team({ ...g, formation: f }, 0).ovr
            const delta = previewOvr - curOvr
            const shape = rows(f)
            const active = g.formation === f
            return (
              <button
                type="button"
                key={f}
                className={'formCard' + (active ? ' activeForm' : '')}
                onClick={() => onSelectFormation(f)}
              >
                <div className="miniPitch" aria-hidden="true">
                  {shape.map((line, ri) => (
                    <div key={ri} className="miniRow">
                      {line.map((_, ci) => (
                        <i key={ci} className={ri === shape.length - 1 ? 'miniGk' : 'miniDot'} />
                      ))}
                    </div>
                  ))}
                </div>
                <strong>{f}</strong>
                <small className="tabular">
                  OVR {previewOvr}
                  {delta !== 0 && (
                    <b className={delta > 0 ? 'green' : 'red'}>
                      {' '}
                      {delta > 0 ? `+${delta}` : delta}
                    </b>
                  )}
                </small>
              </button>
            )
          })}
        </div>
      </div>

      <div className="tacticsSection">
        <div className="spread tacticsLabel">
          <h3>选择战术</h3>
          <small>{nextOpp ? `下轮：${nextOpp.name} (${nextOpp.style})` : '克制环生效'}</small>
        </div>
        <div className="counterRing">
          <span>传控渗透 → 防守反击 → 边路快攻 → 传控渗透</span>
          <b>克制 +12% · 被克 −6%</b>
        </div>
        <div className="styleGrid">
          {styles.map((s) => {
            const active = g.style === s
            const rel = nextOpp ? counter(s, nextOpp.style) : 1
            const rec = rel > 1
            const weak = rel < 1
            return (
              <button
                type="button"
                key={s}
                className={
                  'styleCard' + (active ? ' activeStyle' : '') + (rec ? ' recStyle' : '')
                }
                onClick={() => onSelectStyle(s)}
              >
                <strong>{s}</strong>
                <small>克 {styleBeats[s]}</small>
                {rec && <em className="recTag">推荐 +12%</em>}
                {weak && <em className="weakTag">被克 −6%</em>}
              </button>
            )
          })}
        </div>
      </div>

      <button type="button" className="primary tacticsDone" onClick={close}>
        完成调整
      </button>
    </Modal>
  )
}

interface DragMachine {
  phase: 'pending' | 'dragging' | 'cancelled'
  pointerId: number
  sourceIndex: number
  startX: number
  startY: number
  width: number
  height: number
  offsetX: number
  offsetY: number
  hoverIndex: number | null
  targetEl: HTMLButtonElement
}

interface DragView {
  sourceIndex: number
  x: number
  y: number
  width: number
  height: number
  hoverIndex: number | null
}

function hitSlotAt(clientX: number, clientY: number): number | null {
  const el = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('[data-roster-index]')
  if (!el) return null
  const idx = Number(el.dataset.rosterIndex)
  return Number.isInteger(idx) && idx >= 0 ? idx : null
}

export function Lineup({ g, develop }: { g: SaveGame; develop: (i: number) => void }) {
  const [selected, select] = useState<number | null>(null)
  const [tacticsOpen, setTacticsOpen] = useState(false)
  const [dragView, setDragView] = useState<DragView | null>(null)

  const dragRef = useRef<DragMachine | null>(null)
  const suppressClickRef = useRef(false)
  const benchRef = useRef<HTMLDivElement | null>(null)

  const lines = rows(g.formation),
    slots = lines.flat(),
    p = selected === null ? null : g.roster[selected]

  const swapPair = (a: number, b: number) => {
    if (a === b) return
    commit((current) => {
      if (a < 0 || b < 0 || a >= current.roster.length || b >= current.roster.length) return current
      const roster = [...current.roster]
      roster[b] = current.roster[a]!
      roster[a] = current.roster[b]!
      return { ...current, roster }
    })
    select(null)
  }

  const swapPairRef = useRef(swapPair)
  swapPairRef.current = swapPair

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current
      if (!d || d.pointerId !== e.pointerId || d.phase === 'cancelled') return

      if (d.phase === 'pending') {
        const dx = e.clientX - d.startX
        const dy = e.clientY - d.startY
        if (d.sourceIndex < 11) {
          if (Math.hypot(dx, dy) <= 8) return
        } else {
          if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
            d.phase = 'cancelled'
            return
          }
          const steepUp = dy < -10 && Math.abs(dy) >= Math.abs(dx) * 1.15
          const clearDiagUp = dy < -24 && Math.abs(dy) >= Math.abs(dx)
          if (!steepUp && !clearDiagUp) return
        }
        d.phase = 'dragging'
        suppressClickRef.current = true
        try {
          d.targetEl.setPointerCapture(e.pointerId)
        } catch {
          // Synthetic pointer events may not have an active browser pointer ID.
        }
      }

      if (e.cancelable) e.preventDefault()

      const hit = hitSlotAt(e.clientX, e.clientY)
      const hoverIndex = hit !== null && hit !== d.sourceIndex ? hit : null
      d.hoverIndex = hoverIndex

      const bench = benchRef.current
      if (bench) {
        const br = bench.getBoundingClientRect()
        if (e.clientY >= br.top - 14 && e.clientY <= br.bottom + 14) {
          if (e.clientX - br.left < 36) bench.scrollLeft -= 10
          else if (br.right - e.clientX < 36) bench.scrollLeft += 10
        }
      }

      setDragView({
        sourceIndex: d.sourceIndex,
        x: e.clientX - d.offsetX,
        y: e.clientY - d.offsetY,
        width: d.width,
        height: d.height,
        hoverIndex,
      })
    }

    const onEnd = (e: PointerEvent) => {
      const d = dragRef.current
      if (!d || d.pointerId !== e.pointerId) return
      dragRef.current = null

      if (d.phase === 'dragging') {
        try {
          if (d.targetEl.hasPointerCapture(e.pointerId)) {
            d.targetEl.releasePointerCapture(e.pointerId)
          }
        } catch {
          // Ignore if capture was already released.
        }
        if (e.type === 'pointerup') {
          const hit = hitSlotAt(e.clientX, e.clientY)
          const targetIdx = hit !== null && hit !== d.sourceIndex ? hit : d.hoverIndex
          if (targetIdx !== null && targetIdx !== d.sourceIndex) {
            swapPairRef.current(d.sourceIndex, targetIdx)
          }
        }
        setDragView(null)
        window.setTimeout(() => {
          suppressClickRef.current = false
        }, 0)
      }
    }

    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
    }
  }, [])

  const onCardPointerDown = (e: ReactPointerEvent<HTMLButtonElement>, i: number) => {
    if (!e.isPrimary || e.button !== 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    dragRef.current = {
      phase: 'pending',
      pointerId: e.pointerId,
      sourceIndex: i,
      startX: e.clientX,
      startY: e.clientY,
      width: rect.width,
      height: rect.height,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      hoverIndex: null,
      targetEl: e.currentTarget,
    }
  }

  const onCardClick = (i: number) => {
    if (suppressClickRef.current) return
    if (selected === null) {
      select(i)
      return
    }
    if (selected !== i) {
      swapPair(selected, i)
    } else {
      select(null)
    }
  }

  const dropFit = (sourceIdx: number, targetIdx: number): number => {
    const dragPlayer = g.roster[sourceIdx]!
    const targetPlayer = g.roster[targetIdx]!
    if (targetIdx < 11) {
      return fit(dragPlayer.role, slots[targetIdx]!)
    }
    if (sourceIdx < 11) {
      return fit(targetPlayer.role, slots[sourceIdx]!)
    }
    return 1
  }

  const card = (i: number) => {
    const player = g.roster[i]!,
      role: Role = slots[i] ?? player.role
    const isDragSource = dragView?.sourceIndex === i
    const isDropTarget = dragView !== null && dragView.hoverIndex === i
    let extraClass = ''
    let dropHint: string | undefined
    if (isDragSource) {
      extraClass = 'dragSource'
    } else if (isDropTarget) {
      const f = dropFit(dragView.sourceIndex, i)
      extraClass =
        'dropTarget ' + (f >= 1 ? 'dropFit100' : f >= 0.85 ? 'dropFit85' : 'dropFit55')
      dropHint = `互换 ${Math.round(f * 100)}%`
    }
    return (
      <PlayerCard
        key={player.name}
        p={player}
        selected={!dragView && selected === i}
        role={role}
        penalty={fit(player.role, role)}
        rosterIndex={i}
        slotRole={role}
        extraClass={extraClass}
        dropHint={dropHint}
        onPointerDown={(e) => onCardPointerDown(e, i)}
        onClick={() => onCardClick(i)}
      />
    )
  }

  const dragPlayer = dragView ? g.roster[dragView.sourceIndex] : null

  return (
    <div className="lineupGrid">
      <div className="panel board">
        <div className="boardTools">
          <button
            type="button"
            className="toolChip formChip"
            aria-label={`阵型 ${g.formation}`}
            onClick={() => setTacticsOpen(true)}
          >
            <span>
              阵型 <b>{g.formation}</b>
            </span>
            <ChevronDown size={14} />
          </button>
          <button
            type="button"
            className="toolChip styleChip"
            aria-label={`战术 ${g.style}`}
            onClick={() => setTacticsOpen(true)}
          >
            <span>
              战术 <b>{g.style}</b>
            </span>
            <ChevronDown size={14} />
          </button>
          <button
            type="button"
            className="outlineGold"
            onClick={() => {
              select(null)
              commit((current) => ({ ...current, roster: best(current.roster, current.formation) }))
            }}
          >
            <Sparkles size={13} />
            一键最优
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
            <ArrowRightLeft size={15} /> 替补 {g.roster.length - 11}
          </b>
          <span>
            {p
              ? `${p.name} · ${positions[p.role]} · 点人交换`
              : '拖拽或点击换人 · 本职100% / 相邻85% / 跨线55%'}
          </span>
          {selected !== null && (
            <button type="button" className="ghost" onClick={() => develop(selected)}>
              去养成 →
            </button>
          )}
        </div>

        <div className="bench" ref={benchRef}>
          {g.roster.slice(11).map((_, i) => card(11 + i))}
        </div>
      </div>

      {dragView && dragPlayer && (
        <div
          className="dragGhost"
          style={{
            width: dragView.width,
            height: dragView.height,
            transform: `translate3d(${dragView.x}px, ${dragView.y}px, 0) scale(1.06)`,
          }}
          aria-hidden="true"
        >
          <PlayerCard p={dragPlayer} role={dragPlayer.role} penalty={1} />
        </div>
      )}

      {tacticsOpen && (
        <TacticsModal
          g={g}
          onSelectFormation={(f) => {
            select(null)
            commit((current) => ({ ...current, formation: f }))
          }}
          onSelectStyle={(s) => commit((current) => ({ ...current, style: s }))}
          close={() => setTacticsOpen(false)}
        />
      )}
    </div>
  )
}
