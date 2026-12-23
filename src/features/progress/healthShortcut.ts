/** iPhoneの「ショートカット」から今日の歩数を受け取るための決まりごと（docs/steps-shortcut-guide.md） */

/** アプリの「取り込む」ボタンは、この名前のショートカットを動かす。変えると作り直しが必要になる */
export const SHORTCUT_NAME = 'やせっちに歩数を送る'

/** 歩数を渡すときの URL の項目名 */
export const SHORTCUT_STEPS_PARAM = 'shortcutSteps'

const MAX_STEPS = 1_000_000
const CONNECTED_KEY = 'yasecchi:shortcut-connected'

export const CREATE_SHORTCUT_URL = 'shortcuts://create-shortcut'
export const RUN_SHORTCUT_URL = `shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}`

/** 受け取った文字を歩数にする。「8,234」「8234.5」「8234歩」も受け付け、読めなければ null */
export function parseShortcutSteps(raw: string): number | null {
  const text = raw.normalize('NFKC').replace(/[,\s歩]/g, '')
  if (!/^\d+(\.\d+)?$/.test(text)) return null
  const steps = Math.round(Number(text))
  return steps <= MAX_STEPS ? steps : null
}

/** ショートカットに貼り付ける URL。この後ろに歩数をつなげる */
export function buildShortcutUrl({ origin, pathname }: { origin: string; pathname: string }): string {
  return `${origin}${pathname}?${SHORTCUT_STEPS_PARAM}=`
}

/** このPCの中でしか開けないアドレスか（iPhoneからは開けない） */
export function isLocalOnlyHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname.endsWith('.localhost') ||
    hostname === '[::1]' || hostname.startsWith('127.')
}

/** ショートカットアプリが使える端末か。iPad は Mac と名乗るので、タッチできるかで見分ける */
export function canUseShortcuts({ userAgent, maxTouchPoints }: { userAgent: string; maxTouchPoints: number }): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1)
}

/** この端末で一度でも取り込めたか。取り込めていれば、次からすぐ押せるボタンを出す */
export function isShortcutConnected(): boolean {
  try {
    return window.localStorage.getItem(CONNECTED_KEY) === '1'
  } catch {
    return false
  }
}

export function rememberShortcutConnected(): void {
  try {
    window.localStorage.setItem(CONNECTED_KEY, '1')
  } catch {
    // 保存できなくても、取り込みそのものには影響しない
  }
}
