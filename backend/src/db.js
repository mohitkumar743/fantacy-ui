import pg from 'pg'

pg.types.setTypeParser(1082, (value) => value)

let pool

export function database() {
  if (!pool) {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required')
    const ca = process.env.DATABASE_SSL_CA?.replace(/\\n/g, '\n')
    const mode = (process.env.RAZORPAY_MODE || 'test').toLowerCase()
    if (['live', 'prod', 'production'].includes(mode) && !ca) {
      throw new Error('Database SSL certificate is required for live payments')
    }
    pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
      max: 5,
    })
  }
  return pool
}
