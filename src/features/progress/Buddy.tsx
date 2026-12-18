import { useContext } from 'react'
import type { CSSProperties } from 'react'
import { Icon } from '../../components/Icon.tsx'
import { BuddyStageContext, STAGE_SPROUTS } from './buddyStage.ts'
import './Buddy.css'

/**
 * カードのふちから顔を出してのぞき込む、動かないやせっち。
 * ホームのキャラクター（public/character）と同じパーツ画像・同じ配置を使う。
 * 画面ごとに表情を変える。
 */
export type BuddyExpression = 'happy' | 'smile' | 'curious' | 'sleepy'

const FACES: Record<BuddyExpression, { eyes: string; mouth: string }> = {
  happy: { eyes: 'eyes_happy', mouth: 'mouth_happy' }, // にこにこ
  smile: { eyes: 'eyes_open', mouth: 'mouth_happy' }, // にっこり
  curious: { eyes: 'eyes_open', mouth: 'mouth_normal' }, // じーっと見る
  sleepy: { eyes: 'eyes_closed', mouth: 'mouth_normal' }, // うとうと
}

const PARTS = '/character/assets/parts/'

/** キャラクター座標系（public/character/character.css と同じ） */
const CHARACTER_WIDTH = 290

export function Buddy({
  expression,
  width,
  holding,
  className = '',
}: {
  expression: BuddyExpression
  /** 表示する幅（px） */
  width: number
  /** 手に持つもの */
  holding?: 'clover'
  className?: string
}) {
  const style = { '--buddy-scale': width / CHARACTER_WIDTH, width } as CSSProperties
  const face = FACES[expression]
  const stage = useContext(BuddyStageContext)

  return (
    <div className={`buddy buddy-${expression} ${className}`} style={style} aria-hidden="true">
      <div className="buddy-rig">
        <div className="buddy-head">
          <img className="buddy-part buddy-ear-right" src={`${PARTS}ear_right.webp`} alt="" />
          <img className="buddy-part buddy-ear-left" src={`${PARTS}ear_left.webp`} alt="" />
          <img className="buddy-part buddy-face" src={`${PARTS}head_base.webp`} alt="" />
          <img className="buddy-part buddy-face" src={`${PARTS}${face.eyes}.webp`} alt="" />
          <img className="buddy-part buddy-face" src={`${PARTS}${face.mouth}.webp`} alt="" />
          <img
            className={stage === 1 ? 'buddy-part buddy-sprout' : 'buddy-part buddy-sprout has-flower'}
            src={STAGE_SPROUTS[stage] ?? STAGE_SPROUTS[1]}
            alt=""
          />
        </div>
      </div>
      {/* カードのふちをつかむ手（顔とおなじ座標で、左右のほっぺの下に置く。切り取らない） */}
      <div className="buddy-front">
        <span className="buddy-paw buddy-paw-right" />
        <span className="buddy-paw buddy-paw-left" />
        {holding === 'clover' && (
          <span className="buddy-holding">
            <Icon name="clover" size={66} />
          </span>
        )}
      </div>
      {expression === 'sleepy' && <span className="buddy-zzz">z<small>z</small></span>}
    </div>
  )
}
