import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { auth } from './firebase.ts'
import { LoginPage } from './LoginPage.tsx'
import { StepHistory } from './features/progress/StepHistory.tsx'
import type { AppPage } from './features/progress/types.ts'
import './App.css'

const NAV_ITEMS: { page: AppPage; label: string; icon: string }[] = [
  { page: 'home', label: 'ホーム', icon: '⌂' },
  { page: 'missions', label: 'ミッション', icon: '☑' },
  { page: 'records', label: '記録', icon: '▤' },
  { page: 'character', label: 'キャラクター', icon: '✦' },
  { page: 'settings', label: '設定', icon: '⚙' },
]

function getCurrentPage(): AppPage {
  const route = window.location.hash.slice(1).split('?')[0]
  const pageByRoute: Record<string, AppPage> = {
    '/home': 'home',
    '/missions': 'missions',
    '/records': 'records',
    '/character': 'character',
    '/settings': 'settings',
  }
  return pageByRoute[route] ?? 'home'
}

function Navigation({ currentPage, mobile = false }: { currentPage: AppPage; mobile?: boolean }) {
  return (
    <nav
      className={mobile ? 'app-navigation mobile-navigation' : 'app-navigation'}
      aria-label="メインナビゲーション"
    >
      {NAV_ITEMS.map((item) => (
        <a
          className="navigation-link"
          href={`#/${item.page}`}
          aria-current={currentPage === item.page ? 'page' : undefined}
          key={item.page}
        >
          <span className="navigation-icon" aria-hidden="true">{item.icon}</span>
          <span>{item.label}</span>
        </a>
      ))}
    </nav>
  )
}

function App() {
  const [currentPage, setCurrentPage] = useState(getCurrentPage)
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(() => !auth)
  const [logoutError, setLogoutError] = useState('')

  useEffect(() => {
    const updatePage = () => setCurrentPage(getCurrentPage())
    if (!window.location.hash) window.history.replaceState(null, '', '#/home')
    window.addEventListener('hashchange', updatePage)
    return () => window.removeEventListener('hashchange', updatePage)
  }, [])

  useEffect(() => {
    if (!auth) return
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser)
      setAuthReady(true)
    })
  }, [])

  async function handleLogout() {
    if (!auth) return
    try {
      await signOut(auth)
      setLogoutError('')
    } catch {
      setLogoutError('ログアウトできませんでした。時間をおいて再度お試しください。')
    }
  }

  if (!authReady) return <main className="auth-loading">ログイン状態を確認中…</main>
  if (!auth || !user) return <LoginPage />

  const currentLabel = NAV_ITEMS.find((item) => item.page === currentPage)?.label ?? 'ホーム'
  const userEmail = user.email ?? 'ログイン中'

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <a className="app-brand" href="#/home">
          <span className="brand-mark" aria-hidden="true">歩</span>
          <span>
            <strong>歩みの記録</strong>
            <small>WELLNESS JOURNAL</small>
          </span>
        </a>
        <Navigation currentPage={currentPage} />
        <div className="app-account">
          <span className="app-account-email" title={userEmail}>{userEmail}</span>
          <button className="app-logout-button" type="button" onClick={() => void handleLogout()}>
            ログアウト
          </button>
          {logoutError && <p className="app-logout-error" role="status">{logoutError}</p>}
        </div>
        <p className="sidebar-note">毎日の一歩を、楽しく続けよう。</p>
      </aside>

      <div className="app-main">
        <header className="mobile-header">
          <a className="app-brand" href="#/home">
            <span className="brand-mark" aria-hidden="true">歩</span>
            <strong>{currentLabel}</strong>
          </a>
          <span className="mobile-account-email" title={userEmail}>{userEmail}</span>
          <button className="app-logout-button" type="button" onClick={() => void handleLogout()}>
            ログアウト
          </button>
        </header>
        <StepHistory key={user.uid} page={currentPage} userId={user.uid} />
      </div>

      <Navigation currentPage={currentPage} mobile />
    </div>
  )
}

export default App
