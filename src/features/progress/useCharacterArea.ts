import { useEffect } from 'react'
import type { RefObject } from 'react'

/** セリフや札の下に空けておくすき間（吹き出しのしっぽの分も含む） */
const GAP = 14

/**
 * ホームのセリフ・札・メニューの場所を測り、かぶらずに歩ける範囲をキャラクターへ伝える。
 * 受け取る側は public/character/ms.js（yasetchi:free-area）
 */
export function useCharacterArea(
  frameRef: RefObject<HTMLIFrameElement | null>,
  visible: boolean,
  /** 進化すると iframe が作り直されるので、そのたびに測り直す */
  stage: number,
) {
  useEffect(() => {
    const frame = frameRef.current
    const field = frame?.parentElement
    if (!visible || !frame || !field) return

    const covers = [...field.querySelectorAll<HTMLElement>('.home-hud-growth, .home-hud-today, .home-message')]
    const menu = document.querySelector<HTMLElement>('.app-sidebar')

    const send = () => {
      const fieldRect = field.getBoundingClientRect()
      const bottoms = covers
        .map((element) => element.getBoundingClientRect())
        .filter((rect) => rect.height > 0)
        .map((rect) => rect.bottom - fieldRect.top)
      const menuRect = menu?.getBoundingClientRect()
      frame.contentWindow?.postMessage({
        type: 'yasetchi:free-area',
        top: Math.max(0, ...bottoms) + GAP,
        left: menuRect && menuRect.width > 0 ? Math.max(0, menuRect.right - fieldRect.left) : 0,
      }, window.location.origin)
    }

    const observer = new ResizeObserver(send)
    for (const element of [field, ...covers]) observer.observe(element)
    frame.addEventListener('load', send)
    return () => {
      observer.disconnect()
      frame.removeEventListener('load', send)
    }
  }, [frameRef, visible, stage])
}
