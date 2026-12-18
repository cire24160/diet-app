import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { Buddy } from '../features/progress/Buddy.tsx'
import type { BuddyExpression } from '../features/progress/Buddy.tsx'
import { Icon } from './Icon.tsx'
import type { IconName } from './Icon.tsx'
import './modal.css'

/**
 * 全画面で共通のモーダル。木の枠のカードの上から、やせっちがのぞく。
 * 閉じ方は、×ボタン・外側を押す・Esc の3つ。
 */
export function Modal({
  title,
  icon,
  buddy = 'smile',
  error,
  className = '',
  decoration,
  onClose,
  children,
}: {
  title: string
  icon: IconName
  buddy?: BuddyExpression
  /** 保存に失敗したときなどの知らせ。後ろの画面は見えにくいので、モーダルの中に出す */
  error?: string
  className?: string
  /** 紙ふぶきなど、カードの後ろに出す飾り */
  decoration?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className={`modal ${className}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // 中の「写真を選ぶ」をやめたときにも cancel が届くので、モーダル自身のものだけを見る
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      {decoration}
      <div className="modal-stack">
        <Buddy expression={buddy} width={104} className="modal-buddy" />
        <div className="modal-frame">
          <section className="modal-card">
            <div className="modal-heading">
              <h2 id={titleId}><Icon name={icon} size={28} />{title}</h2>
              <button type="button" className="modal-close" aria-label="閉じる" onClick={onClose}>
                <Icon name="close" size={24} />
              </button>
            </div>
            {children}
            {error && <p className="modal-error" role="alert">{error}</p>}
          </section>
        </div>
      </div>
    </dialog>
  )
}
