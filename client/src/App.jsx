import { useMemo } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import { HeartPulse } from 'lucide-react'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import SearchPage from './pages/SearchPage'
import DashboardPage from './pages/DashboardPage'

function Navbar() {
  const links = useMemo(
    () => [
      { to: '/', label: 'Home' },
      { to: '/search', label: 'Search' },
      { to: '/dashboard', label: 'Pharmacy Dashboard' },
      { to: '/login', label: 'Login' },
      { to: '/register', label: 'Register' }
    ],
    []
  )

  return (
    <header className="nav-shell">
      <nav className="nav container">
        <div className="brand">
          <HeartPulse size={22} />
          <span>MedTrack</span>
        </div>
        <div className="nav-links">
          {links.map((link) => (
            <NavLink
              key={link.to}
              className={({ isActive }) => `link ${isActive ? 'active' : ''}`}
              to={link.to}
            >
              {link.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </header>
  )
}

export default function App() {
  return (
    <div className="app-bg">
      <Navbar />
      <main className="container page-enter">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
        </Routes>
      </main>
    </div>
  )
}
