import type { ReactNode } from 'react'
import type { Mission } from './missions.ts'

const LINE = '#4b6784'

function Tree({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-2 0v-10h4V0z" fill="#b98a5c" />
      <circle cx="0" cy="-17" r="10" fill="#7fbf74" />
      <circle cx="-3.500" cy="-20" r="4.500" fill="#a2d68c" />
    </g>
  )
}

function Flower({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      {[0, 72, 144, 216, 288].map((angle) => (
        <circle key={angle} cx="0" cy="-3.600" r="2.900" fill="#fff" transform={`rotate(${angle})`} />
      ))}
      <circle r="2.300" fill="#ffd055" />
    </g>
  )
}

function Cloud({ x, y }: { x: number; y: number }) {
  return (
    <g fill="#fff" opacity=".92" transform={`translate(${x} ${y})`}>
      <circle cx="0" cy="0" r="5" /><circle cx="7" cy="-3" r="7" /><circle cx="15" cy="0" r="5" />
      <rect x="-5" y="0" width="25" height="5" rx="2.500" />
    </g>
  )
}

const SCENES: Record<Mission['kind'], { sky: string; content: ReactNode }> = {
  // 歩数：スニーカー
  steps: {
    sky: '#bfe3fa',
    content: (
      <>
        <Cloud x={12} y={20} /><Cloud x={66} y={14} />
        <path d="M0 62c22-9 50-9 96 0v34H0z" fill="#a9db8d" />
        <path d="M0 78c30-8 62-6 96 2v16H0z" fill="#93cd79" />
        <ellipse cx="49" cy="79" rx="36" ry="4" fill="#6fae5f" opacity=".5" />
        <g stroke={LINE} strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 66V38c0-4 4-6 8-5l10 3 8 11 11-3 17 10c8 3 13 7 13 14z" fill="#79b2ec" />
          <path d="M16 46c8 0 14 2 18 8 3 5 2 9 1 13H16z" fill="#a9d0f6" />
          <path d="M66 52c8 3 16 7 17 15H64c-2-5-1-11 2-15z" fill="#fff" />
          <path d="M14 66h70v4c0 4-3 7-7 7H21c-4 0-7-3-7-7z" fill="#fff" />
          <path d="M43 47l6 8M50 45l6 8M57 47l5 7" fill="none" stroke="#fff" strokeWidth="3.400" />
        </g>
        <Flower x={12} y={86} /><Flower x={84} y={88} size={0.8} />
      </>
    ),
  },
  // 体重：体重計
  weight: {
    sky: '#ffe0d8',
    content: (
      <>
        <Cloud x={8} y={18} /><Cloud x={70} y={22} />
        <path d="M0 66c30-10 62-8 96 0v30H0z" fill="#b7e09a" />
        <ellipse cx="48" cy="84" rx="34" ry="4" fill="#6fae5f" opacity=".5" />
        <g stroke={LINE} strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round">
          <rect x="18" y="24" width="60" height="58" rx="15" fill="#fff6e3" />
          <path d="M18 66h60v3c0 7-6 13-13 13H31c-7 0-13-6-13-13z" fill="#f6c9a8" />
          <path d="M30 46a18 18 0 0 1 36 0z" fill="#d8edfb" />
          <path d="M48 46l7-9" />
        </g>
        <g fill="#f5a9a0"><ellipse cx="39" cy="57" rx="4.500" ry="5.500" /><ellipse cx="57" cy="57" rx="4.500" ry="5.500" /></g>
        <Flower x={14} y={84} size={1.1} /><Flower x={85} y={82} />
      </>
    ),
  },
  // 1日の目標：丘の上の旗
  goal: {
    sky: '#ffeab0',
    content: (
      <>
        <circle cx="20" cy="20" r="9" fill="#fff7d4" />
        <Cloud x={66} y={18} />
        <path d="M0 66c26-4 34-28 54-28s26 22 42 26v32H0z" fill="#a9db8d" />
        <path d="M38 96c-6-12 26-14 18-26-4-7-12-8-4-31h5c-4 16 8 18 12 28 5 13-10 16-6 29z" fill="#f6e2b2" />
        <Tree x={17} y={76} size={1.1} /><Tree x={84} y={80} size={0.9} />
        <g stroke={LINE} strokeWidth="2.600" strokeLinejoin="round" strokeLinecap="round">
          <path d="M55 42V10" fill="none" />
          <path d="M55 11h25l-7 8 7 8H55z" fill="#f5968a" />
        </g>
        <Flower x={30} y={88} /><Flower x={80} y={90} size={0.8} />
      </>
    ),
  },
  // 今週の合計：山へ続く道
  total: {
    sky: '#d9e2fb',
    content: (
      <>
        <path d="M-6 60 24 22l18 22 16-26 44 42z" fill="#9fb9e2" />
        <path d="M24 22l-8 10 6-2 5 4 5-4zM58 18l-8 12 6-2 5 4 6-4z" fill="#fff" />
        <Cloud x={70} y={16} />
        <path d="M0 56c26-8 62-8 96 0v40H0z" fill="#a9db8d" />
        <path d="M18 96c2-12 40-12 36-24-2-7-16-6-10-18h7c-2 8 14 8 17 17 4 12-16 14-14 25z" fill="#f6e2b2" />
        <g fill="#c99f62"><ellipse cx="32" cy="88" rx="2.600" ry="3.800" transform="rotate(50 32 88)" /><ellipse cx="47" cy="82" rx="2.600" ry="3.800" transform="rotate(60 47 82)" /><ellipse cx="56" cy="71" rx="2.200" ry="3.200" /></g>
        <Tree x={14} y={74} size={1.2} /><Tree x={84} y={74} size={1.3} />
        <Flower x={74} y={88} /><Flower x={10} y={88} size={0.8} />
      </>
    ),
  },
}

/** ミッションカードの絵 */
export function MissionPicture({ kind }: { kind: Mission['kind'] }) {
  const { sky, content } = SCENES[kind]
  return (
    <svg className="mission-picture" viewBox="0 0 96 96" aria-hidden="true" focusable="false">
      <rect width="96" height="96" fill={sky} />
      {content}
    </svg>
  )
}
