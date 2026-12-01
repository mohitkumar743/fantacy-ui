import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import Brand from '../components/Brand'
import { useAuth } from '../components/AuthProvider'
import SiteFooter from '../components/SiteFooter'
import { fallbackAvatars } from '../data/marketplace'
import { readTaskDraft } from '../lib/taskDraft'
import { apiRequest, authenticatedRequest } from '../lib/api'

export default function LoginPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, loading: authLoading, setUser } = useAuth()
  const params = new URLSearchParams(location.search)
  const isHelper = params.get('role') === 'helper'
  const taskToAccept = params.get('task')
  const nextPath = params.get('next')?.startsWith('/') && !params.get('next')?.startsWith('//') ? params.get('next') : '/'
  const afterLogin = taskToAccept ? `/?task=${encodeURIComponent(taskToAccept)}` : nextPath
  const [mode, setMode] = useState(() => params.get('mode') === 'onboarding' ? 'helper-onboarding' : params.get('mode') === 'register' || (isHelper && !params.get('intent')) ? 'register' : 'login')
  const [pendingEmail, setPendingEmail] = useState('')
  const [helperType, setHelperType] = useState('individual')
  const [businessName, setBusinessName] = useState('')
  const [helperStatus, setHelperStatus] = useState('')
  const [identitySubmitted, setIdentitySubmitted] = useState(false)
  const [savedHelperType, setSavedHelperType] = useState('')
  const [identityLast4, setIdentityLast4] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [notice, setNotice] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const draft = location.state?.fromTask ? readTaskDraft() : null
  const offerTask = location.state?.offerTask

  useEffect(() => {
    document.title = `${isHelper ? 'Become a Helper' : 'Sign in'} | FANTASY`
  }, [isHelper])

  useEffect(() => {
    if (user && isHelper && mode === 'register') setMode('helper-onboarding')
  }, [user, isHelper, mode])

  useEffect(() => {
    if (!authLoading && !user && mode === 'helper-onboarding') setMode('login')
  }, [authLoading, user, mode])

  useEffect(() => {
    if (!user || mode !== 'helper-onboarding') return
    let active = true
    authenticatedRequest('/api/me').then(({ helperProfile }) => {
      if (!active || !helperProfile) return
      setHelperType(helperProfile.account_type)
      setBusinessName(helperProfile.business_name || '')
      setHelperStatus(helperProfile.onboarding_status)
      setIdentitySubmitted(Boolean(helperProfile.identity_submitted_at))
      setSavedHelperType(helperProfile.account_type)
      setIdentityLast4(helperProfile.account_type === 'individual' ? helperProfile.aadhaar_last4 || '' : helperProfile.business_certificate_last4 || '')
    }).catch(() => {
      if (active) setErrorMessage('Could not load your helper profile. Check that the API is running.')
    })
    return () => { active = false }
  }, [user, mode])

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setNotice('')
    setErrorMessage('')
    setShowPassword(false)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setNotice('')
    setErrorMessage('')
    setIsSubmitting(true)

    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') || '').trim().toLowerCase()
    const password = String(form.get('password') || '')

    try {
      if (mode === 'verified') {
        if (isHelper) setMode('helper-onboarding')
        else navigate(afterLogin, { replace: true })
      } else if (mode === 'helper-onboarding') {
        const number = String(form.get('identityNumber') || '').trim()
        const cleanNumber = helperType === 'individual' ? number.replace(/\s/g, '') : number.toUpperCase().replace(/[^A-Z0-9]/g, '')
        if (number && helperType === 'individual' && !/^\d{12}$/.test(cleanNumber)) throw new Error('Enter a 12-digit Aadhaar number.')
        if (number && helperType === 'business' && (cleanNumber.length < 4 || cleanNumber.length > 40)) throw new Error('Enter a valid business certificate number.')
        const { helperProfile } = await authenticatedRequest('/api/helper-profile', {
          method: 'PUT',
          body: JSON.stringify({
            accountType: helperType,
            businessName: String(form.get('businessName') || '').trim(),
            aadhaarLast4: helperType === 'individual' && cleanNumber ? cleanNumber.slice(-4) : null,
            businessCertificateLast4: helperType === 'business' && cleanNumber ? cleanNumber.slice(-4) : null,
          }),
        })
        setHelperStatus(helperProfile.onboarding_status)
        setIdentitySubmitted(true)
        navigate(taskToAccept ? afterLogin : '/#recent-tasks', { replace: true })
      } else if (mode === 'otp') {
        const otp = String(form.get('otp') || '').trim()
        const { user: account } = await apiRequest('/api/auth/signup/verify', {
          method: 'POST',
          body: JSON.stringify({ email: pendingEmail, otp }),
        })
        setUser(account)
        setNotice('Successfully verified with the demo OTP. Your account is ready.')
        setMode('verified')
      } else if (mode === 'register') {
        const fullName = String(form.get('name') || '').trim()
        const businessName = String(form.get('businessName') || '').trim()
        await apiRequest('/api/auth/signup/start', {
          method: 'POST',
          body: JSON.stringify({
            fullName,
            email,
            password,
            helperType: isHelper ? helperType : null,
            businessName: isHelper ? businessName : null,
          }),
        })
        setPendingEmail(email)
        setMode('otp')
        setNotice('Enter the demo OTP 123456 to continue. No email is sent yet.')
      } else {
        const { user: account } = await apiRequest('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        })
        setUser(account)
        if (isHelper) {
          const { helperProfile } = await authenticatedRequest('/api/me')
          if (helperProfile?.identity_submitted_at) navigate(afterLogin, { replace: true })
          else setMode('helper-onboarding')
        } else navigate(afterLogin, { replace: true })
      }
    } catch (error) {
      setErrorMessage(error.message || 'Something went wrong. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <header className="login-header">
        <Brand />
        <Link className="login-home-link" to="/">Back to home <span aria-hidden="true">↗</span></Link>
      </header>

      <main className="login-layout">
        <section className="login-intro" aria-label="About Fantasy">
          <div className="login-avatars" aria-hidden="true">
            {fallbackAvatars.map((avatar) => <img key={avatar.src} src={avatar.src} alt="" />)}
          </div>
          <h1>{isHelper ? <>Find tasks that fit <em>your skills.</em></> : <>Find help for <em>everyday tasks.</em></>}</h1>
          <p className="login-intro-copy">{isHelper ? 'Browse tasks, send offers, and help people get things done.' : 'Post what you need, compare offers, and choose who helps.'}</p>
        </section>

        <section className="login-card" aria-labelledby="login-title">
          {draft && <div className="login-draft"><span className="login-draft-icon" aria-hidden="true">✓</span><div><strong>Your task draft is saved</strong><p>Sign in to continue with your task.</p></div></div>}
          {offerTask && <div className="login-draft"><span className="login-draft-icon" aria-hidden="true">✓</span><div><strong>Sign in to accept this task</strong><p>{offerTask}</p></div></div>}
          <div className="login-card-heading">
            <h2 id="login-title">{mode === 'helper-onboarding' ? 'Set up your helper profile' : mode === 'login' ? (isHelper ? 'Sign in as a Helper' : 'Sign in to Fantasy') : mode === 'register' ? (isHelper ? 'Become a Helper' : 'Create your account') : mode === 'otp' ? 'Enter your OTP' : 'OTP verified'}</h2>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            {isHelper && (mode === 'register' || mode === 'helper-onboarding') && <fieldset className="helper-type-field">
              <legend>I’m joining as</legend>
              <div className="helper-type-options">
                <label className={helperType === 'individual' ? 'selected' : ''}><input type="radio" name="helperType" value="individual" checked={helperType === 'individual'} onChange={() => setHelperType('individual')} />Individual</label>
                <label className={helperType === 'business' ? 'selected' : ''}><input type="radio" name="helperType" value="business" checked={helperType === 'business'} onChange={() => setHelperType('business')} />Business</label>
              </div>
            </fieldset>}
            {mode === 'register' && <label className="login-field">Full name<input type="text" name="name" autoComplete="name" placeholder="Your full name" maxLength={120} required /></label>}
            {isHelper && (mode === 'register' || mode === 'helper-onboarding') && helperType === 'business' && <label className="login-field">Business name<input type="text" name="businessName" autoComplete="organization" placeholder="Your registered business name" value={businessName} onChange={(event) => setBusinessName(event.target.value)} maxLength={150} required /></label>}
            {mode === 'helper-onboarding' && <label className="login-field">
              {helperType === 'individual' ? 'Aadhaar number' : 'Business certificate number'}
              <input type={helperType === 'individual' ? 'password' : 'text'} name="identityNumber" inputMode={helperType === 'individual' ? 'numeric' : 'text'} autoComplete="off" placeholder={identitySubmitted && helperType === savedHelperType ? `Already saved · ending ${identityLast4}` : helperType === 'individual' ? '12-digit Aadhaar number' : 'Enter certificate number'} maxLength={helperType === 'individual' ? 12 : 60} required={!identitySubmitted || helperType !== savedHelperType} />
            </label>}
            {mode === 'otp' && <p className="helper-next-note">Enter the demo OTP for <strong>{pendingEmail}</strong>. For now, use <strong>123456</strong>; no email is sent.</p>}
            {mode === 'otp' && <label className="login-field">6-digit OTP<input type="text" name="otp" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="Enter OTP" required autoFocus /></label>}
            {(mode === 'login' || mode === 'register') && <label className="login-field">Email address<input type="email" name="email" autoComplete="email" placeholder="you@example.com" required /></label>}
            {(mode === 'login' || mode === 'register') && <label className="login-field">
              Password
              <span className="login-password-wrap">
                <input type={showPassword ? 'text' : 'password'} name="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} placeholder={mode === 'register' ? 'Create a password' : 'Enter your password'} minLength={mode === 'register' ? 8 : undefined} required />
                <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? 'Hide' : 'Show'}</button>
              </span>
            </label>}
            <button className="login-submit" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Please wait…' : mode === 'helper-onboarding' ? 'Save and browse tasks' : mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : mode === 'otp' ? 'Verify OTP' : 'Continue'} <span aria-hidden="true">→</span></button>
          </form>

          {isHelper && mode === 'register' && <p className="helper-next-note">After sign-up, add your number to accept tasks. Verification is not active yet.</p>}
          {mode === 'helper-onboarding' && <p className="helper-next-note">Only the last 4 characters are saved. This is a demo step and does not verify your identity.</p>}
          {helperStatus && helperStatus !== 'draft' && <p className="login-notice">Helper status: {helperStatus.replace('_', ' ')}.</p>}
          {notice && <p className="login-notice" role="status">{notice}</p>}
          {errorMessage && <p className="login-notice" role="alert">{errorMessage}</p>}
          {user && <p className="login-notice" role="status">You are signed in as {user.email}. <Link to="/">Go to home</Link></p>}
          {mode !== 'helper-onboarding' && mode !== 'verified' && <p className="login-switch">
            {mode === 'login' ? <>New to Fantasy? <button className="login-text-button" type="button" onClick={() => switchMode('register')}>Create an account</button></> : <>Already have an account? <button className="login-text-button" type="button" onClick={() => switchMode('login')}>Sign in</button></>}
          </p>}
        </section>
      </main>
      <SiteFooter compact />
    </div>
  )
}
