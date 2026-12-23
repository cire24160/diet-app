import { useRef, useState } from 'react'
import { Icon } from '../../components/Icon.tsx'
import { Modal } from '../../components/Modal.tsx'
import {
  CREATE_SHORTCUT_URL,
  RUN_SHORTCUT_URL,
  SHORTCUT_NAME,
  buildShortcutUrl,
  canUseShortcuts,
  isLocalOnlyHost,
  isShortcutConnected,
} from './healthShortcut.ts'
import './health-connect.css'

/** 読み取り専用の文字と、コピーのボタン */
function CopyField({ label, value }: { label: string; value: string }) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [result, setResult] = useState<'copied' | 'failed' | null>(null)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value)
      setResult('copied')
    } catch {
      // http:// で開いているとクリップボードを使えないので、文字を選んでコピーする
      const input = inputRef.current
      input?.focus()
      input?.setSelectionRange(0, value.length)
      setResult(input && document.execCommand('copy') ? 'copied' : 'failed')
    }
  }

  return (
    <div className="health-copy">
      <input ref={inputRef} type="text" readOnly value={value} aria-label={label} />
      <button type="button" className="history-toggle" onClick={() => void handleCopy()}>
        {result === 'copied' ? 'コピーしました' : 'コピー'}
      </button>
      {result === 'failed' && <small role="alert">コピーできませんでした。文字を長押ししてコピーしてください。</small>}
    </div>
  )
}

/** 歩数を記録する画面に置く入り口。つなぎ終わったiPhoneでは、すぐ取り込めるボタンになる */
export function HealthConnectEntry({ onOpenGuide }: { onOpenGuide: () => void }) {
  const ready = canUseShortcuts(navigator) && isShortcutConnected()
  return (
    <div className="health-entry">
      <span className="health-entry-icon" aria-hidden="true"><Icon name="footprints" size={28} /></span>
      <div>
        <b>ヘルスケアから取り込む</b>
        <small>{ready ? '今日の歩数に置きかわります' : 'iPhone用。はじめに準備をします'}</small>
      </div>
      {ready && <a className="history-toggle" href={RUN_SHORTCUT_URL}>取り込む</a>}
      <button type="button" className={ready ? 'health-entry-link' : 'history-toggle'} onClick={onOpenGuide}>
        {ready ? '準備のしかた' : '準備する'}
      </button>
    </div>
  )
}

/** ヘルスケアの歩数を取り込むための準備の案内 */
export function HealthConnectGuide({ onClose }: { onClose: () => void }) {
  const onPhone = canUseShortcuts(navigator)
  const localOnly = isLocalOnlyHost(window.location.hostname)
  const [connected] = useState(isShortcutConnected)

  return (
    <Modal title="ヘルスケア連携" icon="footprints" buddy="happy" onClose={onClose}>
      <div className="health-guide">
        <p>iPhoneの「ヘルスケア」にある今日の歩数を、「ショートカット」アプリからやせっちに送ります。準備は1回だけです。</p>

        {!onPhone && (
          <p className="health-note">
            {localOnly
              ? '準備はiPhoneでします。いま開いているのはこのPC専用のアドレスなので、iPhoneから開けるアドレスで開き直してください。'
              : '準備はiPhoneでします。iPhoneのSafariでこのアプリを開き、同じ画面を出してください。'}
          </p>
        )}

        {onPhone && connected && (
          <a className="primary-button" href={RUN_SHORTCUT_URL}>今日の歩数を取り込む</a>
        )}

        <ol className="health-steps">
          <li>
            <b>新しいショートカットをつくる</b>
            {onPhone && <a className="history-toggle" href={CREATE_SHORTCUT_URL}>ショートカットを開く</a>}
          </li>
          <li>
            <b>アクションを4つ、順番に足す</b>
            <ul>
              <li><strong>ヘルスケアサンプルを検索</strong>種類は「歩数」、開始日は「今日」</li>
              <li><strong>統計を計算</strong>「合計」を選ぶ</li>
              <li><strong>テキスト</strong>下の文字をはりつけ、すぐ後ろに「統計の結果」の変数を入れる</li>
              <li><strong>URLを開く</strong>上のテキストを開く</li>
            </ul>
            {!localOnly && (
              <CopyField label="テキストにはりつける文字" value={buildShortcutUrl(window.location)} />
            )}
          </li>
          <li>
            <b>名前を、下のとおりにする</b>
            <CopyField label="ショートカットの名前" value={SHORTCUT_NAME} />
          </li>
          <li>
            <b>ためす</b>
            <span>「〇〇歩をショートカットから取り込みました」と出たら完成です。次からは「記録する」の画面で取り込めます。</span>
            {onPhone && !connected && <a className="primary-button" href={RUN_SHORTCUT_URL}>ためしに取り込む</a>}
          </li>
        </ol>

        <ul className="health-cautions">
          <li>自動では送られません。取り込むたびにボタンを押します。</li>
          <li>今日の記録があるときは、足すのではなく、送った歩数に置きかわります。</li>
          <li>ログインした画面と同じブラウザで開くようにしてください。</li>
        </ul>
      </div>
    </Modal>
  )
}
