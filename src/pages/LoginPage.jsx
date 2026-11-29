import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import Brand from '../components/Brand'
import SiteFooter from '../components/SiteFooter'
import { fallbackAvatars } from '../data/marketplace'
import { readTaskDraft } from '../lib/taskDraft'

export default function LoginPage() {
  const location = useLocation()
  const params = new URLSearchParams(location.search)
  const isHelper = params.get('role') === 'helper'
  const [mode, setMode] = useState(() => params.get('mode') === 'register' || (isHelper && params.get('intent') !== 'offer') ? 'register' : 'login')
  const [helperType, setHelperType] = useState('individual')
  const [showPassword, setShowPassword] = useState(false)
  const [notice, setNotice] = useState('')
  const draft = location.state?.fromTask ? readTaskDraft() : null
  const offerTask = location.state?.offerTask

  useEffect(() => {
    document.title = `${isHelper ? 'Become a Helper' : 'Sign in'} | FANTACY`
  }, [isHelper])

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setNotice('')
    setShowPassword(false)
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    setNotice(mode === 'reset'
      ? 'Password reset will be available when accounts are connected.'
      : mode === 'register'
        ? (isHelper ? 'Helper account creation and verification will be available when accounts are connected.' : 'Account creation will be available when accounts are connected.')
        : 'Account sign-in will be available when accounts are connected.')
  }

  return (
    <div className="login-page">
      <header className="login-header">
        <Brand />
        <Link className="login-home-link" to="/">Back to home <span aria-hidden="true">↗</span></Link>
      </header>

      <main className="login-layout">
        <section className="login-intro" aria-label="About Fantacy">
          <div className="login-avatars" aria-hidden="true">
            {fallbackAvatars.map((avatar) => <img key={avatar.src} src={avatar.src} alt="" />)}
          </div>
          <h1>{isHelper ? <>Find tasks that fit <em>your skills.</em></> : <>Find help for <em>everyday tasks.</em></>}</h1>
          <p className="login-intro-copy">{isHelper ? 'Browse tasks, send offers, and help people get things done.' : 'Post what you need, compare offers, and choose who helps.'}</p>
        </section>

        <section className="login-card" aria-labelledby="login-title">
          {draft && <div className="login-draft"><span className="login-draft-icon" aria-hidden="true">✓</span><div><strong>Your task draft is saved</strong><p>Sign in to continue with your task.</p></div></div>}
          {offerTask && <div className="login-draft"><span className="login-draft-icon" aria-hidden="true">✓</span><div><strong>Sign in to send an offer</strong><p>{offerTask}</p></div></div>}
          <div className="login-card-heading">
            <h2 id="login-title">{mode === 'login' ? (isHelper ? 'Sign in as a Helper' : 'Sign in to Fantacy') : mode === 'register' ? (isHelper ? 'Become a Helper' : 'Create your account') : 'Reset your password'}</h2>
          </div>

          {mode !== 'reset' && <>
            <button className="google-login-button" type="button" onClick={() => setNotice(isHelper && mode === 'register' ? 'Google sign-up for helpers will be available when accounts are connected.' : 'Google sign-in will be available when accounts are connected.')}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M21.35 12.23c0-.7-.06-1.21-.19-1.75H12v3.3h5.38a4.6 4.6 0 0 1-2 3.02v2.47h3.18c1.86-1.71 2.79-4.24 2.79-7.04Z" />
                <path fill="#34A853" d="M12 21.75c2.67 0 4.91-.88 6.55-2.38l-3.18-2.47c-.88.59-2.01.95-3.37.95-2.59 0-4.78-1.75-5.56-4.11H3.16v2.55A9.89 9.89 0 0 0 12 21.75Z" />
                <path fill="#FBBC05" d="M6.44 13.74A5.9 5.9 0 0 1 6.13 12c0-.6.11-1.19.31-1.74V7.71H3.16A9.9 9.9 0 0 0 2.1 12c0 1.6.38 3.13 1.06 4.29l3.28-2.55Z" />
                <path fill="#EA4335" d="M12 6.15c1.45 0 2.76.5 3.79 1.49l2.84-2.84A9.48 9.48 0 0 0 12 2.25a9.89 9.89 0 0 0-8.84 5.46l3.28 2.55C7.22 7.9 9.41 6.15 12 6.15Z" />
              </svg>
              Continue with Google
            </button>
            <div className="login-divider"><span>or continue with email</span></div>
          </>}

          <form className="login-form" onSubmit={handleSubmit}>
            {isHelper && mode === 'register' && <fieldset className="helper-type-field">
              <legend>I’m joining as</legend>
              <div className="helper-type-options">
                <label className={helperType === 'individual' ? 'selected' : ''}><input type="radio" name="helperType" value="individual" checked={helperType === 'individual'} onChange={() => setHelperType('individual')} />Individual</label>
                <label className={helperType === 'business' ? 'selected' : ''}><input type="radio" name="helperType" value="business" checked={helperType === 'business'} onChange={() => setHelperType('business')} />Business</label>
              </div>
            </fieldset>}
            {mode === 'register' && <label className="login-field">Full name<input type="text" name="name" autoComplete="name" placeholder="Your full name" required /></label>}
            {isHelper && mode === 'register' && helperType === 'business' && <label className="login-field">Business name<input type="text" name="businessName" autoComplete="organization" placeholder="Your registered business name" required /></label>}
            <label className="login-field">Email address<input type="email" name="email" autoComplete="email" placeholder="you@example.com" required /></label>
            {mode !== 'reset' && <label className="login-field">
              Password
              <span className="login-password-wrap">
                <input type={showPassword ? 'text' : 'password'} name="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} placeholder={mode === 'register' ? 'Create a password' : 'Enter your password'} minLength={mode === 'register' ? 8 : undefined} required />
                <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button>
              </span>
            </label>}
            {mode === 'login' && <button className="login-text-button forgot-link" type="button" onClick={() => switchMode('reset')}>Forgot password?</button>}
            <button className="login-submit" type="submit">{mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : 'Send reset link'} <span aria-hidden="true">→</span></button>
          </form>

          {isHelper && mode === 'register' && <p className="helper-next-note">Next, complete {helperType === 'business' ? 'business' : 'identity'} verification and the helper setup step.</p>}
          {notice && <p className="login-notice" role="status">{notice}</p>}
          <p className="login-switch">
            {mode === 'login' ? <>New to Fantacy? <button className="login-text-button" type="button" onClick={() => switchMode('register')}>Create an account</button></> : <>Already have an account? <button className="login-text-button" type="button" onClick={() => switchMode('login')}>Sign in</button></>}
          </p>
        </section>
      </main>
      <SiteFooter compact />
    </div>
  )
}
