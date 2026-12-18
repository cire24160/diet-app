import { Icon } from './components/Icon.tsx'
import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from 'firebase/auth'
import { auth, missingFirebaseEnvNames } from './firebase'
import { Buddy } from './features/progress/Buddy.tsx'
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
  const [resetSent, setResetSent] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setResetSent(false)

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
        setResetSent(true)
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
    setResetSent(false)
    setPassword('')
    setShowPassword(false)
  }

  const title = mode === 'register'
    ? 'アカウント作成'
    : mode === 'reset'
      ? 'パスワード再設定'
      : 'ログイン'

  const description = mode === 'register'
    ? 'やせっちと一緒に、歩みをはじめよう！'
    : mode === 'reset'
      ? '登録したメールアドレスに、再設定の案内を送ります。'
      : 'おかえりなさい！ 今日も一緒に歩こう。'

  return (
    <main className="login-page">
      <div className="scene-backdrop" aria-hidden="true" />
      <header className="login-sign">
        <span className="sign-leaves" aria-hidden="true" />
        <h1><Icon name="sprout" size={32} />やせっち</h1>
        <p>歩数と体重の記録</p>
      </header>
      <Buddy expression={mode === 'reset' ? 'curious' : 'happy'} width={128} />

      <section className="login-card" aria-labelledby="login-title">
        {mode !== 'reset' && (
          <div className="login-tabs" role="group" aria-label="ログインかアカウント作成">
            {(['login', 'register'] as const).map((value) => (
              <button
                key={value}
                type="button"
                className={mode === value ? 'is-active' : ''}
                aria-pressed={mode === value}
                disabled={busy}
                onClick={() => { if (mode !== value) changeMode(value) }}
              >
                {value === 'login' ? 'ログイン' : 'はじめての方'}
              </button>
            ))}
          </div>
        )}
        <h2 id="login-title">{title}</h2>
        <p className="login-description">{description}</p>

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
              <div className="login-password">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  required
                  minLength={6}
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'パスワードを隠す' : 'パスワードを表示する'}
                  onClick={() => setShowPassword((shown) => !shown)}
                >
                  {showPassword ? '隠す' : '表示'}
                </button>
              </div>
              {mode === 'register' && <small className="login-note">6文字以上で決めてください。</small>}
            </>
          )}

          {message && (
            <p className={resetSent ? 'login-message is-success' : 'login-message'} role={resetSent ? 'status' : 'alert'}>
              {message}
            </p>
          )}

          <button className="login-submit" type="submit" disabled={busy || !auth}>
            {busy ? '処理中…' : mode === 'register' ? 'アカウントを作成' : mode === 'reset' ? 'メールを送る' : title}
          </button>
        </form>

        {mode === 'login' && (
          <button type="button" className="login-link" onClick={() => changeMode('reset')}>
            パスワードを忘れた場合
          </button>
        )}
        {mode === 'reset' && (
          <button type="button" className="login-link" onClick={() => changeMode('login')}>
            ログインに戻る
          </button>
        )}
      </section>
    </main>
  )
}
