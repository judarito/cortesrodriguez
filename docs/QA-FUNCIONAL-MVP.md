# QA funcional — MVP plataforma operativa

**Fecha de inicio:** 27 de octubre de 2026  
**Última actualización:** 4 de noviembre de 2026
**Commit de referencia:** `ba1280f`
**Worker Dev:** `4f1eb1b4-3633-4805-958c-bc439bffa354`
**Entorno:** Dev  
**Objetivo:** registrar la ejecución de los recorridos funcionales del [plan priorizado](./PLAN-PRIORIZADO-OPERACIONES.md) y dejar evidencia reproducible.

### Actualización local — 2026-11-19

La implementación vigente del flujo cotización → reserva queda validada localmente:

- `npm test`: 214/214 pruebas pasaron.
- `npm run build`: correcto.
- `npm run test:e2e`: 18/18 pruebas pasaron en Chromium desktop y mobile.
- La cobertura E2E usa APIs simuladas; los casos contra Dev, Neon, Resend y Mercado
  Pago sandbox siguen pendientes y no deben marcarse como `PASS` hasta ejecutarse con
  evidencia redactada.

## Decisiones de arquitectura bajo prueba

- **Runtime operativo:** el Worker es el runtime canónico para cotizaciones, reservas,
  pagos, asignación, notificaciones y datos operativos. Node local solo sirve la
  aplicación/rutas editoriales para desarrollo; si no implementa una ruta operativa,
  debe responder explícitamente `not_available` y no ofrecer un flujo alternativo.
- **Fuente única:** Neon es la única fuente de verdad para cotizaciones y su ciclo de
  vida. Turso se limita a contenido editorial.
- **Fuente prohibida:** `contact_leads` no puede crear, leer, actualizar ni servir como
  fallback de cotizaciones operativas. Cualquier evidencia que muestre su uso operativo
  es un fallo de compatibilidad y de integridad de datos.

### Casos documentales de compatibilidad

| ID | Caso | Esperado | Resultado | Evidencia | Defecto |
|---|---|---|---|---|---|
| ARCH-01 | Crear cotización desde Worker | Se persiste una única solicitud en Neon con estado `cotizacion` | | | |
| ARCH-02 | Consultar cotización desde Node local | Node no crea ni lee una fuente alternativa; responde `not_available` si la ruta no está soportada | | | |
| ARCH-03 | Buscar cotización en `contact_leads` | La fuente está prohibida; no hay lectura, escritura ni fallback operativo | | | |
| ARCH-04 | Revisar persistencia editorial | Turso contiene solo contenido editorial y ninguna cotización operativa | | | |

Estos casos son criterio de bloqueo: no se puede aprobar el flujo cotización → reserva
si cualquiera falla, aunque el recorrido de interfaz pase.

> No usar datos personales reales, tarjetas reales ni secretos en las evidencias.

---

## 1. Preparación

| Elemento | Valor |
|---|---|
| Commit / versión | |
| Worker Dev | |
| Base de datos | Neon Dev |
| Navegador | |
| Sistema / dispositivo | |
| Correo de prueba autorizado | |
| Cuenta admin | |
| Cuenta agente | |
| Cuenta experto | |
| Cuenta cliente | |
| Fecha de ejecución | |
| Responsable | |

### Reglas

- Un caso solo cuenta como `PASS` con evidencia y resultado observado.
- Un caso `BLOCKED` no cuenta como aprobado.
- Los permisos se prueban por UI y por API directa.
- Los pagos se prueban con sandbox y sobre el commit que se está validando.
- No se pegan tokens, cookies, enlaces firmados ni datos de tarjeta.

**Publicación Dev (28-oct-2026):** commit `ba1280f`, Worker `4f1eb1b4-3633-4805-958c-bc439bffa354`; migraciones operativas 045, 046 y 047 aplicadas en Neon Dev. Comprobación HTTP básica: `/`, `/solicitud`, `/portal-cliente` y `/app` respondieron `200`. Esto confirma disponibilidad de las páginas, no sustituye los casos de aceptación funcional de este documento.

---

## 2.1 Cotización gratuita y conversión a reserva — pendiente de implementación

| ID | Caso | Esperado | Resultado | Evidencia | Defecto |
|---|---|---|---|---|---|
| QUO-01 | Enviar primer contacto desde landing | Lead guardado en Turso `contact_leads`, sin pago ni intento de Mercado Pago | | | |
| QUO-02 | Responder desde panel operativo | Correo incluye enlace seguro para completar datos/reservar | | | |
| QUO-03 | Abrir enlace válido | Formulario reconoce prospecto y precarga campos conocidos | | | |
| QUO-04 | Precarga persona/servicio/consulta/producto | Coincide con origen; conserva pregunta/contacto/agente si aplica | | | |
| QUO-05 | Alterar token, referencia, precio o servicio del URL | Rechazo; precio y origen siempre determinados por servidor | | | |
| QUO-06 | Pago confirmado por backend/webhook | Reserva Neon vinculada al `leadId` Turso; estado `reservada` y aviso idempotente | | | |
| QUO-07 | Retorno dice aprobado sin confirmación del proveedor | No reservar ni habilitar atención | | | |
| QUO-08 | Pago pendiente/incierto | No `reservada`; seguimiento, sin segundo cobro | | | |
| QUO-09 | Rechazo terminal y reintento | Se conserva el método permitido; reserva solo tras confirmar | | | |
| QUO-10 | Enlace vencido/usado o de otro cliente | Revalidar; impedir reserva ajena | | | |
| QUO-11 | Checkout Pro sin webhook inmediato | Verificación progresiva por hasta 10 s; luego pendiente, referencia y aviso de no pagar otra vez | | | |

**Datos precargados según la imagen:** tipo persona (turista/natural/jurídica), servicio (importación/exportación/seguro/transporte/agente de carga/reserva según catálogo), tipo de consulta (básica/especializada), tipo de producto, contacto, pregunta, referencia y agente si aplica. Los “$10/$50” anotados no se consideran precios aprobados.

## 2. Matriz de recorrido principal — F-P0-01

| ID | Caso | Esperado | Resultado | Evidencia | Defecto |
|---|---|---|---|---|---|
| E2E-01 | Solicitud pública directa | Solicitud creada con referencia | | | |
| E2E-02 | Solicitud desde enlace de agente | Atribución correcta al agente | | | |
| E2E-03 | Pago aprobado | Pago confirmado y solicitud habilitada | | | |
| E2E-04 | Asignación a experto | Experto asignado y visible | | | |
| E2E-05 | Respuesta del experto | Respuesta pendiente de revisión | | | |
| E2E-06 | Aprobación administrativa | Respuesta enviada al cliente | | | |
| E2E-07 | Acceso al portal | Cliente ve su solicitud y respuesta | | | |
| E2E-08 | Feedback | Feedback asociado a la solicitud | | | |
| E2E-09 | Recorrido en inglés | Textos y correos coherentes | | | |
| E2E-10 | Recorrido en móvil | Sin bloqueos de navegación | | | |

---

## 3. Matriz de pagos — F-P0-02

| ID | Caso | Pro | Bricks | Esperado | Resultado | Evidencia |
|---|---|---|---|---|---|---|
| PAY-01 | Aprobado | | | Estado `approved`, correo y campana | | |
| PAY-02 | Rechazado | | | Estado `rejected`, portal permite reintento | | |
| PAY-03 | Pendiente | | | Estado `pending`, bloqueo de nuevo cobro | | |
| PAY-04 | Timeout / error | | | Estado incierto, mensaje de no pagar de nuevo | | |
| PAY-05 | Doble clic | | | Un solo intento externo | | |
| PAY-06 | Dos pestañas | | | Un solo intento externo | | |
| PAY-07 | Webhook repetido | | | Sin duplicar efectos | | |
| PAY-08 | Firma inválida | | | Rechazo 401 | | |
| PAY-09 | Monto alterado | | | Sin habilitar atención | | |
| PAY-10 | Moneda alterada | | | Sin habilitar atención | | |
| PAY-11 | Referencia alterada | | | Sin habilitar atención | | |
| PAY-12 | Pago duplicado | | | `duplicate_approved`, alerta | | |
| PAY-13 | Flag Bricks apagado | | | Nuevo intento Pro | | |
| PAY-14 | Rollback de flag | | | Intento histórico conserva modo | | |
| PAY-15 | Retorno manipulado | | | No confirma pago | | |
| PAY-16 | Inicio Pro y luego intento Bricks | | | API devuelve conflicto; no crea intento externo | | |
| PAY-17 | Inicio Bricks y luego intento Pro | | | API devuelve conflicto; no crea preferencia | | |
| PAY-18 | Pago pendiente/incierto; intenta otro método | | | Bloqueado hasta conciliar | | |
| PAY-19 | Rechazo/cancelación terminal; mismo método | | | Reintento permitido, modo conservado | | |
| PAY-20 | Rechazo/cancelación terminal; método alterno | | | Método alterno sigue bloqueado | | |
| PAY-21 | Dos pestañas reservan Pro y Bricks en paralelo | | | Una reserva atómica gana | | |
| PAY-22 | Rollback de flag con intento reservado | | | Método original se conserva | | |
| PAY-23 | Selecciona “Tarjeta en esta página” | | | Renderiza Brick y usa ruta Bricks, sin crear preferencia Pro | | |
| PAY-24 | Selecciona “PSE u otros medios” | | | Backend crea/recupera preferencia Pro y navegador redirige a `init_point` | | |
| PAY-25 | Regresa de Checkout Pro con `status=approved` manipulado | | | UI no declara pagado hasta verificación backend/webhook | | |
| PAY-26 | Checkout Pro devuelve pago pendiente | | | Retorno informa pendiente y bloquea Bricks/otro intento | | |
| PAY-27 | Pro/PSE crea intento primero; luego intenta Bricks | | | Backend devuelve conflicto y no llama a proveedor para Bricks | | |
| PAY-28 | Bricks crea intento primero; luego intenta Pro/PSE | | | Backend devuelve conflicto y no crea preferencia | | |
| PAY-29 | Rechazo Pro/PSE confirmado; reintenta Checkout Pro | | | Reutiliza política de mismo método e idempotencia, sin doble intento concurrente | | |

---

## 4. Matriz de roles y titularidad — F-P0-03

| ID | Caso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| ACL-01 | Agente A consulta solicitud de B | Sin acceso | | |
| ACL-02 | Experto A consulta caso de B | Sin acceso | | |
| ACL-03 | Experto consulta caso impago | Sin acceso | | |
| ACL-04 | Experto responde caso no asignado | 403 | | |
| ACL-05 | Cliente A consulta solicitud de B | 404 | | |
| ACL-06 | Cliente A descarga adjunto de B | 404 | | |
| ACL-07 | Admin reasigna y audita | Permitido | | |
| ACL-08 | Usuario inactivo inicia sesión | Rechazado | | |
| ACL-09 | Sesión revocada usa API | 401 | | |
| ACL-10 | Permiso retirado en caliente | 403 | | |
| ACL-11 | Agente crea solicitud interna | 403 | | |
| ACL-12 | Usuario sin `payments.read` | 403 | | |
| ACL-13 | ID de pago manipulado | Sin acceso | | |
| ACL-14 | ID de notificación manipulado | Sin acceso | | |

---

## 5. Matriz del portal — F-P0-04

| ID | Caso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| PORT-01 | Cliente con 3 solicitudes | Ve las 3 | | |
| PORT-02 | Solicitud de otro correo | No aparece | | |
| PORT-03 | Código vigente | Inicia sesión | | |
| PORT-04 | Código expirado | Rechazo | | |
| PORT-05 | Código usado | Rechazo | | |
| PORT-06 | Límite de intentos | Bloqueo controlado | | |
| PORT-07 | Sesión vigente | No pide código | | |
| PORT-08 | Sesión vencida | Pide código | | |
| PORT-09 | Detalle y adjuntos | Solo datos propios | | |
| PORT-10 | Respuesta aprobada | Visible | | |
| PORT-11 | Respuesta pendiente | No visible | | |
| PORT-12 | Nota interna | No visible | | |
| PORT-13 | Enlace desde correo | Llega al portal sin duplicar cobro | | |
| PORT-14 | ES/EN y móvil | Sin bloqueos | | |

---

## 6. Matriz de notificaciones — F-P0-05

| ID | Caso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| NOT-01 | Solicitud creada | Evento persistido y publicado | | |
| NOT-02 | Pago aprobado | Correo y campana | | |
| NOT-03 | Respuesta aprobada | Correo al cliente | | |
| NOT-04 | Fallo de Resend | Reintento | | |
| NOT-05 | Evento a DLQ | Visible y redirigible | | |
| NOT-06 | Redrive | Procesa sin duplicar | | |
| NOT-07 | Logout | Corta realtime | | |
| NOT-08 | Usuario desactivado | Corta realtime | | |
| NOT-09 | WebSocket caído | Polling de respaldo | | |
| NOT-10 | Evento repetido | Sin duplicado | | |

---

## 6.1 Dashboard honesto — F-P0-06

| ID | Caso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| DASH-01 | Carga inicial | Muestra “Cargando dashboard…”, no métricas ficticias | | |
| DASH-02 | API correcta | Métricas y pipeline coinciden con solicitudes | | |
| DASH-03 | API caída | Muestra error y botón “Reintentar” | | |
| DASH-04 | Sin solicitudes | Ceros y estados vacíos, sin datos de ejemplo | | |
| DASH-05 | Admin/agente/experto | Cada rol ve solo su alcance | | |

---

## 6.2 Ficha de cliente — F-P1-03

| ID | Caso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| CLI-01 | Admin abre cliente | Ve datos, métricas y solicitudes | | |
| CLI-02 | Agente abre cliente propio | Solo ve solicitudes de su alcance | | |
| CLI-03 | Agente abre cliente ajeno | 404 “Cliente no encontrado.” | | |
| CLI-04 | Cliente sin solicitudes | Estado vacío correcto | | |
| CLI-05 | Abrir solicitud desde ficha | Cierra ficha y abre detalle | | |
| CLI-06 | Error de red | Muestra error con reintentar/cerrar | | |

---

## 7. Matriz de documentos — F-P1-01

| ID | Caso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| DOC-01 | Subir documento | Se guarda y lista | | |
| DOC-02 | Descargar documento propio | Permitido | | |
| DOC-03 | Descargar documento ajeno | 404/403 | | |
| DOC-04 | Tipo no permitido | Rechazo | | |
| DOC-05 | Tamaño excedido | Rechazo | | |
| DOC-06 | Borrado lógico | Deja de listarse | | |
| DOC-07 | Auditoría | Registra actor y acción | | |
| DOC-08 | Múltiples adjuntos | Panel agrupa por categoría (`Identidad`, `Operación`, `Pago`, `Otros`) y muestra estado individual | | |
| DOC-09 | MIME/tamaño | Rechaza MIME no permitido y tamaño fuera de política; conserva el motivo visible | | |
| DOC-10 | Duplicado | Reintento del mismo archivo/clave no duplica el registro ni la descarga | | |
| DOC-11 | Faltante | Metadato o objeto inexistente muestra “No disponible”/404 sin filtrar rutas internas | | |
| DOC-12 | Servicio incompatible | El adjunto queda en estado incompatible y no ofrece descarga | | |
| DOC-13 | Conversión | El estado `converting`/`pending` no ofrece descarga hasta quedar `available` | | |
| DOC-14 | Idempotencia | Repetir la consulta o recargar el detalle mantiene una sola lista y no genera mutaciones | | |

**Panel operativo de adjuntos:** el detalle muestra únicamente adjuntos no eliminados cuando la sesión tiene `attachments.read` y rol admin/experto. Cada descarga vuelve a validar permisos, titularidad, asignación, pago y MIME en la API; la interfaz no sustituye esas comprobaciones. Los estados `pending`, `converting`, `incompatible`, `rejected` y `deleted` no deben habilitar descarga.

### 7.1.1 Cotización → reserva — contrato simulado de adjuntos

La suite E2E `tests/e2e/quote-booking-payment.spec.js` cubre el recorrido de navegador
con fixtures seguros: sube dos adjuntos en `cotizacion`, abre el enlace con el token,
convierte la misma solicitud a `pending`/reserva y prepara una redirección de checkout
simulada. El test no ejecuta Mercado Pago ni afirma aprobación de pago; solo verifica que
la URL de proveedor sea la permitida y deja claro el límite de la evidencia.

También cubre token inválido y adjunto no permitido, verificando que no se produzca una
conversión ni se marque una preferencia de pago. Para una validación real todavía se
requieren Neon Dev, Worker Dev y un pago sandbox autorizado.

La suite `tests/publicQuoteAttachments.test.js` cubre el recorrido HTTP simulado sin almacenamiento ni pagos reales. La matriz mínima de aceptación es:

| ID | Caso | Esperado |
|---|---|---|
| QUOTE-ATT-01 | Varios archivos en categorías permitidas | Cada archivo conserva categoría, MIME, tamaño y etapa; se guarda bajo la misma solicitud |
| QUOTE-ATT-02 | Categoría de otro servicio o no configurada | `400`; no se inserta ni se sube ningún archivo |
| QUOTE-ATT-03 | MIME declarado que no coincide con el contenido | `400`; no se guarda el archivo |
| QUOTE-ATT-04 | Duplicado existente o repetido dentro del mismo envío | `409`; el lote no deja una inserción parcial |
| QUOTE-ATT-05 | Límite de tamaño/cantidad | `400`; se informa la política aplicable |
| QUOTE-ATT-06 | Documento obligatorio faltante en reserva | `400` con categorías faltantes; se revierten solo los objetos de ese intento |
| QUOTE-ATT-07 | Conversión con adjuntos previos | La solicitud cambia a `pending`, se conserva el adjunto de `cotizacion` y se agregan los de `reserva` sin duplicarlo |
| QUOTE-ATT-08 | Listado público por `quoteToken` | Solo devuelve adjuntos `validated` de la solicitud cuyo hash corresponde al token; nunca devuelve `storage_key` |
| QUOTE-ATT-09 | Descarga pública por `quoteToken` + ID | Sirve únicamente el adjunto validado de la misma solicitud, verifica MIME/objeto y no lee almacenamiento si el token no es propietario |
| QUOTE-ATT-08 | Reintento después de convertir | La misma solicitud responde idempotentemente y no acepta cambios de adjuntos |

Los fixtures cubren `importacion`, `exportacion` y `agente_carga`. La matriz concreta de categorías debe mantenerse alineada con `request_attachment_requirements`; estos tests no sustituyen una ejecución contra Neon Dev ni un pago sandbox.

#### Matriz inicial de adjuntos (`051_request_attachment_matrix.sql`)

La matriz vive exclusivamente en `operations.request_attachment_requirements`. El
navegador la consume desde `GET /api/public/attachment-requirements?serviceType=…&stage=…`
y no mantiene categorías ni obligatoriedad hardcodeadas.

| Servicio | Disponibles desde `cotizacion` | Se habilitan en `reserva` |
|---|---|---|
| `importacion` / `exportacion` | `documento_general`, `factura_comercial` (opcionales) | `packing_list`, `documento_transporte`, `certificado_origen` (opcionales) |
| `agente_carga` | `documento_general`, `instrucciones_embarque` (opcionales) | `packing_list`, `documento_transporte` (opcionales) |

**Decisión conservadora:** `min_files = 0` en todas las filas para no bloquear la
creación ni la conversión mientras operaciones no confirme la matriz de negocio.
La categoría marcada en cada etapa solo se ofrece desde esa etapa. Para volver
obligatoria una categoría, operaciones actualiza `min_files` en la tabla: la
completitud de la etapa y la conversión a reserva empezarán a exigirla sin
cambios de código. También puede ajustar `stage`, `max_files`, tamaños, MIME,
extensiones, `active`, `sort_order` y etiquetas. La migración es idempotente y
respeta las filas ya personalizadas.

### 7.2 Comentarios, timeline y estados — F-P1-02

**Estado:** desplegado en Dev; migración `045_request_activity.sql` aplicada. Smoke funcional pendiente.

| ID | Caso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| ACT-01 | Admin agrega comentario interno | Aparece en timeline con autor/fecha; no aparece en portal cliente | PENDIENTE | |
| ACT-02 | Agente abre solicitud propia | Ve las notas internas y actividad de su alcance | PENDIENTE | |
| ACT-03 | Agente/expert abre solicitud ajena/no asignada | API responde 404 sin devolver eventos ni comentarios | PENDIENTE | |
| ACT-04 | Admin cancela, cierra y reabre | Se exige motivo y se registra cada transición; reapertura solo admin | PENDIENTE | |
| ACT-05 | Reenvío con misma clave idempotente | No duplica comentario ni transición | PENDIENTE | |

### 7.3 Excepciones de pagos — F-P1-04

**Estado:** desplegado en Dev; migración `046_payment_exception_resolution.sql` aplicada. Smoke funcional pendiente. El panel registra la gestión y auditoría; el reembolso se tramita fuera de esta pantalla y el estado de Mercado Pago no se altera manualmente.

| ID | Caso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| PAY-EX-01 | Pago duplicado | Caso visible; registrar pedido de reembolso y luego referencia de confirmación | PENDIENTE | |
| PAY-EX-02 | Reembolso confirmado por proveedor | Registrar referencia y cerrar caso sin reescribir estado de pago | PENDIENTE | |
| PAY-EX-03 | Contracargo | Reconocer, registrar disputa/cierre y conservar el historial | PENDIENTE | |
| PAY-EX-04 | Usuario que no es admin | API lista y acciones responden 403 | PENDIENTE | |
| PAY-EX-05 | Reintento idempotente | Reutilizar clave y contenido devuelve acción existente; contenido distinto devuelve 409 | PENDIENTE | |

### 7.4 Cambio verificado de correo — F-P1-05

**Estado:** desplegado en Dev; migración `047_client_email_change.sql` aplicada. Probar entrega Resend y sesiones.

| ID | Caso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| EMAIL-01 | Cliente autenticado solicita cambio | Código llega solo al correo nuevo; límite de envíos activo | PENDIENTE | |
| EMAIL-02 | Código correcto vigente | Actualiza identidad y solicitudes asociadas, audita y revoca sesiones | PENDIENTE | |
| EMAIL-03 | Código inválido/vencido o destino ya usado | No cambia datos | PENDIENTE | |
| EMAIL-04 | Usuario sin sesión | No puede solicitar ni confirmar el cambio | PENDIENTE | |
| EMAIL-05 | Inicio de sesión tras el cambio | Cliente accede con el nuevo correo y ve su historial; sesiones viejas rechazadas | PENDIENTE | |

---

## 8. Defectos encontrados

| ID | Caso | Descripción | Severidad | Estado | Responsable |
|---|---|---|---|---|---|
| | | | | | |

### Severidades

- **S1:** bloquea el flujo o expone datos/dinero.
- **S2:** funcionalidad incorrecta con mitigación.
- **S3:** defecto visual o de copy.
- **S4:** mejora.

---

## 9. Cierre de la ejecución

| Criterio | Estado |
|---|---|
| F-P0-01 recorrido principal | |
| F-P0-02 pagos | |
| F-P0-03 roles/titularidad | |
| F-P0-04 portal | |
| F-P0-05 notificaciones | |
| F-P0-06 dashboard | |
| Defectos S1/S2 cerrados o aceptados | |
| Evidencia adjunta | |
| Aprobado por | |
| Fecha | |


## Conciliación de correos inciertos — regresión del 28-oct-2026

**Automatización local:** `node --test tests/operationsNotificationOps.test.js` (10 casos; 8 nuevos). `npm run check`: 141/141 y build correcto. API con transporte Neon simulado; sin acceso a Resend real.

**Preparación en Dev:** cuentas de prueba, sesión de administrador y efectos inciertos controlados; usar el ID UUID del mensaje efectivamente aceptado en Resend para el mismo destinatario/evento. No usar credenciales como ID, ni forzar un reenvío de un correo aceptado. Registrar commit, estado previo/posterior y evidencia sin secretos. Los casos siguientes están **PENDIENTES**, no ejecutados por las pruebas locales:

| Caso | Pasos y resultado esperado | Estado |
|---|---|---|
| Plantilla cliente ES | Abrir Excepciones; conciliar efecto `client-es-v1` con UUID confirmado y justificación; responde 200 y deja auditoría | PENDIENTE |
| Plantilla cliente EN | Repetir con `client-en-v1`; no devuelve 409 por la plantilla | PENDIENTE |
| General y experto | Repetir con `general-v1` y `expert-v1`; ambas variantes siguen funcionando | PENDIENTE |
| Interfaz ES/EN | Revisar instrucciones UUID, pegado del ID, justificación y confirmación; botón habilitado con valores válidos, bloqueado con `re_…` | PENDIENTE |
| API inválida | Enviar ID inválido/credencial ficticia directamente; 400 y ningún cambio persistido | PENDIENTE |
| Destinatarios pendientes | Conciliar un destinatario con otro sin aceptar; evento incompleto; completar el último y comprobar estado final | PENDIENTE |
| Ausencia de duplicados | Comprobar que conciliar no envía otro correo ni publica en la cola; reintento de conciliación ya resuelta devuelve 409 | PENDIENTE |
| Permisos | Sesión de experto/agente no puede conciliar por UI ni API (403) | PENDIENTE |

No confundir aceptación con apertura/lectura ni con entrega final. La resolución manual exige verificar previamente en Resend el mensaje y su destinatario.


## 11. Estrategia automatizada E2E — implementación inicial

**Estado al 28-oct-2026:** Playwright está configurado con Chromium desktop y emulación Pixel 7. `npm run test:e2e` ejecutó **10/10** casos localmente. `.github/workflows/e2e-dev.yml` ejecuta la suite para PR hacia `dev` y cambios de los archivos de aplicación/E2E en `dev`; no usa secretos. La suite actual levanta Vite y simula APIs en el navegador: no ejecuta el Worker ni una base aislada y no sustituye el smoke sandbox de Dev.

La fixture compartida `tests/e2e/fixtures.js` bloquea por defecto las solicitudes del contexto del navegador (incluidas ventanas emergentes) que no sean al origen Vite local; Playwright también bloquea service workers. La configuración no reutiliza un servidor preexistente en el puerto de pruebas.

### Perfil local/CI sin secretos

- La base actual sirve la SPA con Vite y usa `page.route` para simular las APIs necesarias; no hay Worker ni base de datos en estos E2E.
- El siguiente paso es levantar el Worker contra almacenamiento aislado y simuladores de proveedor, manteniendo las rutas reales para verificar autorización, persistencia y lógica de negocio.
- Nunca se llama a Mercado Pago, Resend ni otros servicios externos desde los specs locales.
- Cada prueba usa datos propios; evitar carreras y borrado compartido. Conservar screenshot/trace solo ante fallo y redactar PII.

### Recorridos que se automatizarán

| Orden | Flujo | Verificación principal | Estado |
|---|---|---|---|
| 1 | Cliente crea solicitud, paga simulado, entra al portal, consulta su caso y envía feedback | UI más API; solicitud y estados enlazados, sin duplicidad | Parcial: solicitud pública, retorno Pro y portal probados por separado; feedback y flujo integrado pendientes |
| 2 | Agente comparte enlace; cliente crea solicitud | atribución al agente, agente sin alta interna | Pendiente |
| 3 | Experto responde; admin revisa/aprueba; cliente consulta | experto solo asignados y sin datos personales; cliente ve solo aprobada | Parcial: UI de respuesta y aprobación probada con API simulada; faltan autorización real, persistencia y portal integrado |
| 4 | Pago rechazado, pendiente e incierto; cliente reintenta | estado verificado en API; incierto no crea segundo cargo | Parcial: aprobado y verificación incierta en UI con APIs simuladas; rechazo, pendiente, reintento y persistencia pendientes |
| 5 | IDs ajenos, sesión vencida, rol inactivo y adjunto de otro cliente | 401/403/404 correctos por API y UI, sin datos filtrados | Pendiente |
| 6 | Correo incierto/DLQ, conciliación/reintento | evento idempotente, auditoría y sin envío duplicado | Pendiente |
| 7 | ES/EN, móvil y escritorio | controles navegables y mensajes traducidos | Parcial: todos los specs pasan en escritorio/móvil; el retorno incierto prueba ES/EN; falta idioma para el resto de rutas |

### Casos ejecutados en local — 28-oct-2026

| Spec | Resultado por proyecto | Alcance real |
|---|---:|---|
| `tests/e2e/public-request.spec.js` | 2/2 | Solicitud pública, email obligatorio, teléfonos opcionales, referencia, enlace al portal y ningún pago para un servicio gratuito |
| `tests/e2e/client-portal.spec.js` | 2/2 | Solicitud de código simulado, ingreso, listado de solicitud propia y detalle con respuesta aprobada |
| `tests/e2e/payment-return.spec.js` | 4/4 | Checkout Pro preparado con respuesta simulada; retorno aprobado; pago incierto conserva referencia y recomienda no volver a pagar; cambio ES/EN |
| `tests/e2e/expert-admin-review.spec.js` | 2/2 | Experto responde y envía a revisión; administración abre el detalle y aprueba la respuesta desde la UI |
| **Total** | **10/10** | Dos perfiles: Chromium desktop y Pixel 7. No acredita la persistencia ni una llamada real a proveedores. |

La prueba del retorno encontró y permitió corregir dos defectos funcionales en `PaymentReturnApp.vue`: faltaba importar `localeTag`, lo que detenía la verificación al montar; además, el aviso de pago incierto se guardaba como texto y quedaba en el idioma anterior al cambiar ES/EN. El flujo experto/admin encontró otro error en la plantilla del detalle de solicitud: intentaba invocar `agentLabel` sobre el objeto de detalle en vez de usar la función del componente. La apertura de detalle y aprobación ahora pasan en los dos perfiles E2E.

### Smoke separado contra Dev sandbox

Se ejecuta bajo demanda y secuencialmente con cuentas sandbox aisladas: pago Pro aprobado, pago Bricks aprobado, retorno/webhook, correo/código de acceso y portal. Registrar commit, IDs de prueba redactados y estados; no incluir secretos, cookies, códigos de acceso ni datos bancarios. Para casos que requieran un correo/cargo externo se requiere entorno sandbox y operador responsable; ninguna prueba usa producción.

**Criterio para declarar E2E listo:** casos 1, 3, 4 y 5 pasan en CI local; trace disponible en fallo; smoke sandbox se informa separado. Los escenarios no ejecutados o bloqueados permanecen como tales.


### Política de bloqueo entre métodos — decisión por validar

El método se fija al reservar el primer intento. La UI deshabilita la alternativa y el backend la rechaza incluso si se invoca directamente. Con estado pendiente/incierto no se permite otro intento; tras rechazo/cancelación confirmada solo se permite reintentar el mismo método. La reserva es atómica. El bloqueo no vence por tiempo ni se libera por rollback del flag. Ver PAY-16 a PAY-22.


### Checkout Pro como ruta de PSE — pendiente de implementación

En la pantalla previa al pago se ofrecerán dos elecciones: tarjeta integrada con Bricks, y PSE/otros medios con Checkout Pro alojado por Mercado Pago. La segunda crea o recupera su preferencia en el backend y redirige al `init_point`. Los `back_urls` muestran el resultado del retorno, pero el estado final se obtiene del backend/webhook. La solicitud queda bloqueada al método de su primer intento; no puede saltar de Bricks a Pro ni de Pro a Bricks, incluso tras rechazo terminal. Ejecutar PAY-23 a PAY-29 en mocks E2E y sandbox.


## Flujo comercial cotización → reserva

El primer formulario de la landing es gratuito. El equipo responde desde la app actual y el correo invita a completar los datos faltantes y pagar. Solo la confirmación del backend/webhook cambia la solicitud a `reservada`; el retorno del navegador no basta. Ejecutar QUO-01 a QUO-11 antes de dar por validado el recorrido pagado.


### Persistencia y atribución del agente

- Confirmar que el formulario inicial sigue insertando en Turso `contact_leads` y conserva el `leadId` aunque falle el correo de notificación.
- Para un enlace de agente, validar que el servidor resuelve y persiste la atribución al guardar el lead; manipular `agent_id` desde el navegador no debe cambiarla.
- Al convertir, mantener el lead Turso y crear una sola reserva Neon enlazada al mismo `leadId`; reabrir/reenvíar el enlace no debe duplicarla.
- El agente solo lista los leads atribuidos a sus enlaces y el estado de conversión; no puede crear la reserva en nombre del cliente ni ver datos sensibles del pago.

## Checklist de preproducción y smoke tests de Producción

Esta sección es una puerta de salida: cada caso debe quedar en `PASS`, `FAIL` o
`BLOCKED` con evidencia redactada. Las pruebas locales y los E2E con APIs simuladas no
sustituyen estos casos. No usar secretos, cookies, tokens, enlaces firmados, datos
personales reales ni tarjetas reales en la evidencia. En Producción, un pago solo se
considera confirmado cuando el backend/webhook de Mercado Pago lo confirma.

### Condiciones previas

- [ ] Commit desplegado identificado y rollback documentado antes de iniciar.
- [ ] Migraciones verificadas en Neon; Turso contiene solo contenido editorial.
- [ ] Cuentas de prueba separadas para cliente, agente, experto y administración.
- [ ] Catálogo de adjuntos disponible para el `service_type`. La matriz inicial de la
  migración 051 deja `min_files=0`; solo se exige una categoría si operaciones la
  configuró explícitamente en Neon.
- [ ] Correo, outbox/colas y Mercado Pago disponibles en el entorno correspondiente;
  registrar IDs de evento redactados, nunca credenciales.
- [ ] Ventana de observación y plan de reversión aprobados.

### Casos de preproducción y smoke

| ID | Caso y precondiciones | Resultado esperado | Evidencia requerida |
|---|---|---|---|
| PRE-01 | Crear una cotización pública con idempotency key nueva y repetir el envío. | Una sola solicitud en Neon, estado `cotizacion`; sin fallback operativo a `contact_leads`. | Respuestas HTTP redactadas, referencia, conteo por hash de idempotencia y comprobación de fuente canónica. |
| PRE-02 | Consultar la matriz y cargar adjuntos válidos de dos categorías/etapas; probar categoría, MIME, tamaño y cupo inválidos. | Metadatos en Neon y binario en R2; válidos conservados, inválidos rechazados sin inserción parcial. | Catálogo, respuestas 2xx/4xx, IDs y estados sin PII; no incluir `storage_key`. |
| PRE-03 | Reintentar el mismo checksum y convertir una solicitud con adjuntos previos; probar una categoría obligatoria configurada. | No hay duplicado activo; se conservan adjuntos de `cotizacion`, se agregan los de `reserva` y se informan faltantes sin reservar. | Listados y conteos antes/después, respuesta de completitud y configuración de matriz. |
| PRE-04 | Crear conversión válida y repetir/redrivear los efectos de correo y notificación interna. | Outbox/cola procesa asíncronamente una vez; fallo de correo queda reintentable/DLQ sin alterar falsamente el estado de negocio. | Estados, IDs de evento, auditoría, conteos de entrega y evidencia de redrive/DLQ redactada. |
| PRE-05 | Mercado Pago sandbox: Checkout Pro y Bricks; aprobado, rechazo, pendiente/incierto, webhook repetido, firma/monto/moneda/referencia inválidos y doble clic. | Solo backend/webhook válido marca `approved`; retorno manipulado, pendiente o incierto no reserva ni permite otro cobro; reintentos son idempotentes y duplicados quedan en excepción. | Intentos, estados y respuestas del proveedor/backend sin tarjetas ni credenciales. No afirmar aprobación por el retorno del navegador. |
| PRE-06 | Producción: ventana autorizada, importe controlado y retorno Pro/Bricks; si no hay autorización, no ejecutar cargo. | Verifica correlación de referencia, preferencia, moneda e importe; sin webhook confirmado queda `BLOCKED`, nunca `PASS`. | Autorización, IDs redactados, estado backend/proveedor y conciliación; sin datos bancarios. |
| PRE-07 | Descargar adjunto `validated` como titular autorizado; repetir con cliente ajeno y estados `pending`, `converting`, `incompatible`, `rejected` y `deleted`. | Solo autorizado descarga; los demás reciben 401/403/404 y no se exponen objetos ni rutas internas. | Códigos HTTP, headers sanitizados, captura sin PII y auditoría de acceso. |
| PRE-08 | Provocar límites de `token`, `request`, `quote`, `quote_convert`, `quote_attachment_upload/delete` y acciones de pago. | Rechazo controlado (p. ej. 429), sin solicitud, intento o adjunto parcial; recuperación tras la ventana definida. | Acción, timestamps, código HTTP y consulta de que no hubo mutación tras el rechazo. |
| PRE-09 | API/UI con rol fuera de alcance, usuario inactivo, sesión revocada y permiso retirado en caliente. | 401/403/404 sin filtrar PII, pagos, notas internas ni adjuntos; acciones admin auditadas. | Matriz rol/endpoint, respuestas, capturas y auditoría sin tokens/cookies. |
| PRE-10 | Validar migraciones 023, 049, 050 y 051 en entorno aislado y comparar Turso/Neon; no reejecutar destructivamente en Producción. | Reejecución idempotente: sin tablas, filas, categorías, intentos, notificaciones o adjuntos duplicados; Neon sigue siendo canónico y Turso editorial. | Versión, constraints, conteos y diff de esquema; confirmar que la matriz personalizada se conserva. |
| PRE-11 | Rollback de la versión candidata o apagado del flag en staging, con solicitud sin intento y otra pendiente/incierta. | Versión anterior responde; rollback no libera pagos pendientes/inciertos ni permite cambiar método; no se borran R2/Neon sin procedimiento aprobado. | Registro de cambio, health checks, estados antes/después y plan de restauración. |
| SMOKE-01 | Después del despliegue, abrir `/`, `/solicitud`, `/portal-cliente` y `/app` y crear una cotización de prueba. | Rutas críticas responden 200/estado esperado y la cotización aparece una sola vez en Neon. | Timestamp, commit/versión, códigos HTTP, captura sanitizada y referencia. |
| SMOKE-02 | Con la solicitud anterior, validar catálogo/adjunto, conversión, correo y notificación interna; no iniciar cobro salvo PRE-06 autorizado. | Flujo llega al estado esperado; efectos asíncronos aparecen una vez y el pago permanece no confirmado sin webhook válido. | Línea de tiempo outbox/eventos, estados Neon, correo/notificación y resultado explícito `no probado` para pago. |
| SMOKE-03 | Repetir lectura, reintentar evento y comparar Turso/Neon tras el smoke. | Lecturas no mutan; no hay duplicados en solicitudes, adjuntos, notificaciones o correos; no hay cotización operativa en Turso. | Conteos antes/después, referencias redactadas y consulta de fuente canónica. |

### Criterio de salida

- `PASS` exige resultado observado y evidencia asociada al ID; un mock debe marcarse
  como alcance parcial.
- Fallos de autorización, duplicación, integridad de pago, exposición de adjuntos,
  divergencia Turso/Neon o rollback son bloqueos S1/S2 hasta corregirlos o aceptarlos
  formalmente.
- Casos de Producción no ejecutados por falta de autorización o pago controlado quedan
  `BLOCKED`, nunca aprobados por inferencia.
