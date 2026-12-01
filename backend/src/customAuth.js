import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { database } from './db.js'

const scrypt = promisify(scryptCallback)
const SESSION_AGE_SECONDS = 60 * 60 * 24 * 30
export const DEMO_SIGNUP_OTP = '123456'

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const hash = await scrypt(password, salt, 64)
  return `scrypt:${salt}:${hash.toString('hex')}`
}

export async function verifyPassword(password, stored) {
  const [algorithm, salt, hex] = (stored || '').split(':')
  if (algorithm !== 'scrypt' || !salt || !/^[a-f0-9]{128}$/.test(hex || '')) return false
  const candidate = await scrypt(password, salt, 64)
  return timingSafeEqual(candidate, Buffer.from(hex, 'hex'))
}

function sessionCookie(token, req, maxAge) {
  const parts = [
    `fantasy_session=${token}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${maxAge}`,
  ]
  if (req.secure) parts.push('Secure')
  return parts.join('; ')
}

function tokenFromRequest(req) {
  const item = (req.get('cookie') || '').split(';').map((part) => part.trim())
    .find((part) => part.startsWith('fantasy_session='))
  return item?.slice('fantasy_session='.length) || null
}

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex')
}

export async function createSession(accountId, req, res, client = database()) {
  const token = randomBytes(32).toString('base64url')
  await client.query(
    `insert into public.app_sessions (token_hash, account_id, expires_at)
     values ($1, $2, now() + interval '30 days')`,
    [tokenHash(token), accountId],
  )
  res.setHeader('Set-Cookie', sessionCookie(token, req, SESSION_AGE_SECONDS))
}

export async function currentUser(req) {
  const token = tokenFromRequest(req)
  if (!token) return null
  const { rows } = await database().query(
    `select a.id, a.email, p.full_name
       from public.app_sessions s
       join public.app_accounts a on a.id = s.account_id
       join public.profiles p on p.id = a.id
      where s.token_hash = $1 and s.expires_at > now()`,
    [tokenHash(token)],
  )
  const row = rows[0]
  return row ? { id: row.id, email: row.email, user_metadata: { full_name: row.full_name } } : null
}

export async function deleteSession(req, res) {
  const token = tokenFromRequest(req)
  if (token) await database().query('delete from public.app_sessions where token_hash = $1', [tokenHash(token)])
  res.setHeader('Set-Cookie', sessionCookie('', req, 0))
}

export function cleanEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null
}
