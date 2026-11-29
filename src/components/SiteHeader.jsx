import { Link } from 'react-router'
import Brand from './Brand'

export default function SiteHeader() {
  return (
    <header className="site-header" id="top">
      <Brand href="#top" />

      <nav className="nav-pill" aria-label="Main navigation">
        <a href="#home">Home</a>
        <a href="#talent">Create task</a>
        <a href="#recent-tasks">Browse tasks</a>
        <a href="#features">How it works</a>
        <a href="#why-fantacy">Why Fantacy</a>
      </nav>

      <div className="header-actions">
        <Link className="seller-button" to="/login?role=helper">
          <span className="seller-desktop-label">Become a Helper</span>
          <span className="seller-mobile-label">Be a Helper</span>
        </Link>
        <Link className="sign-in-button" to="/login">Sign in</Link>
      </div>
    </header>
  )
}
