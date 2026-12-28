export async function loadTurnstileScript() {
  if (typeof window.turnstile?.render === 'function') return
  document.querySelector('script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]')?.remove()
  await new Promise((resolve, reject) => {
    const script = document.createElement('script')
    const timer = window.setTimeout(() => finish(new Error('timeout')), 15000)
    const finish = (error) => {
      window.clearTimeout(timer)
      script.removeEventListener('load', onLoad)
      script.removeEventListener('error', onError)
      if (error) reject(error)
      else resolve()
    }
    const onLoad = () => typeof window.turnstile?.render === 'function' ? finish() : finish(new Error('unavailable'))
    const onError = () => finish(new Error('unavailable'))
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.defer = true
    script.addEventListener('load', onLoad, { once: true })
    script.addEventListener('error', onError, { once: true })
    document.head.appendChild(script)
  })
}

export async function loadTurnstileConfig() {
  const response = await fetch('/api/public/turnstile-config', { cache: 'no-store' })
  if (!response.ok) throw new Error('config')
  const config = await response.json().catch(() => ({}))
  if (!config.enabled || !config.siteKey) return { enabled: false, siteKey: '' }
  return config
}
