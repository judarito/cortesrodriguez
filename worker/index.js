import { createClient } from '@libsql/client/web'
import { defaultContent, normalizeContent } from '../src/contentDefaults.js'
import { handleOperationsAuth } from './routes/operationsAuth.js'
import { handleAppNotifications } from './routes/appNotifications.js'
import { handleOperationsData } from './routes/operationsData.js'
import { handleOperationsReports } from './routes/operationsReports.js'
import { handleOperationsAttachments } from './routes/operationsAttachments.js'
import { handlePublicRequests } from './routes/publicRequests.js'
import { handlePublicAttachments } from './routes/publicAttachments.js'
import { handleOperationsSecurity } from './routes/operationsSecurity.js'
import { handleOperationsNotifications } from './routes/operationsNotifications.js'
import { handleOperationsEmail } from './routes/operationsEmail.js'
import { handleOperationsCatalog } from './routes/operationsCatalog.js'
import { handleOperationsExpert } from './routes/operationsExpert.js'
import { handleOperationsReviews } from './routes/operationsReviews.js'
import { handlePublicFeedback } from './routes/publicFeedback.js'
import { handleClientPortal } from './routes/clientPortal.js'
import { handleResendWebhook } from './routes/resendWebhooks.js'
import { consumeQueuedNotification, dispatchPendingAppNotifications, dispatchPendingNotifications, recordQueueFailure } from './routes/operationsEmail.js'
import { handleOperationsNotificationOps } from './routes/operationsNotificationOps.js'
import { handleOperationsRequestActivity } from './routes/operationsRequestActivity.js'
import { handleOperationsPaymentExceptions } from './routes/operationsPaymentExceptions.js'
import { verifyTurnstileToken } from './turnstile.js'
import {
  isLandingRequestApi,
  isLandingRequestButtonEnabled,
  isLandingRequestPage,
  isPaymentCheckoutBricksConfigured,
  isPaymentCheckoutBricksEnabled,
} from './lib/landingFeatureFlags.js'

const jsonHeaders = {
  'content-type': 'application/json; charset=utf-8',
}
const ADMIN_IDLE_TIMEOUT_SECONDS = 30 * 60

const contentCachePath = '/api/content-cache/landing'

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders(request) })
    }

    try {
      const isFeatureFlagRequest = url.pathname === '/api/public/features' && request.method === 'GET'
      const isGatedRequestPage = isLandingRequestPage(url.pathname)
      const isGatedRequestApi = isLandingRequestApi(url.pathname)

      if (isFeatureFlagRequest || isGatedRequestPage || isGatedRequestApi) {
        const requestButtonEnabled = await isLandingRequestButtonEnabled(env)

        if (isFeatureFlagRequest) {
          const checkoutBricksEnabled = await isPaymentCheckoutBricksEnabled(env)
            && isPaymentCheckoutBricksConfigured(env)
          return json({
            landingRequestButton: requestButtonEnabled,
            checkoutMode: checkoutBricksEnabled ? 'bricks' : 'pro',
          }, request, 200, {
            'cache-control': 'no-store',
          })
        }

        if (!requestButtonEnabled && isGatedRequestPage && ['GET', 'HEAD'].includes(request.method)) {
          return new Response(null, {
            status: 302,
            headers: {
              location: new URL('/', url).toString(),
              'cache-control': 'no-store',
            },
          })
        }

        if (!requestButtonEnabled) {
          return json({ error: 'Esta función no está disponible.' }, request, 404, {
            'cache-control': 'no-store',
          })
        }
      }

      const resendWebhookResponse = await handleResendWebhook(request, env)
      if (resendWebhookResponse) return resendWebhookResponse

      const operationsAuthResponse = await handleOperationsAuth(request, env)
      if (operationsAuthResponse) return operationsAuthResponse

      const appNotificationResponse = await handleAppNotifications(request, env)
      if (appNotificationResponse) return appNotificationResponse

      const operationsDataResponse = await handleOperationsData(request, env)
      if (operationsDataResponse) return operationsDataResponse

      const requestActivityResponse = await handleOperationsRequestActivity(request, env)
      if (requestActivityResponse) return requestActivityResponse

      const paymentExceptionResponse = await handleOperationsPaymentExceptions(request, env)
      if (paymentExceptionResponse) return paymentExceptionResponse

      const operationsReportsResponse = await handleOperationsReports(request, env)
      if (operationsReportsResponse) return operationsReportsResponse

      const operationsAttachmentsResponse = await handleOperationsAttachments(request, env)
      if (operationsAttachmentsResponse) return operationsAttachmentsResponse

      const operationsExpertResponse = await handleOperationsExpert(request, env)
      if (operationsExpertResponse) return operationsExpertResponse

      const operationsReviewsResponse = await handleOperationsReviews(request, env)
      if (operationsReviewsResponse) return operationsReviewsResponse

      const publicFeedbackResponse = await handlePublicFeedback(request, env)
      if (publicFeedbackResponse) return publicFeedbackResponse

      const clientPortalResponse = await handleClientPortal(request, env)
      if (clientPortalResponse) return clientPortalResponse

      const operationsSecurityResponse = await handleOperationsSecurity(request, env)
      if (operationsSecurityResponse) return operationsSecurityResponse

      const operationsNotificationsResponse = await handleOperationsNotifications(request, env)
      if (operationsNotificationsResponse) return operationsNotificationsResponse

      const operationsEmailResponse = await handleOperationsEmail(request, env)
      if (operationsEmailResponse) return operationsEmailResponse

      const operationsNotificationOpsResponse = await handleOperationsNotificationOps(request, env)
      if (operationsNotificationOpsResponse) return operationsNotificationOpsResponse

      const operationsCatalogResponse = await handleOperationsCatalog(request, env)
      if (operationsCatalogResponse) return operationsCatalogResponse

      const publicAttachmentsResponse = await handlePublicAttachments(request, env)
      if (publicAttachmentsResponse) return publicAttachmentsResponse

      const publicRequestResponse = await handlePublicRequests(request, env)
      if (publicRequestResponse) return publicRequestResponse

      if (url.pathname === '/api/content' && request.method === 'GET') {
        return getCachedLandingContent(request, env)
      }

      if (url.pathname === '/api/admin/login' && request.method === 'POST') {
        if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD || !env.JWT_SECRET) {
          throw new Error('Faltan ADMIN_EMAIL, ADMIN_PASSWORD o JWT_SECRET.')
        }
        if (Number(request.headers.get('content-length') || 0) > 16 * 1024) {
          return json({ error: 'La solicitud supera el tamaño máximo permitido.' }, request, 413)
        }

        const body = await request.json().catch(() => ({}))
        const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
        const password = typeof body.password === 'string' ? body.password : ''
        if (env.TURNSTILE_SECRET_KEY && (!isValidTurnstileToken(body.turnstileToken) || !await verifyTurnstileToken(body.turnstileToken, request, env.TURNSTILE_SECRET_KEY, 'editorial_login'))) {
          return json({ error: 'No se pudo verificar el acceso. Actualiza la verificación e inténtalo de nuevo.' }, request, 400)
        }
        if (email.length > 320 || password.length > 512) return json({ error: 'Credenciales inválidas.' }, request, 401)
        const adminAttemptKeys = await getEditorialLoginAttemptKeys(request, email, env.JWT_SECRET)
        const adminLoginLimit = await getEditorialLoginLimit(env, adminAttemptKeys)
        if (adminLoginLimit.locked) return json({ error: 'Credenciales inválidas.' }, request, 401)

        if (email !== String(env.ADMIN_EMAIL).trim().toLowerCase() || password !== env.ADMIN_PASSWORD) {
          await recordEditorialFailedLogin(env, adminAttemptKeys)
          return json({ error: 'Credenciales inválidas.' }, request, 401)
        }

        await clearEditorialAccountLimit(env, adminAttemptKeys.account)
        await ensureSchema(env)
        const token = await signJwt(env, { sub: email, role: 'admin' })
        const client = getClient(env)
        await client.execute({
          sql: 'INSERT INTO admin_sessions (token_hash, subject, expires_at, last_seen_at) VALUES (?, ?, ?, ?)',
          args: [await sha256(token), email, Math.floor(Date.now() / 1000) + 60 * 60 * 12, Math.floor(Date.now() / 1000)],
        })
        return json({ token }, request)
      }

      if (url.pathname === '/api/admin/logout' && request.method === 'POST') {
        const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || ''
        if (token) {
          await ensureSchema(env)
          await getClient(env).execute({
            sql: 'UPDATE admin_sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL',
            args: [Math.floor(Date.now() / 1000), await sha256(token)],
          })
        }
        return json({ ok: true }, request)
      }

      if (url.pathname === '/api/admin/content' && request.method === 'PUT') {
        const claims = await requireJwt(request, env)

        await ensureSchema(env)
        const body = await request.json()
        const saved = await saveLandingContent(env, body, {
          expectedRevision: request.headers.get('x-content-revision'),
          actorType: 'admin',
          actorId: claims.sub || 'admin',
          source: request.headers.get('x-save-source') || 'admin-panel',
          requestId: request.headers.get('x-request-id') || crypto.randomUUID(),
        })
        await invalidateLandingContentCache(request, env)
        return json({ ok: true, cacheInvalidated: true, contentMeta: saved.meta }, request, 200, {
          'x-content-cache-invalidated': 'true',
        })
      }

      if (url.pathname === '/api/admin/content/audit' && request.method === 'GET') {
        await requireJwt(request, env)
        await ensureSchema(env)
        return json({ items: await listContentAuditEntries(request, env) }, request)
      }

      if (url.pathname === '/api/admin/content/versions' && request.method === 'GET') {
        await requireJwt(request, env)
        await ensureSchema(env)
        return json({ items: await listContentVersions(request, env) }, request)
      }

      if (url.pathname.startsWith('/api/admin/content/versions/') && url.pathname.endsWith('/restore') && request.method === 'POST') {
        const claims = await requireJwt(request, env)
        await ensureSchema(env)
        const revision = url.pathname.split('/').slice(-2, -1)[0]
        const restored = await restoreContentVersion(env, revision, {
          expectedRevision: request.headers.get('x-content-revision'),
          actorType: 'admin',
          actorId: claims.sub || 'admin',
          source: request.headers.get('x-save-source') || 'admin-history',
          requestId: request.headers.get('x-request-id') || crypto.randomUUID(),
        })
        await invalidateLandingContentCache(request, env)
        return json({
          ok: true,
          cacheInvalidated: true,
          contentMeta: restored.meta,
          restoredFromRevision: restored.restoredFromRevision,
        }, request, 200, {
          'x-content-cache-invalidated': 'true',
        })
      }

      if (url.pathname === '/api/quote-requests' && request.method === 'POST') {
        return json({
          ok: false,
          code: 'quote_endpoint_retired',
          error: 'El endpoint legacy de cotizaciones fue retirado. Usa /api/public/quotes.',
        }, request, 410, { 'cache-control': 'no-store' })
      }

      if (url.pathname === '/api/testimonials' && request.method === 'POST') {
        await ensureSchema(env)
        return submitTestimonial(request, env)
      }

      if (url.pathname === '/api/admin/leads' && request.method === 'GET') {
        await requireJwt(request, env)
        await ensureSchema(env)
        return getAdminLeads(request, env)
      }

      if (url.pathname.startsWith('/api/admin/leads/') && request.method === 'GET') {
        await requireJwt(request, env)
        await ensureSchema(env)
        return getAdminLeadDetail(request, env)
      }

      if (url.pathname === '/api/admin/testimonials' && request.method === 'GET') {
        await requireJwt(request, env)
        await ensureSchema(env)
        return getAdminTestimonials(request, env)
      }

      if (url.pathname.startsWith('/api/admin/testimonials/') && url.pathname.endsWith('/review') && request.method === 'PUT') {
        await requireJwt(request, env)
        await ensureSchema(env)
        return reviewAdminTestimonial(request, env)
      }

      if (url.pathname.startsWith('/api/admin/testimonials/') && request.method === 'GET') {
        await requireJwt(request, env)
        await ensureSchema(env)
        return getAdminTestimonialDetail(request, env)
      }

      if (url.pathname === '/api/admin/images' && request.method === 'POST') {
        await requireJwt(request, env)
        return uploadImage(request, env)
      }

      if (url.pathname.startsWith('/images/') && request.method === 'GET') {
        return getImage(request, env)
      }

      return env.ASSETS.fetch(request)
    } catch (error) {
      console.error(error)
      const status = Number.isInteger(error.status) ? error.status : 500
      const message = status >= 500 ? 'Ocurrió un error interno. Intenta nuevamente.' : (error.message || 'Solicitud no válida.')
      return json({ error: message }, request, status)
    }
  },
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(Promise.all([dispatchPendingNotifications(env), dispatchPendingAppNotifications(env)]))
  },
  async queue(batch, env) {
    const isDeadLetterBatch = /notification-events(?:-dev)?-dlq$/.test(String(batch.queue || ''))
    for (const message of batch.messages) {
      try {
        if (isDeadLetterBatch) {
          if (!env.NEON_DATABASE_URL) throw new Error('notification_queue_configuration_missing')
          const { neon } = await import('@neondatabase/serverless')
          await recordQueueFailure(neon(env.NEON_DATABASE_URL), batch.queue, message, 'dead_letter')
          message.ack()
          continue
        }
        const eventId = message.body?.eventId
        if (typeof eventId !== 'string' || !/^[0-9a-f-]{36}$/i.test(eventId)) {
          if (!env.NEON_DATABASE_URL) throw new Error('notification_queue_configuration_missing')
          const { neon } = await import('@neondatabase/serverless')
          await recordQueueFailure(neon(env.NEON_DATABASE_URL), batch.queue || 'unknown', message, 'invalid_message')
          message.ack()
          continue
        }
        await consumeQueuedNotification(env, eventId)
        message.ack()
      } catch (error) {
        console.error(JSON.stringify({ event: 'notification_queue_consumer_failed', severity: 'error', errorCode: 'queue_consumer_failed' }))
        message.retry({ delaySeconds: 60 })
      }
    }
  },
}

export { NotificationHub } from './NotificationHub.js'

async function getCachedLandingContent(request, env) {
  const ttl = getContentCacheTtl(env)
  const cacheControl = request.headers.get('cache-control') || ''
  const pragma = request.headers.get('pragma') || ''
  const bypassCache = ttl <= 0 || cacheControl.includes('no-cache') || cacheControl.includes('no-store') || pragma.includes('no-cache')

  if (bypassCache) {
    await ensureSchema(env)
    const { content, meta } = await getLandingContent(env)
    return json({
      ...content,
      contentMeta: meta,
      approvedTestimonials: await getApprovedTestimonials(env),
    }, request, 200, {
      'cache-control': 'no-store',
      'x-content-cache': 'BYPASS',
    })
  }

  const cache = caches.default
  const cacheRequest = getContentCacheRequest(request)
  const cachedResponse = await cache.match(cacheRequest)

  if (cachedResponse) {
    return withCors(cachedResponse, request, 'HIT')
  }

  await ensureSchema(env)
  const { content, meta } = await getLandingContent(env)
  const response = json({
    ...content,
    contentMeta: meta,
    approvedTestimonials: await getApprovedTestimonials(env),
  }, request, 200, {
    'cache-control': `public, max-age=${ttl}`,
    'x-content-cache': 'MISS',
  })

  await cache.put(cacheRequest, response.clone())
  return response
}

async function invalidateLandingContentCache(request) {
  await caches.default.delete(getContentCacheRequest(request))
}

function getContentCacheRequest(request) {
  const url = new URL(request.url)
  url.pathname = contentCachePath
  url.search = ''
  return new Request(url.toString(), { method: 'GET' })
}

function getContentCacheTtl(env) {
  const ttl = Number(env.CONTENT_CACHE_TTL_SECONDS || 0)
  return Number.isFinite(ttl) && ttl > 0 ? ttl : 0
}

function getClient(env) {
  const url = env.TURSO_URL || env.TURSO_DATABASE_URL
  const authToken = env.TURSO_AUTH_TOKEN

  if (!url || !authToken) {
    throw new Error('Faltan TURSO_URL/TURSO_DATABASE_URL o TURSO_AUTH_TOKEN.')
  }

  return createClient({ url, authToken })
}

async function ensureSchema(env) {
  const client = getClient(env)
  await client.execute(`
    CREATE TABLE IF NOT EXISTS site_content (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)
  await client.execute(`
    CREATE TABLE IF NOT EXISTS site_content_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      content_key TEXT NOT NULL,
      value TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_by TEXT NOT NULL DEFAULT 'system',
      source TEXT NOT NULL DEFAULT 'system',
      base_revision TEXT,
      request_id TEXT
    )
  `)
  await client.execute(`
    CREATE INDEX IF NOT EXISTS idx_site_content_versions_key_id
    ON site_content_versions (content_key, id DESC)
  `)
  await client.execute(`
    CREATE TABLE IF NOT EXISTS contact_leads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      locale TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      message TEXT NOT NULL,
      recipient_email TEXT NOT NULL,
      email_status TEXT NOT NULL DEFAULT 'pending',
      email_error TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)
  await client.execute(`
    CREATE TABLE IF NOT EXISTS testimonial_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      locale TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL,
      company TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      recipient_email TEXT NOT NULL,
      review_status TEXT NOT NULL DEFAULT 'pending',
      review_notes TEXT,
      published_at TEXT,
      email_status TEXT NOT NULL DEFAULT 'pending',
      email_error TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)
  await client.execute(`
    CREATE TABLE IF NOT EXISTS content_change_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      content_key TEXT NOT NULL,
      actor_type TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      source TEXT NOT NULL,
      request_id TEXT NOT NULL,
      previous_updated_at TEXT,
      new_updated_at TEXT NOT NULL,
      previous_value TEXT,
      new_value TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)
  await client.execute(`
    CREATE TABLE IF NOT EXISTS admin_sessions (
      token_hash TEXT PRIMARY KEY,
      subject TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      last_seen_at INTEGER NOT NULL,
      revoked_at INTEGER
    )
  `)
  try {
    await client.execute('ALTER TABLE admin_sessions ADD COLUMN last_seen_at INTEGER NOT NULL DEFAULT 0')
  } catch {
    // Existing Dev databases already have the column.
  }
  await client.execute('CREATE INDEX IF NOT EXISTS idx_admin_sessions_expiry ON admin_sessions (expires_at)')
}

async function getLatestLandingContentRecord(env) {
  const result = await getClient(env).execute({
    sql: `
      SELECT id, content_key, value, created_at, created_by, source, base_revision, request_id
      FROM site_content_versions
      WHERE content_key = ?
      ORDER BY id DESC
      LIMIT 1
    `,
    args: ['landing'],
  })

  if (!result.rows.length) return null

  return serializeContentVersionRecord(result.rows[0])
}

async function getLegacyLandingContentRecord(env) {
  const result = await getClient(env).execute({
    sql: 'SELECT key, value, updated_at FROM site_content WHERE key = ?',
    args: ['landing'],
  })

  if (!result.rows.length) return null

  return {
    key: String(result.rows[0].key),
    value: String(result.rows[0].value),
    updatedAt: String(result.rows[0].updated_at),
  }
}

async function ensureLandingContentRecord(env) {
  const existingRecord = await getLatestLandingContentRecord(env)
  if (existingRecord) return existingRecord

  const legacyRecord = await getLegacyLandingContentRecord(env)
  const content = normalizeContent(legacyRecord ? JSON.parse(legacyRecord.value) : defaultContent)
  const updatedAt = legacyRecord?.updatedAt || createRevisionTimestamp()
  await getClient(env).execute({
    sql: `
      INSERT INTO site_content_versions (
        content_key,
        value,
        created_at,
        created_by,
        source,
        base_revision,
        request_id
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
    args: [
      'landing',
      JSON.stringify(content),
      updatedAt,
      legacyRecord ? 'legacy-import' : 'system',
      legacyRecord ? 'site_content-bootstrap' : 'default-bootstrap',
      null,
      crypto.randomUUID(),
    ],
  })

  return getLatestLandingContentRecord(env)
}

function createRevisionTimestamp() {
  return new Date().toISOString()
}

function createContentMeta(record) {
  return {
    key: 'landing',
    revision: record.revision,
    updatedAt: record.updatedAt,
  }
}

async function writeLandingContent(env, { content, previousRecord, actorType, actorId, source, requestId }) {
  const normalizedContent = normalizeContent(content)
  const serializedContent = JSON.stringify(normalizedContent)
  const nextUpdatedAt = createRevisionTimestamp()

  let insertResult
  try {
    insertResult = await getClient(env).execute({
      sql: `
        INSERT INTO site_content_versions (
          content_key,
          value,
          created_at,
          created_by,
          source,
          base_revision,
          request_id
        )
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      args: ['landing', serializedContent, nextUpdatedAt, actorId, source, previousRecord.revision, requestId],
    })
  } catch (error) {
    if (isBaseRevisionConflictError(error)) {
      throw new HttpError('El contenido cambió en otra sesión. Recarga antes de guardar nuevamente.', 409)
    }
    throw error
  }

  const insertedRevision = String(insertResult.lastInsertRowid || '')

  await getClient(env).execute({
    sql: `
      INSERT INTO content_change_audit (
        content_key,
        actor_type,
        actor_id,
        source,
        request_id,
        previous_updated_at,
        new_updated_at,
        previous_value,
        new_value
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    args: [
      'landing',
      actorType,
      actorId,
      source,
      requestId,
      previousRecord.updatedAt,
      nextUpdatedAt,
      previousRecord.value,
      serializedContent,
    ],
  })

  return {
    content: normalizedContent,
    meta: createContentMeta({
      revision: insertedRevision,
      updatedAt: nextUpdatedAt,
    }),
  }
}

async function getLandingContent(env) {
  const record = await ensureLandingContentRecord(env)
  const storedContent = JSON.parse(record.value)
  const content = normalizeContent(storedContent)
  let meta = createContentMeta(record)

  if (JSON.stringify(content) !== JSON.stringify(storedContent)) {
    const saved = await writeLandingContent(env, {
      content,
      previousRecord: record,
      actorType: 'system',
      actorId: 'content-normalizer',
      source: 'worker-normalization',
      requestId: crypto.randomUUID(),
    })
    meta = saved.meta
  }

  return { content, meta }
}

async function saveLandingContent(env, content, options = {}) {
  const previousRecord = await ensureLandingContentRecord(env)
  const expectedRevision = normalizeText(options.expectedRevision)

  if (!expectedRevision) {
    throw new HttpError('Falta la revisión esperada del contenido.', 400)
  }

  if (previousRecord.revision !== expectedRevision) {
    throw new HttpError('El contenido cambió en otra sesión. Recarga antes de guardar nuevamente.', 409)
  }

  return writeLandingContent(env, {
    content,
    previousRecord,
    actorType: options.actorType || 'admin',
    actorId: options.actorId || 'unknown',
    source: options.source || 'admin-panel',
    requestId: options.requestId || crypto.randomUUID(),
  })
}

async function listContentAuditEntries(request, env) {
  const url = new URL(request.url)
  const limit = clampPositiveInteger(url.searchParams.get('limit'), 20, 200)
  const result = await getClient(env).execute({
    sql: `
      SELECT id, content_key, actor_type, actor_id, source, request_id, previous_updated_at, new_updated_at, created_at
      FROM content_change_audit
      WHERE content_key = 'landing'
      ORDER BY id DESC
      LIMIT ?
    `,
    args: [limit],
  })

  return result.rows.map((row) => ({
    id: toNumber(row.id),
    contentKey: String(row.content_key),
    actorType: String(row.actor_type),
    actorId: String(row.actor_id),
    source: String(row.source),
    requestId: String(row.request_id),
    previousUpdatedAt: row.previous_updated_at ? String(row.previous_updated_at) : '',
    newUpdatedAt: String(row.new_updated_at),
    createdAt: String(row.created_at),
  }))
}

async function listContentVersions(request, env) {
  const url = new URL(request.url)
  const limit = clampPositiveInteger(url.searchParams.get('limit'), 20, 200)
  const result = await getClient(env).execute({
    sql: `
      SELECT id, content_key, value, created_at, created_by, source, base_revision, request_id
      FROM site_content_versions
      WHERE content_key = 'landing'
      ORDER BY id DESC
      LIMIT ?
    `,
    args: [limit],
  })

  return result.rows.map((row) => {
    const item = serializeContentVersionRecord(row)
    return {
      revision: item.revision,
      updatedAt: item.updatedAt,
      createdBy: item.createdBy,
      source: item.source,
      baseRevision: item.baseRevision,
      requestId: item.requestId,
    }
  })
}

async function getContentVersionByRevision(env, revision) {
  const revisionNumber = Number(revision)
  if (!Number.isInteger(revisionNumber) || revisionNumber <= 0) {
    throw new HttpError('Versión inválida.', 400)
  }

  const result = await getClient(env).execute({
    sql: `
      SELECT id, content_key, value, created_at, created_by, source, base_revision, request_id
      FROM site_content_versions
      WHERE content_key = 'landing' AND id = ?
      LIMIT 1
    `,
    args: [revisionNumber],
  })

  if (!result.rows.length) {
    throw new HttpError('Versión no encontrada.', 404)
  }

  return serializeContentVersionRecord(result.rows[0])
}

async function restoreContentVersion(env, revision, options = {}) {
  const previousRecord = await ensureLandingContentRecord(env)
  const expectedRevision = normalizeText(options.expectedRevision)

  if (!expectedRevision) {
    throw new HttpError('Falta la revisión esperada del contenido.', 400)
  }

  if (previousRecord.revision !== expectedRevision) {
    throw new HttpError('El contenido cambió en otra sesión. Recarga antes de restaurar.', 409)
  }

  const targetRecord = await getContentVersionByRevision(env, revision)
  const restored = await writeLandingContent(env, {
    content: JSON.parse(targetRecord.value),
    previousRecord,
    actorType: options.actorType || 'admin',
    actorId: options.actorId || 'unknown',
    source: options.source || `admin-restore:${targetRecord.revision}`,
    requestId: options.requestId || crypto.randomUUID(),
  })

  return {
    ...restored,
    restoredFromRevision: targetRecord.revision,
  }
}

function serializeContentVersionRecord(row) {
  return {
    id: toNumber(row.id),
    key: String(row.content_key),
    revision: String(row.id),
    value: String(row.value),
    updatedAt: String(row.created_at),
    createdBy: row.created_by ? String(row.created_by) : '',
    source: row.source ? String(row.source) : '',
    baseRevision: row.base_revision ? String(row.base_revision) : '',
    requestId: row.request_id ? String(row.request_id) : '',
  }
}

function isBaseRevisionConflictError(error) {
  const message = String(error?.message || '')
  return message.includes('idx_site_content_versions_key_base_revision_unique')
    || (message.includes('UNIQUE constraint failed') && message.includes('site_content_versions.content_key') && message.includes('site_content_versions.base_revision'))
}

async function getApprovedTestimonials(env) {
  const result = await getClient(env).execute({
    sql: `
      SELECT id, locale, full_name, role, company, message, published_at, created_at
      FROM testimonial_submissions
      WHERE review_status = 'approved'
      ORDER BY datetime(COALESCE(published_at, created_at)) DESC, id DESC
    `,
  })

  return result.rows.reduce((accumulator, row) => {
    const locale = String(row.locale) === 'en' ? 'en' : 'es'
    accumulator[locale].push(serializeApprovedTestimonial(row))
    return accumulator
  }, { es: [], en: [] })
}

async function submitTestimonial(request, env) {
  const input = validateTestimonialPayload(await request.json())
  const { content } = await getLandingContent(env)
  const localeContent = content.locales?.[input.locale] || content.locales?.[content.defaultLocale] || content.locales?.es || defaultContent.locales.es
  const recipientEmail = localeContent.contact?.email || defaultContent.locales.es.contact.email

  const insertResult = await getClient(env).execute({
    sql: `
      INSERT INTO testimonial_submissions (
        locale,
        full_name,
        role,
        company,
        email,
        phone,
        message,
        recipient_email,
        review_status,
        review_notes,
        published_at,
        email_status,
        email_error
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, NULL, 'pending', NULL)
    `,
    args: [input.locale, input.fullName, input.role, input.company, input.email, input.phone, input.message, recipientEmail],
  })

  const testimonialId = Number(insertResult.lastInsertRowid)

  try {
    await sendTestimonialEmail(env, {
      id: testimonialId,
      locale: input.locale,
      fullName: input.fullName,
      role: input.role,
      company: input.company,
      email: input.email,
      phone: input.phone,
      message: input.message,
      recipientEmail,
      createdAt: new Date().toISOString(),
      reviewStatus: 'pending',
    })

    await updateTestimonialEmailStatus(env, testimonialId, 'sent', null)
    return json({ ok: true, testimonialId, emailSent: true }, request, 201)
  } catch (error) {
    await updateTestimonialEmailStatus(env, testimonialId, 'failed', error.message || 'No se pudo enviar el correo.')
    return json({
      ok: true,
      testimonialId,
      emailSent: false,
      warning: input.locale === 'en'
        ? 'Your testimonial was saved, but the email notification could not be sent.'
        : 'Tu testimonio fue guardado, pero no se pudo enviar la notificación por correo.',
    }, request, 201)
  }
}

async function getAdminLeads(request, env) {
  const url = new URL(request.url)
  const page = clampPositiveInteger(url.searchParams.get('page'), 1)
  const pageSize = clampPositiveInteger(url.searchParams.get('pageSize'), 10, 50)
  const offset = (page - 1) * pageSize
  const client = getClient(env)

  const [countResult, leadsResult] = await Promise.all([
    client.execute('SELECT COUNT(*) AS total FROM contact_leads'),
    client.execute({
      sql: `
        SELECT id, locale, full_name, email, phone, recipient_email, email_status, created_at, message
        FROM contact_leads
        ORDER BY datetime(created_at) DESC, id DESC
        LIMIT ? OFFSET ?
      `,
      args: [pageSize, offset],
    }),
  ])

  const total = toNumber(countResult.rows[0]?.total)
  return json({
    items: leadsResult.rows.map((row) => serializeLeadSummary(row)),
    pagination: {
      page,
      pageSize,
      totalItems: total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  }, request)
}

async function getAdminLeadDetail(request, env) {
  const url = new URL(request.url)
  const leadId = Number(url.pathname.split('/').pop())
  if (!Number.isInteger(leadId) || leadId <= 0) throw new HttpError('Solicitud inválida.', 400)

  const result = await getClient(env).execute({
    sql: `
      SELECT id, locale, full_name, email, phone, message, recipient_email, email_status, email_error, created_at
      FROM contact_leads
      WHERE id = ?
      LIMIT 1
    `,
    args: [leadId],
  })

  if (!result.rows.length) throw new HttpError('Solicitud no encontrada.', 404)
  return json({ item: serializeLeadDetail(result.rows[0]) }, request)
}

async function getAdminTestimonials(request, env) {
  const url = new URL(request.url)
  const page = clampPositiveInteger(url.searchParams.get('page'), 1)
  const pageSize = clampPositiveInteger(url.searchParams.get('pageSize'), 10, 50)
  const offset = (page - 1) * pageSize
  const client = getClient(env)

  const [countResult, testimonialsResult] = await Promise.all([
    client.execute('SELECT COUNT(*) AS total FROM testimonial_submissions'),
    client.execute({
      sql: `
        SELECT id, locale, full_name, role, company, email, phone, recipient_email, review_status, email_status, created_at, message
        FROM testimonial_submissions
        ORDER BY datetime(created_at) DESC, id DESC
        LIMIT ? OFFSET ?
      `,
      args: [pageSize, offset],
    }),
  ])

  const total = toNumber(countResult.rows[0]?.total)
  return json({
    items: testimonialsResult.rows.map((row) => serializeTestimonialSummary(row)),
    pagination: {
      page,
      pageSize,
      totalItems: total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  }, request)
}

async function getAdminTestimonialDetail(request, env) {
  const url = new URL(request.url)
  const testimonialId = Number(url.pathname.split('/').pop())
  if (!Number.isInteger(testimonialId) || testimonialId <= 0) throw new HttpError('Testimonio inválido.', 400)

  const result = await getClient(env).execute({
    sql: `
      SELECT id, locale, full_name, role, company, email, phone, message, recipient_email, review_status, review_notes, published_at, email_status, email_error, created_at
      FROM testimonial_submissions
      WHERE id = ?
      LIMIT 1
    `,
    args: [testimonialId],
  })

  if (!result.rows.length) throw new HttpError('Testimonio no encontrado.', 404)
  return json({ item: serializeTestimonialDetail(result.rows[0]) }, request)
}

async function reviewAdminTestimonial(request, env) {
  const url = new URL(request.url)
  const testimonialId = Number(url.pathname.split('/').slice(-2, -1)[0])
  if (!Number.isInteger(testimonialId) || testimonialId <= 0) throw new HttpError('Testimonio inválido.', 400)

  const body = await request.json()
  const reviewStatus = body?.reviewStatus === 'approved' ? 'approved' : body?.reviewStatus === 'rejected' ? 'rejected' : ''
  if (!reviewStatus) throw new HttpError('Estado de revisión inválido.', 400)

  const reviewNotes = normalizeText(body?.reviewNotes)
  const publishedAt = reviewStatus === 'approved' ? new Date().toISOString() : null

  await getClient(env).execute({
    sql: `
      UPDATE testimonial_submissions
      SET review_status = ?, review_notes = ?, published_at = ?
      WHERE id = ?
    `,
    args: [reviewStatus, reviewNotes || null, publishedAt, testimonialId],
  })

  const result = await getClient(env).execute({
    sql: `
      SELECT id, locale, full_name, role, company, email, phone, message, recipient_email, review_status, review_notes, published_at, email_status, email_error, created_at
      FROM testimonial_submissions
      WHERE id = ?
      LIMIT 1
    `,
    args: [testimonialId],
  })

  if (!result.rows.length) throw new HttpError('Testimonio no encontrado.', 404)
  return json({ ok: true, item: serializeTestimonialDetail(result.rows[0]) }, request)
}

function validateTestimonialPayload(payload) {
  const locale = payload?.locale === 'en' ? 'en' : 'es'
  const fullName = normalizeText(payload?.fullName)
  const role = normalizeText(payload?.role)
  const company = normalizeText(payload?.company)
  const email = normalizeText(payload?.email).toLowerCase()
  const phone = normalizeText(payload?.phone)
  const message = normalizeText(payload?.message)

  if (!fullName) throw new HttpError(locale === 'en' ? 'Name is required.' : 'El nombre es obligatorio.', 400)
  if (!role) throw new HttpError(locale === 'en' ? 'Role is required.' : 'El cargo es obligatorio.', 400)
  if (!isValidEmail(email)) throw new HttpError(locale === 'en' ? 'Enter a valid email.' : 'Ingresa un correo válido.', 400)
  if (!message) throw new HttpError(locale === 'en' ? 'Testimonial is required.' : 'El testimonio es obligatorio.', 400)

  return { locale, fullName, role, company, email, phone, message }
}

async function sendTestimonialEmail(env, testimonial) {
  if (!env.RESEND_API_KEY) throw new Error('Falta RESEND_API_KEY.')
  if (!env.RESEND_FROM_EMAIL) throw new Error('Falta RESEND_FROM_EMAIL.')

  const subject = testimonial.locale === 'en'
    ? `New testimonial pending review from ${testimonial.fullName}`
    : `Nuevo testimonio pendiente de revisión de ${testimonial.fullName}`

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.RESEND_FROM_EMAIL,
      to: [testimonial.recipientEmail],
      reply_to: testimonial.email,
      subject,
      text: formatTestimonialEmailText(testimonial),
      html: formatTestimonialEmailHtml(testimonial),
    }),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => null)
    throw new Error(error?.message || 'Resend no aceptó el envío.')
  }
}

function formatTestimonialEmailText(testimonial) {
  const labels = testimonial.locale === 'en'
    ? {
        title: 'New testimonial pending review',
        name: 'Name',
        role: 'Role',
        company: 'Company',
        email: 'Email',
        phone: 'Phone',
        testimonial: 'Testimonial',
        locale: 'Language',
        createdAt: 'Created at',
      }
    : {
        title: 'Nuevo testimonio pendiente de revisión',
        name: 'Nombre',
        role: 'Cargo',
        company: 'Empresa',
        email: 'Correo',
        phone: 'Teléfono',
        testimonial: 'Testimonio',
        locale: 'Idioma',
        createdAt: 'Fecha',
      }

  return [
    labels.title,
    `${labels.name}: ${testimonial.fullName}`,
    `${labels.role}: ${testimonial.role}`,
    `${labels.company}: ${testimonial.company || '-'}`,
    `${labels.email}: ${testimonial.email}`,
    `${labels.phone}: ${testimonial.phone || '-'}`,
    `${labels.locale}: ${testimonial.locale.toUpperCase()}`,
    `${labels.createdAt}: ${testimonial.createdAt}`,
    '',
    `${labels.testimonial}:`,
    testimonial.message,
  ].join('\n')
}

function formatTestimonialEmailHtml(testimonial) {
  const labels = testimonial.locale === 'en'
    ? {
        title: 'New testimonial pending review',
        name: 'Name',
        role: 'Role',
        company: 'Company',
        email: 'Email',
        phone: 'Phone',
        testimonial: 'Testimonial',
        locale: 'Language',
        createdAt: 'Created at',
      }
    : {
        title: 'Nuevo testimonio pendiente de revisión',
        name: 'Nombre',
        role: 'Cargo',
        company: 'Empresa',
        email: 'Correo',
        phone: 'Teléfono',
        testimonial: 'Testimonio',
        locale: 'Idioma',
        createdAt: 'Fecha',
      }

  return `
    <div style="margin:0;padding:32px 16px;background:#f4f7fb;font-family:Arial,sans-serif;color:#102544;">
      <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #dbe3ee;border-radius:18px;overflow:hidden;box-shadow:0 18px 48px rgba(16,37,68,0.08);">
        <div style="padding:28px 32px;background:linear-gradient(135deg,#7a1217,#ed1c24);color:#ffffff;">
          <div style="font-size:12px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;opacity:0.82;">Cortes Rodriguez Asesores</div>
          <h1 style="margin:10px 0 0;font-size:28px;line-height:1.2;">${escapeHtml(labels.title)}</h1>
        </div>
        <div style="padding:28px 32px;">
          <div style="display:grid;gap:14px;">
            ${renderEmailRow(labels.name, testimonial.fullName)}
            ${renderEmailRow(labels.role, testimonial.role)}
            ${renderEmailRow(labels.company, testimonial.company || '-')}
            ${renderEmailRow(labels.email, testimonial.email)}
            ${renderEmailRow(labels.phone, testimonial.phone || '-')}
            ${renderEmailRow(labels.locale, testimonial.locale.toUpperCase())}
            ${renderEmailRow(labels.createdAt, testimonial.createdAt)}
          </div>
          <div style="margin-top:24px;padding:20px 22px;background:#fff6f6;border:1px solid #f2d8da;border-radius:14px;">
            <div style="margin:0 0 10px;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#8c4a50;">${escapeHtml(labels.testimonial)}</div>
            <p style="margin:0;font-size:15px;line-height:1.7;color:#102544;">${escapeHtml(testimonial.message).replace(/\n/g, '<br />')}</p>
          </div>
        </div>
      </div>
    </div>
  `
}

function renderEmailRow(label, value) {
  return `
    <div style="display:grid;gap:4px;padding-bottom:14px;border-bottom:1px solid #edf2f7;">
      <div style="font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#6a7b91;">${escapeHtml(label)}</div>
      <div style="font-size:16px;line-height:1.5;color:#102544;">${escapeHtml(value)}</div>
    </div>
  `
}

async function updateTestimonialEmailStatus(env, testimonialId, status, errorMessage) {
  await getClient(env).execute({
    sql: 'UPDATE testimonial_submissions SET email_status = ?, email_error = ? WHERE id = ?',
    args: [status, errorMessage, testimonialId],
  })
}

function serializeLeadSummary(row) {
  return {
    id: toNumber(row.id),
    locale: String(row.locale),
    fullName: String(row.full_name),
    email: String(row.email),
    phone: String(row.phone),
    recipientEmail: String(row.recipient_email),
    emailStatus: String(row.email_status),
    createdAt: String(row.created_at),
    messagePreview: truncateText(String(row.message), 140),
  }
}

function serializeLeadDetail(row) {
  return {
    id: toNumber(row.id),
    locale: String(row.locale),
    fullName: String(row.full_name),
    email: String(row.email),
    phone: String(row.phone),
    message: String(row.message),
    recipientEmail: String(row.recipient_email),
    emailStatus: String(row.email_status),
    emailError: row.email_error ? String(row.email_error) : '',
    createdAt: String(row.created_at),
  }
}

function serializeTestimonialSummary(row) {
  return {
    id: toNumber(row.id),
    locale: String(row.locale),
    fullName: String(row.full_name),
    role: String(row.role),
    company: String(row.company || ''),
    email: String(row.email),
    phone: String(row.phone || ''),
    recipientEmail: String(row.recipient_email),
    reviewStatus: String(row.review_status),
    emailStatus: String(row.email_status),
    createdAt: String(row.created_at),
    messagePreview: truncateText(String(row.message), 140),
  }
}

function serializeTestimonialDetail(row) {
  return {
    id: toNumber(row.id),
    locale: String(row.locale),
    fullName: String(row.full_name),
    role: String(row.role),
    company: String(row.company || ''),
    email: String(row.email),
    phone: String(row.phone || ''),
    message: String(row.message),
    recipientEmail: String(row.recipient_email),
    reviewStatus: String(row.review_status),
    reviewNotes: row.review_notes ? String(row.review_notes) : '',
    publishedAt: row.published_at ? String(row.published_at) : '',
    emailStatus: String(row.email_status),
    emailError: row.email_error ? String(row.email_error) : '',
    createdAt: String(row.created_at),
  }
}

function serializeApprovedTestimonial(row) {
  const company = String(row.company || '').trim()
  const role = String(row.role || '').trim()
  return {
    id: toNumber(row.id),
    name: String(row.full_name),
    role: company ? `${role} · ${company}` : role,
    text: String(row.message),
    createdAt: String(row.created_at),
    publishedAt: row.published_at ? String(row.published_at) : '',
  }
}

function clampPositiveInteger(value, fallback, max = Number.MAX_SAFE_INTEGER) {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) return fallback
  return Math.min(parsed, max)
}

function normalizeText(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function toNumber(value) {
  return typeof value === 'number' ? value : Number(value || 0)
}

function truncateText(value, maxLength) {
  if (value.length <= maxLength) return value
  return `${value.slice(0, maxLength - 1)}…`
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

async function uploadImage(request, env) {
  if (!env.GALLERY_IMAGES) throw new Error('Falta configurar el bucket R2 GALLERY_IMAGES.')

  const contentType = request.headers.get('content-type') || ''
  if (!contentType.startsWith('image/webp')) throw new HttpError('Solo se aceptan imágenes WebP optimizadas.', 400)

  const bytes = await request.arrayBuffer()
  if (!bytes.byteLength) throw new HttpError('La imagen está vacía.', 400)
  if (bytes.byteLength > 480 * 1024) throw new HttpError('La imagen optimizada supera el tamaño permitido.', 400)

  const key = `gallery/${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.webp`
  await env.GALLERY_IMAGES.put(key, bytes, {
    httpMetadata: {
      contentType: 'image/webp',
      cacheControl: 'public, max-age=31536000, immutable',
    },
    customMetadata: {
      originalName: request.headers.get('x-file-name') || 'imagen.webp',
    },
  })

  return json({ key, url: `/images/${key}` }, request)
}

export async function getImage(request, env) {
  if (!env.GALLERY_IMAGES) throw new Error('Falta configurar el bucket R2 GALLERY_IMAGES.')

  const url = new URL(request.url)
  let key
  try { key = decodeURIComponent(url.pathname.replace(/^\/images\//, '')) } catch { return new Response('Imagen no encontrada.', { status: 404, headers: corsHeaders(request) }) }
  // Request attachments are private and must only be served by the authenticated
  // operations route, which checks assignment, role, payment, and object status.
  if (!key.startsWith('gallery/')) return new Response('Imagen no encontrada.', { status: 404, headers: corsHeaders(request) })
  const object = await env.GALLERY_IMAGES.get(key)
  if (!object) return new Response('Imagen no encontrada.', { status: 404, headers: corsHeaders(request) })

  const headers = new Headers()
  object.writeHttpMetadata(headers)
  headers.set('etag', object.httpEtag)
  headers.set('cache-control', headers.get('cache-control') || 'public, max-age=31536000, immutable')
  Object.entries(corsHeaders(request)).forEach(([name, value]) => headers.set(name, value))

  return new Response(object.body, { headers })
}

async function signJwt(env, payload) {
  const now = Math.floor(Date.now() / 1000)
  const header = { alg: 'HS256', typ: 'JWT' }
  const claims = {
    ...payload,
    iat: now,
    exp: now + 60 * 60 * 12,
  }
  const data = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(claims))}`
  const signature = await hmac(env, data)
  return `${data}.${signature}`
}

async function requireJwt(request, env) {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) throw new HttpError('Sesión requerida.', 401)

  const [encodedHeader, encodedPayload, signature] = token.split('.')
  if (!encodedHeader || !encodedPayload || !signature) throw new HttpError('Sesión inválida.', 401)

  const data = `${encodedHeader}.${encodedPayload}`
  const expectedSignature = await hmac(env, data)
  if (signature !== expectedSignature) throw new HttpError('Sesión inválida.', 401)

  const payload = JSON.parse(base64UrlDecode(encodedPayload))
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) throw new HttpError('Sesión vencida.', 401)
  if (payload.role !== 'admin') throw new HttpError('Sesión sin permisos.', 403)

  await ensureSchema(env)
  const now = Math.floor(Date.now() / 1000)
  const session = await getClient(env).execute({
    sql: 'SELECT token_hash FROM admin_sessions WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > ? AND last_seen_at > ? LIMIT 1',
    args: [await sha256(token), now, now - ADMIN_IDLE_TIMEOUT_SECONDS],
  })
  if (!session.rows.length) throw new HttpError('Sesión inválida.', 401)

  await getClient(env).execute({
    sql: 'UPDATE admin_sessions SET last_seen_at = ? WHERE token_hash = ? AND revoked_at IS NULL',
    args: [now, await sha256(token)],
  })

  return payload
}

async function getEditorialLoginAttemptKeys(request, email, secret) {
  return {
    account: await hmac({ JWT_SECRET: secret }, `editorial-login-account:${email}`),
    ip: await hmac({ JWT_SECRET: secret }, `editorial-login-ip:${request.headers.get('cf-connecting-ip') || 'unknown'}`),
  }
}

async function getEditorialLoginLimit(env, keys) {
  if (!env.NEON_DATABASE_URL) return { locked: false }
  const { neon } = await import('@neondatabase/serverless')
  const sql = neon(env.NEON_DATABASE_URL)
  await sql`
    WITH expired AS (
      SELECT scope, identifier_hash FROM operations.login_attempt_limits
      WHERE expires_at <= NOW()
      ORDER BY expires_at
      LIMIT 100
      FOR UPDATE SKIP LOCKED
    )
    DELETE FROM operations.login_attempt_limits a
    USING expired e
    WHERE a.scope = e.scope AND a.identifier_hash = e.identifier_hash
  `
  const rows = await sql`
    SELECT COALESCE(bool_or(locked_until > NOW()), FALSE) AS locked
    FROM operations.login_attempt_limits
    WHERE (scope = 'account' AND identifier_hash = ${keys.account})
       OR (scope = 'ip' AND identifier_hash = ${keys.ip})
  `
  return { locked: Boolean(rows[0]?.locked) }
}

async function recordEditorialFailedLogin(env, keys) {
  if (!env.NEON_DATABASE_URL) return
  const { neon } = await import('@neondatabase/serverless')
  const sql = neon(env.NEON_DATABASE_URL)
  await sql`
    INSERT INTO operations.login_attempt_limits
      (scope, identifier_hash, failed_attempts, window_started_at, locked_until, expires_at)
    VALUES
      ('account', ${keys.account}, 1, NOW(), NULL, NOW() + INTERVAL '1 day'),
      ('ip', ${keys.ip}, 1, NOW(), NULL, NOW() + INTERVAL '1 day')
    ON CONFLICT (scope, identifier_hash) DO UPDATE SET
      failed_attempts = CASE
        WHEN operations.login_attempt_limits.window_started_at < NOW() - INTERVAL '15 minutes' THEN 1
        ELSE operations.login_attempt_limits.failed_attempts + 1
      END,
      window_started_at = CASE
        WHEN operations.login_attempt_limits.window_started_at < NOW() - INTERVAL '15 minutes' THEN NOW()
        ELSE operations.login_attempt_limits.window_started_at
      END,
      locked_until = CASE
        WHEN (CASE WHEN operations.login_attempt_limits.window_started_at < NOW() - INTERVAL '15 minutes' THEN 1
          ELSE operations.login_attempt_limits.failed_attempts + 1 END) >= 15 THEN NOW() + INTERVAL '30 minutes'
        WHEN (CASE WHEN operations.login_attempt_limits.window_started_at < NOW() - INTERVAL '15 minutes' THEN 1
          ELSE operations.login_attempt_limits.failed_attempts + 1 END) >= 10 THEN NOW() + INTERVAL '5 minutes'
        WHEN (CASE WHEN operations.login_attempt_limits.window_started_at < NOW() - INTERVAL '15 minutes' THEN 1
          ELSE operations.login_attempt_limits.failed_attempts + 1 END) >= 5 THEN NOW() + INTERVAL '1 minute'
        ELSE NULL
      END,
      expires_at = NOW() + INTERVAL '1 day'
  `
}

async function clearEditorialAccountLimit(env, accountHash) {
  if (!env.NEON_DATABASE_URL) return
  const { neon } = await import('@neondatabase/serverless')
  const sql = neon(env.NEON_DATABASE_URL)
  await sql`
    DELETE FROM operations.login_attempt_limits
    WHERE scope = 'account' AND identifier_hash = ${accountHash}
  `
}

function isValidTurnstileToken(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 2048
}

async function hmac(env, data) {
  if (!env.JWT_SECRET) throw new Error('Falta JWT_SECRET.')

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(env.JWT_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data))
  return base64UrlEncodeBytes(new Uint8Array(signature))
}

async function sha256(value) {
  return base64UrlEncodeBytes(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))))
}

function base64UrlEncode(value) {
  return base64UrlEncodeBytes(new TextEncoder().encode(value))
}

function base64UrlEncodeBytes(bytes) {
  let binary = ''
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte)
  })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64UrlDecode(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=')
  return atob(base64)
}

class HttpError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

function json(payload, request, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...jsonHeaders,
      ...corsHeaders(request),
      ...extraHeaders,
    },
  })
}

function withCors(response, request, cacheStatus) {
  const headers = new Headers(response.headers)
  Object.entries(corsHeaders(request)).forEach(([key, value]) => headers.set(key, value))
  headers.set('x-content-cache', cacheStatus)
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

function corsHeaders(request) {
  const origin = request.headers.get('origin')

  return {
    'access-control-allow-origin': origin || '*',
    'access-control-allow-methods': 'GET,POST,PUT,OPTIONS',
    'access-control-allow-headers': 'authorization,content-type,x-file-name',
  }
}
