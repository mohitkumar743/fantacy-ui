import { Link, useLocation } from 'react-router'
import Brand from './Brand'
import { useAuth } from './AuthProvider'

export default function SiteHeader() {
  const { user, signOut } = useAuth()
  const isHome = useLocation().pathname === '/'
  const sectionHref = (section) => isHome ? `#${section}` : `/#${section}`

  return (
    <header className="site-header" id="top">
      <Brand href={isHome ? '#top' : '/'} />

      <nav className="nav-pill" aria-label="Main navigation">
        <a href={sectionHref('home')}>Home</a>
        <a href={sectionHref('talent')}>Create task</a>
        <a href={sectionHref('recent-tasks')}>Browse tasks</a>
        <a href={sectionHref('features')}>How it works</a>
        <a href={sectionHref('why-fantasy')}>Why Fantasy</a>
        {user && <Link to="/my-tasks" aria-current={isHome ? undefined : 'page'}>My tasks</Link>}
      </nav>

      <div className="header-actions">
        {!user && <Link className="seller-button" to="/login?role=helper">
          <span className="seller-desktop-label">Become a Helper</span>
          <span className="seller-mobile-label">Be a Helper</span>
        </Link>}
        {user ? <>
          <Link className="my-tasks-link" to="/my-tasks">My tasks</Link>
          <span className="account-label">{user.user_metadata?.full_name || user.email}</span>
          <button className="sign-in-button" type="button" onClick={() => signOut().catch(() => {})}>Sign out</button>
        </> : <Link className="sign-in-button" to="/login">Sign in</Link>}
      </div>
    </header>
  )
}
