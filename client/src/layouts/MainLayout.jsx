import { NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { LayoutDashboard, ReceiptText, WalletCards, ChartNoAxesCombined, Target, LogOut, Search } from 'lucide-react'
import useAuth from '../hooks/useAuth.js'

const navigation = [
  { to: '/dashboard', label: 'Overview', mobileLabel: 'Home', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', mobileLabel: 'Trans.', icon: ReceiptText },
  { to: '/budgets', label: 'Budgets', mobileLabel: 'Budget', icon: WalletCards },
  { to: '/goals', label: 'Goals', mobileLabel: 'Goals', icon: Target },
  { to: '/reports', label: 'Reports', mobileLabel: 'Reports', icon: ChartNoAxesCombined },
]

export default function MainLayout() {
  const { user, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const search = searchParams.get('search') || ''
  const searchingBudgets = location.pathname === '/budgets'

  async function handleSignOut() {
    await signOut()
    navigate('/login', { replace: true })
  }

  function handleSearch(event) {
    event.preventDefault()
    const destination = searchingBudgets ? '/budgets' : '/transactions'
    navigate(`${destination}?search=${encodeURIComponent(search.trim())}`)
  }

  function updateSearch(value) {
    const nextParams = new URLSearchParams(searchParams)
    if (value) nextParams.set('search', value)
    else nextParams.delete('search')
    setSearchParams(nextParams, { replace: true })
  }

  const initials = (user?.fullName || 'User').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">M</span><span>MyFinance</span></div>
        <nav className="primary-nav" aria-label="Primary navigation">
          {navigation.map(({ to, label, mobileLabel, icon: Icon }) => (
            <NavLink key={to} to={to} aria-label={label} title={label} data-mobile-label={mobileLabel} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Icon size={19} strokeWidth={1.8} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="profile"><div className="avatar">{initials}</div><div className="profile-info"><strong>{user?.fullName}</strong><span>{user?.email}</span></div></div>
          <button type="button" className="sidebar-logout" onClick={handleSignOut}><LogOut size={18} /><span>Log out</span></button>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <form className="search-box" onSubmit={handleSearch}><Search size={17} /><input aria-label={searchingBudgets ? 'Search budgets' : 'Search transactions'} placeholder={searchingBudgets ? 'Search budgets' : 'Search transactions'} value={search} onChange={(event) => updateSearch(event.target.value)} /><button className="search-submit" aria-label={searchingBudgets ? 'Search budgets' : 'Search transactions'}><span className="sr-only">Search</span>↵</button></form>
        </header>
        <div className="page-content"><Outlet /></div>
      </main>
    </div>
  )
}
