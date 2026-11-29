import { Link } from 'react-router'
import Brand from './Brand'

export default function SiteFooter({ compact = false }) {
  return (
    <footer className={`site-footer${compact ? ' site-footer-compact' : ''}`}>
      {!compact && (
        <div className="footer-main">
          <div className="footer-about">
            <Brand className="footer-brand" />
            <p>Post a task, find the right helper, and get things done together.</p>
          </div>
          <nav className="footer-column" aria-label="Explore Fantacy">
            <h2>Explore</h2>
            <a href="#talent">Create a task</a>
            <a href="#recent-tasks">Browse tasks</a>
            <a href="#features">How it works</a>
            <a href="#why-fantacy">Why Fantacy</a>
          </nav>
          <nav className="footer-column" aria-label="Your account">
            <h2>Get started</h2>
            <Link to="/login?mode=register">Create an account</Link>
            <Link to="/login?role=helper">Become a Helper</Link>
            <Link to="/login">Sign in</Link>
          </nav>
        </div>
      )}
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} FANTACY</span>
        {compact ? (
          <nav aria-label="Footer links">
            <Link to="/">Home</Link>
            <Link to="/login?role=helper">Become a Helper</Link>
          </nav>
        ) : <a href="#top">Back to top ↑</a>}
      </div>
    </footer>
  )
}
