import { useId } from 'react'
import type { CSSProperties, PointerEventHandler } from 'react'
import type { Club, Player } from '../types'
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
