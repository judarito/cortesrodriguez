# Plan de despliegue a Producción

**Proyecto:** Cortés Rodríguez Asesores
**Rama objetivo:** `main` (Worker `cortes-rodriguez-asesores`)
**Documento creado:** diciembre de 2026
**Alcance:** plan ejecutable y por fases para llevar el sistema actual de Dev a Producción.

Este plan se basa en el código y la configuración vigentes del repositorio. No contiene secretos reales; los comandos usan nombres de variables y marcadores genéricos.

---

## 1. Estado actual (punto de partida)

| Componente | Dev (`cortes-rodriguez-asesores-dev`) | Producción (`cortes-rodriguez-asesores`) |
|---|---|---|
| Landing / contenido público | Turso | Turso Producción existente |
| Plataforma operativa, pagos, colas, notificaciones | Neon + Cloudflare | Neon producción (pendiente de provisionar) |
| Configuración Worker | `wrangler.dev.jsonc` | `wrangler.jsonc` (ya existe, sin `workers_dev` en prod) |
| Assets | `dist/` con `not_found_handling: single-page-application` | mismo mecanismo |
| R2 | bucket `-dev` | bucket producción |
| Queues | `cra-notification-events-dev` + DLQ `-dev-dlq` | `cra-notification-events` + DLQ `cra-notification-events-dlq` |
| Durable Objects | `NotificationHub` enlazado, migración `notifications-hub-v1` | misma clase/migración por aplicar |
| Cron | `*/30 * * * *` | `* * * * *` (despacho del outbox cada minuto) |
| Observabilidad | `observability: enabled` | no configurada en `wrangler.jsonc` |
| Flags | Flagship Dev (`app_id` dev, flags `landing_new_request_button`, `payment_checkout_bricks_enabled`) | Flagship Producción (otra app_id) |

**Restricciones operativas heredadas del código:**
- `scripts/migrate-operations.js` **solo** aplica migraciones operativas si carga `.env.dev` (bloqueo explícito) y rechaza además cualquier `DOTENV_CONFIG_PATH` distinto de `.env.dev`. Como carga ese archivo con `override: true`, exportar `NEON_DATABASE_URL` de producción en el shell no sirve: el valor de `.env.dev` gana. Para Producción hay que habilitar una vía segura equivalente (ver Fase 1).
- `npm run deploy` está enrutado a Dev (`deploy:dev`); Producción exige un flujo de despliegue aparte (PR aprobado a `main`).
- La identidad de correo y la app Mercado Pago son independientes entre entornos; nada de Dev se reutiliza en Producción.

---

## 2. Matriz de componentes y riesgos

| Componente | Recurso | Depende de | Riesgo principal | Mitigación resumida |
|---|---|---|---|---|
| Base turso landing | `TURSO_URL`/`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Cuenta Turso prod | Pérdida de contenido editorial; caché TTL | Backup, `CONTENT_CACHE_TTL_SECONDS` sano, restauración por migraciones 001-006 |
| Base Neon operativa | `cortesrodriguez-prod` (`NEON_DATABASE_URL`) | Cuenta Neon prod + migraciones 001-051 | Migraciones no idempotentes en pleno ciclo; bloqueo del script | Aplicación en ventana, snapshot previo, script prod seleccionado |
| Migraciones operativas | `worker/db/migrations/*.sql` | Neon | Orden/frontera mal aplicados | Fase 1: aplicar en orden desde `001`; verificar con consultas de humo |
| Worker | `wrangler.jsonc`, `worker/index.js` | build + secretos + bindings | Mala configuración de rutas/assets | PR a `main`, revisión, deploy manual dirigido |
| R2 | `GALLERY_IMAGES` → `cortes-rodriguez-asesores-images` | Cuenta Cloudflare R2 | Subida/lectura de imágenes rotas; datos huérfanos | Claves del bucket por separado; URLs `/images/`; no borrarlo en prod |
| Queues | `NOTIFICATION_EVENTS_QUEUE` → `cra-notification-events` (+DLQ) | Cuenta Cloudflare | Mensajes perdidos o tramados | Productor/consumidor en configuración; DLQ; reintentos `max_retries 5`, `retry_delay 60` |
| Durable Objects | `APP_NOTIFICATION_HUB` / `NotificationHub` (WebSocket) | Worker | State/output cambia; almacenamiento de clase | Migración `notifications-hub-v1` al desplegar; WebSocket ticket con expiración |
| Correo Resend | `RESEND_API_KEY`/`RESEND_OPERATIONS_API_KEY`, `RESEND_WEBHOOK_SECRET`, `RESEND_FROM_EMAIL` | Resend y dominio Producción existentes | Romper el correo actual de la landing; fallo de webhook | Verificar configuración actual antes de añadir el flujo operativo; no reemplazar remitente ni dominio sin ventana controlada |
| Pagos Mercado Pago | `MP_ACCESS_TOKEN`, `MP_BRICKS_PUBLIC_KEY`, `MP_BRICKS_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` | app Mercado Pago prod | Cuenta de prueba en producción; token rotado; webhook sin firma | Desacople por configuración (sección 6), rotación sin downtime, idempotencia |
| Flags | Flagship app prod | Flagship | Flag fuera de control | `fail closed` en código (`getBooleanValue` con fallback); variante default off |
| Turnstile | `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile widget prod | Sin desafío en formularios públicos | Widget propio para prod; validación en servidor (`verifyTurnstile`) |
| Observabilidad | `observability` + Workers Logs | Cuenta Cloudflare | Sin logs en prod; DLQ silenciosa | Habilitar en `wrangler.jsonc`, alertas por DLQ/outbox atascado |
| Node legacy | compatibilidad Worker (`compatibility_date` 2026-05-13) y scripts Node (Node ≥ 18) | No hay `compatibility_flags` | Dependencias usan APIs de Node en Workers | Documentar y validar en Fase 3; no depender de APIs de Node legacy en edge |

---

## 3. Fases del despliegue

### Fase 0 — Preparación y asignación de responsables

**Objetivo:** dejar claros dueños, acceso y habilitar condiciones sin tocar código.

1. Definir responsables por componente (ver Checklist, sección 11).
2. Asegurar cuentas de servicio y accesos segregados por entorno (no usar credenciales de Dev).
3. Abrir PR base para crear/ajustar `docs` si hace falta; **no** desplegar aún.
4. Preparar una lista genérica de secretos (sin valores) para cargar (sección 8).
5. Fijar ventana de despliegue (bajo tráfico) y ventana de rollback (mínimo 60 min).
6. **Requisito innegociable:** realizar y conservar un backup verificable de la base Turso de Producción antes de cualquier migración, cambio de esquema o corte. El despliegue queda en **NO-GO** si el backup no existe, no puede identificarse o no se ha validado.

**Comandos seguros de referencia (sin valores):**

```bash
# Revisar estado del repo y configs
git status
git diff main..dev -- wrangler.jsonc .github/ README.md docs/
npm run check   # tests unitarios + build
```

**Entregable:** lista de responsables, ventana definida, checklist de secretos, plan de corte.

### Fase 1 — Provisión de bases de datos y migraciones

**Objetivo:** provisionar desde cero los componentes operativos de Producción y conservar únicamente el contenido editorial Turso que ya exista.

> **Modelo de Producción:** Producción actualmente contiene solo la landing, su contenido editorial en Turso y el correo de la landing mediante Resend y el dominio productivo existentes. Neon operativo, Worker operativo, R2, Queues/DLQ, Durable Objects, configuración operativa adicional de Resend, flags y Mercado Pago se crean como componentes nuevos. No hay datos operativos de cotizaciones, reservas, pagos o adjuntos que migrar desde Producción. Esta condición reduce el riesgo de promoción; no elimina el backup obligatorio de Turso.

Dependencias: cuentas Neon y Turso en Producción; acceso de provisión; responsable del contenido editorial.

1. Confirmar/acceder a la base Neon de Producción `cortesrodriguez-prod` (rol de aplicación `NEON_DATABASE_URL` con permisos de lectura/escritura; opcional rol de solo lectura para informes). Si aún no existe en la cuenta Neon objetivo, crearla con exactamente ese nombre.
2. Confirmar la base Turso Producción existente y su token operativo; no crear otra base ni reemplazar la que sirve a la landing.
3. **Antes de tocar Turso:** generar un backup completo de la base editorial de Producción, registrar fecha/hora, base de destino, tamaño o conteo de tablas, checksum/identificador del artefacto y ubicación de almacenamiento fuera de la base. Probar la restauración en una base Turso temporal o entorno aislado y conservar evidencia de que el contenido y el esquema son legibles.
4. Aplicar migraciones editor/content **Turso** en orden (`migrations/001..006`). Ojo: `scripts/migrate.js` **no** interpreta argumentos (un `--env prod` se ignora en silencio); usa `TURSO_DATABASE_URL`/`TURSO_AUTH_TOKEN` del entorno y, si no están definidos, cae a `file:local.db`. Hay que exportar explícitamente la URL de producción antes de ejecutar y verificar el destino. Si Turso ya contiene el contenido de la landing, las migraciones deben ser aditivas y no deben reemplazar datos.
5. Aplicar migraciones operativas **Neon** en orden desde `001_operations.sql` hasta la última (`051_request_attachment_matrix.sql`).
   - Bloqueo actual: `scripts/migrate-operations.js` exige cargar `.env.dev` (con `override: true`) y lanza error si `DOTENV_CONFIG_PATH` apunta a otro archivo. **Hoy no existe ninguna forma de usar el script contra producción sin tocar código.**
   - Opción A (recomendada): PR que habilite un modo explícito de entorno (p. ej. `MIGRATIONS_ENV=prod` validado contra una lista permitida) sin cargar `.env.dev`. **No modificar la lógica sin PR.**
   - Opción B (sin PR): aplicar los mismos SQL de `worker/db/migrations/` directamente contra la base de producción con un cliente externo (p. ej. `psql "$NEON_DATABASE_URL_PROD"` archivo por archivo, en orden), revisando la salida. No usar el script de Node para esto.
6. Verificar migración con consultas de humo contra el esquema (p. ej. `SELECT * FROM operations.requests LIMIT 1`).
7. Tomar snapshot inicial de Neon (backup) y confirmar políticas de retención.

**Comandos de referencia (marcadores genéricos; no contienen valores reales):**

```bash
# Migraciones operativas Neon — SOLO tras la Opción A (PR) o vía Opción B (psql), en orden 001..051:
psql "$NEON_DATABASE_URL_PROD" -f worker/db/migrations/001_operations.sql   # archivo por archivo, verificado

# Migraciones de contenido Turso — exportar la base de producción ANTES de ejecutar:
export TURSO_DATABASE_URL="<libsql://base-turso-de-produccion>"  # marcador, no valores reales
export TURSO_AUTH_TOKEN="<token-turso-prod>"                     # marcador, no valores reales
npm run db:migrate
# Verificar destino: el script imprime "Migración aplicada: migrations/00X_*.sql"; si TURSO_DATABASE_URL
# no estaba exportado, habría migrado file:local.db en silencio.
```

**Salida esperada:** backup Turso de Producción creado y restaurado de prueba antes de migrar; ambos esquemas responden; `006` y `051` aplicadas sin errores; snapshot inicial de Neon.

### Fase 2 — Infraestructura Coldflare (R2, Queues, DO, CRON)

**Objetivo:** crear y verificar bucket, colas, Durable Object y cron en producción.

Dependencias: cuenta Cloudflare con permiso de Workers; Fase 1 (Neon) si se validan colas con DB.

1. Crear bucket R2 producción `cortes-rodriguez-asesores-images` (igual nombre que en `wrangler.jsonc`).
2. Crear colas:
   - `cra-notification-events` (principal).
   - `cra-notification-events-dlq` (dead letter).
3. Verificar que el Durable Object `NotificationHub` esté disponible en la cuenta (no requiere pre-creación; se gestiona por Worker).
4. Revisar que el cron de producción sea `* * * * *` (despacho de outbox cada minuto) en `wrangler.jsonc`.
5. Revisar la **cadena de DLQ**: en Dev la DLQ tiene su propio consumidor (`max_retries 20`, `max_concurrency 1`) hacia una segunda cola de fallos de almacenamiento (`…-dlq-storage-failures`); en `wrangler.jsonc` la DLQ solo está declarada como `dead_letter_queue` **sin consumidor propio**, por lo que los mensajes agotados quedarían en la DLQ hasta caducar sin registrarse en `operations.queue_failures`. El `queue()` del Worker **ya** enruta lotes de DLQ a `recordQueueFailure` (el regex de `worker/index.js:272` cubre el nombre de producción), así que esto se resuelve **solo con configuración**: declarar el consumidor de la DLQ en `wrangler.jsonc` y crear la tercera cola equivalente, en un PR. Decisión recomendada: espejar la topología de Dev.

**Comandos genéricos:**

```bash
npx wrangler r2 bucket create cortes-rodriguez-asesores-images
npx wrangler queues create cra-notification-events
npx wrangler queues create cra-notification-events-dlq
npx wrangler queues list        # verificar producción, no dev
```

**Salida esperada:** bucket y colas listadas; DO disponible; cron correcto; decisión documentada sobre el consumidor de DLQ.

### Fase 3 — Compatibilidad Node/Worker y verificación de runtime

**Objetivo:** confirmar que el Worker compila y corre en el runtime de Workers de producción.

Dependencias: Fase 2.

1. Confirmar `compatibility_date` vigente (2026-05-13). El Worker no declara `compatibility_flags`; validar que ninguna dependencia (p. ej. `@neondatabase/serverless`) requiera `nodejs_compat` explícito.
2. Ejecutar build y pruebas en CI con Node 22 (como `deploy-dev.yml`).
3. Revisar el uso de APIs globales del Worker: `fetch`, `WebSocket`, `crypto.subtle`, `crypto.randomUUID`, `AbortSignal`, `Intl` — todo es compatible con Workers. No se usan módulos `node:` en `worker/`; los scripts locales (`server.js`, `db.js`, `scripts/`) sí usan Node y quedan fuera del despliegue Workers.
4. Verificar `dist/` se genera con `not_found_handling: single-page-application` correctamente (SPA).

**Comando:**

```bash
npm run check
```

**Salida esperada:** build + suites verdes (39 archivos de prueba + Playwright), sin flags de compatibilidad faltantes.

### Fase 4 — Resend: dominio, remitente y reintentos

**Objetivo:** añadir el correo operativo sin romper el correo actual de la landing que ya usa Resend Producción.

Dependencias: dominio propio del remitente.

1. Verificar la configuración existente de Resend Producción, el dominio, SPF/DKIM y el remitente actual de la landing; no crear un dominio duplicado ni sustituir el remitente sin aprobación.
2. Configurar o verificar el webhook de Resend apuntando al endpoint `/api/webhooks/resend` de producción con secreto `RESEND_WEBHOOK_SECRET` y verificarlo (firma Svix), preservando cualquier integración existente.
3. Usar `RESEND_API_KEY` y `RESEND_OPERATIONS_API_KEY` separados (uno por flujo/servicio) si la config lo permite; al menos uno debe estar presente.
4. Confirmar política de reintentos: el cron de producción despacha el outbox cada minuto; `deliverNotification` reintenta mientras `attempts < 8` con backoff exponencial `60 × POWER(2, intento-1)` segundos, topado a 3600 s (1 h) (`operationsEmail.js:573-586`), y al agotar marca `failed`. El consumidor de Cola hace `retry({ delaySeconds: 60 })` ante error y la DLQ recibe lo agotado. Validar que estas políticas sean las deseadas para el tráfico real.
5. Fijar `PUBLIC_APP_URL` **antes del primer correo real**: `operationsEmail.js:624,846` usa como respaldo el dominio Dev `cortes-rodriguez-asesores-dev.juan-d-ricardo-t.workers.dev` codificado en el código; sin la variable, los enlaces de los correos de producción apuntarían a Dev. Verificar en el correo de prueba que los enlaces usan el dominio de producción.
6. Enviar correo de prueba real a un buzón de supervisión con las plantillas (confirmación de pago, respuesta aprobada, aviso operativo).

**Comandos genéricos:**

```bash
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put RESEND_OPERATIONS_API_KEY
npx wrangler secret put RESEND_FROM_EMAIL
npx wrangler secret put RESEND_WEBHOOK_SECRET
```

**Salida esperada:** el correo actual de la landing continúa funcionando, el dominio sigue verificado, el webhook responde 200 con evento de prueba y las plantillas operativas se entregan.

### Fase 5 — Mercado Pago desacoplado por configuración

**Objetivo:** producción pueda usar **cualquier app/cuenta Mercado Pago** sin cambios de código; separar Bricks de Pro; rotación sin downtime; webhooks firmados e idempotencia.

La separación ya está en el código por variables (ver `publicRequests.js:918-936`):
- Modo **Pro**: `MP_ACCESS_TOKEN`.
- Modo **Bricks**: `MP_BRICKS_PUBLIC_KEY` + `MP_BRICKS_ACCESS_TOKEN`.
- Guarda implícita: si el token Bricks es igual al token Pro, el modo Bricks se considera no configurado (`getPaymentAccessToken` rechaza tokens idénticos).
- Webhook: `MP_WEBHOOK_SECRET` verificado con HMAC en `verifyMercadoPagoWebhookSignature`; exige `x-signature`, `x-request-id` y `data.id` concordantes.
- Idempotencia: cada intento guarda `idempotency_key` y clave `X-Idempotency-Key` estable por intento (`stableBricksIdempotencyKey`); la creación de preferencia reutiliza la misma preferencia en reintentos HTTP.
- Conciliación: pago local vs. recurso del proveedor valida `external_reference`, moneda COP y montos antes de aprobar; nunca confía solo en el retorno del navegador.

**Acciones por fase:**

1. **Cuenta Producción:** crear/verificar la app Mercado Pago de producción (modo producción activo), independiente de la sandbox de Dev.
2. **Credenciales Pro y Bricks:** cargar los secretos correspondientes de la integración de producción. No copiar tokens de Dev. `MP_BRICKS_ACCESS_TOKEN` pertenece a la integración Bricks; `MP_ACCESS_TOKEN` a Checkout Pro; nunca intercambiarlos.
3. **Webhook producción:** registrar el endpoint `/api/public/payments/webhook` en Mercado Pago apuntando a la URL pública de producción (`PUBLIC_APP_URL`), generar `MP_WEBHOOK_SECRET` y configurarlo como firma del webhook.
4. **Sandbox contra producción:** validar en producción con **pruebas de bajo monto o tarjetas de prueba** solo si la app lo permite; en general usar el entorno sandbox de la app producción para validar antes de alternar a producción. Definir la matriz de pruebas (p. ej. AUD27-06) en la app de producción.
5. **Rotación:** documentar procedimiento: agregar nuevo token → verificar `pro`/`bricks` en `/api/public/features` → rotar webhook secret → revocar token anterior. Nunca revocar dos tokens a la vez si el webhook puede estar en vuelo.
6. **Tarjeta/control:** confirmar `PUBLIC_APP_URL` correcto (afecta `back_urls` y `notification_url`), `checkoutMode` entregado por `/api/public/features` distingue `pro`/`bricks`, y que reintentos usan la misma preferencia.

**Comandos genéricos:**

```bash
npx wrangler secret put MP_ACCESS_TOKEN
npx wrangler secret put MP_BRICKS_PUBLIC_KEY
npx wrangler secret put MP_BRICKS_ACCESS_TOKEN
npx wrangler secret put MP_WEBHOOK_SECRET
npx wrangler secret put PUBLIC_APP_URL
```

**Salida esperada:** `/api/public/features` devuelve `checkoutMode` correcto; webhook responde 200 con firma válida y 401 con firma inválida; un pago de prueba queda `approved` y conciliado (idempotente a duplicados).

### Fase 6 — Flags (Flagship) para Producción

**Objetivo:** control de exposición sin redeploy.

1. El binding Flagship de producción **ya está declarado** en `wrangler.jsonc` (`LANDING_FLAGS` con `app_id` distinto del de Dev). Verificar que ese `app_id` corresponde a un proyecto Flagship **de producción** creado (no a uno vacío o duplicado de Dev) y que las credenciales de Flagship de ese proyecto están activas.
2. Crear los flags: `landing_new_request_button` y `payment_checkout_bricks_enabled`.
3. Partir con variante `off` (fail closed) y activar de forma incremental; el código ya hace `getBooleanValue(…, false)` y falla cerrado si Flagship no responde.
4. Definir orden de encendido (recomendado):
   - `landing_new_request_button` primero (valida formulario público + adjuntos + rate limits).
   - luego `payment_checkout_bricks_enabled` (activa Bricks) o dejar Pro según decisión de negocio.
5. Verificar en `/api/public/features` que el modo refleja el flag combinado con la configuración de credenciales.

**Salida esperada:** flags configurados y apagados por defecto en producción, controlables desde el panel Flagship.

### Fase 7 — Secretos, observabilidad y seguridad de producción

**Objetivo:** configuración completa y capacidades de monitoreo.

1. Cargar todos los secretos/variables de Producción (lista completa en sección 8) con `npx wrangler secret put` (o JSON masivo en CI). Nunca usar valores de Dev.
2. Habilitar observabilidad así como en `wrangler.dev.jsonc` (`observability.enabled`, logs con sampling, `invocation_logs`, `persist`). Ver sección 9.
3. Seguridad:
   - Turnstile obligatorio: crear widget Turnstile independiente para producción (`TURNSTILE_SITE_KEY`/`TURNSTILE_SECRET_KEY`) y verificar desafío en `/solicitud` y formularios.
   - Update de seguridad heredada: `JWT_SECRET`, `OPERATIONS_JWT_SECRET`, `PUBLIC_RATE_LIMIT_SECRET` (firma de límites de subida) potentes y rotados respecto a Dev.
   - Confirmar limitas por IP/hash y rate limits del outbox en la práctica con datos reales de producción.
   - Revisar `robots.txt`, `sitemap.xml`, encabezados y que `/admin`, `/app`, `/api/*` no se indexen.
4. Revisar cabeceras de seguridad básicas y confirmar `referrer-policy: no-referrer` para endpoints públicos de atribución si aplica.

**Salida esperada:** secretos completos, paneles de observabilidad con logs de producción, Turnstile activo.

### Fase 8 — Despliegue del Worker y smoke tests

**Objetivo:** publicar `main` en Workers de producción y verificarlo de extremo a extremo.

Dependencias: Fases 1-7 completas y aprobadas.

1. Mergear a `main` vía PR con revisión (requisitos de protección de `main`: PR aprobado, status checks, sin pushes directos).
2. Desplegar Worker producción con `wrangler.jsonc` (worker `cortes-rodriguez-asesores`, sin `workers_dev` en prod → dominio/aprobación de Workers dev o dominios personalizados según configuren).
3. **Smoke tests** (sección 10): verificar `/`, `/api/public/features`, SPA, login `/app` con cuenta administrativa (409/401 esperados sin sesión), pagos, webhooks y notificaciones.
4. Verificar el Durable Object: WebSocket conecta y recibe IDs (ticket de 90 s, consumo único).
5. Confirmar en Cloudflare: Worker desplegado con bindings (colas, R2, DO, Flagship), cron activo.

**Comandos genéricos:**

```bash
npm run build
npx wrangler deploy --config wrangler.jsonc   # Worker producción
```

### Fase 9 — Rollout incremental, observación y go/no-go

**Objetivo:** exponer tráfico real de forma controlada y decidir la activación completa.

1. Encender `landing_new_request_button` (limitado) → monitorear métricas de error y colas.
2. Activar Bricks si corresponde (o mantener Pro) según negocio.
3. Vigilar: DLQ, outbox atascado, reintentos de Resend, errores 5xx, latencia de webhooks Mercado Pago.
4. Aplicar criterios go/no-go (sección 12) con el responsable funcional.
5. Mantener 24-48 h de observación; documentar métricas base.

### Fase 10 — Rollback y post-lanzamiento

Ver procedimiento completo en sección 13 (rollback) y sección 14 (post-lanzamiento).

---

## 4. Dependencias entre fases

```
Fase 0 (prep/responsables)
   └─► Fase 1 (Neon/Turso + migraciones)
   └─► Fase 2 (R2/Queues/DO/Cron)
Fase 1 ──+─► Fase 3 (runtime/Node compat)
Fase 2 ──+
   Fases 1,2,3 ──► Fase 4 (Resend)
   Fases 1,2,3 ──► Fase 5 (Mercado Pago)
   Fase 5 ──► Fase 6 (flags)
   Fases 4,5,6 ──► Fase 7 (secretos/observabilidad/seguridad)
   Fases 3-7 ──► Fase 8 (deploy + smoke)
   Fase 8 ──► Fase 9 (rollout/go-no-go)
   Fase 9 ──► Fase 10 (rollback/post)
```

Paralelizables entre sí: Fase 4 (Resend), Fase 6 (flags), y la parte de Turnstile de Fase 7. Fase 5 (pagos) puede avanzar en paralelo con 4 y 6 siempre que la URL pública ya esté decidida.

---

## 5. Preparación Neon y migraciones (detalle)

**Modelo de datos:** PostgreSQL (Neon) esquema `operations` con tablas de identidad/permisos, clientes, solicitudes, catálogo, asignaciones, respuestas, pagos, adjuntos, auditoría, reglas y outbox de notificaciones, fallos de cola y efectos de correo. Datos editoriales de landing siguen en Turso.

**Ubicación de migraciones:** `worker/db/migrations/001_operations.sql` … `051_request_attachment_matrix.sql`.

**Idempotencia (verificada en el repositorio):** los DDL usan `ADD COLUMN IF NOT EXISTS`, `CREATE TABLE IF NOT EXISTS` e índices con `IF NOT EXISTS` (195 ocurrencias entre `001`–`051`); los seeds de identidad/catálogo cierran con `ON CONFLICT … DO NOTHING`; los `ALTER COLUMN … DROP NOT NULL / SET DEFAULT` son reversibles de ejecutar. Aun así, las migraciones **no** están diseñadas para re-ejercicio desordenado: aplicar en orden, dentro de la ventana, y registrar qué archivos se aplicaron.

**Pasos de seguridad:**
1. Backup/snapshot previo (importante: tablas de pagos e identidad).
2. Aplicar en entorno del mismo nombre (solo prod en prod).
3. Correr consulta de verificación por fase.
4. Bloquear el acceso de escritura de la app hasta confirmar el esquema (si el despliegue lo permite).

**Limitación del script:** `scripts/migrate-operations.js` se bloquea a `.env.dev` (protección heredada): lo carga con `override: true` — por tanto un `NEON_DATABASE_URL` exportado en el shell queda **sobreescrito** por el de `.env.dev` — y lanza error si `DOTENV_CONFIG_PATH` apunta a otro archivo. Para Producción:
- Opción A (recomendada): añadir vía PR una forma explícita de seleccionar el entorno (p. ej. `MIGRATIONS_ENV=prod`) que valide contra un nombre de entorno permitido sin cargar `.env.dev`.
- Opción B (sin tocar código): no usar el script; aplicar los archivos `worker/db/migrations/*.sql` en orden contra la URL de producción con un cliente PostgreSQL externo (`psql`), con verificación por archivo. Exportar variables hacia el script **no** funciona por el `override: true`.

**Verificación de humo de esquema:**

```sql
-- ejecutar contra la base prod (no en el repo)
SELECT count(*) FROM information_schema.tables WHERE table_schema = 'operations';
SELECT status, count(*) FROM operations.notification_outbox GROUP BY status;
SELECT count(*) FROM information_schema.columns WHERE table_schema = 'operations';
```

---

## 6. Mercado Pago desacoplado por configuración (referencia de diseño)

**Regla de oro:** Producción se configura con la **app Mercado Pago de producción** mediante secretos; cualquier cambio de cuenta requiere **solo** cambios de configuración/secretos + validación, nunca código.

**Mapa de variables → funciones:**

| Variable | Uso | Qué protege |
|---|---|---|
| `MP_ACCESS_TOKEN` | Checkout Pro (preferencia, cobro, conciliación) | credenciales Pro |
| `MP_BRICKS_PUBLIC_KEY` | Public key para el estándar de tarjeta de Bricks | identidad pública de la integración Bricks |
| `MP_BRICKS_ACCESS_TOKEN` | Cobro, estado y conciliación Bricks | credencial de la integración Bricks |
| `MP_PUBLIC_KEY` (opcional) | Clave pública de la integración Pro/histórica; no se usa para operar Bricks. `getBricksPublicKey` invalida la config Bricks si `MP_BRICKS_PUBLIC_KEY` coincide con ella (misma integración reutilizada) | guarda contra error de config |
| `MP_WEBHOOK_SECRET` | Firma HMAC del webhook | autenticidad de eventos entrantes |

**Idempotencia y seguridad implementadas:**
- Línea única por intento (`request_payments`) con `idempotency_key`.
- `X-Idempotency-Key` estable por intento Bricks → rechaza reenvíos del mismo cobro.
- Webhook: valida `x-signature` (HMAC) + `x-request-id` + `data.id` idénticos, valida `external_reference`, COP y monto contra el intento antes de aprobar.
- La conciliación administrativa consulta el recurso del proveedor para verificar referencia/moneda/monto; no se aprueba por el retorno del navegador.
- Reintentos HTTP reutilizan la misma preferencia; la creación tiene estados `creating/pending/creation_uncertain` con validación posterior ante respuestas ambiguas.

**Procedimiento de rotación (sin downtime):**
1. Enventado y en baja visibilidad: cargar el **nuevo** token en una variable y verificar `checkoutMode`/pagos con un intento de prueba.
2. Confirmar páginas `back_urls`/`notification_url` apuntan a producción.
3. Rotar `MP_WEBHOOK_SECRET` solo cuando el webhook de Mercado Pago apunte a la URL de producción y haya confirmado 200.
4. Revocar el token anterior después del período de vigencia (por ejemplo, ≥ 24-48 h) para no matar webhooks en vuelo.
5. Actualizar registros/documentación de configuración (sin valores).

**Pruebas requeridas (matriz de pagos en producción):**
- Preferencia Pro creada y aprobada; webhook firmado; conciliación.
- Bricks: intento aprobado, rechazado, pendiente, duplicado (`duplicate_approved`), rollback del flag.
- Retorno del navegador no aprueba por sí solo; solo el webhook/conciliación actualiza estado.
- Sin token o token equivocado: `/api/public/features` solo entrega `checkoutMode` `bricks` o `pro` (nunca `off`; `off` existe solo en el booleano `landingRequestButton`). Con flag apagado, `/api/public/payments/bricks/intent` responde 404; con flag encendido pero credenciales inválidas, 503; sin `MP_ACCESS_TOKEN`/`NEON_DATABASE_URL`, la preferencia Pro responde 503 con error controlado.
- Pruebas en sandbox de la app producción **antes** de activar el modo producción.

---

## 7. Producción wrangler: configuración objetivo

Basado en `wrangler.jsonc` actual (falta completar según Fases 2, 6, 7):

- `name`: `cortes-rodriguez-asesores`
- `main`: `worker/index.js`
- DO: `APP_NOTIFICATION_HUB` → `NotificationHub`, migración `notifications-hub-v1`
- Cron: `* * * * *`
- Queues:
  - productor `NOTIFICATION_EVENTS_QUEUE` → `cra-notification-events`
  - consumidor principal `cra-notification-events` (`max_batch_size 10`, `max_batch_timeout 5`, `max_retries 5`, `retry_delay 60`, `dead_letter_queue: cra-notification-events-dlq`, `max_concurrency 5`)
  - **[por decidir]** consumidor de la DLQ (en Dev existe; en prod no está declarado). El código del Worker ya enruta lotes de DLQ a `operations.queue_failures`; la decisión es solo de configuración y provisión de la tercera cola.
- `compatibility_date`: 2026-05-13 (validar flags de compatibilidad en Fase 3)
- `flagship`: `LANDING_FLAGS` con app_id de Producción
- `assets`: `dist/`, `not_found_handling: single-page-application`
- `r2_buckets`: `GALLERY_IMAGES` → `cortes-rodriguez-asesores-images` (+ binding remoto existente)
- [!] `observability`: habilitar para Producción (no presente hoy)
- [!] No tiene `workers_dev`; confirmar dominio/route de producción en Cloudflare (custom domain o Workers.dev aprobado)

---

## 8. Secretos y variables para Producción (plantilla, sin valores)

**Secretos (`wrangler secret put`):**

```
TURSO_URL | TURSO_DATABASE_URL
TURSO_AUTH_TOKEN
NEON_DATABASE_URL
ADMIN_EMAIL
ADMIN_PASSWORD        # no es la única vía de acceso (ver operaciones.users)
JWT_SECRET
OPERATIONS_JWT_SECRET
RESEND_API_KEY
RESEND_OPERATIONS_API_KEY
RESEND_WEBHOOK_SECRET
MP_ACCESS_TOKEN
MP_BRICKS_PUBLIC_KEY
MP_BRICKS_ACCESS_TOKEN
MP_WEBHOOK_SECRET
TURNSTILE_SITE_KEY
TURNSTILE_SECRET_KEY
PUBLIC_RATE_LIMIT_SECRET
```

**Variables de configuración (no secretas), vía `wrangler deploy --vars`:**
`CONTENT_CACHE_TTL_SECONDS`, `PUBLIC_APP_URL`, `RESEND_FROM_EMAIL` (o como secreto según flujo).

> **Regla:** ningún valor real de secretos se documenta ni se carga en PR; los archivos locales de secretos (`.env`, `.env.dev`, `.dev.vars`) no se suben ni se incluyen en cambios.

---

## 9. Observabilidad (objetivo en Producción)

- Activar `observability.enabled: true` con logs, `head_sampling_rate` (definir, p. ej. 1 en producto nuevo o menor en alto tráfico), `invocation_logs: true`, `persist: true`.
- Crear alertas:
  - DLQ no vacía / outbox con estado `failed` o reintentos crecientes.
  - Reintentos de Resend (`pending_retry`) y fallos `failed` en `notification_outbox`.
  - Errores 5xx del Worker; picos de `payment_webhook_signature_rejected`.
  - Errores de Mercado Pago (`creation_uncertain`, `creation_failed`).
  - Errores de Turnstile/rate limits en formularios públicos.
- Revisar `console.error`/`console.warn` con JSON estructurado ya presente (eventos etiquetados como `notification_queue_consumer_failed`, `notification_retry_scheduled`, etc.) para búsqueda en Logs.
- Revisar métricas del cron (corridas cada minuto) para asegurar que no hay doble dispatcher en Dev y prod por separado.

---

## 10. Smoke tests de Producción

**Sanidad básica (HTTP):**

```bash
# Debe responder 200
curl -fsS -o /dev/null -w '%{http_code}\n' https://<prod-host>/
curl -fsS -o /dev/null -w '%{http_code}\n' https://<prod-host>/api/public/features

# control de acceso esperado
curl -s -o /dev/null -w '%{http_code}\n' https://<prod-host>/api/app/requests        # 401 sin sesión
curl -s -o /dev/null -w '%{http_code}\n' https://<prod-host>/api/client/session      # 401 sin sesión
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://<prod-host>/api/public/payments/preference  # controlado: 503 si pagos no configurados, 401/400 sin sesión/payload
```

**Flujo webhook:**

```bash
# envío de prueba con firma inválida debe dar 401
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://<prod-host>/api/public/payments/webhook \
  -H 'x-signature: sha256=invalid' -H 'x-request-id: t' -d '{"data":{"id":"1"}}'

# webhook Resend con firma inválida debe dar 400
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://<prod-host>/api/webhooks/resend -d '{}'
```

**Funcionales dirigidos (manual/Playwright):**
- Landing `/` 200; SPA (`/solicitud` y rutas internas).
- `landing_request_button` off → rutas `/solicitud` redirigen; on → 200 y formulario.
- Login `/app` con cuenta de administración (creada vía seed operativo) → panel operativo.
- Crear solicitud pública (con Turnstile), adjuntar archivos válidos, verificar rate limits.
- Flujo de pago (Pro o Bricks según flag): crear preferencia, pago de prueba, webhook, conciliación, retorno del navegador.
- Notificaciones: correo entregado (Resend), campanilla realtime (DO WebSocket) con ticket.
- Reportes del panel consultado con datos reales.

**Herramientas:** Playwright existente (`npm run test:e2e`) corre contra un servidor local con mocks; los smoke de producto deben apuntar a la URL real de producción en un segundo momento dirigido (no en CI sin autorización).

---

## 11. Checklist de responsables

| Área | Responsable | Entregable |
|---|---|---|
| Neon + migraciones | DBA / dev responsable | Esquema 001-051 aplicado, backup |
| Turso (editorial) | contenidos / DBA | Backup verificable antes del cambio, restauración de prueba, esquema 001-006 aplicado |
| Cloudflare Worker/config | dev/sre | `wrangler.jsonc` listo, observabilidad |
| R2 / Queues / DO / cron | dev/sre | bucket, colas, DO, cron verificados |
| Resend | operaciones | Verificar integración existente; webhook, plantillas y remitente operativo sin romper la landing |
| Mercado Pago | finanzas/dev | credenciales prod, webhook, matriz de pruebas |
| Flags | producto | flags en Flagship prod, off por defecto |
| Turnstile | dev/seguridad | widget prod activo y validado |
| Observabilidad/alertas | sre | logs + alertas (DLQ, outbox, 5xx) |
| Smoke tests / QA | QA | resultados de sección 10 |
| Go/no-go | líder funcional | veredicto según sección 12 |

---

## 12. Criterios go/no-go

**GO cuando todo lo siguiente se cumpla:**
1. Fases 1-8 terminadas y aprobadas (esquema, bindings, secretos, observabilidad, smoke).
2. Existe backup Turso de Producción previo al cambio, con identificador, ubicación, checksum o metadatos equivalentes, y restauración de prueba aprobada.
3. `/api/public/features` responde 200 con el modo de pago correcto y flags controlados.
3. Webhooks (Mercado Pago y Resend) respuestas 200 con firma válida y 401/400 con inválida.
4. Correo de prueba real entregado y tracking (opened/delivered) visible en el panel, con enlaces apuntando al dominio de producción (`PUBLIC_APP_URL` efectivo, no el fallback Dev codificado).
5. Un pago de prueba aprobado y conciliado, sin duplicado.
6. Workers Logs de producción capturan eventos; DLQ vacía; cron corre; DO conecta.
7. Checkout/back_urls/public app URL apuntan a producción real (no a Dev).
8. Turnstile activo en `/solicitud` y formularios.
9. Suite `npm run check` verde y PR de despliegue aprobado.
11. Ventana de rollback confirmada (≥ 60 min) y procedimiento validado.

**NO-GO si:** no existe backup Turso verificable o falla su restauración de prueba; falla migración 05x o DDL pagos/alerta; DLQ se llena; webhook Mercado Pago 401 en firma correcta; Resend no entrega; `/api/public/features` devuelve modo/flag erróneo; imágenes R2 no se sirven; DO no conecta; cualquier secreto de Dev apunta a prod por error.

---

## 13. Rollback

**Rollback de código (Worker):**
- Desplegar la versión anterior de `main` o de un punto de corte confirmado (comandos verificados contra `wrangler` 4.154; no existe `wrangler versions rollback`):
  ```bash
  npx wrangler versions list --config wrangler.jsonc     # identificar la versión previa
  npx wrangler deployments list --config wrangler.jsonc  # ver despliegues recientes
  npx wrangler rollback <version-id> --config wrangler.jsonc  # o sin id: revierte al despliegue anterior
  ```
- Volver los flags a `off` (instantáneo, sin redeploy).

**Rollback de migraciones (Neon):**
- No hay descenso automático; las migraciones son aditivas. Procedimiento:
  1. Restaurar desde snapshot previo si la corrupción afecta datos de producción.
  2. O aplicar migraciones inversas manuales únicamente con revisión DBA (nunca automático).
  3. Congelar despliegues mientras dure la ventana.

**Rollback de contenido (Turso):** restaurar desde el backup obligatorio identificado en la Fase 1. No se considera suficiente conservar solo las migraciones: el backup debe permitir recuperar el contenido editorial real de Producción.

**Rollback de componentes nuevos:** como Neon operativo, R2, Queues/DLQ y Durable Objects son provisiones nuevas y no tienen datos productivos previos, el rollback inicial se realiza apagando flags, retirando la ruta pública o volviendo el Worker a la versión anterior. No se deben borrar automáticamente bases, colas, objetos ni historiales durante la ventana de estabilización; conservarlos facilita diagnóstico y reintento.

**Consideraciones de pagos/colas en rollback:** si hay intentos en vuelo, conservar el outbox y DLQ; no borrar datos de pagos. Reanudar dispatching tras restaurar.

---

## 14. Post-lanzamiento (primeros días)

1. Monitoreo diario: DLQ, outbox, reintentos Resend, errores 5xx, latencia de webhook.
2. Activar flags de forma incremental según medición.
3. Establecer alertas y revisar con producto.
4. Documentar el despliegue real en `docs/DEPLOYMENT_ENVIRONMENTS.md` siguiendo el formato histórico.
5. Revisar costos (Neon, R2, Queues, DO) y ajustar tamaño.

---

## 15. Riesgos y pendientes generales

| Riesgo | Impacto | Mitigación | Estado |
|---|---|---|---|
| `scripts/migrate-operations.js` bloquea prod (exige `.env.dev` con `override` y rechaza `DOTENV_CONFIG_PATH` distinto) | Sin forma de migrar Neon con el script tal cual | Opción A: PR con entorno explícito; Opción B temporal: `psql` archivo por archivo; snapshot previo | Pendiente (solo dev permitido) |
| DLQ sin consumidor propio en `wrangler.jsonc` | Mensajes fallidos sin registrar ni reprocesar (caducan en la DLQ) | Añadir consumidor DLQ en config (el handler `queue()` ya soporta lotes de DLQ) + crear cola de fallos de almacenamiento como en Dev | Pendiente de decisión |
| `PUBLIC_APP_URL` ausente → correos enlazan al dominio Dev (fallback codificado en `operationsEmail.js`) | Clientes reciben enlaces a dev | Cargar `PUBLIC_APP_URL` antes del primer correo; verificar enlaces en smoke | Pendiente |
| Observabilidad no configurada en prod | Sin visibilidad | Activar en `wrangler.jsonc` | Pendiente |
| Ruta del Worker en el dominio productivo existente no confirmada | La landing funciona pero las APIs operativas no alcanzan el Worker correcto | Verificar o añadir únicamente la route/mapeo del Worker; no crear otro dominio; `PUBLIC_APP_URL` debe conservar el dominio productivo | Pendiente |
| Mercado Pago tokens/Bricks mezclados con Dev | Cobros a cuenta equivocada | Mapa de sección 6, matriz de pruebas, rotación | Pendiente |
| Flags de prod idénticos a Dev | comportamiento de dev expuesto | App_id separado, flags off | Pendiente |
| Node legacy/compat | dependencias edge | Validar `compatibility_date` y flags en Fase 3 | Pendiente |
| Turnstile prod | formularios abiertos a bot | Widget independiente, validación servidor | Pendiente |
| Webhook Resend/Mercado Pago sin firma | eventos falsos | Secreto + verificación (ya implementado) verificar | Parcial |
| Retención/backup Neon | pérdida de pagos/identidad | Snapshot inicial y política DBA | Pendiente |
| Backup Turso previo no verificable | pérdida o corrupción del contenido editorial durante migración/corte | Backup obligatorio antes de cualquier cambio, restauración en entorno aislado, identificador y evidencia de lectura | Bloqueante |

---

**Siguiente paso sugerido:** aprobar la Fase 0 (responsables y ventana), abrir PR para habilitar la ruta de migraciones de producción y PR para completar `wrangler.jsonc` (observabilidad y decisión de DLQ), cada uno revisado por separado antes de tocar `main`.
