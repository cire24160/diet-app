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
const BROWN = '#D9A066'
const DARK_BROWN = '#B9784A'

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

  // ---- 選べるアイコン（profileIcon.ts の id と同じ名前） ----
  sprout: (
    <>
      <path d="M12 20.5v-8" />
      <path d="M12 14C11.5 9.4 8.4 6.9 3.6 7.1c.2 4.8 3.5 7.3 8.4 6.9z" fill={LEAF} />
      <path d="M12 12.6c.6-4.8 3.9-7.6 8.6-7.4-.2 4.9-3.7 7.8-8.6 7.4z" fill={GREEN} />
      <path d="M7.5 20.5h9" />
    </>
  ),
  blossom: (
    <>
      <circle cx="12" cy="7.6" r="3" fill={PINK} />
      <circle cx="16.2" cy="10.7" r="3" fill={PINK} />
      <circle cx="14.6" cy="15.6" r="3" fill={PINK} />
      <circle cx="9.4" cy="15.6" r="3" fill={PINK} />
      <circle cx="7.8" cy="10.7" r="3" fill={PINK} />
      <circle cx="12" cy="12" r="2.3" fill={YELLOW} />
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
  sunflower: (
    <>
      <circle cx="12" cy="12" r="8.4" fill={YELLOW} strokeDasharray="3.3 1.1" />
      <circle cx="12" cy="12" r="4.2" fill={DARK_BROWN} />
      <circle cx="10.8" cy="11" r=".6" fill={SKIN} stroke="none" />
      <circle cx="13.2" cy="12.6" r=".6" fill={SKIN} stroke="none" />
    </>
  ),
  dog: (
    <>
      <circle cx="12" cy="13" r="7" fill="#F6DDBA" />
      <path d="M6.4 7C3.9 7 3 11 4.2 13.7c.9.4 1.9.1 2.5-.7z" fill={BROWN} />
      <path d="M17.6 7C20.1 7 21 11 19.8 13.7c-.9.4-1.9.1-2.5-.7z" fill={BROWN} />
      {eye(9.5, 12.4)}
      {eye(14.5, 12.4)}
      <ellipse cx="12" cy="15" rx="1.3" ry=".9" fill="currentColor" stroke="none" />
      <path d="M10.6 16.8c.8.6 2 .6 2.8 0" />
    </>
  ),
  cat: (
    <>
      <path d="M5 4.4 6.3 11l4-2.6zM19 4.4 17.7 11l-4-2.6z" fill="#FFD9A8" />
      <circle cx="12" cy="13.2" r="7.2" fill="#FFD9A8" />
      {eye(9.4, 12.6)}
      {eye(14.6, 12.6)}
      <path d="M11.2 14.8h1.6l-.8 1z" fill={RED} />
      <path d="M4.5 14.6l3 .3M4.8 17l2.9-.7M19.5 14.6l-3 .3M19.2 17l-2.9-.7" />
    </>
  ),
  rabbit: (
    <>
      <ellipse cx="9" cy="6.6" rx="2" ry="4.6" fill="#fff" />
      <ellipse cx="15" cy="6.6" rx="2" ry="4.6" fill="#fff" />
      <path d="M9 4.4v4M15 4.4v4" stroke={PINK} />
      <circle cx="12" cy="14.6" r="6.2" fill="#fff" />
      {eye(9.6, 14)}
      {eye(14.4, 14)}
      <path d="M11.2 15.8h1.6l-.8 1z" fill={RED} />
      {cheek(8.3, 16.2)}
      {cheek(15.7, 16.2)}
    </>
  ),
  bear: (
    <>
      <circle cx="6.6" cy="6.9" r="2.6" fill={BROWN} />
      <circle cx="17.4" cy="6.9" r="2.6" fill={BROWN} />
      <circle cx="12" cy="13" r="7.4" fill={BROWN} />
      <ellipse cx="12" cy="15.6" rx="3.2" ry="2.4" fill="#F6DDBA" />
      {eye(9.2, 11.8)}
      {eye(14.8, 11.8)}
      <ellipse cx="12" cy="14.8" rx="1.1" ry=".8" fill="currentColor" stroke="none" />
    </>
  ),
  chick: (
    <>
      <path d="M11 5.6c.1-1.6 1.6-2.4 2.8-1.8" />
      <circle cx="12" cy="13" r="7.4" fill="#FFE27F" />
      {eye(9.5, 11.8)}
      {eye(14.5, 11.8)}
      <path d="M10.7 13.6h2.6L12 15.4z" fill="#F7A35C" />
      {cheek(7.6, 14.4)}
      {cheek(16.4, 14.4)}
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
