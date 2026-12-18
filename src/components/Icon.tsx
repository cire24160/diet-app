import type { ReactNode } from 'react'
import './Icon.css'

/**
 * アプリ全体で使う手描き風のアイコン。
 * 線は文字と同じ色（currentColor）、中はパステルで塗る。絵文字の代わりに使い、見た目をそろえる。
 */

const SKIN = '#FFF1CF'
const PINK = '#F9C4CF'
const RED = '#F7A39A'
const YELLOW = '#FFD86E'
const GREEN = '#8FCB73'
const LEAF = '#B3DD95'
const BLUE = '#D6EAF8'

/** 目（線なしの小さな点） */
const eye = (cx: number, cy: number) => <circle cx={cx} cy={cy} r="1" fill="currentColor" stroke="none" />
/** ほっぺ */
const cheek = (cx: number, cy: number) => <circle cx={cx} cy={cy} r="1.1" fill={PINK} stroke="none" />

const ICONS = {
  // ---- メニュー・看板 ----
  home: (
    <>
      <path d="M6 10v8.5A1.5 1.5 0 0 0 7.5 20h9a1.5 1.5 0 0 0 1.5-1.5V10" fill={SKIN} />
      <path d="M10 20v-4a2 2 0 0 1 4 0v4" fill={RED} />
      <path d="M3.8 11.2 12 4.4l8.2 6.8" />
    </>
  ),
  flag: (
    <>
      <path d="M6.5 4.5h11l-2.7 3.8 2.7 3.9h-11z" fill={RED} />
      <path d="M6.5 21V4.2" />
      <circle cx="6.5" cy="3.4" r="1.2" fill={YELLOW} />
    </>
  ),
  chart: (
    <>
      <rect x="3.5" y="4" width="17" height="16" rx="4" fill={BLUE} />
      <rect x="7" y="12" width="2.6" height="5" rx="1.2" fill={GREEN} />
      <rect x="10.7" y="8.3" width="2.6" height="8.7" rx="1.2" fill={YELLOW} />
      <rect x="14.4" y="10.3" width="2.6" height="6.7" rx="1.2" fill={RED} />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="7.6" strokeWidth="3.2" strokeDasharray="2.98 2.98" strokeLinecap="butt" />
      <circle cx="12" cy="12" r="6" fill={BLUE} />
      <circle cx="12" cy="12" r="2.2" fill="#fff" />
    </>
  ),

  // ---- 設定の項目 ----
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" fill="#FDE2DE" />
      <circle cx="12" cy="12" r="5" fill="#fff" />
      <circle cx="12" cy="12" r="1.8" fill={RED} />
    </>
  ),
  gamepad: (
    <>
      <path d="M7.6 7.5h8.8a4.5 4.5 0 0 1 4.3 3.2l1 3.6a2.6 2.6 0 0 1-4.4 2.4L16 15H8l-1.3 1.7a2.6 2.6 0 0 1-4.4-2.4l1-3.6a4.5 4.5 0 0 1 4.3-3.2z" fill={BLUE} />
      <path d="M8 10.2v3M6.5 11.7h3" />
      <circle cx="15.4" cy="10.6" r="1" fill={RED} />
      <circle cx="17.4" cy="12.6" r="1" fill={YELLOW} />
    </>
  ),
  scale: (
    <>
      <rect x="4" y="4.5" width="16" height="15" rx="4.5" fill={SKIN} />
      <path d="M8 10.5a4 4 0 0 1 8 0z" fill="#fff" />
      <path d="M12 10.5l1.6-2" />
      <circle cx="9" cy="15.6" r=".9" fill={GREEN} />
      <circle cx="15" cy="15.6" r=".9" fill={GREEN} />
    </>
  ),
  tag: (
    <>
      <path d="M4 5.5v5.3c0 .5.2 1 .6 1.4l7.2 7.2a2 2 0 0 0 2.8 0l4.9-4.9a2 2 0 0 0 0-2.8L12.3 4.5a2 2 0 0 0-1.4-.6H5.5A1.5 1.5 0 0 0 4 5.5z" fill="#FDE2DE" />
      <circle cx="8.3" cy="8.3" r="1.4" fill="#fff" />
    </>
  ),
  sunCloud: (
    <>
      <circle cx="9" cy="9" r="3.6" fill={YELLOW} />
      <path d="M9 2.6v1.2M2.6 9h1.2M4.5 4.5l.9.9M13.5 4.5l-.9.9" />
      <path d="M8.6 19.6h9a3.5 3.5 0 0 0 .3-7 4.6 4.6 0 0 0-8.7 1.4 2.8 2.8 0 0 0-.6 5.6z" fill="#fff" />
    </>
  ),
  smile: (
    <>
      <circle cx="12" cy="12" r="8.5" fill={SKIN} />
      {eye(9.2, 10.6)}
      {eye(14.8, 10.6)}
      <path d="M9.2 13.8a3.4 3.4 0 0 0 5.6 0" />
      {cheek(7.4, 13.2)}
      {cheek(16.6, 13.2)}
    </>
  ),
  speech: (
    <>
      <path d="M5.5 5h13A2.5 2.5 0 0 1 21 7.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4 3v-3H5.5A2.5 2.5 0 0 1 3 14.5v-7A2.5 2.5 0 0 1 5.5 5z" fill={BLUE} />
      {eye(8.5, 11)}
      {eye(12, 11)}
      {eye(15.5, 11)}
    </>
  ),
  moon: (
    <>
      <path d="M19.5 14.6A7.6 7.6 0 0 1 9.4 4.5a7.6 7.6 0 1 0 10.1 10.1z" fill={YELLOW} />
      <path d="M16.5 4.2l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z" fill="#fff" />
    </>
  ),
  camera: (
    <>
      <path d="M5 7.5h2.6l1.3-2h6.2l1.3 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z" fill={BLUE} />
      <circle cx="12" cy="13.3" r="3.4" fill="#fff" />
    </>
  ),

  // ---- 操作・タブ ----
  close: <path d="M7 7l10 10M17 7 7 17" strokeWidth="2.6" />,
  check: <path d="M6 12.500l4 4 8-9" strokeWidth="3" />,
  pencil: (
    <>
      <path d="M5 19l1-4.200L15.800 5a2 2 0 0 1 2.800 0l.4.400a2 2 0 0 1 0 2.800L9.200 18z" fill={YELLOW} />
      <path d="M14 6.800l3.200 3.200" />
    </>
  ),
  user: (
    <>
      <path d="M4.500 19.500a7.500 6.500 0 0 1 15 0z" fill={BLUE} />
      <circle cx="12" cy="8.300" r="4.300" fill={SKIN} />
    </>
  ),
  calendar: (
    <>
      <rect x="3.800" y="5.200" width="16.400" height="15" rx="3.500" fill="#fff" />
      <path d="M3.800 10V8.700a3.500 3.500 0 0 1 3.500-3.500h9.400a3.500 3.500 0 0 1 3.500 3.500V10z" fill={RED} />
      <path d="M8.200 3.500v3M15.800 3.500v3" />
      <path d="M8.500 15l2.400 2.300 4.600-4.600" />
    </>
  ),
  trophy: (
    <>
      <path d="M7 6H4.200c0 3.600 1.300 5.600 3.900 6M17 6h2.800c0 3.600-1.300 5.600-3.900 6" />
      <path d="M7 4h10v5.500a5 5 0 0 1-10 0z" fill={YELLOW} />
      <path d="M12 14.500v3" />
      <path d="M8 20.200c0-1.800 1.400-2.900 4-2.900s4 1.100 4 2.900z" fill={YELLOW} />
    </>
  ),
  star: <path d="M12 3.800l2.500 5.100 5.600.8-4 4 .9 5.600-5-2.700-5 2.700.9-5.600-4-4 5.600-.8z" fill={YELLOW} />,
  footprints: (
    <>
      <ellipse cx="8.200" cy="13.800" rx="3" ry="4.600" fill={BLUE} transform="rotate(-10 8.200 13.800)" />
      <ellipse cx="16" cy="10.800" rx="3" ry="4.600" fill={BLUE} transform="rotate(10 16 10.800)" />
      <path d="M5.400 6.900v.1M7.800 5.900v.1M10 6.900v.1M14.400 3.300v.1M16.800 2.900v.1M19.200 4.100v.1" strokeWidth="2.600" />
    </>
  ),

  // ---- 飾り ----
  leaf: (
    <>
      <path d="M5 19c0-8 5-13.5 14-14 .3 8.5-5 14-14 14z" fill={LEAF} />
      <path d="M5 19c3-3.5 6-6.5 9.5-9" />
    </>
  ),
  crown: (
    <>
      <path d="M4 8.5 8 12l4-6 4 6 4-3.5-1.6 9.5H5.6z" fill={YELLOW} />
      <path d="M5.6 18h12.8" />
      <circle cx="12" cy="13.6" r="1" fill={RED} />
    </>
  ),

  // ---- 小物 ----
  sprout: (
    <>
      <path d="M12 20.5v-8" />
      <path d="M12 14C11.5 9.4 8.4 6.9 3.6 7.1c.2 4.8 3.5 7.3 8.4 6.9z" fill={LEAF} />
      <path d="M12 12.6c.6-4.8 3.9-7.6 8.6-7.4-.2 4.9-3.7 7.8-8.6 7.4z" fill={GREEN} />
      <path d="M7.5 20.5h9" />
    </>
  ),
  clover: (
    <>
      <path d="M12 12.5 14.5 21" />
      <circle cx="12" cy="7.8" r="3.3" fill={GREEN} />
      <circle cx="16.2" cy="12" r="3.3" fill={GREEN} />
      <circle cx="12" cy="16.2" r="3.3" fill={GREEN} />
      <circle cx="7.8" cy="12" r="3.3" fill={GREEN} />
      <circle cx="12" cy="12" r="1.3" fill={LEAF} stroke="none" />
    </>
  ),
  shoe: (
    <>
      <path d="M3.5 15.5V9.8c0-.7.6-1.2 1.3-1l2.2.5 1.6 2.2 2.4-.6 6.5 2.6c1.6.6 2.5 1.6 2.5 2.9v.1H3.5z" fill={BLUE} />
      <path d="M3.5 15.6h17V17a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17z" fill="#fff" />
      <path d="M11 12.4l1.2 1.6M13.5 13.3l1.1 1.5" />
    </>
  ),
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof ICONS

export function Icon({
  name,
  size = 24,
  className = '',
}: {
  name: IconName
  size?: number
  className?: string
}) {
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  )
}
