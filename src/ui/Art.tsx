import { useId } from 'react'
import type { CSSProperties, PointerEventHandler } from 'react'
import type { Club, Player, StadiumSilhouetteKind } from '../types'
import { colors, positions } from '../data'
import { formatPitchName } from '../engine/matchFlavor'
import { ovr } from '../engine/rating'
export const tint = (color: string) => ({ '--accent': color }) as CSSProperties
export function Crest({
  club,
  brand = false,
}: {
  club?: Pick<Club, 'name' | 'district' | 'colors'> & { stadium?: string; id?: number }
  brand?: boolean
}) {
  const id = useId()
  const [a, b] = club?.colors ?? ['#162338', '#e8b75e']
  const motif = club && typeof club.id === 'number' ? club.id % 3 : 0
  return (
    <svg aria-hidden="true" viewBox="0 0 68 78" className="crest">
      <defs>
        <linearGradient id={id} x2=".8" y2="1">
          <stop stopColor="white" stopOpacity=".36" />
          <stop offset=".46" stopColor="white" stopOpacity="0" />
          <stop offset="1" stopOpacity=".48" />
        </linearGradient>
      </defs>
      <path
        fill={a}
        stroke={brand ? '#fce1a6' : '#ddecff'}
        strokeWidth="2"
        d="M34 3Q46 11 62 13L61 39Q60 60 34 74Q8 60 7 39L6 13Q22 11 34 3Z"
      />
      <path
        fill="none"
        stroke={b}
        strokeWidth="3"
        d="M34 9Q44 15 57 17L56 38Q55 56 34 68Q13 56 12 38L11 17Q24 15 34 9Z"
      />
      <path fill={b} d="M18 41L26 40V54L18 45ZM30 41H38V61L34 64L30 61ZM42 41H50V46L42 55Z" />
      {brand || motif === 0 ? (
        <g transform="translate(34 32)">
          <circle r="15" fill="#fff" stroke="#0f1b2e" strokeWidth="2" />
          <path
            fill="#132035"
            stroke="#132035"
            d="M0-6L6-2L4 5H-4L-6-2ZM0-6V-13L-5-14H5L0-13M6-2L14-5L12-9L15 0L14-5M4 5L9 12L4 14L12 9L9 12M-4 5L-9 12L-4 14L-12 9L-9 12M-6-2L-14-5L-12-9L-15 0L-14-5"
          />
        </g>
      ) : motif === 1 ? (
        <path
          fill="white"
          d="M13 33Q25 13 48 26Q29 19 24 37Q37 17 55 32Q38 25 32 41Q44 26 54 40Q41 37 35 52Q12 50 18 30Z"
        />
      ) : (
        <path fill="white" d="M34 16L39 28L53 29L42 38L46 51L34 43L22 51L26 38L15 29L29 28Z" />
      )}
      <path
        d="M34 4Q46 11 61 14L60 39Q59 60 34 73Q8 60 8 39L7 14Q22 11 34 4Z"
        fill={`url(#${id})`}
      />
      {brand && (
        <path fill={b} stroke="#fff2ba" d="M2 45Q34 36 66 45L61 50L65 56Q34 48 3 56L7 50Z" />
      )}
    </svg>
  )
}
export function ResourceIcon({ kind }: { kind: 'coin' | 'badge' | 'fire' }) {
  const id = useId()
  return (
    <svg
      className="lucide"
      viewBox="0 0 32 32"
      width="26"
      height="26"
      strokeWidth="1.7"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x2="0.6" y2="1">
          <stop stopColor="currentColor" />
          <stop offset="1" stopColor="#122038" stopOpacity=".35" />
        </linearGradient>
      </defs>
      {kind === 'coin' ? (
        <>
          <circle cx="16" cy="16" r="14" stroke="currentColor" fill="#d98b15" />
          <circle cx="16" cy="16" r="11" fill={`url(#${id})`} stroke="#ffdd69" />
          <path
            d="M21 11C20 8 11 8 11 13C11 17 21 15 21 20C21 24 12 24 11 21M16 7V25"
            stroke="#ffefac"
            fill="none"
          />
        </>
      ) : kind === 'badge' ? (
        <>
          <path d="M16 2L29 9V23L16 30L3 23V9Z" stroke="currentColor" fill="#117158" />
          <path d="M16 4L27 10V22L16 28L5 22V10Z" stroke="none" fill={`url(#${id})`} />
          <path
            d="M16 8L18.5 13L24 14L20 18L21 24L16 21L11 24L12 18L8 14L13.5 13Z"
            fill="#9affd6"
          />
        </>
      ) : (
        <>
          <path
            d="M15 2C18 10 3 13 6 22Q8 28 14 29Q10 25 15 19Q15 23 18 24Q22 20 20 15Q27 23 19 29C32 24 27 12 22 8Q23 14 20 15Q21 8 15 2Z"
            fill="#ff9b48"
            stroke="#ffb566"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  )
}
export function Portrait({ p }: { p: Player }) {
  const i = p.name.charCodeAt(1) || 0
  const skin = ['#e3a075', '#f2bc93', '#d9976d', '#f9caa4'][i % 4]
  const shirt =
    p.role === 'GK' ? '#f4aa26' : ['#397ccb', '#e0595f', '#f5f8ff', '#2774ab', '#cb3b46'][i % 5]
  const hair = [
    'M16 26L14 15Q13 3 30 4L43 2L41 7Q51 9 44 27L40 17Q34 22 20 15Z',
    'M15 27L14 14L18 8L17 4L24 6L32 1L31 4L40 3L46 13L44 27L39 14L24 17L20 14Z',
    'M16 26Q9 3 30 4Q51 3 44 26L40 16Q30 11 19 16Z',
    'M16 27L12 21L14 10L23 4L34 3L44 8L47 21L44 27L40 15Q29 12 18 23Z',
  ][i % 4]
  return (
    <svg className="portrait" aria-hidden="true" viewBox="0 0 60 60">
      <path fill={shirt} d="M2 59Q3 51 11 48L24 42H36L49 48Q57 51 58 59Z" />
      <path
        fill="#101f3e"
        opacity=".28"
        d="M2 59L10 51L13 59ZM58 59L50 51L47 59ZM20 45Q30 64 40 45L37 43H23Z"
      />
      <path d="M22 45L24 34H36L38 45Q30 55 22 45Z" fill={skin} />
      <path fill="#773923" opacity=".25" d="M24 36L36 35L37 44L31 48L23 43Z" />
      <path
        d="M16 22Q10 18 14 29L17 31L20 38L27 43H33L40 38L43 31L46 28Q50 18 44 22V13L33 8H26L16 14Z"
        fill={skin}
      />
      <path
        fill="#74331d"
        opacity=".16"
        d="M30 16L42 15L43 28L39 37L33 42H28L33 38L31 33L28 32L31 26Z"
      />
      <path d={hair} fill={i % 3 === 0 ? '#38292a' : '#1c202c'} />
      <path
        d="M20 24L26 25M34 25L40 24M27 36Q30 37 33 36"
        stroke="#613b36"
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M21 27H25M35 27H39" stroke="#372928" strokeWidth="1.7" />
      <path
        d="M18 45Q30 61 42 45M8 50L17 46M52 50L43 46"
        stroke="#fff"
        strokeWidth="2"
        fill="none"
        opacity=".8"
      />
    </svg>
  )
}
export function PlayerCard({
  p,
  selected = false,
  role = p.role,
  penalty = 1,
  rosterIndex,
  slotRole,
  extraClass = '',
  dropHint,
  onClick,
  onPointerDown,
}: {
  p: Player
  selected?: boolean
  role?: Player['role']
  penalty?: number
  rosterIndex?: number
  slotRole?: Player['role']
  extraClass?: string
  dropHint?: string | undefined
  onClick?: () => void
  onPointerDown?: PointerEventHandler<HTMLButtonElement>
}) {
  const content = (
    <>
      <b>{p.grade}</b>
      <small>{positions[role]}</small>
      <Portrait p={p} />
      <strong title={p.name}>{formatPitchName(p.name)}</strong>
      <span className="tabular">
        {p.shirtNo ? `#${p.shirtNo} ` : `Lv.${p.level} `}OVR {ovr(p)}
      </span>
      {penalty < 1 && <em>{Math.round(penalty * 100)}%</em>}
      {dropHint && <i className="dropBadge">{dropHint}</i>}
    </>
  )
  const cls = 'card' + (selected ? ' selected' : '') + (extraClass ? ' ' + extraClass : '')
  const dataProps = {
    ...(rosterIndex !== undefined ? { 'data-roster-index': rosterIndex } : {}),
    ...(slotRole !== undefined ? { 'data-slot-role': slotRole } : {}),
  }
  const props = { className: cls, style: tint(colors[p.grade]), ...dataProps }
  return onClick || onPointerDown ? (
    <button type="button" {...props} onClick={onClick} onPointerDown={onPointerDown}>
      {content}
    </button>
  ) : (
    <div {...props}>{content}</div>
  )
}
export function FieldLines() {
  return (
    <svg className="markings" viewBox="0 0 700 530" preserveAspectRatio="none" aria-hidden="true">
      <g fill="none" stroke="white" strokeWidth="2.5">
        <path d="M1 1H699V529H1ZM1 265H699M169 1V91H531V1M260 1V34H440V1M169 529V439H531V529M260 529V496H440V529M306 91Q350 140 394 91M306 439Q350 390 394 439M1 17Q17 17 17 1M1 513Q17 513 17 529M683 1Q683 17 699 17M683 529Q683 513 699 513" />
        <ellipse cx="350" cy="265" rx="82" ry="58" />
      </g>
      <g fill="white">
        <circle cx="350" cy="265" r="4" />
        <circle cx="350" cy="68" r="3" />
        <circle cx="350" cy="462" r="3" />
      </g>
    </svg>
  )
}

export function StadiumSilhouette({
  kind,
  accent = '#e89b3c',
}: {
  kind: StadiumSilhouetteKind
  accent?: string
}) {
  if (kind === 'qingchun') {
    return (
      <svg viewBox="0 0 360 150" fill="none" aria-hidden="true">
        <path
          d="M24 118 Q95 56 180 62 Q265 56 336 118"
          stroke={accent}
          strokeWidth="2.4"
          fill="rgba(255,255,255,.04)"
        />
        <path
          d="M44 118 Q110 72 180 76 Q250 72 316 118"
          stroke="rgba(255,255,255,.34)"
          strokeWidth="1.2"
        />
        <path
          d="M12 126 Q90 118 180 126 Q270 134 348 126"
          stroke={accent}
          strokeOpacity=".55"
          strokeWidth="1.5"
        />
        <rect
          x="76"
          y="102"
          width="208"
          height="16"
          rx="3"
          fill="rgba(30,158,110,.32)"
          stroke="rgba(255,255,255,.28)"
        />
        <line x1="180" y1="102" x2="180" y2="118" stroke="rgba(255,255,255,.4)" />
        <circle cx="96" cy="40" r="3" fill={accent} />
        <circle cx="264" cy="40" r="3" fill={accent} />
        <line x1="96" y1="43" x2="96" y2="78" stroke="rgba(255,255,255,.35)" strokeWidth="1.5" />
        <line x1="264" y1="43" x2="264" y2="78" stroke="rgba(255,255,255,.35)" strokeWidth="1.5" />
      </svg>
    )
  }
  if (kind === 'diamond') {
    return (
      <svg viewBox="0 0 360 150" fill="none" aria-hidden="true">
        <polygon
          points="180,34 316,96 290,118 70,118 44,96"
          stroke={accent}
          strokeWidth="2.2"
          fill="rgba(255,255,255,.04)"
        />
        <polyline
          points="180,34 118,118 180,76 242,118 180,34"
          stroke="rgba(255,255,255,.32)"
          strokeWidth="1.2"
        />
        <rect
          x="86"
          y="104"
          width="188"
          height="14"
          rx="2"
          fill="rgba(30,158,110,.34)"
          stroke="rgba(255,255,255,.26)"
        />
        <path
          d="M16 128 Q180 120 344 128"
          stroke={accent}
          strokeOpacity=".5"
          strokeWidth="1.4"
        />
      </svg>
    )
  }
  if (kind === 'modern') {
    return (
      <svg viewBox="0 0 360 150" fill="none" aria-hidden="true">
        <path
          d="M30 116 L54 68 Q180 42 306 68 L330 116 Z"
          stroke={accent}
          strokeWidth="2.2"
          fill="rgba(255,255,255,.04)"
        />
        <path
          d="M58 116 Q180 62 302 116"
          stroke="rgba(255,255,255,.32)"
          strokeWidth="1.3"
        />
        <rect
          x="84"
          y="101"
          width="192"
          height="15"
          rx="2"
          fill="rgba(30,158,110,.35)"
          stroke="rgba(255,255,255,.28)"
        />
        <line x1="180" y1="101" x2="180" y2="116" stroke="rgba(255,255,255,.42)" />
        <path
          d="M22 128 Q100 122 180 128 T338 128"
          stroke={accent}
          strokeOpacity=".52"
          strokeWidth="1.4"
        />
      </svg>
    )
  }
  if (kind === 'park') {
    return (
      <svg viewBox="0 0 360 150" fill="none" aria-hidden="true">
        <path
          d="M26 116 Q96 86 180 90 Q264 86 334 116"
          stroke={accent}
          strokeWidth="2.1"
          fill="rgba(255,255,255,.03)"
        />
        <line x1="70" y1="36" x2="76" y2="116" stroke="rgba(255,255,255,.35)" strokeWidth="1.6" />
        <line x1="290" y1="36" x2="284" y2="116" stroke="rgba(255,255,255,.35)" strokeWidth="1.6" />
        <rect x="62" y="30" width="16" height="7" rx="2" fill={accent} />
        <rect x="282" y="30" width="16" height="7" rx="2" fill={accent} />
        <rect
          x="88"
          y="100"
          width="184"
          height="16"
          rx="2"
          fill="rgba(30,158,110,.36)"
          stroke="rgba(255,255,255,.28)"
        />
        <line x1="180" y1="100" x2="180" y2="116" stroke="rgba(255,255,255,.45)" />
        <path
          d="M20 128 Q180 121 340 128"
          stroke={accent}
          strokeOpacity=".48"
          strokeWidth="1.4"
        />
      </svg>
    )
  }
  // tiantai & bowl heritage arch + floodlight towers + bay waves
  return (
    <svg viewBox="0 0 360 150" fill="none" aria-hidden="true">
      <line x1="56" y1="26" x2="64" y2="116" stroke="rgba(255,255,255,.38)" strokeWidth="1.8" />
      <line x1="304" y1="26" x2="296" y2="116" stroke="rgba(255,255,255,.38)" strokeWidth="1.8" />
      <rect x="46" y="20" width="20" height="8" rx="2" fill={accent} />
      <rect x="294" y="20" width="20" height="8" rx="2" fill={accent} />
      <path
        d="M56 28 L128 104 M304 28 L232 104"
        stroke={accent}
        strokeOpacity=".16"
        strokeWidth="12"
      />
      <path
        d="M40 116 C64 76, 112 64, 180 64 C248 64, 296 76, 320 116 Z"
        stroke={accent}
        strokeWidth="2.2"
        fill="rgba(255,255,255,.04)"
      />
      <path
        d="M72 116 C92 86, 130 78, 180 78 C230 78, 268 86, 288 116"
        stroke="rgba(255,255,255,.32)"
        strokeWidth="1.3"
      />
      <rect
        x="88"
        y="100"
        width="184"
        height="16"
        rx="2"
        fill="rgba(30,158,110,.36)"
        stroke="rgba(255,255,255,.3)"
      />
      <line x1="180" y1="100" x2="180" y2="116" stroke="rgba(255,255,255,.45)" />
      <path
        d="M18 128 Q96 121 180 128 T342 128"
        stroke={accent}
        strokeOpacity=".55"
        strokeWidth="1.5"
      />
      <path
        d="M36 137 Q110 132 180 137 T324 137"
        stroke="rgba(255,255,255,.22)"
        strokeWidth="1.1"
      />
    </svg>
  )
}
