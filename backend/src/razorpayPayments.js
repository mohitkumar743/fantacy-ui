import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { database } from './db.js'

const POSTING_FEE_PAISE = 10000

function config() {
  const selectedMode = (process.env.RAZORPAY_MODE || 'test').toLowerCase()
  const mode = ['prod', 'production'].includes(selectedMode) ? 'live' : selectedMode
  const keyId = process.env.RAZORPAY_KEY_ID
  const keySecret = process.env.RAZORPAY_KEY_SECRET
  if (!['test', 'live'].includes(mode) || !keyId?.startsWith(`rzp_${mode}_`) || !keySecret || !process.env.DATABASE_URL) {
    const error = new Error('Razorpay payment setup is incomplete')
    error.status = 503
    throw error
  }
  return { mode, keyId, keySecret }
}

export function publicPaymentConfig() {
  const { mode } = config()
  return { mode, postingFeePaise: POSTING_FEE_PAISE }
}

async function razorpayRequest(path, options = {}) {
  const { keyId, keySecret } = config()
  const response = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...options,
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(15000),
  })
  const result = await response.json()
  if (!response.ok) {
    console.error('Razorpay API error:', response.status, result.error?.code)
    const error = new Error('Payment service is unavailable. Please try again.')
    error.status = 502
    throw error
  }
  return result
}

export async function createTaskPaymentOrder(ownerId, draft, details) {
  const { mode, keyId } = config()
  const intentId = randomUUID()
  const order = await razorpayRequest('/orders', {
    method: 'POST',
    body: JSON.stringify({
      amount: POSTING_FEE_PAISE,
      currency: 'INR',
      receipt: intentId,
      notes: { purpose: 'task_posting', intent_id: intentId },
    }),
  })
  if (order.amount !== POSTING_FEE_PAISE || order.currency !== 'INR' || !order.id) {
    throw new Error('Unexpected payment order response')
  }
  await database().query(
    `insert into public.task_payment_intents
      (id, owner_id, razorpay_order_id, task_draft, task_details)
      values ($1, $2, $3, $4, $5)`,
    [intentId, ownerId, order.id, JSON.stringify(draft), JSON.stringify(details)],
  )
  return { intentId, orderId: order.id, keyId, amount: POSTING_FEE_PAISE, currency: 'INR', mode }
}

function validSignature(orderId, paymentId, signature, secret) {
  if (!/^[a-f0-9]{64}$/i.test(signature || '')) return false
  const expected = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest()
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'))
}

export async function confirmTaskPayment(ownerId, intentId, paymentId, signature) {
  const { mode, keySecret } = config()
  if (!/^pay_[A-Za-z0-9]+$/.test(paymentId || '')) {
    const error = new Error('Invalid payment reference')
    error.status = 400
    throw error
  }

  const intentResult = await database().query(
    'select * from public.task_payment_intents where id = $1 and owner_id = $2',
    [intentId, ownerId],
  )
  const intent = intentResult.rows[0]
  if (!intent) {
    const error = new Error('Payment order not found')
    error.status = 404
    throw error
  }
  if (intent.completed_task_id) return { task: await loadTask(intent.completed_task_id), alreadyPublished: true }
  if (!validSignature(intent.razorpay_order_id, paymentId, signature, keySecret)) {
    const error = new Error('Payment verification failed')
    error.status = 400
    throw error
  }

  const payment = await razorpayRequest(`/payments/${paymentId}`)
  if (payment.order_id !== intent.razorpay_order_id || payment.amount !== POSTING_FEE_PAISE || payment.currency !== 'INR' || payment.status !== 'captured') {
    const error = new Error('Payment is not captured yet. Please retry verification shortly.')
    error.status = 409
    throw error
  }

  const client = await database().connect()
  try {
    await client.query('begin')
    const locked = (await client.query(
      'select * from public.task_payment_intents where id = $1 and owner_id = $2 for update',
      [intentId, ownerId],
    )).rows[0]
    if (locked.completed_task_id) {
      const task = (await client.query('select * from public.tasks where id = $1', [locked.completed_task_id])).rows[0]
      await client.query('commit')
      return { task, alreadyPublished: true }
    }
    const profile = (await client.query(
      'select full_name from public.profiles where id = $1', [ownerId],
    )).rows[0]
    if (!profile) throw new Error('Profile not found')
    const draft = locked.task_draft
    const details = locked.task_details
    const task = (await client.query(
      `insert into public.tasks
        (owner_id, owner_name, description, budget_paise, schedule, category,
         title, summary, task_location, due_date, start_date, end_date,
         preferred_helper_name, payment_mode)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       returning *`,
      [ownerId, profile.full_name?.trim() || 'Fantasy member', draft.description,
        draft.budgetPaise, draft.schedule, details.category, details.title,
        details.summary, details.location, draft.dueDate, draft.startDate,
        draft.endDate, draft.preferredHelperName, `razorpay_${mode}`],
    )).rows[0]
    await client.query(
      `insert into public.task_payments
        (task_id, owner_id, amount_paise, mode, status, razorpay_order_id, razorpay_payment_id)
       values ($1, $2, $3, $4, 'succeeded', $5, $6)`,
      [task.id, ownerId, POSTING_FEE_PAISE, `razorpay_${mode}`, locked.razorpay_order_id, paymentId],
    )
    await client.query(
      `update public.task_payment_intents
       set razorpay_payment_id = $1, completed_task_id = $2, completed_at = now()
       where id = $3`,
      [paymentId, task.id, intentId],
    )
    await client.query('commit')
    return { task, alreadyPublished: false }
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

async function loadTask(taskId) {
  return (await database().query('select * from public.tasks where id = $1', [taskId])).rows[0]
}
