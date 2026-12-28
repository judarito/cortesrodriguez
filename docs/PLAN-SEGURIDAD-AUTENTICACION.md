# Plan de seguridad de autenticación

Fecha: 27 de diciembre de 2026. Estado: ejecución iniciada en `dev`.

Proteger los accesos administrativos contra fuerza bruta, robo de sesiones y uso de credenciales comprometidas. Ejecutar por fases en `dev`, conservando los permisos de cada panel y verificando que los usuarios legítimos puedan entrar y recuperar su acceso.

Marcar una tarea solamente cuando se cumpla su criterio de aceptación y registrar la evidencia junto a ella. Este documento no autoriza commits, pushes, cambios de infraestructura ni despliegues; cada publicación requiere autorización explícita para su entorno.

Progreso de esta ejecución: se implementó la primera protección de fuerza bruta en el login editorial, se corrigió el reinicio del contador IP del login operativo, se limitaron tamaño y longitud de entradas, se integró Turnstile con acciones separadas para ambos logins y se añadió revocación de sesiones editoriales en el Worker. Falta configurar y verificar las claves por entorno antes de exigirlo en Producción; MFA, cookies protegidas, CSRF y despliegues de esta nueva fase siguen pendientes.

## Alcance

- Incluye el administrador editorial de la landing (`/login`, `/admin`, `POST /api/admin/login`) y el panel operativo (`/app`, `POST /api/app/login`), sus sesiones y API protegidas.
- Incluye frontend, backend, pruebas, auditoría y revisión de protecciones de Cloudflare.
- Excluye cambios visuales de la landing, integraciones de pagos y modificaciones ajenas a autenticación. Sus flujos públicos deben seguir funcionando.
- No leer, copiar ni registrar secretos, archivos `.env*`, `.dev.vars*`, contraseñas, tokens o códigos de recuperación.

## Punto de partida revisado

| Área | Situación observada en el código | Trabajo necesario |
| --- | --- | --- |
| Login editorial | Credenciales configuradas y JWT de 12 horas; sin limitador ni registro de sesiones en este flujo | Limitar intentos y permitir revocación real |
| Login operativo | Limitador persistente por cuenta e IP, bloqueos temporales y sesiones revocables | Revisar concurrencia, ventanas y reinicio de contadores |
| Navegador | Ambos paneles guardan su token en `localStorage` | Migrar a cookies protegidas y añadir defensa CSRF |
| Segundo factor | No se observa MFA en los dos flujos | Exigirlo a cuentas privilegiadas con recuperación segura |
| Turnstile | Existe para cotización pública, no para estos logins | Incorporarlo y validarlo en el servidor |
| Perímetro | La configuración permite `workers.dev` y vistas previas | Revisar cobertura de hosts; las reglas activas externas no se han verificado |

Archivos de referencia: [worker/index.js](../worker/index.js), [operationsAuth.js](../worker/routes/operationsAuth.js), [App.vue](../src/App.vue), [OperationsApp.vue](../src/operations/OperationsApp.vue), [server.js](../server.js) y [wrangler.jsonc](../wrangler.jsonc).

## Fase 0 — Decisiones y preparación

Responsables previstos: desarrollo y responsable del servicio.

- [ ] SEC-001 — Inventariar rutas de autenticación, roles, clientes de API y hosts por entorno, incluido el servidor local si continúa soportado. **Aceptación:** matriz de accesos y dependencias, sin valores secretos.
- [ ] SEC-002 — Definir política de sesiones: duración máxima, inactividad y reautenticación para acciones sensibles. Evaluar como punto inicial 30 minutos de inactividad y 8 horas máximas, sin tratarlos como valores ya aprobados. **Aceptación:** valores acordados y efecto sobre borradores y tareas largas documentado.
- [ ] SEC-003 — Elegir MFA nativo mediante bibliotecas mantenidas o un proveedor gestionado; evaluar Cloudflare Access para el panel editorial. **Aceptación:** cobertura de páginas y API, coste, recuperación y responsables definidos; los dos paneles mantienen permisos separados.
- [ ] SEC-004 — Preparar cuentas sintéticas y un procedimiento de recuperación de administrador para Dev. **Aceptación:** se puede probar bloqueo y recuperación sin afectar cuentas reales ni ejecutar fuerza bruta en Producción.

## Fase 1 — Frenar fuerza bruta en el servidor

Prioridad inmediata. Responsable previsto: backend.

- [ ] SEC-005 — Aplicar límites persistentes por cuenta y por IP en ambos logins, con bloqueos temporales progresivos y una política explícita para IP ausente. **Aceptación:** cambiar de IP no evita el límite de cuenta y cambiar de cuenta no evita el límite de IP; no hay bloqueos permanentes automáticos.
- [ ] SEC-006 — Hacer atómica la admisión de intentos concurrentes y revisar la relación entre ventana de observación y escalado del bloqueo. **Aceptación:** las ráfagas simultáneas y los límites de ventana no eluden la política establecida.
- [ ] SEC-007 — Corregir el reinicio de contadores del login operativo: un acceso válido no debe borrar el historial agregado de ataques de su IP. **Aceptación:** prueba que combina intentos fallidos contra varias cuentas y un inicio válido desde la misma IP.
- [ ] SEC-008 — Unificar respuestas que no revelen si una cuenta existe, está inactiva o tiene contraseña incorrecta; definir `429` y `Retry-After` sin exponer existencia de usuarios. **Aceptación:** pruebas de respuestas y revisión de diferencias evidentes de comportamiento.
- [ ] SEC-009 — Limitar tamaño y validar formato de solicitudes; revisar el coste del hash de contraseñas según recomendaciones vigentes y capacidad real de Workers. **Aceptación:** entradas excesivas se rechazan, no se truncan contraseñas válidas y se mide el rendimiento antes de cambiar parámetros.

## Fase 2 — Turnstile en ambos accesos

Responsables previstos: frontend y backend. Depende de la fase 1.

- [ ] SEC-010 — Añadir el desafío a ambos formularios con estados accesibles de carga, error, expiración y reintento en los idiomas soportados. **Aceptación:** se puede completar el login en móvil y escritorio y el Turnstile de cotizaciones sigue funcionando.
- [ ] SEC-011 — Validar el token con Siteverify en el servidor, comprobando resultado, hostname y acción esperada para cada login y entorno. **Aceptación:** rechazar tokens ausentes, inválidos, vencidos, reutilizados o emitidos para otra acción/host; un fallo del verificador no permite saltar el control.
- [ ] SEC-012 — Separar configuración pública y secreta y preparar todos los dominios autorizados antes de activar el requisito. **Aceptación:** ninguna clave secreta llega al cliente ni a los logs; no existe un bypass automático habilitado en Producción.

## Fase 3 — Sesiones revocables para los dos paneles

Responsable previsto: backend. Preservar la comprobación actual de usuario, roles y permisos del panel operativo.

- [ ] SEC-013 — Incorporar registro de sesiones editoriales y validación de sesión activa en cada endpoint protegido. **Aceptación:** firma y fecha de un JWT por sí solas dejan de ser suficientes tras revocarlo; no se mezclan privilegios editoriales y operativos.
- [ ] SEC-014 — Implementar logout efectivo, cierre de todas las sesiones y revocación por desactivación de usuario o cambio de credenciales. **Aceptación:** un token copiado antes del cierre ya no permite consultar la API.
- [ ] SEC-015 — Aplicar expiración por inactividad y duración máxima desde el servidor. **Aceptación:** modificar el reloj o almacenamiento del navegador no prolonga una sesión vencida.
- [ ] SEC-016 — Definir el corte de compatibilidad para los JWT anteriores y la transición de cuentas editoriales a identidades individuales cuando corresponda. **Aceptación:** migración documentada, aviso de reingreso y ausencia de una vía antigua que eluda los controles nuevos.

## Fase 4 — Proteger la sesión en el navegador

Responsables previstos: frontend y backend. Depende de la fase 3.

- [ ] SEC-017 — Migrar autenticación a cookies `HttpOnly`, `Secure` en HTTPS y `SameSite` adecuado; retirar tokens de `localStorage` y de respuestas consumidas por JavaScript. **Aceptación:** ambos paneles y sus clientes de API funcionan sin guardar credenciales de sesión accesibles a JavaScript.
- [ ] SEC-018 — Añadir defensa CSRF y validación estricta de origen/CORS para operaciones autenticadas que modifican datos. **Aceptación:** las peticiones desde orígenes no autorizados fallan y los flujos legítimos pasan; la política de cookies permite los retornos necesarios desde pagos.
- [ ] SEC-019 — Actualizar peticiones, reconexiones y tiempo real afectados por la migración, con aviso de expiración y protección de borradores. **Aceptación:** funcionan los recorridos de administrador, experto y demás roles; Dev local tiene una configuración explícita sin relajar Producción.

## Fase 5 — Segundo factor y recuperación

Responsables previstos: backend, frontend y responsable del servicio. Depende de SEC-003 y de las sesiones revocables.

- [ ] SEC-020 — Implementar MFA obligatorio para cuentas privilegiadas según la solución elegida, usando bibliotecas o servicios establecidos. **Aceptación:** después de validar la contraseña solo existe un desafío limitado y breve; ninguna API protegida acepta una sesión completa hasta validar el segundo factor.
- [ ] SEC-021 — Limitar intentos de segundo factor, alta y recuperación; proteger secretos TOTP en el servidor si se utiliza este método. **Aceptación:** no se registran códigos ni secretos y no existe un flujo alternativo que permita saltar MFA.
- [ ] SEC-022 — Incorporar recuperación con códigos de un solo uso almacenados mediante hash cuando corresponda, reautenticación para desactivar MFA y procedimiento auditado de asistencia. **Aceptación:** reutilizar un código falla y un restablecimiento no depende únicamente de una solicitud no verificada.
- [ ] SEC-023 — Enrolar y verificar administradores antes de exigir MFA globalmente. **Aceptación:** se prueba la recuperación y existe un acceso de emergencia restringido y auditado, sin desactivación automática del control.

## Fase 6 — Perímetro y detección

Responsables previstos: infraestructura y backend. Revisar capacidades y plan contratado antes de configurar servicios externos.

- [ ] SEC-024 — Revisar reglas WAF, rate limiting y, si se elige, Cloudflare Access para páginas y API administrativas. **Aceptación:** cobertura comprobada de dominio raíz, `www`, `workers.dev` y vistas previas; se restringen accesos alternativos o se aplican controles equivalentes en la aplicación. Si se usa Access, el backend verifica su identidad según el diseño elegido.
- [ ] SEC-025 — Registrar inicios fallidos, bloqueos, recuperaciones, cambios de MFA y revocaciones con retención y acceso definidos. **Aceptación:** eventos útiles para investigar sin contraseñas, tokens, OTP ni información sensible innecesaria; alertas agregadas evitan saturación.
- [ ] SEC-026 — Revisar cabeceras de seguridad y probar CSP inicialmente en modo de reporte. **Aceptación:** la política final es compatible con Turnstile y recursos necesarios y no rompe formularios públicos, callbacks de pago ni otras integraciones.

## Fase 7 — Validación y publicación controlada

Responsables previstos: desarrollo y QA. Guardar resultados, fecha y versión probada en cada tarea.

- [ ] SEC-027 — Añadir pruebas de ambos logins: credenciales correctas, incorrectas, cuentas inexistentes/inactivas, bloqueos, ráfagas concurrentes, rotación de IP y usuarios legítimos detrás de una IP compartida. **Aceptación:** la política se cumple también al cambiar de ventana y después de un acceso válido.
- [ ] SEC-028 — Probar Turnstile y MFA ante expiración, reutilización, acción/host incorrectos y fallo del proveedor; probar recuperación y accesos API antes de completar MFA. **Aceptación:** los errores fallan de forma segura y ofrecen una recuperación utilizable.
- [ ] SEC-029 — Probar revocación, cierre global, cambios de permisos, expiración del servidor, atributos de cookies, CSRF y CORS. **Aceptación:** se rechazan sesiones y solicitudes inválidas y se mantienen los permisos correctos por rol.
- [ ] SEC-030 — Ejecutar las pruebas del proyecto (`npm test`), `npm run build`, `git diff --check` y los recorridos de navegador aplicables. **Aceptación:** registrar comandos y resultados reales; comprobar ambos idiomas, móvil, accesibilidad y regresiones de cotización/pagos sin ejecutar transacciones reales innecesarias.
- [ ] SEC-031 — Preparar una entrega aislada de los cambios ajenos presentes en el checkout, migraciones compatibles y procedimiento de rollback. **Aceptación:** versión previa identificada, respaldo cuando haya cambios de esquema y reversión que no reactive tokens revocados ni elimine datos de auditoría.
- [ ] SEC-032 — Solicitar autorización explícita antes de desplegar a Dev y validar allí login, recuperación y flujos completos. **Aceptación:** evidencia de pruebas y configuración lista, sin asumir que autorizar el plan autoriza el despliegue.
- [ ] SEC-033 — Presentar versión y alcance verificados para autorización separada de Producción. **Aceptación:** recuperación, enrolamiento, rollback y monitoreo preparados; después de publicar con autorización, realizar smoke tests y revisar fallos de login y bloqueos inesperados.

## Criterio de cierre

- [ ] Ambos logins tienen límites persistentes, validación de desafío y MFA aplicado a las cuentas privilegiadas definidas.
- [ ] Ambos paneles usan sesiones revocables con expiración del servidor, cookies protegidas y defensa CSRF.
- [ ] Ningún host alternativo ni endpoint antiguo permite eludir los controles.
- [ ] Se verificaron acceso legítimo, recuperación, revocación y conservación de permisos sin regresiones en flujos públicos.
- [ ] Existen evidencias de pruebas, configuración por entorno, responsables de alertas y procedimiento de reversión.

## Referencias

- [OWASP: autenticación y defensa contra ataques automatizados](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).
- [OWASP: gestión de sesiones](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
- [Cloudflare: validación de Turnstile en el servidor](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).
- [Cloudflare: reglas de rate limiting](https://developers.cloudflare.com/waf/rate-limiting-rules/).
- [Cloudflare Access: MFA independiente](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/independent-mfa/).
