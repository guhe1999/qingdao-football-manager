import {useState} from 'react'
import {ArrowRightLeft} from 'lucide-react'
import type {SaveGame,Team} from '../types'
import {formations,styles,roles,positions} from '../data'
import {best,fit,rows} from '../engine/rating'
import {commit} from '../state/gameStore'
import {FieldLines,PlayerCard} from './Art'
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
export function Lineup({g,develop}:{g:SaveGame;develop:(i:number)=>void}) {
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
              ? `${p.name} · ${positions[p.role]} · 点人交换`
              : '点击球员换位 · 本职 100% / 相邻 85% / 跨线 55%'}
          </span>{selected!==null&&<button className='ghost' onClick={()=>develop(selected)}>去养成 →</button>}
        </div>
        <div className="bench">{g.roster.slice(11).map((_, i) => card(11 + i))}</div>
      </div>

    </div>
  )
}
