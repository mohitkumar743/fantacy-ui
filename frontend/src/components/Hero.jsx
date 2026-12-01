import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { fallbackAvatars } from '../data/marketplace'

export default function Hero() {
  const [avatars, setAvatars] = useState(fallbackAvatars)

  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 8000)

    async function loadAvatars() {
      try {
        const response = await fetch('https://randomuser.me/api/1.4/?results=3&inc=picture', {
          signal: controller.signal,
          cache: 'no-store',
        })
        if (!response.ok) throw new Error('Avatar request failed')
        const data = await response.json()
        const photos = data.results?.map((person) => person.picture?.large)
        if (photos?.length !== 3 || photos.some((src) => typeof src !== 'string' || !src.startsWith('https://randomuser.me/api/portraits/'))) {
          throw new Error('Invalid avatar response')
        }
        if (!controller.signal.aborted) {
          setAvatars(photos.map((src, index) => ({ src, alt: fallbackAvatars[index].alt })))
        }
      } catch {
        // Keep the bundled portraits when offline or when the API is unavailable.
      } finally {
        window.clearTimeout(timeout)
      }
    }

    loadAvatars()
    return () => {
      controller.abort()
      window.clearTimeout(timeout)
    }
  }, [])

  return (
    <section id="home" className="hero">
      <div className="avatar-row" aria-label="Community members">
        {avatars.map((avatar, index) => (
          <img
            key={avatar.alt}
            className="avatar"
            src={avatar.src}
            alt={avatar.alt}
            width={59}
            height={59}
            onError={() => setAvatars((current) => current.map((item, i) => i === index ? fallbackAvatars[i] : item))}
          />
        ))}
      </div>

      <h1>Need help <span className="blue-badge">✦</span> for<br />everyday tasks <span className="purple-badge">&amp;</span> more</h1>
      <p>Connect with helpful people and get things done faster</p>
      <Link className="join-button" to="/login?mode=register">Join Now <span aria-hidden="true">↗</span></Link>
      <div className="hero-orbit" aria-hidden="true" />
    </section>
  )
}
