import { Link } from 'react-router'

export default function Brand({ href, className = '' }) {
  const classes = `brand${className ? ` ${className}` : ''}`
  const content = (
    <>
      <img className="brand-symbol" src="/fantasy-mark.svg" alt="" width={37} height={37} />
      <span className="brand-wordmark"><strong>FAN</strong>TASY</span>
    </>
  )

  return href
    ? <a className={classes} href={href} aria-label="FANTASY home">{content}</a>
    : <Link className={classes} to="/" aria-label="FANTASY home">{content}</Link>
}
