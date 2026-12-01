import { randomUUID } from 'node:crypto'
import { cleanEmail, createSession, currentUser, deleteSession, DEMO_SIGNUP_OTP, hashPassword, verifyPassword } from './customAuth.js'
import { database } from './db.js'

const loginAttempts = new Map()

function loginBlocked(key) {
  const entry = loginAttempts.get(key)
  if (!entry || entry.until < Date.now()) {
    loginAttempts.delete(key)
    return false
  }
  return entry.count >= 5
}

function recordFailedLogin(key) {
  const entry = loginAttempts.get(key)
  loginAttempts.set(key, { count: (entry?.until > Date.now() ? entry.count : 0) + 1, until: Date.now() + 15 * 60 * 1000 })
}

export function registerAuthRoutes(app) {
  app.get('/api/auth/me', async (req, res, next) => {
    try {
      const user = await currentUser(req)
      if (!user) return res.status(401).json({ error: 'Sign in required' })
      res.json({ user })
    } catch (error) { next(error) }
  })

  app.post('/api/auth/signup/start', async (req, res, next) => {
    const email = cleanEmail(req.body?.email)
    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : ''
    const password = req.body?.password
    const helperType = req.body?.helperType || null
    const businessName = typeof req.body?.businessName === 'string' ? req.body.businessName.trim() : ''
    if (!email || fullName.length < 2 || fullName.length > 120 || typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Enter a valid name, email, and password of at least 8 characters.' })
    }
    if (helperType && !['individual', 'business'].includes(helperType)) return res.status(400).json({ error: 'Choose a valid helper type.' })
    if (helperType === 'business' && (!businessName || businessName.length > 150)) return res.status(400).json({ error: 'Enter a valid business name.' })

    try {
      const existing = await database().query('select 1 from public.app_accounts where email = $1', [email])
      if (existing.rowCount) return res.status(409).json({ error: 'This email already has an account. Please sign in.' })
      const passwordHash = await hashPassword(password)
      await database().query(
        `insert into public.pending_signups
          (email, full_name, password_hash, helper_type, business_name, expires_at)
         values ($1, $2, $3, $4, $5, now() + interval '10 minutes')
         on conflict (email) do update set
           full_name = excluded.full_name,
           password_hash = excluded.password_hash,
           helper_type = excluded.helper_type,
           business_name = excluded.business_name,
           attempts = 0,
           created_at = now(),
           expires_at = excluded.expires_at`,
        [email, fullName, passwordHash, helperType, helperType === 'business' ? businessName : null],
      )
      res.json({ email, demoOtp: DEMO_SIGNUP_OTP, expiresInSeconds: 600 })
    } catch (error) { next(error) }
  })

  app.post('/api/auth/signup/verify', async (req, res, next) => {
    const email = cleanEmail(req.body?.email)
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : ''
    if (!email || !/^\d{6}$/.test(otp)) return res.status(400).json({ error: 'Enter the 6-digit OTP.' })
    const client = await database().connect()
    let accountId
    let fullName
    try {
      await client.query('begin')
      const pending = (await client.query('select * from public.pending_signups where email = $1 for update', [email])).rows[0]
      if (!pending || new Date(pending.expires_at).getTime() < Date.now()) {
        await client.query('rollback')
        return res.status(400).json({ error: 'OTP expired. Please create your account again.' })
      }
      if (pending.attempts >= 5) {
        await client.query('rollback')
        return res.status(429).json({ error: 'Too many OTP attempts. Please create your account again.' })
      }
      if (otp !== DEMO_SIGNUP_OTP) {
        await client.query('update public.pending_signups set attempts = attempts + 1 where email = $1', [email])
        await client.query('commit')
        return res.status(400).json({ error: 'Incorrect OTP. Please try again.' })
      }
      accountId = randomUUID()
      fullName = pending.full_name
      await client.query('insert into public.profiles (id, full_name) values ($1, $2)', [accountId, fullName])
      await client.query(
        'insert into public.app_accounts (id, email, password_hash, verified_at) values ($1, $2, $3, now())',
        [accountId, email, pending.password_hash],
      )
      if (pending.helper_type) {
        await client.query(
          `insert into public.helper_profiles (user_id, account_type, business_name)
           values ($1, $2, $3)`,
          [accountId, pending.helper_type, pending.business_name],
        )
      }
      await client.query('delete from public.pending_signups where email = $1', [email])
      await client.query('commit')
      await createSession(accountId, req, res)
      res.status(201).json({ verified: true, user: { id: accountId, email, user_metadata: { full_name: fullName } } })
    } catch (error) {
      await client.query('rollback').catch(() => {})
      if (error.code === '23505') return res.status(409).json({ error: 'This email already has an account. Please sign in.' })
      next(error)
    } finally { client.release() }
  })

  app.post('/api/auth/login', async (req, res, next) => {
    const email = cleanEmail(req.body?.email)
    const password = req.body?.password
    if (!email || typeof password !== 'string') return res.status(400).json({ error: 'Enter your email and password.' })
    const attemptKey = `${req.ip}:${email}`
    if (loginBlocked(attemptKey)) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' })
    try {
      const account = (await database().query(
        `select a.id, a.email, a.password_hash, p.full_name
           from public.app_accounts a join public.profiles p on p.id = a.id
          where a.email = $1`, [email],
      )).rows[0]
      if (!account || !await verifyPassword(password, account.password_hash)) {
        recordFailedLogin(attemptKey)
        return res.status(401).json({ error: 'Invalid email or password.' })
      }
      loginAttempts.delete(attemptKey)
      await createSession(account.id, req, res)
      res.json({ user: { id: account.id, email, user_metadata: { full_name: account.full_name } } })
    } catch (error) { next(error) }
  })

  app.post('/api/auth/logout', async (req, res, next) => {
    try {
      await deleteSession(req, res)
      res.json({ signedOut: true })
    } catch (error) { next(error) }
  })
}
