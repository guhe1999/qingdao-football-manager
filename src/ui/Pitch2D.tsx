import type { ReactNode } from 'react'
import { Flag, Pause, Shield, Wind, Zap } from 'lucide-react'
import type { HighlightOutcome, MatchEvent, Team } from '../types'
import { replayFrame, resolveHighlightClip, revealAt, templates } from '../engine/goalReplay'
import { formatPitchName } from '../engine/matchFlavor'

function Marker({
  team,
  x,
  y,
  n,
  star = false,
  shield = false,
}: {
  team: Team
  x: number
  y: number
  n: number
  star?: boolean
  shield?: boolean
}) {
  return (
    <g className="marker" transform={'translate(' + x + ' ' + y + ')'}>
      {star && <circle r="3.6" fill="none" stroke="#ffc843" strokeWidth=".55" />}
      {shield && <circle r="4.5" fill="#2ee8ff28" stroke="#4ff0ff" strokeWidth=".65" />}
      <circle r="2.65" fill={team.colors[0]} stroke={team.colors[1]} strokeWidth=".4" />
      <text
        textAnchor="middle"
        y="1.05"
        fill="white"
        fontWeight="bold"
        fontSize="3"
        stroke="#08131e"
        strokeWidth=".32"
        paintOrder="stroke"
      >
        {n}
      </text>
    </g>
  )
}

function Net({ shake = 0 }: { shake?: number }) {
  return (
    <g stroke="#ddfff3" strokeWidth=".3" fill="none">
      <path d="M95 27V37M95 27L98 25V39L95 37Z" fill="#ffffff25" />
      <path
        transform={'translate(' + shake + ' 0)'}
        d="M96 26V38M97 26V38M95 28H98M95 30H98M95 32H98M95 34H98M95 36H98"
      />
    </g>
  )
}

function Ball({ x, y }: { x: number; y: number }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <circle r="1.45" fill="white" stroke="#1f2f3a" strokeWidth=".18" />
      <path fill="#162533" d="M0-.84L.81-.2L.45.66H-.45L-.81-.2Z" />
    </g>
  )
}

const bannerStyle: Record<HighlightOutcome, { fill: string; stroke: string; text: string }> = {
  goal: { fill: '#0b1e24e6', stroke: '#ffcf6e', text: '#ffe09a' },
  save: { fill: '#082032e6', stroke: '#4cecff', text: '#8cf4ff' },
  post: { fill: '#2a1a0ae6', stroke: '#ff9d42', text: '#ffc278' },
  miss: { fill: '#142235e6', stroke: '#9ec4e6', text: '#d0e6fa' },
}

export function Pitch2D({
  home,
  away,
  event,
  time,
  minute,
  highlightEvent,
  elapsed,
  overlay,
}: {
  home: Team
  away: Team
  event: MatchEvent
  time: number
  minute: number
  highlightEvent: MatchEvent | undefined
  elapsed: number
  overlay?: ReactNode
}) {
  const visitors: Team =
    home.colors[0] === away.colors[0]
      ? { ...away, colors: [home.colors[0] === '#db3c50' ? '#1962b9' : '#db3c50', '#ffffff'] }
      : away
  const clip = highlightEvent ? resolveHighlightClip(highlightEvent, home, away) : undefined
  const frame = clip ? replayFrame(clip, elapsed) : undefined
  const revealed = Boolean(frame && frame.progress >= revealAt)
  const attack = clip?.attackSide ? visitors : home
  const defend = clip?.attackSide ? home : visitors
  const mirror = clip?.attackSide === 1

  const isKickoff = !clip && time < 1800
  const isHalf = !clip && event.kind === 'half' && time - event.virtualTimeMs < 1800
  const isEnd = !clip && (event.kind === 'end' || minute >= 90)
  const scoreText = `${home.name} ${event.stats.goals[0]} - ${event.stats.goals[1]} ${away.name}`

  const keeperNo = clip?.keeper?.number ?? 1
  const keeperName = clip?.keeper?.name ?? defend.lineup[10]?.name ?? '门将'
  const shotColor =
    clip && revealed
      ? clip.outcome === 'save'
        ? '#67eeff'
        : clip.outcome === 'post'
          ? '#ffa94d'
          : clip.outcome === 'miss'
            ? '#b5d6f2'
            : '#ffe08c'
      : '#ffe08c'

  let revealText = ''
  if (clip && revealed) {
    if (clip.outcome === 'goal') {
      revealText = `⚽ GOAL · #${clip.shooter.number} ${formatPitchName(clip.shooter.name)}`
    } else if (clip.outcome === 'save') {
      revealText = `★ 神勇扑救 · #${keeperNo} ${formatPitchName(keeperName)}`
    } else if (clip.outcome === 'post') {
      revealText = `⚡ 击中门框 · #${clip.shooter.number} ${formatPitchName(clip.shooter.name)}`
    } else {
      revealText = `» 滑门而过 · #${clip.shooter.number} ${formatPitchName(clip.shooter.name)}`
    }
  }

  const fieldClass = clip
    ? `panel field replaying ${revealed ? `revealed outcome-${clip.outcome}` : 'suspense'}`
    : 'panel field calm'

  return (
    <section className={fieldClass}>
      <div className="caption">
        {clip && highlightEvent ? (
          revealed ? (
            clip.outcome === 'goal' ? (
              <>
                <b className="capGoal">⚽ 精彩进球 · {highlightEvent.minute}′</b>
                <strong>
                  {attack.name} #{clip.shooter.number} {clip.shooter.name} ·{' '}
                  {templates[clip.template].name}
                </strong>
              </>
            ) : clip.outcome === 'save' ? (
              <>
                <b className="capSave">
                  <Shield size={12} /> 神勇扑救 · {highlightEvent.minute}′
                </b>
                <strong>
                  {defend.name} #{keeperNo} {keeperName} 封堵射门
                </strong>
              </>
            ) : clip.outcome === 'post' ? (
              <>
                <b className="capPost">
                  <Zap size={12} /> 击中门框 · {highlightEvent.minute}′
                </b>
                <strong>
                  {attack.name} #{clip.shooter.number} {clip.shooter.name} ·{' '}
                  {templates[clip.template].name}
                </strong>
              </>
            ) : (
              <>
                <b className="capMiss">
                  <Wind size={12} /> 滑门而过 · {highlightEvent.minute}′
                </b>
                <strong>
                  {attack.name} #{clip.shooter.number} {clip.shooter.name} ·{' '}
                  {templates[clip.template].name}
                </strong>
              </>
            )
          ) : (
            <>
              <b className="capSuspense">⚡ 关键进攻 · {highlightEvent.minute}′</b>
              <strong>
                {attack.name} #{clip.shooter.number} {clip.shooter.name} ·{' '}
                {templates[clip.template].name}
              </strong>
            </>
          )
        ) : (
          <>
            <b className="capCalm">
              {isKickoff ? '开场哨响' : isHalf ? '半场战罢' : isEnd ? '全场结束' : '比赛进行中'}
            </b>
            <span>
              {isKickoff
                ? '双方列阵开球'
                : isHalf || isEnd
                  ? scoreText
                  : `${minute}′ · 控球 ${event.stats.possession[0]}% - ${event.stats.possession[1]}%`}
            </span>
          </>
        )}
      </div>

      <div className="pitchStage">
        <svg className="pitch2d" role="img" aria-label="二维球场" viewBox="0 0 100 64">
          <rect x="-50" width="200" height="64" fill="#176441" />
          {Array.from({ length: 10 }, (_, i) => (
            <rect key={i} x={i * 12 - 6} width="6" height="64" fill="#042d25" opacity=".2" />
          ))}
          <g stroke="#dbffea" strokeOpacity=".56" fill="none" strokeWidth=".36">
            <path d="M5 3H95V61H5ZM50 3V61M5 14H21V50H5M5 24H11V40H5M95 14H79V50H95M95 24H89V40H95M21 25Q29 32 21 39M79 25Q71 32 79 39" />
            <circle cx="50" cy="32" r="8" />
            <circle cx="50" cy="32" r=".6" fill="white" />
          </g>
          <Net shake={mirror ? 0 : (frame?.shake ?? 0)} />
          <g transform="translate(100 0) scale(-1 1)">
            <Net shake={mirror ? (frame?.shake ?? 0) : 0} />
          </g>

          {clip && frame ? (
            <g transform={mirror ? 'translate(100 0) scale(-1 1)' : ''}>
              {[
                [61, 10, 2],
                [66, 24, 4],
                [72, 41, 5],
                [65, 51, 3],
                [91, 32, keeperNo],
              ].map(([x, y, n], i) => {
                const isGk = i === 4
                const gkTargetY =
                  clip.outcome === 'save'
                    ? 32 + (frame.end[1] - 32) * frame.fire
                    : 32 + (frame.end[1] - 32) * frame.fire * 0.72
                const dx = x! + frame.pass * (isGk ? 0 : 2)
                const dy = isGk ? gkTargetY : y! + frame.pass * 1.4
                return (
                  <g key={i} transform={'translate(' + dx + ' ' + dy + ')'}>
                    <g transform={mirror ? 'scale(-1 1)' : ''}>
                      <Marker
                        team={defend}
                        n={n!}
                        x={0}
                        y={0}
                        shield={isGk && clip.outcome === 'save' && revealed}
                      />
                    </g>
                  </g>
                )
              })}
              {[
                [
                  Math.min(94, frame.from[0] + frame.pass * 2),
                  Math.max(4, frame.from[1] + frame.pass * 2),
                  clip.assist.number,
                ],
                [frame.shot[0] - 6 * (1 - frame.pass), frame.shot[1], clip.shooter.number],
                [
                  40 + frame.progress * 5,
                  25,
                  [7, 9, 10].find((n) => n !== clip.assist.number && n !== clip.shooter.number) ??
                    11,
                ],
              ].map(([x, y, n], i) => (
                <g
                  key={i}
                  transform={'translate(' + x + ' ' + y + ')' + (mirror ? ' scale(-1 1)' : '')}
                >
                  <Marker team={attack} n={n!} x={0} y={0} star={i === 1} />
                </g>
              ))}
              <path
                d={'M' + frame.from.join(' ') + ' L' + (frame.pass < 1 ? frame.ball : frame.shot).join(' ')}
                stroke="#ffdb68"
                strokeDasharray="1.6 1"
                strokeWidth=".55"
                fill="none"
              />
              {frame.fire > 0 && (
                <path
                  d={frame.arc}
                  stroke={shotColor}
                  strokeWidth=".83"
                  fill="none"
                  className="shot"
                />
              )}
              {frame.deflectArc && (
                <path
                  d={frame.deflectArc}
                  stroke={shotColor}
                  strokeDasharray="1.4 1"
                  strokeWidth=".65"
                  fill="none"
                />
              )}
              {clip.outcome === 'post' && revealed && (
                <g transform={'translate(' + frame.end[0] + ' ' + frame.end[1] + ')'}>
                  <circle
                    r={1.8 + frame.reveal * 3.4}
                    fill="#ffad4238"
                    stroke="#ffc05c"
                    strokeWidth=".65"
                    opacity={1 - frame.reveal * 0.65}
                  />
                  <circle r="1.4" fill="#fff0b8" opacity={1 - frame.reveal * 0.5} />
                </g>
              )}
              <Ball x={frame.ball[0]} y={frame.ball[1]} />
            </g>
          ) : isKickoff ? (
            <Ball x={50} y={32} />
          ) : null}

          {clip && revealed && (
            <g className="revealBanner">
              <rect
                x="18"
                y="1.2"
                width="64"
                height="7.6"
                rx="3.6"
                fill={bannerStyle[clip.outcome].fill}
                stroke={bannerStyle[clip.outcome].stroke}
                strokeWidth=".45"
              />
              <text
                textAnchor="middle"
                x="50"
                y="6.2"
                fontSize="3.5"
                fontWeight="bold"
                fill={bannerStyle[clip.outcome].text}
              >
                {revealText}
              </text>
            </g>
          )}
        </svg>

        <div
          className={'pitchStatus ' + (clip ? 'isHidden' : 'isVisible')}
          aria-hidden={Boolean(clip)}
        >
          <div className="statusPill">
            <div className="statusMain">
              {isKickoff ? (
                <>
                  <span className="liveDot" />
                  <strong>开场哨响 · 双方开球</strong>
                </>
              ) : isHalf ? (
                <>
                  <Pause size={13} className="gold" />
                  <strong>半场战罢 · {scoreText}</strong>
                </>
              ) : isEnd ? (
                <>
                  <Flag size={13} className="gold" />
                  <strong>全场结束 · {scoreText}</strong>
                </>
              ) : (
                <>
                  <span className="liveDot" />
                  <strong>比赛进行中…</strong>
                </>
              )}
            </div>
            <small className="statusSub">
              {isKickoff
                ? `${home.name} vs ${away.name}`
                : `${minute}′ · 控球 ${event.stats.possession[0]}% - ${event.stats.possession[1]}%`}
            </small>
          </div>
        </div>
        {overlay}
      </div>
    </section>
  )
}
