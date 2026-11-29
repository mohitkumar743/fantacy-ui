import { Link } from 'react-router'

export default function Brand({ href, className = '' }) {
  const classes = `brand${className ? ` ${className}` : ''}`
  const content = (
    <>
      <img className="brand-symbol" src="/fantacy-mark.svg" alt="" width={37} height={37} />
      <span className="brand-wordmark"><strong>FAN</strong>TACY</span>
    </>
  )

  return href
    ? <a className={classes} href={href} aria-label="FANTACY home">{content}</a>
    : <Link className={classes} to="/" aria-label="FANTACY home">{content}</Link>
}
