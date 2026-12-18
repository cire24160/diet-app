import { useCallback, useEffect, useState } from 'react'
import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { auth } from './firebase.ts'
import { LoginPage } from './LoginPage.tsx'
import { StepHistory } from './features/progress/StepHistory.tsx'
import type { AppPage } from './features/progress/types.ts'
import { DEFAULT_PROFILE_ICON } from './features/progress/profileIcon.ts'
import { PROFILE_ICON_IMAGES } from './features/progress/profileIconImages.ts'
import { Icon } from './components/Icon.tsx'
import type { IconName } from './components/Icon.tsx'
import type { ProfileIconId } from './features/progress/profileIcon.ts'
import './App.css'
// 木の板のメニュー・看板（ほかの見た目より後に読み込んで上書きする）
import './wood.css'
// 全画面で共通の色・ボタン・カード・タブ。必ず最後に読み込む
import './theme.css'

const NAV_ITEMS: { page: AppPage; label: string; icon: IconName }[] = [
  { page: 'home', label: 'ホーム', icon: 'home' },
  { page: 'missions', label: 'ミッション', icon: 'flag' },
  { page: 'records', label: '記録', icon: 'chart' },
  { page: 'settings', label: '設定', icon: 'gear' },
]

function getCurrentPage(): AppPage {
  const route = window.location.hash.slice(1).split('?')[0]
  const pageByRoute: Record<string, AppPage> = {
    '/home': 'home',
    '/missions': 'missions',
    '/records': 'records',
    // キャラクター画面はホームに統合した（古いリンク用）
    '/character': 'home',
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
          <span className="navigation-icon" aria-hidden="true"><Icon name={item.icon} size={24} /></span>
          <span>{item.label}</span>
        </a>
      ))}
    </nav>
  )
}

type Profile = { icon: ProfileIconId; photo: string | null }

/** メニューに出す自分のアイコン。写真があれば写真、なければ選んだアイコン */
function ProfileMark({ profile }: { profile: Profile }) {
  if (profile.photo) {
    return <img className="brand-mark brand-photo" src={profile.photo} alt="" aria-hidden="true" />
  }
  return <img className="brand-mark brand-photo brand-character" src={PROFILE_ICON_IMAGES[profile.icon]} alt="" aria-hidden="true" />
}

function App() {
  const [currentPage, setCurrentPage] = useState(getCurrentPage)
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(() => !auth)
  const [logoutError, setLogoutError] = useState('')
  const [profile, setProfile] = useState<Profile>({ icon: DEFAULT_PROFILE_ICON, photo: null })
  const handleProfileChange = useCallback((next: Profile) => setProfile(next), [])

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
    // ホームは草原を画面いっぱいに出し、メニューをその上に浮かせる
    <div className={currentPage === 'home' ? 'app-shell is-home' : 'app-shell'}>
      <aside className="app-sidebar">
        <a className="app-brand" href="#/home">
          <ProfileMark profile={profile} />
          <span>
            <strong>やせっち</strong>
            <small>歩数と体重の記録</small>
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
            <ProfileMark profile={profile} />
            <strong>{currentLabel}</strong>
          </a>
          <span className="mobile-account-email" title={userEmail}>{userEmail}</span>
          <button className="app-logout-button" type="button" onClick={() => void handleLogout()}>
            ログアウト
          </button>
        </header>
        <StepHistory
          key={user.uid}
          page={currentPage}
          userId={user.uid}
          onProfileChange={handleProfileChange}
        />
      </div>

      <Navigation currentPage={currentPage} mobile />
    </div>
  )
}

export default App
