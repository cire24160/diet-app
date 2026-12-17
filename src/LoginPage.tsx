import { Icon } from './components/Icon.tsx'
import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from 'firebase/auth'
import { auth, missingFirebaseEnvNames } from './firebase'
import './LoginPage.css'

type Mode = 'login' | 'register' | 'reset'

function getAuthErrorMessage(error: unknown, mode: Mode): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : ''

  switch (code) {
    case 'auth/email-already-in-use':
      return 'このメールアドレスはすでに登録されています。ログインしてください。'
    case 'auth/invalid-email':
      return 'メールアドレスの形式を確認してください。'
    case 'auth/weak-password':
      return 'パスワードは6文字以上で入力してください。'
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'メールアドレスまたはパスワードが正しくありません。'
    case 'auth/too-many-requests':
      return '試行回数が多すぎます。しばらく待ってからお試しください。'
    case 'auth/operation-not-allowed':
      return 'Firebase Consoleでメール/パスワード認証を有効にしてください。'
    case 'auth/unauthorized-domain':
      return 'Firebase Consoleの認証済みドメインに、このアプリのドメインを追加してください。'
    case 'auth/network-request-failed':
      return 'Firebaseに接続できません。ネットワーク（VPN・広告ブロッカーなど）を確認してください。'
    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
      return 'FirebaseのAPIキーが正しくありません。.env.local の VITE_FIREBASE_API_KEY を確認してください。'
    case 'auth/user-disabled':
      return 'このアカウントは無効になっています。Firebase Consoleで確認してください。'
    default: {
      // 原因を調べられるように、想定外のエラーはコードも表示する
      const suffix = code ? `（${code}）` : ''
      return mode === 'reset'
        ? `再設定メールを送信できませんでした。メールアドレスを確認してください。${suffix}`
        : `処理に失敗しました。時間をおいてもう一度お試しください。${suffix}`
    }
  }
}

export function LoginPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')

    if (!auth) {
      setMessage('Firebaseの設定がありません。.env.local を確認してください。')
      return
    }

    setBusy(true)
    try {
      const normalizedEmail = email.trim()
      if (mode === 'register') {
        await createUserWithEmailAndPassword(auth, normalizedEmail, password)
      } else if (mode === 'login') {
        await signInWithEmailAndPassword(auth, normalizedEmail, password)
      } else {
        await sendPasswordResetEmail(auth, normalizedEmail)
        setMessage('パスワード再設定メールを送信しました。メールを確認してください。')
      }
    } catch (error) {
      console.error('Firebase認証に失敗しました。', error)
      setMessage(getAuthErrorMessage(error, mode))
      if (mode === 'login') setPassword('')
    } finally {
      setBusy(false)
    }
  }

  function changeMode(nextMode: Mode) {
    setMode(nextMode)
    setMessage('')
    setPassword('')
  }

  const title = mode === 'register'
    ? 'アカウント作成'
    : mode === 'reset'
      ? 'パスワード再設定'
      : 'ログイン'

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-brand" aria-label="やせっち">
          <span className="login-brand-mark" aria-hidden="true"><Icon name="sprout" size={28} /></span>
          <span className="login-brand-name">やせっち</span>
        </div>
        <p className="login-eyebrow">歩数と体重の記録</p>
        <h1 id="login-title">{title}</h1>
        <p className="login-description">毎日の歩みを、やせっちと一緒に。</p>

        {!auth && (
          <p className="login-message" role="status">
            Firebaseの設定がありません。プロジェクト直下の .env.local を確認し、開発サーバーを再起動してください。
            <br />
            読み込めなかった項目：{missingFirebaseEnvNames.join('、')}
          </p>
        )}

        <form className="login-form" onSubmit={handleSubmit}>
          <label htmlFor="login-email">メールアドレス</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />

          {mode !== 'reset' && (
            <>
              <label htmlFor="login-password">パスワード</label>
              <input
                id="login-password"
                type="password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                required
                minLength={6}
                maxLength={128}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </>
          )}

          {message && <p className="login-message" role="status">{message}</p>}

          <button className="login-submit" type="submit" disabled={busy || !auth}>
            {busy ? '処理中…' : title}
          </button>
        </form>

        <div className="login-links">
          {mode === 'login' ? (
            <>
              <button type="button" onClick={() => changeMode('register')}>アカウントを作成</button>
              <button type="button" onClick={() => changeMode('reset')}>パスワードを忘れた場合</button>
            </>
          ) : (
            <button type="button" onClick={() => changeMode('login')}>ログインに戻る</button>
          )}
        </div>
      </section>
    </main>
  )
}
