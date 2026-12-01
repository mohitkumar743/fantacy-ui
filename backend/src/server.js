import express from 'express'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { registerAuthRoutes } from './authRoutes.js'
import { currentUser } from './customAuth.js'
import { database } from './db.js'
import { generateTaskDetails } from './taskDetails.js'
import { confirmTaskPayment, createTaskPaymentOrder, publicPaymentConfig } from './razorpayPayments.js'

const app = express()

function requestCountryCode(req) {
  // These headers must be set or overwritten by the trusted hosting proxy.
  const submittedCode = typeof req.body?.countryCode === 'string' ? req.body.countryCode : ''
  const code = (req.get('cf-ipcountry') || req.get('x-vercel-ip-country') || submittedCode).toUpperCase()
  return /^[A-Z]{2}$/.test(code) && !['XX', 'T1'].includes(code) ? code : null
}

async function saveUserCountry(req) {
  const countryCode = requestCountryCode(req)
  if (!countryCode) return null
  const client = await database().connect()
  try {
    await client.query('begin')
    await client.query('update public.profiles set country_code = $1 where id = $2', [countryCode, req.user.id])
    await client.query('update public.tasks set owner_country_code = $1 where owner_id = $2 and owner_country_code is distinct from $1', [countryCode, req.user.id])
    await client.query('commit')
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally { client.release() }
  return countryCode
}

app.disable('x-powered-by')
app.set('trust proxy', 1)
app.use(express.json({ limit: '16kb' }))
registerAuthRoutes(app)

async function requireUser(req, res, next) {
  try {
    req.user = await currentUser(req)
    if (!req.user) return res.status(401).json({ error: 'Sign in required' })
    next()
  } catch (error) {
    next(error)
  }
}

app.get('/api/health', async (_req, res, next) => {
  try {
    await database().query('select 1')
    res.json({ status: 'ok' })
  } catch (error) {
    next(error)
  }
})

app.get('/api/payment-config', (_req, res, next) => {
  try {
    res.json(publicPaymentConfig())
  } catch (error) {
    next(error)
  }
})

app.get('/api/me', requireUser, async (req, res, next) => {
  try {
    const [profileResult, helperResult] = await Promise.all([
      database().query('select id, full_name, avatar_url from public.profiles where id = $1', [req.user.id]),
      database().query('select account_type, business_name, onboarding_status, aadhaar_last4, business_certificate_last4, identity_submitted_at from public.helper_profiles where user_id = $1', [req.user.id]),
    ])
    res.json({
      id: req.user.id,
      email: req.user.email,
      profile: profileResult.rows[0] || null,
      helperProfile: helperResult.rows[0] || null,
    })
  } catch (error) {
    next(error)
  }
})

app.post('/api/me/country', requireUser, async (req, res, next) => {
  try {
    res.json({ countryCode: await saveUserCountry(req) })
  } catch (error) {
    next(error)
  }
})

app.get('/api/tasks/recent', async (_req, res, next) => {
  try {
    const { rows } = await database().query(
      `select id, owner_id, owner_name, owner_country_code, description, category,
              title, summary, task_location, budget_paise, posting_fee_paise,
              helper_budget_paise, schedule, due_date, start_date, end_date,
              preferred_helper_name, payment_mode, published_at, status
         from public.tasks where status in ('published', 'accepted')
        order by published_at desc limit 12`,
    )
    res.json({ tasks: rows })
  } catch (error) {
    next(error)
  }
})

const taskFields = `id, owner_id, owner_name, owner_country_code, description,
  category, title, summary, task_location, budget_paise, schedule,
  due_date, start_date, end_date, published_at, status`

app.get('/api/tasks/mine', requireUser, async (req, res, next) => {
  try {
    const [postedResult, ownerAcceptances, acceptedResult] = await Promise.all([
      database().query(`select ${taskFields} from public.tasks where owner_id = $1 order by published_at desc`, [req.user.id]),
      database().query('select task_id, helper_name, accepted_at from public.task_acceptances where owner_id = $1', [req.user.id]),
      database().query(
        `select t.*, a.accepted_at
           from public.tasks t join public.task_acceptances a on a.task_id = t.id
          where a.helper_id = $1 order by a.accepted_at desc`, [req.user.id],
      ),
    ])
    const ownerAcceptanceByTask = new Map(ownerAcceptances.rows.map((item) => [item.task_id, item]))
    res.json({
      posted: postedResult.rows.map((task) => ({ ...task, acceptance: ownerAcceptanceByTask.get(task.id) || null })),
      accepted: acceptedResult.rows.map(({ accepted_at, ...task }) => ({ ...task, acceptance: { task_id: task.id, accepted_at } })),
    })
  } catch (error) {
    next(error)
  }
})

app.post('/api/tasks/:id/accept', requireUser, async (req, res, next) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id)) {
    return res.status(400).json({ error: 'Invalid task ID' })
  }
  const client = await database().connect()
  try {
    await client.query('begin')
    const task = (await client.query('select id, owner_id, status from public.tasks where id = $1 for update', [req.params.id])).rows[0]
    if (!task) {
      await client.query('rollback')
      return res.status(404).json({ error: 'Task not found' })
    }
    if (task.owner_id === req.user.id) {
      await client.query('rollback')
      return res.status(403).json({ error: 'You cannot accept your own task' })
    }
    if (task.status !== 'published') {
      await client.query('rollback')
      return res.status(409).json({ code: 'already_accepted', error: 'This task has already been accepted' })
    }
    const helper = (await client.query(
      `select h.account_type, h.aadhaar_last4, h.business_certificate_last4,
              h.identity_submitted_at, p.full_name
         from public.helper_profiles h join public.profiles p on p.id = h.user_id
        where h.user_id = $1`, [req.user.id],
    )).rows[0]
    if (!helper?.identity_submitted_at ||
      (helper.account_type === 'individual' && !helper.aadhaar_last4) ||
      (helper.account_type === 'business' && !helper.business_certificate_last4)) {
      await client.query('rollback')
      return res.status(403).json({ code: 'helper_setup_required', error: 'Add your helper details before accepting a task.' })
    }
    const acceptance = (await client.query(
      `insert into public.task_acceptances (task_id, owner_id, helper_id, helper_name)
       values ($1, $2, $3, $4) returning *`,
      [task.id, task.owner_id, req.user.id, helper.full_name?.trim() || 'Fantasy helper'],
    )).rows[0]
    await client.query("update public.tasks set status = 'accepted' where id = $1", [task.id])
    await client.query('commit')
    res.json({ acceptance })
  } catch (error) {
    await client.query('rollback').catch(() => {})
    next(error)
  } finally { client.release() }
})

const validDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

app.post('/api/task-payment-orders', requireUser, async (req, res, next) => {
  const { description, budgetRupees, schedule, dueDate, startDate, endDate, preferredHelperName } = req.body || {}
  const cleanDescription = typeof description === 'string' ? description.trim() : ''
  const budgetPaise = Math.round(Number(budgetRupees) * 100)
  const cleanHelperName = typeof preferredHelperName === 'string' ? preferredHelperName.trim() : ''

  if (cleanDescription.length < 10 || cleanDescription.length > 2000) {
    return res.status(400).json({ error: 'Describe your task in 10 to 2000 characters' })
  }
  if (!Number.isSafeInteger(budgetPaise) || budgetPaise <= 10000) {
    return res.status(400).json({ error: 'Budget must be more than ₹100, including the posting fee' })
  }
  if (cleanHelperName.length > 150) {
    return res.status(400).json({ error: 'Helper name is too long' })
  }
  if (schedule === 'due-date' && (!validDate(dueDate) || startDate || endDate)) {
    return res.status(400).json({ error: 'Choose a valid due date' })
  }
  if (schedule === 'date-range' && (!validDate(startDate) || !validDate(endDate) || startDate > endDate || dueDate)) {
    return res.status(400).json({ error: 'Choose a valid date range' })
  }
  if (schedule === 'flexible' && (dueDate || startDate || endDate)) {
    return res.status(400).json({ error: 'Flexible tasks cannot include dates' })
  }
  if (!['flexible', 'due-date', 'date-range'].includes(schedule)) {
    return res.status(400).json({ error: 'Choose a valid schedule' })
  }

  try {
    await saveUserCountry(req)
  } catch (error) {
    console.error('Country update error:', error.message)
  }

  let taskDetails
  try {
    taskDetails = await generateTaskDetails(cleanDescription)
  } catch (error) {
    console.error('Task details error:', error.message)
    return res.status(503).json({ error: 'Could not prepare this task right now. Please try again.' })
  }

  try {
    const order = await createTaskPaymentOrder(req.user.id, {
      description: cleanDescription,
      budgetPaise,
      schedule,
      dueDate: schedule === 'due-date' ? dueDate : null,
      startDate: schedule === 'date-range' ? startDate : null,
      endDate: schedule === 'date-range' ? endDate : null,
      preferredHelperName: cleanHelperName || null,
    }, taskDetails)
    res.status(201).json({ order })
  } catch (error) {
    next(error)
  }
})

app.post('/api/task-payment-orders/:id/confirm', requireUser, async (req, res, next) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id)) {
    return res.status(400).json({ error: 'Invalid payment order' })
  }
  try {
    const { paymentId, signature } = req.body || {}
    const result = await confirmTaskPayment(req.user.id, req.params.id, paymentId, signature)
    res.status(result.alreadyPublished ? 200 : 201).json(result)
  } catch (error) {
    next(error)
  }
})

app.put('/api/helper-profile', requireUser, async (req, res, next) => {
  const { accountType, businessName, aadhaarLast4, businessCertificateLast4 } = req.body || {}
  if (!['individual', 'business'].includes(accountType)) {
    return res.status(400).json({ error: 'Choose individual or business' })
  }
  const cleanBusinessName = typeof businessName === 'string' ? businessName.trim() : ''
  if (accountType === 'business' && !cleanBusinessName) {
    return res.status(400).json({ error: 'Business name is required' })
  }
  if (cleanBusinessName.length > 150) {
    return res.status(400).json({ error: 'Business name is too long' })
  }

  try {
    const existing = (await database().query(
      `select account_type, aadhaar_last4, business_certificate_last4, identity_submitted_at
         from public.helper_profiles where user_id = $1`, [req.user.id],
    )).rows[0]

    const keepExisting = existing?.account_type === accountType && existing?.identity_submitted_at
    const last4 = accountType === 'individual'
      ? (aadhaarLast4 || (keepExisting && existing.aadhaar_last4) || '')
      : (businessCertificateLast4 || (keepExisting && existing.business_certificate_last4) || '')
    if (accountType === 'individual' && !/^\d{4}$/.test(last4)) {
      return res.status(400).json({ error: 'Enter a 12-digit Aadhaar number to continue.' })
    }
    if (accountType === 'business' && !/^[A-Z0-9]{4}$/.test(last4)) {
      return res.status(400).json({ error: 'Enter a business certificate number to continue.' })
    }

    const identitySubmittedAt = keepExisting && !aadhaarLast4 && !businessCertificateLast4
      ? existing.identity_submitted_at : new Date()
    const { rows } = await database().query(
      `insert into public.helper_profiles
        (user_id, account_type, business_name, onboarding_status,
         aadhaar_last4, business_certificate_last4, identity_submitted_at)
       values ($1, $2, $3, 'draft', $4, $5, $6)
       on conflict (user_id) do update set
         account_type = excluded.account_type,
         business_name = excluded.business_name,
         onboarding_status = 'draft',
         aadhaar_last4 = excluded.aadhaar_last4,
         business_certificate_last4 = excluded.business_certificate_last4,
         identity_submitted_at = excluded.identity_submitted_at,
         updated_at = now()
       returning account_type, business_name, onboarding_status,
                 aadhaar_last4, business_certificate_last4, identity_submitted_at`,
      [req.user.id, accountType, accountType === 'business' ? cleanBusinessName : null,
        accountType === 'individual' ? last4 : null,
        accountType === 'business' ? last4 : null, identitySubmittedAt],
    )
    res.json({ helperProfile: rows[0] })
  } catch (error) {
    next(error)
  }
})

app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }))

if (process.env.SERVE_FRONTEND === '1') {
  const frontendDir = fileURLToPath(new URL('../../frontend/dist/', import.meta.url))
  app.use(express.static(frontendDir))
  app.get(/.*/, (_req, res, next) => {
    res.sendFile(join(frontendDir, 'index.html'), (error) => { if (error) next(error) })
  })
}

app.use((error, _req, res, _next) => {
  console.error('API error:', error)
  res.status(error.status || 500).json({ error: error.status ? error.message : 'Server error. Please try again.' })
})

export default app
