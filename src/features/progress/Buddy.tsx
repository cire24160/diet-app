import type { CSSProperties } from 'react'
import { Icon } from '../../components/Icon.tsx'
import './Buddy.css'

/**
 * 画面のあちこちに出す、動かないやせっち。
 * ホームのキャラクター（public/character）と同じパーツ画像・同じ配置を使う。
 *   peek : 頭だけ出してのぞき込む（カードの上のふちに置く）
 *   sit  : すわってにっこり（クローバーを持つ）
 *   sleep: すわったまま、うとうと
 */
export type BuddyPose = 'peek' | 'sit' | 'sleep'

const PARTS = '/character/assets/parts/'

/** キャラクター座標系（public/character/character.css と同じ） */
const CHARACTER_WIDTH = 290

export function Buddy({
  pose,
  width,
  className = '',
}: {
  pose: BuddyPose
  /** 表示する幅（px） */
  width: number
  className?: string
}) {
  const style = { '--buddy-scale': width / CHARACTER_WIDTH, width } as CSSProperties
  const eyes = pose === 'sleep' ? 'eyes_closed' : 'eyes_happy'
  const mouth = pose === 'sleep' ? 'mouth_normal' : 'mouth_happy'

  return (
    <div className={`buddy buddy-${pose} ${className}`} style={style} aria-hidden="true">
      <div className="buddy-rig">
        {pose !== 'peek' && (
          <>
            <img className="buddy-part buddy-foot-right" src={`${PARTS}foot_right.png`} alt="" />
            <img className="buddy-part buddy-foot-left" src={`${PARTS}foot_left.png`} alt="" />
            <img className="buddy-part buddy-arm-right" src={`${PARTS}arm_right.png`} alt="" />
            <img className="buddy-part buddy-arm-left" src={`${PARTS}arm_left.png`} alt="" />
            <img className="buddy-part buddy-body" src={`${PARTS}body_fixed.png`} alt="" />
          </>
        )}
        <div className="buddy-head">
          <img className="buddy-part buddy-ear-right" src={`${PARTS}ear_right.png`} alt="" />
          <img className="buddy-part buddy-ear-left" src={`${PARTS}ear_left.png`} alt="" />
          <img className="buddy-part buddy-face" src={`${PARTS}head_base.png`} alt="" />
          <img className="buddy-part buddy-face" src={`${PARTS}${eyes}.png`} alt="" />
          <img className="buddy-part buddy-face" src={`${PARTS}${mouth}.png`} alt="" />
          <img className="buddy-part buddy-sprout" src={`${PARTS}sprout.png`} alt="" />
        </div>
      </div>
      {pose === 'peek' && (
        <>
          <span className="buddy-paw buddy-paw-left" />
          <span className="buddy-paw buddy-paw-right" />
        </>
      )}
      {pose === 'sleep' && <span className="buddy-zzz">z<small>z</small></span>}
      {pose === 'sit' && <span className="buddy-clover"><Icon name="clover" size={Math.round(width * 0.3)} /></span>}
    </div>
  )
}
