import { useEffect, useState } from 'react'
import { StepHistory } from './features/progress/StepHistory.tsx'
import type { AppPage } from './features/progress/types.ts'
import './App.css'

const NAV_ITEMS: { page: AppPage; label: string; icon: string }[] = [
  { page: 'home', label: 'ホーム', icon: '⌂' },
  { page: 'records', label: '記録', icon: '▤' },
  { page: 'character', label: 'キャラクター', icon: '✦' },
  { page: 'settings', label: '設定', icon: '⚙' },
]

function getCurrentPage(): AppPage {
  const route = window.location.hash.slice(1).split('?')[0]
  const pageByRoute: Record<string, AppPage> = {
    '/home': 'home',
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

  useEffect(() => {
    const updatePage = () => setCurrentPage(getCurrentPage())

    if (!window.location.hash) {
      window.history.replaceState(null, '', '#/home')
    }

    window.addEventListener('hashchange', updatePage)
    return () => window.removeEventListener('hashchange', updatePage)
  }, [])

  const currentLabel = NAV_ITEMS.find((item) => item.page === currentPage)?.label ?? 'ホーム'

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
        <p className="sidebar-note">毎日の一歩を、楽しく続けよう。</p>
      </aside>

      <div className="app-main">
        <header className="mobile-header">
          <a className="app-brand" href="#/home">
            <span className="brand-mark" aria-hidden="true">歩</span>
            <strong>{currentLabel}</strong>
          </a>
        </header>
        <StepHistory page={currentPage} />
      </div>

      <Navigation currentPage={currentPage} mobile />
    </div>
  )
}

export default App
