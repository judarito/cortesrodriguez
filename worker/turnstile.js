export async function verifyTurnstileToken(token, request, secret, action) {
  let result
  try {
    const verifyResponse = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        secret,
        response: token,
        remoteip: request.headers.get('CF-Connecting-IP') || undefined,
        idempotency_key: crypto.randomUUID(),
      }),
      signal: AbortSignal.timeout(5000),
    })
    if (!verifyResponse.ok) return false
    result = await verifyResponse.json()
  } catch (error) {
    console.error('No se pudo validar Turnstile:', error.message)
    return false
  }
  return result.success === true
    && result.hostname === new URL(request.url).hostname
    && result.action === action
}
