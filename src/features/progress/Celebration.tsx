import type { CSSProperties } from 'react'
import { Modal } from '../../components/Modal.tsx'
import type { CelebrationKind } from './missions.ts'
import { Stamp } from './Stamp.tsx'

const COLORS = ['#f7c654', '#8ac3ef', '#f6a3b0', '#9fd485', '#fff', '#c9b8f0']

/** 目標を達成したときと、今日のミッションがそろったときのお祝い */
export function Celebration({
  kind,
  steps,
  evolutionNote,
  onClose,
}: {
  kind: CelebrationKind
  steps: number
  /** 次の進化までの進み具合。出すことがないときは null */
  evolutionNote: string | null
  onClose: () => void
}) {
  return (
    <Modal
      title={kind === 'all' ? 'ミッションコンプリート！' : '目標達成！'}
      icon={kind === 'all' ? 'trophy' : 'star'}
      buddy="happy"
      className="celebration"
      decoration={(
        <div className="confetti" aria-hidden="true">
          {Array.from({ length: 28 }, (_, index) => (
            <i
              key={index}
              style={{
                left: `${(index * 37) % 100}%`,
                background: COLORS[index % COLORS.length],
                animationDelay: `${(index % 9) * 0.16}s`,
              } as CSSProperties}
            />
          ))}
        </div>
      )}
      onClose={onClose}
    >
      <div className="celebration-body">
        <div className="celebration-stamp"><Stamp size={122} label="達成" /></div>
        <p>
          {kind === 'all'
            ? '今日のミッションを、ぜんぶ達成したよ！'
            : `今日は${steps.toLocaleString('ja-JP')}歩、あるいたよ！`}
        </p>
        {evolutionNote && <p className="celebration-note">{evolutionNote}</p>}
        <button type="button" className="primary-button" onClick={onClose}>やったね！</button>
      </div>
    </Modal>
  )
}
