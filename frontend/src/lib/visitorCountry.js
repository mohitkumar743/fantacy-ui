let lookupPromise

export function rememberVisitorCountryCode(code) {
  if (/^[A-Z]{2}$/.test(code || '')) lookupPromise = Promise.resolve(code)
}

export function getVisitorCountryCode() {
  if (!lookupPromise) {
    lookupPromise = (async () => {
      for (const url of ['https://ipapi.co/json/', 'https://ipwho.is/?fields=success,country_code']) {
        try {
          const response = await fetch(url, { signal: AbortSignal.timeout(5000) })
          if (!response.ok) continue
          const result = await response.json()
          if (result.success === false || result.error) continue
          const code = result.country_code?.toUpperCase()
          if (/^[A-Z]{2}$/.test(code || '')) return code
        } catch {
          // Try the backup provider if this lookup fails.
        }
      }
      return null
    })()
  }
  return lookupPromise
}
