import { useState } from 'react'
import { BookOpen, Lock } from 'lucide-react'
import type { Grade, SaveGame } from '../types'
import { chronicleCards, colors, grades, positions, realPlayers } from '../data'
import { Modal } from './Management'
import { tint } from './Art'

const poolHint: Record<Grade, string> = {
  UR: '职业殿堂·岛城名宿',
  SSR: '青超 / 职业殿堂 / 转会',
  SR: '三大球探池 / 转会',
  R: '市长杯 / 青超 / 转会',
  N: '市长杯·社区青训 / 转会',
}

export function CodexModal({ g, close }: { g: SaveGame; close: () => void }) {
  const [tab, setTab] = useState<'players' | 'chronicles'>('players')
  const [gradeFilter, setGradeFilter] = useState<'ALL' | Grade>('ALL')
  const unlocked = new Set(g.unlockedRealIds)
  const orderedGrades: Grade[] = ['UR', 'SSR', 'SR', 'R', 'N']
  const list =
    gradeFilter === 'ALL' ? realPlayers : realPlayers.filter((p) => p.grade === gradeFilter)

  return (
    <Modal className="codexModal" close={close}>
      <div className="codexHead">
        <h2>
          <BookOpen size={18} /> 岛城绿茵图鉴
        </h2>
        <p>
          已收集真实球星 <b>{unlocked.size}</b> / {realPlayers.length}
        </p>
      </div>
      <div className="switch codexTabs">
        <button className={tab === 'players' ? 'selected' : ''} onClick={() => setTab('players')}>
          球星名录 ({unlocked.size}/{realPlayers.length})
        </button>
        <button
          className={tab === 'chronicles' ? 'selected' : ''}
          onClick={() => setTab('chronicles')}
        >
          岛城赛纪
        </button>
      </div>
      {tab === 'players' ? (
        <>
          <div className="codexFilters">
            <button
              className={'ghost' + (gradeFilter === 'ALL' ? ' pickedChip' : '')}
              onClick={() => setGradeFilter('ALL')}
            >
              全部
            </button>
            {orderedGrades.map((gr) => (
              <button
                key={gr}
                className={'ghost' + (gradeFilter === gr ? ' pickedChip' : '')}
                style={gradeFilter === gr ? undefined : { color: colors[gr] }}
                onClick={() => setGradeFilter(gr)}
              >
                {gr}
              </button>
            ))}
          </div>
          <div className="codexScroll">
            <div className="codexGrid">
              {list.map((tpl) => {
                const known = unlocked.has(tpl.realId)
                return (
                  <article
                    key={tpl.realId}
                    className={'codexCard ' + (known ? 'unlocked' : 'lockedCard')}
                    style={tint(colors[tpl.grade])}
                  >
                    <div className="codexRow">
                      <b style={{ color: colors[tpl.grade] }}>{tpl.grade}</b>
                      <strong>{known ? tpl.name : '???'}</strong>
                      <span className="codexMeta">
                        {known ? `#${tpl.shirtNo} · ` : ''}
                        {positions[tpl.role]}
                      </span>
                    </div>
                    {known ? (
                      <>
                        <div className="codexTags">
                          <span>{tpl.clubTag}</span>
                          {tpl.skill && <span className="gold">{tpl.skill}</span>}
                        </div>
                        <p className="codexBio">{tpl.bio}</p>
                      </>
                    ) : (
                      <p className="codexBio lockedHint">
                        <Lock size={11} /> {poolHint[tpl.grade]}
                      </p>
                    )}
                  </article>
                )
              })}
            </div>
          </div>
        </>
      ) : (
        <div className="codexScroll">
          <div className="chronicleList">
            {chronicleCards.map((card) => (
              <article key={card.title} className="chronicleCard">
                <h3>{card.title}</h3>
                <small>{card.subtitle}</small>
                <p>{card.body}</p>
              </article>
            ))}
          </div>
        </div>
      )}
      <small className="codexFooter">
        按 {grades.join(' / ')} 五阶收录青岛职业队、青超豪强与 02 黄金一代名宿
      </small>
    </Modal>
  )
}
