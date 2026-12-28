<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import logoUrl from '../assets/logo-cortes-rodriguez.png'
import OperationsCatalogPanel from './OperationsCatalogPanel.vue'
import ListView from '../shared/components/ListView.vue'
import NotificationConfigPanel from './NotificationConfigPanel.vue'
import SecurityPanel from './SecurityPanel.vue'
import ExpertRequestsPanel from './ExpertRequestsPanel.vue'
import FeedbackPanel from './FeedbackPanel.vue'
import SimilarQuestionPanel from './SimilarQuestionPanel.vue'
import NotificationBell from './NotificationBell.vue'
import PaymentsPanel from './PaymentsPanel.vue'
import ReportsPanel from './ReportsPanel.vue'
import NotificationOpsPanel from './NotificationOpsPanel.vue'
import LanguageToggle from '../shared/components/LanguageToggle.vue'
import OperationsShell from './OperationsShell.vue'
import { getInitialLocale, localeTag } from '../lib/locale.js'
import { uiEnglish, uiEnglishExtra } from './operationsTranslations.js'
import { loadTurnstileConfig, loadTurnstileScript } from '../lib/turnstile.js'

const locale = ref(getInitialLocale())
const todayLabel = computed(() => new Intl.DateTimeFormat(localeTag(locale.value), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()))


function tx(text) { return locale.value === 'en' ? (uiEnglish[text] || uiEnglishExtra[text] || text) : text }
function setLocale(value) { locale.value = value; document.documentElement.lang = localeTag(value) }

const token = ref(localStorage.getItem('operationsToken') || '')
const user = ref(JSON.parse(localStorage.getItem('operationsUser') || 'null'))
const form = ref({ email: '', password: '' })
const loading = ref(false)
const sessionChecking = ref(Boolean(token.value))
const error = ref('')
const turnstileContainer = ref(null)
const turnstileEnabled = ref(false)
const turnstileToken = ref('')
const turnstileError = ref('')
const turnstileLoading = ref(false)
let turnstileWidgetId = null
const activeMenu = ref('Inicio')
const mobileMenuOpen = ref(false)
const moduleLoading = ref(false)
const moduleError = ref('')
const clients = ref([])
const selectedClient = ref(null)
const clientDetailId = ref('')
const clientDetailLoading = ref(false)
const clientDetailError = ref('')
const requests = ref([])
const requestDetail = ref(null)
const requestDetailId = ref('')
const detailOpen = computed(() => Boolean(requestDetailId.value || clientDetailId.value))
const canReadClients = computed(() => user.value?.permissions?.includes('clients.read'))
let requestDetailSeq = 0
const requestDetailTab = ref('overview')
const requestNextStep = computed(() => {
  const detail = requestDetail.value
  if (!detail) return null
  const en = locale.value === 'en'
  if (['closed', 'cancelled'].includes(detail.request.status)) return { tab: 'activity', label: en ? 'View case activity' : 'Consultar actividad del caso' }
  if (detail.responses?.some((response) => response.status === 'pending_admin_review')) return { tab: 'responses', label: en ? 'Review expert response' : 'Revisar respuesta del experto' }
  if (detail.request.status === 'cotizacion') return { tab: 'responses', label: en ? 'Review quote' : 'Revisar cotización' }
  if (isAdmin.value && !detail.assignment?.expertId) return { tab: 'expert', label: en ? 'Assign an expert' : 'Asignar un experto' }
  return { tab: 'responses', label: en ? 'Follow up on responses' : 'Hacer seguimiento a las respuestas' }
})
const requestDetailNotice = ref('')
const reservationLinkLoading = ref(false)
const reservationLink = ref('')
const similarReview = ref(null)
const similarResponseId = ref('')
const similarAnswer = ref('')
const similarAdminNote = ref('')
const similarReviewSaving = ref(false)
const notificationRequestId = ref('')
const expertRequestRefreshKey = ref(0)
const requestDetailLoading = ref(false)
const requestDetailError = ref('')
const paymentVerifying = ref(false)
const paymentVerificationResult = ref(null)
const assignmentExpertId = ref('')
const assignmentSaving = ref(false)
const responseReviewSavingId = ref('')
const responsePublicNotes = ref({})
const responseInternalNotes = ref({})
const responseReviewNotice = ref('')
const adminResponseBody = ref('')
const adminResponseSaving = ref(false)
const requestInternalComment = ref('')
const requestCommentSaving = ref(false)
const requestTransitionSaving = ref(false)
const requestActivityError = ref('')
const requestActivityNotice = ref('')
const requestCount = ref(0)
const clientSearch = ref('')
const requestSearch = ref('')
const requestFiltersOpen = ref(false)
const requestFilters = ref({ status: '', serviceType: '', source: '', agentId: '', unassignedExpertOnly: '', dateFrom: '', dateTo: '' })
const requestAgents = ref([])
const agentFormOpen = ref(false)
const agentFormLoading = ref(false)
const agentFormError = ref('')
const agentFormNotice = ref('')
const agentForm = ref({ fullName: '', legalEntityType: '', email: '', phone: '', whatsapp: '', serviceType: '', freightAgent: '', productType: '' })
const clientPagination = ref({ page: 1, pageSize: 10, totalItems: 0, totalPages: 1 })
const requestPagination = ref({ page: 1, pageSize: 10, totalItems: 0, totalPages: 1 })
const requestTab = ref('all')
const dashboardLoading = ref(true)
const dashboardError = ref('')
const securityLoading = ref(false)
const securityError = ref('')
const securityNotice = ref('')
const securityTab = ref('users')
const securityUsers = ref([])
const securityRoles = ref([])
const securityPermissions = ref([])
const securityUserForm = ref({ fullName: '', email: '', password: '', roleName: '' })
const securityRoleForm = ref({ name: '', label: '', permissions: [] })
const notificationLoading = ref(false)
const notificationError = ref('')
const notificationNotice = ref('')
const notificationRecipients = ref([])
const notificationRules = ref([])
const notificationTab = ref('recipients')
const serviceConfig = ref({ name: 'Asesoría personalizada', amount: 0, currency: 'COP' })
const recipientForm = ref({ name: '', email: '', recipientType: 'to' })
const ruleForm = ref({ name: '', eventCode: 'payment_approved', serviceType: 'all', recipientIds: [] })

const menuItems = [
  { label: 'Inicio', permission: 'dashboard.read', icon: '⌂', group: 'Operación' },
  { label: 'Clientes', permission: 'clients.read', icon: 'CL', group: 'Operación' },
  { label: 'Solicitudes', permission: 'requests.read', icon: 'SO', group: 'Operación' },
  { label: 'Pagos', permission: 'payments.read', icon: '$', group: 'Operación' },
  { label: 'Documentos', permission: 'documents.read', icon: 'DO', group: 'Operación' },
  { label: 'Reportes', permission: 'reports.read', icon: 'RE', group: 'Operación' },
  { label: 'Usuarios y roles', permission: 'users.manage', icon: 'US', group: 'Administración' },
  { label: 'Configuración', permission: 'settings.manage', icon: '⚙', group: 'Administración' },
  { label: 'Servicios y consultas', permission: 'services.manage', icon: 'SV', group: 'Configuración comercial' },
  { label: 'Enlaces de agentes', permission: 'agent_links.manage', icon: 'AG', group: 'Configuración comercial' },
  { label: 'Feedback de clientes', permission: 'responses.review', icon: 'FB', group: 'Calidad y comunicación' },
  { label: 'Preguntas similares', permission: 'responses.similarity.review', icon: 'QS', group: 'Calidad y comunicación' },
  { label: 'Excepciones de notificaciones', permission: 'notifications.ops', icon: 'NO', group: 'Calidad y comunicación' },
]
const visibleMenu = computed(() => menuItems.filter((item) => user.value?.permissions?.includes(item.permission) || (item.label === 'Solicitudes' && isExpert.value && user.value?.permissions?.includes('expert_requests.read')) || (item.label === 'Preguntas similares' && user.value?.roles?.includes('admin')) || (item.label === 'Excepciones de notificaciones' && user.value?.roles?.includes('admin'))))
const shellMenuItems = computed(() => visibleMenu.value.map((item) => ({ ...item, displayLabel: tx(item.label), badge: item.label === 'Solicitudes' ? requestCount.value : undefined })))
const isAuthenticated = computed(() => Boolean(token.value && user.value))
const isAgent = computed(() => user.value?.roles?.includes('agent'))
const isAdmin = computed(() => user.value?.roles?.includes('admin'))
const isExpert = computed(() => user.value?.roles?.includes('expert') && !user.value?.roles?.includes('admin'))
const currentMenu = computed(() => visibleMenu.value.find((item) => item.label === activeMenu.value) || visibleMenu.value[0])

function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat(localeTag(locale.value), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function labelValue(value) {
  const labels = {
    natural: 'Persona natural', juridica: 'Persona jurídica',
    importacion: 'Importación', exportacion: 'Exportación', agente_carga: 'Agente de carga',
    vehiculos: 'Vehículos', mercancias: 'Mercancías', cotizacion: 'Cotización',
    pending: 'Pendiente', in_review: 'En revisión', in_progress: 'En gestión', closed: 'Cerrada', cancelled: 'Cancelada',
    draft: 'Borrador', pending_admin_review: 'Pendiente de revisión', rejected: 'Devuelta al experto', approved: 'Aprobada', sent: 'Enviada al cliente',
  }
  return tx(labels[value] || value)
}

function paymentLabel(status) {
  return tx({ approved: 'Pagado', duplicate_approved: 'Pago duplicado · revisar', pending: 'Pendiente', in_process: 'En proceso', rejected: 'Rechazado', cancelled: 'Cancelado', refunded: 'Reembolsado', charged_back: 'Contracargo' }[status] || labelValue(status))
}

function paymentDiagnosisLabel(reasonCode) {
  return tx(({
    payment_reconciled: 'Pago aprobado y reconciliado.',
    already_approved: 'El pago ya estaba aprobado.',
    no_local_attempt: 'No hay un intento de pago registrado para la solicitud.',
    payment_not_found: 'Mercado Pago no encontró un pago para esta referencia.',
    provider_unavailable: 'No se pudo consultar Mercado Pago; intenta de nuevo más tarde.',
    missing_external_reference: 'El pago no incluye una referencia externa.',
    reference_mismatch: 'La referencia del pago no coincide.',
    preference_mismatch: 'La preferencia de pago no coincide con el intento guardado.',
    currency_mismatch: 'La moneda del pago no coincide con COP.',
    amount_mismatch: 'El valor pagado no coincide con el valor esperado.',
    payment_not_approved: 'El pago existe, pero Mercado Pago aún no lo muestra como aprobado.',
    verified: 'Pago validado.',
  })[reasonCode] || 'El pago no pudo reconciliarse automáticamente.')
}

function sourceLabel(value) {
  return tx(({ direct_web: 'Página web', agent_link: 'Agente', admin_entry: 'Ingreso administrativo', Administración: 'Ingreso administrativo' }[value] || (value === 'agent' ? 'Agente' : 'Página web')))
}

function agentLabel(request) {
  if (request.agentName) return request.agentName
  return request.source === 'Administración' ? tx('Administración') : tx('Sin agente')
}

function notificationLabel(status) {
  return tx({ not_sent: 'Sin enviar', pending_retry: 'En cola / reintento', accepted: 'Aceptado', sent: 'Enviado', delivered: 'Entregado', opened: 'Posible apertura', failed: 'Fallido' }[status] || 'Sin enviar')
}

function notificationClass(status) {
  if (status === 'delivered') return 'status-green'
  if (status === 'opened') return 'status-amber'
  if (status === 'sent' || status === 'accepted') return 'status-blue'
  if (status === 'failed') return 'status-red'
  return 'status-amber'
}

const attachmentCategories = {
  identity: 'Identidad', operation: 'Operación', payment: 'Pago', other: 'Otros',
}

function attachmentCategory(attachment) {
  return tx(attachmentCategories[attachment?.category] || attachment?.categoryLabel || attachment?.category || 'Otros')
}

function attachmentStatus(attachment) {
  return tx({ validated: 'Validado', pending: 'Pendiente', rejected: 'Rechazado', deleted: 'Eliminado' }[attachment?.status] || 'Sin estado')
}

function attachmentStatusClass(attachment) {
  return { validated: 'status-green', pending: 'status-amber', rejected: 'status-red', deleted: 'status-red' }[attachment?.status] || 'status-amber'
}

function attachmentDownloadUrl(attachment) {
  const requestId = requestDetail.value?.request?.id
  if (!requestId || !attachment?.id) return ''
  return `/api/app/requests/${encodeURIComponent(requestId)}/attachments/${encodeURIComponent(attachment.id)}`
}

const canReadAttachments = computed(() => Boolean(user.value?.permissions?.includes('attachments.read') && (isAdmin.value || isExpert.value)))
const visibleAttachments = computed(() => {
  if (!canReadAttachments.value) return []
  return (requestDetail.value?.attachments || []).filter((attachment) => attachment?.status !== 'deleted')
})
const attachmentGroups = computed(() => {
  const groups = new Map()
  visibleAttachments.value.forEach((attachment) => {
    const category = attachmentCategory(attachment)
    if (!groups.has(category)) groups.set(category, [])
    groups.get(category).push(attachment)
  })
  return [...groups].map(([category, items]) => ({ category, items }))
})
const attachmentGaps = computed(() => canReadAttachments.value ? (requestDetail.value?.gaps || requestDetail.value?.attachmentGaps || []) : [])

function isDownloadableAttachment(attachment) {
  const mimeType = String(attachment?.mimeType || attachment?.mime_type || '').toLowerCase()
  return canReadAttachments.value && attachment?.status === 'validated' && (mimeType === 'application/pdf' || mimeType.startsWith('image/'))
}

async function downloadAttachment(attachment) {
  if (!isDownloadableAttachment(attachment)) return
  requestDetailError.value = ''
  try {
    const response = await appFetch(attachmentDownloadUrl(attachment), { headers: { Authorization: `Bearer ${token.value}` } })
    if (!response.ok) throw new Error('No se pudo descargar el documento.')
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = attachment.originalName || attachment.name || 'documento'
    link.click()
    URL.revokeObjectURL(url)
  } catch (downloadError) { requestDetailError.value = downloadError.message }
}

function statusClass(status) {
  if (status === 'cotizacion') return 'status-violet'
  if (status === 'closed' || status === 'approved') return 'status-green'
  if (status === 'in_progress') return 'status-blue'
  if (['cancelled', 'rejected', 'refunded', 'charged_back'].includes(status)) return 'status-red'
  if (status === 'duplicate_approved') return 'status-orange'
  return 'status-amber'
}

function clearSession() {
  token.value = ''
  user.value = null
  localStorage.removeItem('operationsToken')
  localStorage.removeItem('operationsUser')
}

function redirectToLogin() {
  clearSession()
  if (window.location.pathname !== '/app/login') window.location.assign('/app/login')
}

async function appFetch(input, options) {
  const response = await fetch(input, options)
  if (response.status === 401) redirectToLogin()
  return response
}

async function loadModule(module, page = 1) {
  const isClients = module === 'Clientes'
  const search = isClients ? clientSearch.value.trim() : requestSearch.value.trim()
  const pagination = isClients ? clientPagination.value : requestPagination.value
  activeMenu.value = module
  moduleLoading.value = true
  moduleError.value = ''
  try {
    const path = isClients ? '/api/app/clients' : '/api/app/requests'
    const params = new URLSearchParams({ page: String(page), pageSize: String(pagination.pageSize), search })
    if (!isClients) Object.entries(requestFilters.value).forEach(([key, value]) => { if (value) params.set(key, value) })
    if (!isClients && isAdmin.value && requestTab.value === 'assigned') params.set('assignedOnly', 'true')
    const response = await appFetch(`${path}?${params.toString()}`, { headers: { Authorization: `Bearer ${token.value}` } })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudieron cargar los datos.')
    if (isClients) {
      clients.value = data.items || []
      clientPagination.value = data.pagination || clientPagination.value
    } else {
      requests.value = data.items || []
      requestPagination.value = data.pagination || requestPagination.value
      requestCount.value = Number(requestPagination.value.totalItems || 0)
      requestAgents.value = data.filters?.agents || requestAgents.value
    }
  } catch (loadError) {
    moduleError.value = loadError.message
  } finally {
    moduleLoading.value = false
  }
}

async function selectMenu(item) {
  if (activeMenu.value !== item.label) { closeRequestDetail(); closeClientDetail() }
  activeMenu.value = item.label
  mobileMenuOpen.value = false
  if (item.label === 'Inicio') await loadDashboard()
  if (item.label === 'Clientes' || (item.label === 'Solicitudes' && !isExpert.value)) await loadModule(item.label, 1)
  if (item.label === 'Usuarios y roles') await loadSecurity()
  if (item.label === 'Configuración') await loadNotifications()
}

async function loadNotifications() {
  notificationLoading.value = true
  notificationError.value = ''
  try {
    const response = await appFetch('/api/app/settings/notifications', { headers: { Authorization: `Bearer ${token.value}` } })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudo cargar la configuración.')
    notificationRecipients.value = data.recipients || []
    notificationRules.value = data.rules || []
    if (data.service) serviceConfig.value = { name: data.service.name, amount: Number(data.service.amountCents || 0) / 100, currency: data.service.currency || 'COP' }
  } catch (loadError) { notificationError.value = loadError.message } finally { notificationLoading.value = false }
}

async function saveServiceConfig() {
  notificationNotice.value = ''
  notificationError.value = ''
  try {
    const response = await appFetch('/api/app/settings/service', { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.value}` }, body: JSON.stringify({ amountCents: Math.round(Number(serviceConfig.value.amount || 0) * 100), currency: serviceConfig.value.currency }) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudo guardar el valor del servicio.')
    serviceConfig.value = { name: data.service.name, amount: Number(data.service.amountCents || 0) / 100, currency: data.service.currency }
    notificationNotice.value = 'Valor del servicio actualizado correctamente.'
  } catch (saveError) { notificationError.value = saveError.message }
}

async function createNotificationRecipient() {
  notificationNotice.value = ''
  notificationError.value = ''
  try {
    const response = await appFetch('/api/app/settings/notification-recipients', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.value}` }, body: JSON.stringify(recipientForm.value) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudo guardar el destinatario.')
    notificationNotice.value = 'Destinatario guardado correctamente.'
    recipientForm.value = { name: '', email: '', recipientType: 'to' }
    await loadNotifications()
  } catch (createError) { notificationError.value = createError.message }
}

async function createNotificationRule() {
  notificationNotice.value = ''
  notificationError.value = ''
  try {
    const response = await appFetch('/api/app/settings/notification-rules', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.value}` }, body: JSON.stringify(ruleForm.value) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudo guardar la regla.')
    notificationNotice.value = 'Regla de notificación guardada correctamente.'
    ruleForm.value = { name: '', eventCode: 'payment_approved', serviceType: 'all', recipientIds: [] }
    await loadNotifications()
  } catch (createError) { notificationError.value = createError.message }
}


async function openRequestDetail(item, { refresh = false } = {}) {
  const detailSeq = ++requestDetailSeq
  requestDetailId.value = item.id
  closeClientDetail()
  if (!refresh) {
    requestDetail.value = null
    requestDetailTab.value = 'overview'
    requestDetailNotice.value = ''
    reservationLink.value = ''
    similarReview.value = null
    similarResponseId.value = ''
    similarAnswer.value = ''
    similarAdminNote.value = ''
    responseReviewNotice.value = ''
    adminResponseBody.value = ''
    adminResponseSaving.value = false
    responsePublicNotes.value = {}
    responseInternalNotes.value = {}
    paymentVerificationResult.value = null
    requestInternalComment.value = ''
    requestActivityError.value = ''
    requestActivityNotice.value = ''
  }
  requestDetailError.value = ''
  requestDetailLoading.value = !refresh
  try {
    const response = await appFetch(`/api/app/requests/${item.id}`, { headers: { Authorization: `Bearer ${token.value}` } })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudo cargar el detalle de la solicitud.')
    if (detailSeq !== requestDetailSeq) return
    requestDetail.value = data
    assignmentExpertId.value = data.assignment?.expertId || ''
    if (isAdmin.value && data.assignment?.history?.some((assignment) => assignment.status === 'similarity_review')) {
      const similarityResponse = await appFetch(`/api/app/reviews/similar-questions/${item.id}`, { headers: { Authorization: `Bearer ${token.value}` } })
      const similarityData = await similarityResponse.json().catch(() => ({}))
      if (detailSeq !== requestDetailSeq) return
      if (similarityResponse.ok) {
        similarReview.value = similarityData.item
        similarResponseId.value = similarityData.item?.candidates?.[0]?.responseId || ''
        similarAnswer.value = similarityData.item?.candidates?.[0]?.responseBody || ''
      }
    }
    const activityResponse = await appFetch(`/api/app/requests/${item.id}/activity`, { headers: { Authorization: `Bearer ${token.value}` } })
    const activityData = await activityResponse.json().catch(() => ({}))
    if (!activityResponse.ok) throw new Error(activityData.error || 'No se pudo cargar la actividad de la solicitud.')
    if (detailSeq !== requestDetailSeq) return
    requestDetail.value.activity = activityData.items || []
  } catch (detailError) {
    if (detailSeq === requestDetailSeq) requestDetailError.value = detailError.message
  } finally {
    if (detailSeq === requestDetailSeq) requestDetailLoading.value = false
  }
}

async function issueReservationLink() {
  if (!isAdmin.value || !requestDetail.value?.request?.id || reservationLinkLoading.value) return
  reservationLinkLoading.value = true
  requestDetailError.value = ''
  requestDetailNotice.value = ''
  try {
    const id = requestDetail.value.request.id
    const response = await appFetch(`/api/app/requests/${id}/reservation-link`, { method: 'POST', headers: { Authorization: `Bearer ${token.value}` } })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudo generar el enlace de reserva.')
    reservationLink.value = data.reservationUrl || ''
    await navigator.clipboard?.writeText(reservationLink.value)
    requestDetailNotice.value = 'Enlace generado y copiado. Compártelo con el cliente; vence en 2 horas.'
  } catch (error) {
    requestDetailError.value = error.message
  } finally { reservationLinkLoading.value = false }
}

async function resolveSimilarRequest(action) {
  if (!isAdmin.value || !similarReview.value || similarReviewSaving.value) return
  if (action === 'reuse' && !window.confirm('Se enviará esta respuesta al cliente. Confirma que aplica a su pregunta y que no contiene información del cliente anterior. ¿Continuar?')) return
  similarReviewSaving.value = true
  requestActivityError.value = ''
  requestActivityNotice.value = ''
  try {
    const response = await appFetch(`/api/app/reviews/similar-questions/${requestDetail.value.request.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.value}` },
      body: JSON.stringify({ action, responseId: similarResponseId.value, answer: similarAnswer.value, adminNote: similarAdminNote.value }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudo resolver la revisión de similitud.')
    const id = requestDetail.value.request.id
    await openRequestDetail({ id })
    requestDetailTab.value = action === 'reuse' ? 'responses' : 'expert'
    requestDetailNotice.value = action === 'reuse'
      ? 'Respuesta aprobada; el correo quedó en la cola de envío.'
      : `La solicitud fue asignada a ${data.expertName}.`
  } catch (resolveError) {
    requestActivityError.value = resolveError.message
  } finally {
    similarReviewSaving.value = false
  }
}

async function addRequestInternalComment() {
  if (!requestDetail.value || !requestInternalComment.value.trim()) return
  requestCommentSaving.value = true; requestActivityError.value = ''; requestActivityNotice.value = ''
  const id = requestDetail.value.request.id
  try {
    const result = await appFetch(`/api/app/requests/${id}/comments`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.value}` }, body: JSON.stringify({ body: requestInternalComment.value, idempotencyKey: crypto.randomUUID() }) })
    const data = await result.json().catch(() => ({}))
    if (!result.ok) throw new Error(data.error || 'No se pudo guardar la nota interna.')
    requestInternalComment.value = ''
    await openRequestDetail({ id })
    requestActivityNotice.value = 'Nota interna agregada al historial.'
  } catch (commentError) { requestActivityError.value = commentError.message } finally { requestCommentSaving.value = false }
}

async function transitionRequest(action) {
  if (!requestDetail.value || requestTransitionSaving.value) return
  if (requestDetail.value.request.status === 'cotizacion') {
    requestActivityNotice.value = 'Las cotizaciones no pueden cambiarse desde esta acción; deben convertirse desde su enlace de reserva.'
    return
  }
  const actionNames = { cancel: 'cancelar', close: 'cerrar', reopen: 'reabrir' }
  const reason = window.prompt(`Indica el motivo para ${actionNames[action]} esta solicitud (mínimo 5 caracteres):`)
  if (reason === null) return
  requestTransitionSaving.value = true; requestActivityError.value = ''; requestActivityNotice.value = ''
  const id = requestDetail.value.request.id
  try {
    const result = await appFetch(`/api/app/requests/${id}/status-transition`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.value}` }, body: JSON.stringify({ action, reason, idempotencyKey: crypto.randomUUID() }) })
    const data = await result.json().catch(() => ({}))
    if (!result.ok) throw new Error(data.error || 'No se pudo cambiar el estado de la solicitud.')
    await openRequestDetail({ id })
    await loadModule('Solicitudes', requestPagination.value.page)
    requestActivityNotice.value = `Solicitud ${action === 'cancel' ? 'cancelada' : action === 'close' ? 'cerrada' : 'reabierta'} correctamente.`
  } catch (transitionError) { requestActivityError.value = transitionError.message } finally { requestTransitionSaving.value = false }
}

async function openNotification(item) {
  if (!item.requestId) return
  if (isExpert.value) {
    notificationRequestId.value = item.requestId
    activeMenu.value = 'Solicitudes'
    return
  }
  const targetMenu = visibleMenu.value.find((entry) => entry.label === 'Solicitudes')
  if (targetMenu) await selectMenu(targetMenu)
  await openRequestDetail({ id: item.requestId })
}

async function refreshRequestViews(event = {}) {
  const requestId = String(event.requestId || '')
  if (requestDetail.value?.request?.id && (!requestId || requestDetail.value.request.id === requestId)) {
    await openRequestDetail({ id: requestDetail.value.request.id }, { refresh: true })
  }
  if (activeMenu.value === 'Solicitudes' && isExpert.value) expertRequestRefreshKey.value += 1
  else if (activeMenu.value === 'Solicitudes') await loadModule('Solicitudes', requestPagination.value.page)
  if (activeMenu.value === 'Inicio') await loadDashboard()
}

async function reviewRequestResponse(expertResponse, action) {
  if (!isAdmin.value || !requestDetail.value) return
  const requestId = requestDetail.value.request.id
  responseReviewSavingId.value = expertResponse.id
  requestDetailError.value = ''
  responseReviewNotice.value = ''
  try {
    const response = await appFetch(`/api/app/reviews/responses/${expertResponse.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.value}` },
      body: JSON.stringify({
        action,
        publicNote: responsePublicNotes.value[expertResponse.id] || '',
        internalNote: responseInternalNotes.value[expertResponse.id] || '',
      }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudo revisar la respuesta.')
    responseReviewNotice.value = action === 'approve'
      ? (data.queued ? 'Respuesta aprobada; el correo quedó en la cola de envío.' : 'Respuesta aprobada.')
      : 'Respuesta devuelta al experto para corrección.'
    await openRequestDetail({ id: requestId })
    requestDetailTab.value = 'responses'
    responseReviewNotice.value = action === 'approve'
      ? (data.queued ? 'Respuesta aprobada; el correo quedó en la cola de envío.' : 'Respuesta aprobada.')
      : 'Respuesta devuelta al experto para corrección.'
    await loadModule('Solicitudes', requestPagination.value.page)
  } catch (reviewError) {
    requestDetailError.value = reviewError.message
  } finally {
    responseReviewSavingId.value = ''
  }
}

async function submitAdminQuoteResponse() {
  if (!isAdmin.value || !requestDetail.value || requestDetail.value.request.status !== 'cotizacion' || !adminResponseBody.value.trim()) return
  adminResponseSaving.value = true
  requestDetailError.value = ''
  responseReviewNotice.value = ''
  const requestId = requestDetail.value.request.id
  try {
    const response = await appFetch(`/api/app/expert/requests/${requestId}/response`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.value}` },
      body: JSON.stringify({ body: adminResponseBody.value.trim() }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudo enviar la respuesta administrativa.')
    adminResponseBody.value = ''
    responseReviewNotice.value = 'Respuesta administrativa enviada a revisión.'
    await openRequestDetail({ id: requestId }, { refresh: true })
    requestDetailTab.value = 'responses'
  } catch (submitError) {
    requestDetailError.value = submitError.message
  } finally {
    adminResponseSaving.value = false
  }
}

async function verifyRequestPayment() {
  if (!isAdmin.value || !requestDetail.value || requestDetail.value.request.status === 'cotizacion') return
  const requestId = requestDetail.value.request.id
  paymentVerifying.value = true
  paymentVerificationResult.value = null
  requestDetailError.value = ''
  try {
    const response = await appFetch(`/api/app/requests/${requestId}/payment/verify`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token.value}` },
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudo verificar el pago.')
    paymentVerificationResult.value = data
    await Promise.all([
      loadModule('Solicitudes', requestPagination.value.page),
      openRequestDetail({ id: requestId }),
    ])
    paymentVerificationResult.value = data
  } catch (verifyError) {
    paymentVerificationResult.value = { error: verifyError.message }
  } finally {
    paymentVerifying.value = false
  }
}

async function assignRequestExpert() {
  if (!requestDetail.value || !assignmentExpertId.value || requestDetail.value.request.status === 'cotizacion') return
  assignmentSaving.value = true
  requestDetailError.value = ''
  const requestId = requestDetail.value.request.id
  try {
    const response = await appFetch(`/api/app/requests/${requestId}/assignment`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.value}` }, body: JSON.stringify({ expertId: assignmentExpertId.value }) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudo asignar el experto.')
    await openRequestDetail({ id: requestId })
    await loadModule('Solicitudes', requestPagination.value.page)
  } catch (assignError) {
    requestDetailError.value = assignError.message
  } finally {
    assignmentSaving.value = false
  }
}

function closeRequestDetail() {
  requestDetailSeq += 1
  requestDetailId.value = ''
  requestDetailLoading.value = false
  requestDetail.value = null
  requestDetailError.value = ''
}

let clientDetailRequestSeq = 0

async function openClientDetail(client) {
  const clientId = client?.id
  if (!clientId) return
  closeRequestDetail()
  const requestSeq = ++clientDetailRequestSeq
  clientDetailId.value = clientId
  selectedClient.value = null
  clientDetailError.value = ''
  clientDetailLoading.value = true
  try {
    const response = await appFetch(`/api/app/clients/${encodeURIComponent(clientId)}`, { headers: { Authorization: `Bearer ${token.value}` } })
    const data = await response.json().catch(() => ({}))
    if (response.status === 404) throw new Error('Cliente no encontrado.')
    if (!response.ok) throw new Error(data.error || 'No se pudo cargar el cliente.')
    if (requestSeq !== clientDetailRequestSeq) return
    selectedClient.value = data
  } catch (loadError) {
    if (requestSeq !== clientDetailRequestSeq) return
    clientDetailError.value = loadError.message
  } finally {
    if (requestSeq === clientDetailRequestSeq) clientDetailLoading.value = false
  }
}

function closeClientDetail() {
  clientDetailRequestSeq += 1
  selectedClient.value = null
  clientDetailError.value = ''
  clientDetailLoading.value = false
  clientDetailId.value = ''
}

async function openClientRequest(request) {
  closeClientDetail()
  await openRequestDetail({ id: request.id })
}

async function loadSecurity() {
  securityLoading.value = true
  securityError.value = ''
  try {
    const [usersResponse, rolesResponse] = await Promise.all([
      appFetch('/api/app/security/users', { headers: { Authorization: `Bearer ${token.value}` } }),
      appFetch('/api/app/security/roles', { headers: { Authorization: `Bearer ${token.value}` } }),
    ])
    const usersData = await usersResponse.json().catch(() => ({}))
    const rolesData = await rolesResponse.json().catch(() => ({}))
    if (!usersResponse.ok) throw new Error(usersData.error || 'No se pudieron cargar los usuarios.')
    if (!rolesResponse.ok) throw new Error(rolesData.error || 'No se pudieron cargar los roles.')
    securityUsers.value = usersData.items || []
    securityRoles.value = rolesData.items || []
    securityPermissions.value = rolesData.permissions || []
    if (!securityUserForm.value.roleName && securityRoles.value.length) securityUserForm.value.roleName = securityRoles.value[0].name
  } catch (loadError) { securityError.value = loadError.message } finally { securityLoading.value = false }
}

async function createSecurityUser() {
  securityNotice.value = ''
  securityError.value = ''
  try {
    const response = await appFetch('/api/app/security/users', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.value}` }, body: JSON.stringify(securityUserForm.value) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudo crear el usuario.')
    securityNotice.value = 'Usuario creado correctamente.'
    securityUserForm.value = { fullName: '', email: '', password: '', roleName: securityRoles.value[0]?.name || '' }
    await loadSecurity()
  } catch (createError) { securityError.value = createError.message }
}

async function createSecurityRole() {
  securityNotice.value = ''
  securityError.value = ''
  try {
    const response = await appFetch('/api/app/security/roles', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.value}` }, body: JSON.stringify(securityRoleForm.value) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudo crear el rol.')
    securityNotice.value = 'Rol creado correctamente.'
    securityRoleForm.value = { name: '', label: '', permissions: [] }
    await loadSecurity()
  } catch (createError) { securityError.value = createError.message }
}

async function searchModule(module) {
  if (module === 'Clientes') clientPagination.value.page = 1
  else requestPagination.value.page = 1
  await loadModule(module, 1)
}

async function clearRequestFilters() {
  requestFilters.value = { status: '', serviceType: '', source: '', agentId: '', unassignedExpertOnly: '', dateFrom: '', dateTo: '' }
  await searchModule('Solicitudes')
}

async function createAgentRequest() {
  agentFormLoading.value = true
  agentFormError.value = ''
  agentFormNotice.value = ''
  try {
    const response = await appFetch('/api/app/requests', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.value}` }, body: JSON.stringify(agentForm.value) })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'No se pudo crear la solicitud.')
    agentFormNotice.value = `Solicitud ${data.reference} creada correctamente. No genera cobro.`
    agentForm.value = { fullName: '', legalEntityType: '', email: '', phone: '', whatsapp: '', serviceType: '', freightAgent: '', productType: '' }
    agentFormOpen.value = false
    await loadModule('Solicitudes', 1)
  } catch (createError) {
    agentFormError.value = createError.message
  } finally {
    agentFormLoading.value = false
  }
}

async function openAgentForm() {
  activeMenu.value = 'Solicitudes'
  requestTab.value = 'all'
  agentFormOpen.value = true
  await loadModule('Solicitudes', 1)
}

async function changePage(module, page) {
  const pagination = module === 'Clientes' ? clientPagination.value : requestPagination.value
  if (page < 1 || page > pagination.totalPages || page === pagination.page) return
  await loadModule(module, page)
}

async function setRequestTab(tab) {
  if (!isAdmin.value || !['all', 'assigned'].includes(tab)) return
  requestTab.value = tab
  requestPagination.value = { ...requestPagination.value, page: 1 }
  await loadModule('Solicitudes', 1)
}

// El dashboard arranca sin datos: la vista muestra carga/error hasta que la API responda.
const metrics = ref([])
const pipeline = ref([])
const activity = ref([])
const priorityRequests = ref([])

async function loadDashboard() {
  dashboardLoading.value = true
  dashboardError.value = ''
  try {
    const response = await appFetch('/api/app/dashboard', { headers: { Authorization: `Bearer ${token.value}` } })
    const data = await response.json().catch(() => ({}))
    if (response.status === 403 && data.error === 'No tienes permisos para consultar este módulo.' && user.value?.permissions?.includes('dashboard.read')) {
      redirectToLogin()
      return
    }
    if (!response.ok) throw new Error(data.error || 'No se pudo cargar el dashboard.')
    const totals = data.metrics || {}
    requestCount.value = Number(totals.total || 0)
    metrics.value = [
      { label: 'Solicitudes activas', value: String(totals.active || 0).padStart(2, '0'), trend: `${totals.total || 0} acumuladas`, detail: 'en la operación', icon: 'SO', tone: 'blue' },
      { label: 'Solicitudes pendientes', value: String(totals.pending || 0).padStart(2, '0'), trend: 'Estado actual', detail: 'requieren seguimiento', icon: '$', tone: 'amber' },
      { label: 'En gestión', value: String(totals.inProgress || 0).padStart(2, '0'), trend: 'Estado actual', detail: 'en proceso operativo', icon: '↗', tone: 'violet' },
      { label: 'Cerradas este mes', value: String(totals.closedThisMonth || 0).padStart(2, '0'), trend: 'Mes actual', detail: 'solicitudes finalizadas', icon: '✓', tone: 'green' },
    ]
    if (!isExpert.value) metrics.value.splice(3, 0,
      { label: 'Correos sin enviar', value: String(totals.emailsPending || 0).padStart(2, '0'), trend: 'Resend', detail: 'solicitudes por notificar', icon: '✉', tone: 'amber' },
      { label: 'Posibles aperturas', value: String(totals.emailsOpened || 0).padStart(2, '0'), trend: 'Resend', detail: 'el correo pudo cargarse automáticamente', icon: '◉', tone: 'amber' },
    )
    const total = Number(totals.total || 0)
    pipeline.value = (data.pipeline || []).map((item) => ({ ...item, total }))
    priorityRequests.value = (data.recent || []).slice(0, 5).map((item) => ({
      id: item.reference,
      client: item.clientName,
      type: labelValue(item.serviceType),
      status: labelValue(item.status),
      statusClass: statusClass(item.status),
      date: formatDate(item.createdAt),
    }))
    activity.value = (data.recent || []).map((item, index) => ({
      initials: item.clientName.slice(0, 2).toUpperCase(),
      title: `Solicitud ${labelValue(item.status).toLowerCase()}`,
      description: `${labelValue(item.serviceType)} · ${item.reference}`,
      time: formatDate(item.createdAt),
      color: ['blue', 'green', 'violet', 'amber'][index % 4],
    }))
  } catch (loadError) {
    dashboardError.value = loadError.message
    metrics.value = []
    pipeline.value = []
    activity.value = []
    priorityRequests.value = []
  } finally {
    dashboardLoading.value = false
  }
}

// Con total 0 no hay barra que pintar: evita NaN/Infinity al calcular el ancho.
function pipelineProgress(item) {
  const total = Number(item?.total || 0)
  const value = Number(item?.value || 0)
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(value)) return 0
  return Math.min(100, Math.max(0, (value / total) * 100))
}

async function login() {
  error.value = ''
  loading.value = true
  try {
    const response = await fetch('/api/app/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form.value, turnstileToken: turnstileToken.value }) })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'No se pudo iniciar sesión.')
    token.value = data.token
    user.value = data.user
    localStorage.setItem('operationsToken', data.token)
    localStorage.setItem('operationsUser', JSON.stringify(data.user))
    await loadDashboard()
  } catch (loginError) { error.value = loginError.message } finally { loading.value = false }
}

function removeTurnstile() {
  if (turnstileWidgetId !== null && typeof window.turnstile?.remove === 'function') window.turnstile.remove(turnstileWidgetId)
  turnstileWidgetId = null
  turnstileToken.value = ''
}

async function initializeTurnstile() {
  turnstileLoading.value = true
  turnstileError.value = ''
  turnstileEnabled.value = false
  removeTurnstile()
  try {
    const config = await loadTurnstileConfig()
    if (!config.enabled) return
    turnstileEnabled.value = true
    await loadTurnstileScript()
    if (!turnstileContainer.value) throw new Error('container')
    turnstileWidgetId = window.turnstile.render(turnstileContainer.value, {
      sitekey: config.siteKey,
      action: 'operations_login',
      theme: 'light',
      callback: (tokenValue) => { turnstileToken.value = tokenValue; turnstileError.value = '' },
      'expired-callback': () => { turnstileToken.value = '' },
      'error-callback': () => { turnstileToken.value = ''; turnstileError.value = tx('No se pudo cargar la verificación. Intenta de nuevo.'); return true },
    })
  } catch {
    turnstileEnabled.value = true
    turnstileError.value = tx('No se pudo cargar la verificación. Intenta de nuevo.')
  } finally {
    turnstileLoading.value = false
  }
}
async function logout() {
  await fetch('/api/app/logout', { method: 'POST', headers: { Authorization: `Bearer ${token.value}` } }).catch(() => {})
  clearSession()
  window.location.assign('/app/login')
}

async function restoreSession() {
  if (!token.value) {
    sessionChecking.value = false
    return
  }

  try {
    const response = await fetch('/api/app/session', { headers: { Authorization: `Bearer ${token.value}` } })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      redirectToLogin()
      return
    }
    user.value = data.user
    localStorage.setItem('operationsUser', JSON.stringify(data.user))
    await loadDashboard()
  } catch {
    redirectToLogin()
  } finally {
    sessionChecking.value = false
  }
}

watch(locale, (value) => { document.documentElement.lang = localeTag(value) }, { immediate: true })
onMounted(() => { restoreSession(); if (!token.value) initializeTurnstile() })
</script>

<template>
  <main v-if="sessionChecking" class="operations-loading" aria-live="polite">{{ tx('Verificando sesión…') }}</main>
  <main v-else-if="!isAuthenticated" class="operations-login">
    <section class="login-showcase"><div class="showcase-top"><img class="brand-logo" :src="logoUrl" alt="Cortés Rodríguez Asesores" /><span>{{ tx('Plataforma operativa') }}</span><LanguageToggle :model-value="locale" @update:model-value="setLocale" /></div><div class="showcase-copy"><p class="eyebrow eyebrow-light">{{ tx('Centro de operaciones') }}</p><h1>{{ tx('Todo el control de tus operaciones, en un solo lugar.') }}</h1><p>{{ tx('Gestiona clientes, solicitudes y documentos con la claridad que tu equipo necesita para avanzar.') }}</p></div><div class="showcase-footer"><span class="status-dot"></span> {{ tx('Sistema operativo · Entorno dev') }}</div></section>
    <section class="operations-login-panel"><div class="login-form-wrap"><img class="brand-logo brand-logo-login" :src="logoUrl" alt="Cortés Rodríguez Asesores" /><p class="eyebrow">{{ tx('Acceso seguro') }}</p><h2>{{ tx('Bienvenido de nuevo') }}</h2><p class="login-description">{{ tx('Ingresa con tus credenciales para acceder al espacio de trabajo.') }}</p><LanguageToggle :model-value="locale" @update:model-value="setLocale" /><form @submit.prevent="login"><label>{{ tx('Correo electrónico') }}<input v-model="form.email" type="email" autocomplete="username" placeholder="name@company.com" required /></label><label>{{ tx('Contraseña') }}<input v-model="form.password" type="password" autocomplete="current-password" placeholder="••••••••" required /></label><div v-if="turnstileEnabled" class="login-turnstile"><div ref="turnstileContainer"></div><small v-if="turnstileError" class="operations-error" role="alert">{{ turnstileError }}</small></div><p v-if="error" class="operations-error" role="alert">{{ error }}</p><button class="primary-button" type="submit" :disabled="loading || turnstileLoading">{{ loading ? tx('Ingresando…') : tx('Ingresar al panel') }} <span>→</span></button></form><p class="login-help">{{ tx('Si tienes problemas para ingresar, contacta al administrador del sistema.') }}</p></div></section>
  </main>

  <OperationsShell v-else :detail-open="detailOpen" :show-search="false" :menu-items="shellMenuItems" :active-page="activeMenu" :current-page="tx(currentMenu?.label || '')" :locale="locale" :user-name="user.name || ''" :user-role="tx(user.roles?.[0] || 'Usuario')" :menu-label="tx('Menú principal')" :secondary-menu-label="tx('Administración')" :logout-label="tx('Cerrar sesión')" :search-placeholder="tx('Buscar en la plataforma...')" @close-detail="closeRequestDetail(); closeClientDetail()" @select="selectMenu" @logout="logout" @update:locale="setLocale">
    <template #topbar-actions><NotificationBell :token="token" :locale="locale" @open="openNotification" @request-updated="refreshRequestViews" /><div class="avatar">{{ user.name?.slice(0, 2).toUpperCase() }}</div></template>
      <div v-if="activeMenu === 'Inicio'" class="dashboard-view"><div class="dashboard-heading"><div><p class="eyebrow">{{ todayLabel }}</p><h1>{{ locale === 'en' ? 'Good morning,' : 'Buenos días,' }} {{ user.name?.split(' ')[0] }} <span>✦</span></h1><p>{{ tx(isAgent ? 'Este es el resumen de tus solicitudes.' : isExpert ? 'Este es el resumen de tus solicitudes asignadas.' : 'Este es el resumen de lo que está sucediendo hoy.') }}</p></div><button type="button" class="secondary-button">⌕&nbsp; {{ tx('Ver actividad') }}</button></div>
        <div v-if="dashboardLoading" class="module-state panel dashboard-state" aria-live="polite">{{ tx('Cargando dashboard…') }}</div>
        <div v-else-if="dashboardError" class="module-state module-state-error panel dashboard-state" role="alert"><p>{{ dashboardError }}</p><button type="button" class="secondary-button compact" @click="loadDashboard">{{ tx('Reintentar') }}</button></div>
        <template v-else>
        <section class="metric-grid" :aria-label="tx('Indicadores principales')"><article v-for="metric in metrics" :key="metric.label" class="metric-card"><div class="metric-top"><span :class="['metric-icon', `tone-${metric.tone}`]">{{ metric.icon }}</span><span :class="['metric-trend', `trend-${metric.tone}`]">{{ tx(metric.trend) }}</span></div><strong>{{ metric.value }}</strong><h3>{{ tx(metric.label) }}</h3><p>{{ tx(metric.detail) }}</p></article></section>
        <section class="dashboard-grid"><article class="panel pipeline-panel"><div class="panel-heading"><div><h2>{{ tx('Estado de solicitudes') }}</h2><p>{{ tx(isExpert ? 'Distribución de tus asignaciones.' : 'Distribución de tus operaciones activas') }}</p></div><button type="button" class="more-button">{{ tx('Últimos 30 días') }}⌄</button></div><div class="pipeline-list"><div v-for="item in pipeline" :key="item.label" class="pipeline-row"><div class="pipeline-label"><span>{{ tx(item.label) }}</span><strong>{{ item.value }}</strong></div><div class="progress-track"><span :class="[`progress-${item.color}`, { 'progress-empty': pipelineProgress(item) === 0 }]" :style="{ width: `${pipelineProgress(item)}%` }"></span></div></div><p v-if="!pipeline.length" class="empty-row">{{ tx('Sin datos disponibles.') }}</p></div><div class="panel-footer"><span><i class="legend-dot dot-blue"></i> {{ tx('Activas') }} <strong>{{ metrics.find((item) => item.label === 'Solicitudes activas')?.value || '00' }}</strong></span><span><i class="legend-dot dot-gray"></i> {{ tx('Cerradas') }} <strong>{{ metrics.find((item) => item.label === 'Cerradas este mes')?.value || '00' }}</strong></span><a href="#">{{ tx('Ver todas') }} →</a></div></article><article class="panel activity-panel"><div class="panel-heading"><div><h2>{{ tx('Actividad reciente') }}</h2><p>{{ tx('Últimos movimientos') }} {{ tx(isExpert ? 'de tus asignaciones' : 'del equipo') }}</p></div><button type="button" class="more-button">•••</button></div><div class="activity-list"><div v-for="item in activity" :key="item.title + item.time" class="activity-item"><div :class="['avatar avatar-activity', `avatar-${item.color}`]">{{ item.initials }}</div><div class="activity-copy"><strong>{{ tx(item.title) }}</strong><span>{{ tx(item.description) }}</span></div><time>{{ item.time }}</time></div><p v-if="!activity.length" class="empty-row">{{ tx('No hay actividad reciente.') }}</p></div><div class="panel-footer centered"><a href="#">{{ tx('Ver toda la actividad') }} →</a></div></article></section>
        <section class="panel requests-panel"><div class="panel-heading"><div><h2>{{ tx(isExpert ? 'Solicitudes asignadas' : 'Solicitudes prioritarias') }}</h2><p>{{ tx(isExpert ? 'Casos asignados para revisión y respuesta.' : 'Casos que requieren seguimiento de tu equipo') }}</p></div></div><div class="table-wrap"><table><thead><tr><th>{{ tx('Solicitud') }}</th><th v-if="!isExpert">{{ tx('Cliente') }}</th><th>{{ tx(isExpert ? 'Consulta' : 'Tipo de operación') }}</th><th>{{ tx('Estado') }}</th><th>{{ tx('Actualización') }}</th><th></th></tr></thead><tbody><tr v-for="request in priorityRequests" :key="request.id"><td><strong class="request-id">{{ request.id }}</strong></td><td v-if="!isExpert">{{ request.client }}</td><td>{{ tx(request.type) }}</td><td><span :class="['status-pill', request.statusClass]"><i></i>{{ tx(request.status) }}</span></td><td>{{ request.date }}</td><td><button class="row-action" type="button">•••</button></td></tr><tr v-if="!priorityRequests.length"><td :colspan="isExpert ? 5 : 6" class="empty-row">{{ tx('No hay solicitudes prioritarias.') }}</td></tr></tbody></table></div></section>
        </template>
      </div>
      <section v-else-if="activeMenu === 'Clientes'" class="module-view">
        <div class="module-heading"><div><p class="eyebrow">{{ tx('Directorio operativo') }}</p><h1>{{ tx('Clientes') }}</h1><p>{{ tx('Personas y empresas que han registrado solicitudes.') }}</p></div><button type="button" class="secondary-button compact" @click="selectMenu({ label: 'Clientes' })">↻ {{ tx('Actualizar') }}</button></div>

        <div v-if="moduleLoading" class="module-state panel">{{ tx('Cargando clientes…') }}</div><div v-else-if="moduleError" class="module-state module-state-error panel">{{ tx(moduleError) }}</div><ListView v-else :compact="detailOpen" :locale="locale" :page="clientPagination.page" :total-pages="clientPagination.totalPages" :empty="!clients.length" :empty-text="tx('No encontramos clientes con ese criterio.')" @previous="changePage('Clientes', clientPagination.page - 1)" @next="changePage('Clientes', clientPagination.page + 1)"><template #toolbar><div class="workspace-search-row"><form class="module-search" @submit.prevent="searchModule('Clientes')"><span>⌕</span><input v-model="clientSearch" :aria-label="tx('Buscar por nombre...')" type="search" :placeholder="tx('Buscar por nombre...')" /><button type="submit">{{ tx('Buscar') }}</button></form><span class="workspace-result-count">{{ clientPagination.totalItems }} {{ locale === 'en' ? 'clients' : 'clientes' }}</span></div></template><template #columns><th>{{ tx('Cliente') }}</th><th>{{ tx('Solicitudes') }}</th><th class="list-view-secondary">{{ tx('Registro') }}</th><th class="list-view-secondary">{{ tx('Identificador') }}</th></template><template #rows><tr v-for="client in clients" :key="client.id" :class="{ 'is-selected': clientDetailId === client.id }"><td><div class="table-person"><span class="avatar avatar-table">{{ client.fullName.slice(0, 2).toUpperCase() }}</span><button type="button" class="client-link" @click="openClientDetail(client)">{{ client.fullName }}</button></div></td><td><span class="count-badge">{{ client.requestCount }}</span></td><td class="list-view-secondary">{{ formatDate(client.createdAt) }}</td><td class="muted-cell list-view-secondary">{{ client.id.slice(0, 8) }}…</td></tr></template></ListView>
      </section>
      <ExpertRequestsPanel v-else-if="activeMenu === 'Solicitudes' && isExpert" :token="token" :locale="locale" :open-request-id="notificationRequestId" :refresh-key="expertRequestRefreshKey" @request-opened="notificationRequestId = ''" />
      <section v-else-if="activeMenu === 'Solicitudes'" class="module-view">
        <div class="module-heading"><div><p class="eyebrow">{{ tx('Seguimiento operativo') }}</p><h1>{{ tx('Solicitudes') }}</h1><p>{{ tx('Consulta el estado y los datos de cada requerimiento recibido.') }}</p></div><div class="module-heading-actions"><button type="button" class="secondary-button compact" @click="selectMenu({ label: 'Solicitudes' })">↻ {{ tx('Actualizar') }}</button><button v-if="isAdmin || isAgent" type="button" class="primary-button compact" @click="openAgentForm()">+ {{ tx('Crear solicitud') }}</button></div></div>

        <div v-if="agentFormOpen" class="agent-request-card panel"><div class="panel-heading"><div><p class="eyebrow">{{ tx('Solicitud interna') }}</p><h2>{{ tx('Nueva solicitud sin cobro') }}</h2><p>{{ tx('Registra una solicitud de tu cliente y quedará asociada a tu usuario.') }}</p></div><button type="button" class="request-detail-close" @click="agentFormOpen = false">×</button></div><form class="agent-request-form" @submit.prevent="createAgentRequest"><label>{{ tx('Nombre completo') }}<input v-model="agentForm.fullName" required :placeholder="tx('Nombre del cliente')" /></label><label>{{ tx('Constitución legal') }}<select v-model="agentForm.legalEntityType" required><option value="" disabled>Selecciona una opción</option><option value="natural">Persona natural</option><option value="juridica">Persona jurídica</option></select></label><label>{{ tx('Correo electrónico') }}<input v-model="agentForm.email" type="email" placeholder="name@company.com" /></label><label>{{ tx('Teléfono') }}<input v-model="agentForm.phone" placeholder="+57 300 000 0000" /></label><label>{{ tx('WhatsApp') }}<input v-model="agentForm.whatsapp" placeholder="+57 300 000 0000" /></label><label>{{ tx('Tipo de servicio') }}<select v-model="agentForm.serviceType" required><option value="" disabled>Selecciona una opción</option><option value="exportacion">Exportación</option><option value="importacion">Importación</option><option value="agente_carga">Agente de carga</option></select></label><label>{{ tx('Tipo de producto') }}<select v-model="agentForm.productType" required><option value="" disabled>Selecciona una opción</option><option value="vehiculos">Vehículos</option><option value="mercancias">Mercancías</option></select></label><p v-if="agentFormError" class="request-error">{{ agentFormError }}</p><div class="form-actions"><button type="button" class="secondary-button compact" @click="agentFormOpen = false">Cancelar</button><button type="submit" class="primary-button" :disabled="agentFormLoading">{{ agentFormLoading ? 'Creando…' : 'Crear solicitud' }} <span>→</span></button></div></form></div><div v-if="moduleLoading" class="module-state panel">Cargando solicitudes…</div><div v-else-if="moduleError" class="module-state module-state-error panel">{{ tx(moduleError) }}</div><ListView v-else :compact="detailOpen" :locale="locale" :page="requestPagination.page" :total-pages="requestPagination.totalPages" :empty="!requests.length" :empty-text="tx('No encontramos solicitudes con ese criterio.')" @previous="changePage('Solicitudes', requestPagination.page - 1)" @next="changePage('Solicitudes', requestPagination.page + 1)"><template #toolbar><div v-if="isAdmin" class="security-tabs request-tabs" role="tablist" aria-label="Vista de solicitudes"><button type="button" role="tab" :aria-selected="requestTab === 'all'" :class="{ active: requestTab === 'all' }" @click="setRequestTab('all')">{{ tx('Todas') }}</button><button type="button" role="tab" :aria-selected="requestTab === 'assigned'" :class="{ active: requestTab === 'assigned' }" @click="setRequestTab('assigned')">{{ tx('Asignadas') }}</button></div>
        <div class="workspace-search-row"><form class="module-search" @submit.prevent="searchModule('Solicitudes')"><span>⌕</span><input v-model="requestSearch" :aria-label="tx('Buscar por referencia, cliente, servicio o estado...')" type="search" :placeholder="tx('Buscar por referencia, cliente, servicio o estado...')" /><button type="submit">{{ tx('Buscar') }}</button></form><span class="workspace-result-count">{{ requestPagination.totalItems }} {{ locale === 'en' ? 'requests' : 'solicitudes' }}</span></div><div class="advanced-filter-toolbar"><button type="button" class="secondary-button compact" :aria-expanded="requestFiltersOpen" aria-controls="request-advanced-filters" @click="requestFiltersOpen = !requestFiltersOpen">⚙ {{ tx('Filtros avanzados') }}</button><span v-if="requestFilters.status || requestFilters.serviceType || requestFilters.source || requestFilters.agentId || requestFilters.unassignedExpertOnly || requestFilters.dateFrom || requestFilters.dateTo" class="filter-active-note">{{ tx('Filtros activos') }}</span></div><div v-if="requestFiltersOpen" id="request-advanced-filters" class="advanced-filters panel"><label>Estado<select v-model="requestFilters.status"><option value="">Todos</option><option value="pending">Pendiente</option><option value="in_review">En revisión</option><option value="in_progress">En gestión</option><option value="closed">Cerrada</option><option value="cancelled">Cancelada</option></select></label><label>Tipo de servicio<select v-model="requestFilters.serviceType"><option value="">Todos</option><option value="exportacion">Exportación</option><option value="importacion">Importación</option><option value="agente_carga">Agente de carga</option></select></label><label>Fuente<select v-model="requestFilters.source"><option value="">Todas</option><option value="direct_web">Página web</option><option value="agent_link">Agente</option><option v-if="isAdmin" value="admin_entry">{{ tx('Ingreso administrativo') }}</option></select></label><label v-if="user.permissions?.includes('users.manage')">Agente<select v-model="requestFilters.agentId"><option value="">Todos</option><option v-for="agent in requestAgents" :key="agent.id" :value="agent.id">{{ agent.name }}</option></select></label><label v-if="isAdmin">{{ tx('Experto') }}<select v-model="requestFilters.unassignedExpertOnly"><option value="">Todos</option><option value="true">{{ tx('Sin experto asignado') }}</option></select></label><label>Desde<input v-model="requestFilters.dateFrom" type="date" /></label><label>Hasta<input v-model="requestFilters.dateTo" type="date" /></label><div class="advanced-filter-actions"><button type="button" class="secondary-button compact" @click="clearRequestFilters">Limpiar</button><button type="button" class="primary-button compact" @click="searchModule('Solicitudes')">Aplicar filtros</button></div></div></template>
          <template #columns>
            <th>{{ tx('Solicitud') }} / {{ tx('Cliente') }}</th><th class="list-view-secondary">{{ tx('Servicio') }}</th><th>{{ tx('Estado') }}</th><th class="list-view-secondary">{{ tx('Pago') }}</th><th class="list-view-secondary">{{ tx('Comunicación') }}</th><th class="list-view-secondary">{{ tx('Fuente') }} / {{ tx('Agente') }}</th><th class="list-view-secondary">{{ tx('Fecha') }}</th><th><span class="sr-only">{{ tx('Ver solicitud') }}</span></th>
          </template>
          <template #rows>
            <tr v-for="request in requests" :key="request.id" :class="{ 'is-selected': requestDetailId === request.id }">
              <td class="request-identity"><button :id="`request-reference-${request.id}`" class="request-link" type="button" @click="openRequestDetail(request)">{{ request.reference }}</button><button v-if="canReadClients && request.clientId" class="client-link" type="button" @click="openClientDetail({ id: request.clientId })">{{ request.clientName }}</button><span v-else class="request-client-name">{{ request.clientName }}</span></td>
              <td class="list-view-secondary"><span>{{ labelValue(request.serviceType) }}</span><small class="request-cell-secondary">{{ labelValue(request.productType) }}</small><small v-if="requestTab === 'assigned'" class="request-cell-secondary">{{ request.expertName || tx('Sin nombre') }}</small></td>
              <td><span :class="['status-pill', statusClass(request.status)]"><i></i>{{ labelValue(request.status) }}</span></td>
              <td class="list-view-secondary"><span :class="['status-pill', request.payment ? statusClass(request.payment.status) : 'status-blue']"><i></i>{{ request.payment ? paymentLabel(request.payment.status) : request.paymentRequired ? tx('Sin iniciar') : tx('No requerido') }}</span></td>
              <td class="list-view-secondary"><span :class="['status-pill', notificationClass(request.notificationStatus)]" :title="request.notificationStatus === 'opened' ? tx('El correo pudo cargarse automáticamente. Esto no confirma que alguien lo haya leído.') : ''"><i></i>{{ notificationLabel(request.notificationStatus) }}</span></td>
              <td class="list-view-secondary">{{ sourceLabel(request.source) }}<small class="request-cell-secondary">{{ agentLabel(request) }}</small></td>
              <td class="list-view-secondary request-date">{{ formatDate(request.createdAt) }}</td>
              <td><button type="button" class="request-row-open" :aria-label="locale === 'en' ? 'Open detail' : 'Abrir detalle'" :aria-describedby="`request-reference-${request.id}`" :aria-expanded="requestDetailId === request.id" @click="openRequestDetail(request)">›</button></td>
            </tr>
          </template></ListView>
      </section>
      <SecurityPanel v-else-if="activeMenu === 'Usuarios y roles'" :token="token" :locale="locale" />
      <section v-else-if="false && activeMenu === 'Usuarios y roles'" class="module-view security-view">
        <div class="module-heading"><div><p class="eyebrow">Control de acceso</p><h1>Usuarios y roles</h1><p>Administra quién puede entrar y qué módulos puede consultar.</p></div><button type="button" class="secondary-button compact" @click="loadSecurity">↻ Actualizar</button></div>
        <p v-if="securityNotice" class="security-notice">{{ securityNotice }}</p><p v-if="securityError" class="request-error">{{ securityError }}</p><div v-if="securityLoading" class="module-state panel">Cargando configuración de seguridad…</div><template v-else><div class="security-tabs"><button type="button" :class="{ active: securityTab === 'users' }" @click="securityTab = 'users'">Usuarios <span>{{ securityUsers.length }}</span></button><button type="button" :class="{ active: securityTab === 'roles' }" @click="securityTab = 'roles'">Roles <span>{{ securityRoles.length }}</span></button></div>
          <div v-if="securityTab === 'users'" class="security-grid"><form class="panel security-form" @submit.prevent="createSecurityUser"><div class="panel-heading"><div><h2>Crear usuario</h2><p>Asigna acceso al espacio operativo.</p></div><span class="metric-icon tone-blue">US</span></div><label>Nombre completo<input v-model="securityUserForm.fullName" type="text" placeholder="Nombre del usuario" required /></label><label>Correo electrónico<input v-model="securityUserForm.email" type="email" placeholder="usuario@empresa.com" required /></label><label>Contraseña temporal<input v-model="securityUserForm.password" type="password" minlength="10" placeholder="Mínimo 10 caracteres" required /></label><label>Rol inicial<select v-model="securityUserForm.roleName" required><option v-for="role in securityRoles" :key="role.name" :value="role.name">{{ role.label }}</option></select></label><button type="submit" class="primary-button">Crear usuario <span>→</span></button></form><article class="panel security-list"><div class="panel-heading"><div><h2>Usuarios registrados</h2><p>Accesos vigentes en la plataforma.</p></div></div><div v-if="!securityUsers.length" class="empty-row">No hay usuarios registrados.</div><div v-for="item in securityUsers" :key="item.id" class="security-list-item"><div class="avatar avatar-table">{{ item.fullName.slice(0, 2).toUpperCase() }}</div><div><strong>{{ item.fullName }}</strong><span>{{ item.email }}</span></div><div class="security-item-meta"><span :class="['security-status', { inactive: !item.active }]">{{ item.active ? 'Activo' : 'Inactivo' }}</span><small>{{ item.roles.join(' · ') || 'Sin rol' }}</small></div></div></article></div>
          <div v-else class="security-grid"><form class="panel security-form" @submit.prevent="createSecurityRole"><div class="panel-heading"><div><h2>Crear rol</h2><p>Define un perfil con permisos específicos.</p></div><span class="metric-icon tone-violet">RO</span></div><label>Identificador<input v-model="securityRoleForm.name" type="text" placeholder="ej. coordinator" pattern="[a-z][a-z0-9_-]{2,40}" required /></label><label>Nombre visible<input v-model="securityRoleForm.label" type="text" placeholder="Coordinador" required /></label><fieldset class="permission-picker"><legend>Permisos</legend><label v-for="permission in securityPermissions" :key="permission.code" class="permission-option"><input v-model="securityRoleForm.permissions" type="checkbox" :value="permission.code" /><span><strong>{{ permission.label }}</strong><small>{{ permission.module }}</small></span></label></fieldset><button type="submit" class="primary-button">Crear rol <span>→</span></button></form><article class="panel security-list"><div class="panel-heading"><div><h2>Roles disponibles</h2><p>Perfiles que pueden asignarse a los usuarios.</p></div></div><div v-for="role in securityRoles" :key="role.id" class="security-list-item role-item"><div class="metric-icon tone-violet">RO</div><div><strong>{{ role.label }}</strong><span>{{ role.name }}</span></div><div class="security-item-meta"><small>{{ role.permissions.length }} permisos</small></div></div></article></div>
        </template>
      </section>
      <OperationsCatalogPanel v-else-if="activeMenu === 'Servicios y consultas' || activeMenu === 'Enlaces de agentes'" :token="token" :locale="locale" :user="user" :section="activeMenu === 'Servicios y consultas' ? 'catalog' : 'links'" />
      <FeedbackPanel v-else-if="activeMenu === 'Feedback de clientes'" :token="token" :locale="locale" />
      <SimilarQuestionPanel v-else-if="activeMenu === 'Preguntas similares'" :token="token" :locale="locale" />
      <PaymentsPanel v-else-if="activeMenu === 'Pagos'" :token="token" :locale="locale" :is-admin="isAdmin" :can-open-requests="user.permissions?.includes('requests.read')" @open-request="openRequestDetail" />
      <ReportsPanel v-else-if="activeMenu === 'Reportes' && isAdmin" :token="token" :locale="locale" />
      <NotificationOpsPanel v-else-if="activeMenu === 'Excepciones de notificaciones' && isAdmin" :token="token" :locale="locale" />
      <NotificationConfigPanel v-else-if="activeMenu === 'Configuración'" :token="token" :locale="locale" />
      <section v-else-if="activeMenu === 'Configuración'" class="module-view security-view">
        <div class="module-heading"><div><p class="eyebrow">Preferencias operativas</p><h1>Configuración</h1><p>Define quién recibe las comunicaciones de cada evento.</p></div><button type="button" class="secondary-button compact" @click="loadNotifications">↻ Actualizar</button></div>
        <p v-if="notificationNotice" class="security-notice">{{ notificationNotice }}</p><p v-if="notificationError" class="request-error">{{ notificationError }}</p><div v-if="notificationLoading" class="module-state panel">Cargando configuración…</div><template v-else><form class="panel security-form service-config-form" @submit.prevent="saveServiceConfig"><div class="panel-heading"><div><h2>Valor del servicio</h2><p>Este valor se mostrará al cliente antes de enviar la solicitud.</p></div><span class="metric-icon tone-blue">$</span></div><label>Servicio<input :value="serviceConfig.name" type="text" readonly /></label><div class="service-price-fields"><label>Valor a pagar<input v-model.number="serviceConfig.amount" type="number" min="0" step="1" required /></label><label>Moneda<select v-model="serviceConfig.currency"><option value="COP">COP</option><option value="USD">USD</option></select></label></div><button type="submit" class="primary-button">Guardar valor <span>→</span></button></form><div class="notification-info"><span class="metric-icon tone-blue">✉</span><p>El evento <strong>Pago aprobado</strong> utilizará estas reglas cuando conectemos el webhook de Mercado Pago. El remitente y la API de correo seguirán configurándose por entorno.</p></div><div class="security-grid"><form class="panel security-form" @submit.prevent="createNotificationRecipient"><div class="panel-heading"><div><h2>Agregar destinatario</h2><p>Correo que podrá recibir notificaciones.</p></div><span class="metric-icon tone-blue">@</span></div><label>Nombre<input v-model="recipientForm.name" type="text" placeholder="Equipo de operaciones" required /></label><label>Correo electrónico<input v-model="recipientForm.email" type="email" placeholder="operaciones@empresa.com" required /></label><label>Tipo de copia<select v-model="recipientForm.recipientType"><option value="to">Para</option><option value="cc">Copia (CC)</option><option value="bcc">Copia oculta (CCO)</option></select></label><button type="submit" class="primary-button">Guardar destinatario <span>→</span></button></form><article class="panel security-list"><div class="panel-heading"><div><h2>Destinatarios configurados</h2><p>{{ notificationRecipients.length }} correos disponibles.</p></div></div><div v-if="!notificationRecipients.length" class="empty-row">Aún no hay destinatarios.</div><div v-for="recipient in notificationRecipients" :key="recipient.id" class="security-list-item"><div class="avatar avatar-table">@</div><div><strong>{{ recipient.name }}</strong><span>{{ recipient.email }}</span></div><div class="security-item-meta"><span class="security-status">{{ recipient.recipientType.toUpperCase() }}</span><small>{{ recipient.active ? 'Activo' : 'Inactivo' }}</small></div></div></article></div><form class="panel security-form rule-form" @submit.prevent="createNotificationRule"><div class="panel-heading"><div><h2>Nueva regla de notificación</h2><p>Relaciona un evento con un tipo de servicio y sus destinatarios.</p></div><span class="metric-icon tone-violet">↗</span></div><div class="rule-form-fields"><label>Nombre de la regla<input v-model="ruleForm.name" type="text" placeholder="Pago aprobado - Importaciones" required /></label><label>Evento<select v-model="ruleForm.eventCode"><option value="payment_approved">Pago aprobado</option><option value="payment_rejected">Pago rechazado</option><option value="request_created">Solicitud creada</option><option value="status_changed">Cambio de estado</option></select></label><label>Tipo de servicio<select v-model="ruleForm.serviceType"><option value="all">Todos</option><option value="importacion">Importación</option><option value="exportacion">Exportación</option><option value="agente_carga">Agente de carga</option></select></label></div><fieldset class="permission-picker recipient-picker"><legend>Destinatarios de la regla</legend><label v-for="recipient in notificationRecipients" :key="recipient.id" class="permission-option"><input v-model="ruleForm.recipientIds" type="checkbox" :value="recipient.id" /><span><strong>{{ recipient.name }}</strong><small>{{ recipient.email }}</small></span></label><small v-if="!notificationRecipients.length" class="empty-inline">Agrega destinatarios antes de crear una regla.</small></fieldset><button type="submit" class="primary-button">Guardar regla <span>→</span></button></form><article class="panel security-list notification-rules"><div class="panel-heading"><div><h2>Reglas activas</h2><p>Configuración que consultará el flujo de pagos.</p></div></div><div v-if="!notificationRules.length" class="empty-row">Aún no hay reglas configuradas.</div><div v-for="rule in notificationRules" :key="rule.id" class="security-list-item"><div class="metric-icon tone-violet">↗</div><div><strong>{{ rule.name }}</strong><span>{{ rule.eventCode }} · {{ rule.serviceType }}</span></div><div class="security-item-meta"><span class="security-status">{{ rule.active ? 'Activa' : 'Inactiva' }}</span><small>{{ rule.recipients.length }} destinatario(s)</small></div></div></article></template>
      </section>
      <div v-else class="empty-module panel"><span class="metric-icon tone-blue">{{ currentMenu?.icon }}</span><p class="eyebrow">Módulo operativo</p><h1>{{ currentMenu?.label }}</h1><p>Este módulo está habilitado para tu rol y será desarrollado en la siguiente fase.</p><button type="button" class="primary-button" @click="selectMenu({ label: 'Inicio' })">Volver al inicio <span>→</span></button></div>
    <template #detail>
    <aside v-if="requestDetailId" class="workspace-detail">
      <section class="request-detail-panel" :aria-label="tx('Detalle de la solicitud')" @keydown.esc="closeRequestDetail">
        <button type="button" class="workspace-back-link" @click="closeRequestDetail">← {{ locale === 'en' ? 'Back to list' : 'Volver al listado' }}</button>
        <button class="request-detail-close" type="button" :aria-label="locale === 'en' ? 'Close detail' : 'Cerrar detalle'" @click="closeRequestDetail">×</button>
        <div v-if="requestDetailLoading && !requestDetail" class="module-state">Cargando detalle…</div>
        <div v-else-if="requestDetailError && !requestDetail" class="module-state module-state-error" role="alert"><p>{{ requestDetailError }}</p><button type="button" class="secondary-button compact" @click="openRequestDetail({ id: requestDetailId })">{{ tx('Reintentar') }}</button></div>
        <template v-else-if="requestDetail">
          <p class="eyebrow">{{ tx('Detalle de la solicitud') }}</p>
          <h2>{{ requestDetail.request.reference }}</h2>
          <p class="request-detail-client-context">{{ requestDetail.request.clientName }} · {{ requestDetail.request.serviceName }}</p>
          <div class="detail-status-summary">
            <div><small>{{ tx('Solicitud') }}</small><span :class="['status-pill', statusClass(requestDetail.request.status)]"><i></i>{{ labelValue(requestDetail.request.status) }}</span></div>
            <div><small>{{ tx('Pago') }}</small><span :class="['status-pill', requestDetail.request.payment ? statusClass(requestDetail.request.payment.status) : 'status-blue']"><i></i>{{ requestDetail.request.payment ? paymentLabel(requestDetail.request.payment.status) : requestDetail.request.paymentRequired ? tx('Sin iniciar') : tx('No requerido') }}</span></div>
            <div><small>{{ tx('Comunicación') }}</small><span :class="['status-pill', notificationClass(requestDetail.request.notificationStatus)]"><i></i>{{ notificationLabel(requestDetail.request.notificationStatus) }}</span></div>
          </div>
          <div v-if="isAdmin && requestDetail.request.status === 'cotizacion'" class="request-detail-actions">
            <button type="button" class="primary-button compact" @click="requestDetailTab = 'responses'">Responder</button>
          </div>
          <p v-if="requestDetailError" class="request-error" role="alert">{{ requestDetailError }}</p>
          <nav class="request-detail-tabs" aria-label="Secciones del detalle">
            <button type="button" :aria-pressed="requestDetailTab === 'overview'" @click="requestDetailTab = 'overview'">{{ tx('Resumen') }}</button>
            <button type="button" :aria-pressed="requestDetailTab === 'payment'" @click="requestDetailTab = 'payment'">{{ tx('Pago') }}</button>
            <button type="button" :aria-pressed="requestDetailTab === 'expert'" @click="requestDetailTab = 'expert'">{{ tx('Experto') }}</button>
            <button type="button" :aria-pressed="requestDetailTab === 'responses'" @click="requestDetailTab = 'responses'">{{ tx('Respuestas') }}</button>
            <button type="button" :aria-pressed="requestDetailTab === 'activity'" @click="requestDetailTab = 'activity'">{{ tx('Actividad') }}</button>
            <button type="button" :aria-pressed="requestDetailTab === 'history'" @click="requestDetailTab = 'history'">{{ tx('Historial del cliente') }}</button>
            <button v-if="canReadAttachments" type="button" :aria-pressed="requestDetailTab === 'attachments'" @click="requestDetailTab = 'attachments'">{{ tx('Documentos') }} <span class="attachment-count">{{ visibleAttachments.length }}</span></button>
          </nav>
          <p v-if="requestDetailNotice" class="security-notice" role="status">{{ requestDetailNotice }}</p>
          <div v-if="requestDetailTab === 'overview' && requestNextStep" class="detail-next-step"><div><small>{{ locale === 'en' ? 'NEXT STEP' : 'SIGUIENTE PASO' }}</small><strong>{{ requestNextStep.label }}</strong><span v-if="requestDetail.assignment?.expertName">{{ tx('Experto') }}: {{ requestDetail.assignment.expertName }}</span></div><button type="button" class="request-link" @click="requestDetailTab = requestNextStep.tab">{{ locale === 'en' ? 'View' : 'Ver' }} →</button></div>
          <section v-if="['overview', 'responses'].includes(requestDetailTab)" class="detail-section"><h3>{{ tx('Pregunta del cliente') }}</h3><p class="request-question-text">{{ requestDetail.request.question || tx('No se registró una pregunta para esta solicitud.') }}</p></section>
          <section v-if="requestDetailTab === 'expert' && isAdmin && similarReview" class="detail-section similar-review-in-detail"><h3>{{ tx('Coincidencia pendiente de validar') }}</h3><p>{{ tx('Se encontró una respuesta anterior parecida. Decide si sirve para este caso o deriva la solicitud a un experto.') }}</p>
            <article v-for="candidate in similarReview.candidates" :key="candidate.responseId" class="similar-review-candidate"><label><input v-model="similarResponseId" type="radio" :value="candidate.responseId" @change="similarAnswer = candidate.responseBody" /><span><strong>{{ candidate.sourceReference }} · {{ Math.round(candidate.score * 100) }}%</strong><small>{{ candidate.sharedTerms.join(', ') }}</small></span></label><p><strong>{{ tx('Pregunta anterior') }}:</strong> {{ candidate.sourceQuestion }}</p><p><strong>{{ tx('Respuesta anterior') }}:</strong> {{ candidate.responseBody }}</p></article>
            <p v-if="!similarReview.candidates.length" class="detail-empty">{{ tx('No hay respuestas disponibles para reutilizar. Asigna un experto para continuar.') }}</p>
            <label v-if="similarResponseId" class="similar-review-answer">{{ tx('Respuesta que recibirá el cliente') }}<textarea v-model="similarAnswer" rows="5" maxlength="15000"></textarea></label>
            <label v-if="similarResponseId" class="similar-review-answer">{{ tx('Nota para el cliente (opcional)') }}<textarea v-model="similarAdminNote" rows="2" maxlength="5000"></textarea></label>
            <div class="detail-response-actions"><button v-if="requestDetail.eligibleExperts?.length" type="button" class="secondary-button compact" :disabled="similarReviewSaving" @click="resolveSimilarRequest('forward')">{{ similarReviewSaving ? tx('Procesando…') : tx('Asignar experto aleatorio') }}</button><button type="button" class="primary-button compact" :disabled="similarReviewSaving || !similarResponseId || !similarAnswer.trim()" @click="resolveSimilarRequest('reuse')">{{ tx('Enviar respuesta al cliente') }}</button></div>
          </section>
          <section v-show="requestDetailTab === 'overview'" class="detail-section"><div class="detail-section-heading"><h3>{{ tx('Datos del cliente') }}</h3><button v-if="canReadClients && requestDetail.request.clientId" type="button" class="request-link" @click="openClientDetail({ id: requestDetail.request.clientId })">{{ locale === 'en' ? 'View client' : 'Ver ficha' }} →</button></div><dl class="detail-grid"><div><dt>Nombre completo</dt><dd>{{ requestDetail.request.clientName }}</dd></div><div><dt>Constitución legal</dt><dd>{{ labelValue(requestDetail.request.legalEntityType) }}</dd></div><div><dt>Correo</dt><dd>{{ requestDetail.request.email || 'No registrado' }}</dd></div><div><dt>Teléfono</dt><dd>{{ requestDetail.request.phone || 'No registrado' }}</dd></div><div><dt>WhatsApp</dt><dd>{{ requestDetail.request.whatsapp || 'No registrado' }}</dd></div><div><dt>Cliente desde</dt><dd>{{ formatDate(requestDetail.request.clientCreatedAt) }}</dd></div></dl></section>
          <section v-show="requestDetailTab === 'overview'" class="detail-section"><h3>Datos de la operación</h3><dl class="detail-grid"><div><dt>Servicio</dt><dd>{{ requestDetail.request.serviceName }}</dd></div><div><dt>Tipo de servicio</dt><dd>{{ labelValue(requestDetail.request.serviceType) }}</dd></div><div><dt>Producto</dt><dd>{{ labelValue(requestDetail.request.productType) }}</dd></div><div><dt>Agente de carga</dt><dd>{{ requestDetail.request.freightAgent || 'No registrado' }}</dd></div><div><dt>Fuente</dt><dd>{{ requestDetail.request.source }}</dd></div><div><dt>Agente responsable</dt><dd>{{ agentLabel(requestDetail.request) }}</dd></div><div><dt>Creada</dt><dd>{{ formatDate(requestDetail.request.createdAt) }}</dd></div></dl></section>
          <section v-show="requestDetailTab === 'payment'" class="detail-section"><h3>Pago</h3><dl class="detail-grid" v-if="requestDetail.request.payment"><div><dt>Estado</dt><dd><span :class="['status-pill', statusClass(requestDetail.request.payment.status)]"><i></i>{{ paymentLabel(requestDetail.request.payment.status) }}</span></dd></div><div><dt>Referencia Mercado Pago</dt><dd>{{ requestDetail.request.payment.paymentId || 'Pendiente' }}</dd></div><div><dt>Preferencia</dt><dd>{{ requestDetail.request.payment.preferenceId || '—' }}</dd></div><div><dt>Valor USD</dt><dd>{{ (requestDetail.request.payment.usdAmountCents / 100).toFixed(2) }} USD</dd></div><div><dt>Valor COP</dt><dd>{{ (requestDetail.request.payment.copAmountCents / 100).toLocaleString('es-CO') }} COP</dd></div><div><dt>TRM</dt><dd>{{ requestDetail.request.payment.trm.toLocaleString('es-CO') }}</dd></div><div><dt>Actualizado</dt><dd>{{ formatDate(requestDetail.request.payment.updatedAt) }}</dd></div></dl><p v-else class="detail-empty">No se ha iniciado un pago para esta solicitud.</p><button v-if="isAdmin && requestDetail.request.paymentRequired" type="button" class="secondary-button compact" :disabled="paymentVerifying" @click="verifyRequestPayment">{{ paymentVerifying ? 'Verificando con Mercado Pago…' : 'Verificar pago' }}</button><p v-if="paymentVerificationResult" :class="['payment-diagnosis', paymentVerificationResult.error ? 'is-error' : '']">{{ paymentVerificationResult.error || paymentVerificationResult.message || paymentDiagnosisLabel(paymentVerificationResult.reasonCode) }}<template v-if="paymentVerificationResult.payment"> Estado: {{ paymentLabel(paymentVerificationResult.payment.status) }} · Recibido: {{ paymentVerificationResult.payment.currency }} {{ (paymentVerificationResult.payment.amountCents / 100).toLocaleString('es-CO') }}<template v-if="paymentVerificationResult.payment.expectedAmountCents != null"> · Esperado: COP {{ (paymentVerificationResult.payment.expectedAmountCents / 100).toLocaleString('es-CO') }}</template></template></p><div v-else-if="requestDetail.paymentDiagnostic" class="payment-diagnosis">Última verificación: {{ paymentDiagnosisLabel(requestDetail.paymentDiagnostic.reasonCode) }} · {{ formatDate(requestDetail.paymentDiagnostic.createdAt) }}<span v-if="requestDetail.paymentDiagnostic.paymentId"> · Pago {{ requestDetail.paymentDiagnostic.paymentId }}</span><span v-if="requestDetail.paymentDiagnostic.amountCents != null"> · {{ requestDetail.paymentDiagnostic.currency }} {{ (requestDetail.paymentDiagnostic.amountCents / 100).toLocaleString('es-CO') }}</span></div><p v-if="requestDetail.paymentNotification" class="payment-delivery-status">Correo del pago: {{ requestDetail.paymentNotification.status === 'sent' ? 'enviado a Resend' : requestDetail.paymentNotification.status === 'pending' ? `pendiente de reintento (${requestDetail.paymentNotification.attempts} intentos)` : requestDetail.paymentNotification.status === 'failed' ? 'requiere revisión administrativa' : 'en proceso' }}</p></section>
          <section v-if="isAdmin" v-show="requestDetailTab === 'expert'" class="detail-section"><h3>Asignación del experto</h3><p class="assignment-current">{{ requestDetail.assignment?.expertName ? `Asignada a ${requestDetail.assignment.expertName}` : 'En cola administrativa: todavía no hay experto asignado.' }}</p><div v-if="requestDetail.eligibleExperts?.length" class="assignment-controls"><label>Experto<select v-model="assignmentExpertId"><option value="" disabled>Selecciona un experto</option><option v-for="expert in requestDetail.eligibleExperts" :key="expert.id" :value="expert.id">{{ expert.name }}</option></select></label><button type="button" class="primary-button compact" :disabled="!assignmentExpertId || assignmentSaving || assignmentExpertId === requestDetail.assignment?.expertId" @click="assignRequestExpert">{{ assignmentSaving ? 'Asignando…' : requestDetail.assignment?.expertId ? 'Reasignar' : 'Asignar experto' }}</button></div><p v-else class="detail-empty">No hay expertos activos asociados a este tipo de consulta. La solicitud queda pendiente hasta que se configure uno.</p><ul v-if="requestDetail.assignment?.history?.length" class="assignment-history"><li v-for="item in requestDetail.assignment.history" :key="item.id"><strong>{{ item.expertName || 'Sin asignar' }}</strong><span>{{ item.status === 'failed' ? 'Sin expertos disponibles' : item.status === 'reassigned' ? 'Reasignada' : 'Asignada' }} · {{ formatDate(item.assignedAt) }}</span></li></ul></section>
          <section v-show="requestDetailTab === 'responses'" class="detail-section"><h3>Respuestas del experto</h3><p v-if="responseReviewNotice" class="security-notice">{{ responseReviewNotice }}</p><div v-if="isAdmin && requestDetail.request.status === 'cotizacion'" class="detail-response-review admin-quote-response"><label>Responder como administración<textarea v-model="adminResponseBody" rows="6" maxlength="20000" placeholder="Redacta una respuesta opcional para el cliente…"></textarea></label><div class="detail-response-actions"><button type="button" class="primary-button compact" :disabled="adminResponseSaving || !adminResponseBody.trim()" @click="submitAdminQuoteResponse">{{ adminResponseSaving ? 'Enviando…' : 'Enviar respuesta a revisión' }}</button></div></div><div v-if="!requestDetail.responses?.length" class="detail-empty">Aún no hay respuestas registradas.</div><div v-for="expertResponse in requestDetail.responses" :key="expertResponse.id" class="request-response-item"><div class="request-response-heading"><div><strong>Versión {{ expertResponse.version }}</strong><span>{{ expertResponse.expertName }} · {{ formatDate(expertResponse.createdAt) }}</span></div><span :class="['status-pill', statusClass(expertResponse.status)]"><i></i>{{ labelValue(expertResponse.status) }}</span></div><p v-if="expertResponse.bodyVisible" class="request-response-body">{{ expertResponse.body }}</p><p v-else class="request-response-pending">La respuesta está pendiente de aprobación administrativa.</p><p v-if="expertResponse.publicNote" class="request-response-note"><strong>Nota enviada al cliente:</strong> {{ expertResponse.publicNote }}</p><p v-if="isAdmin && expertResponse.internalNote" class="request-response-note"><strong>Nota interna:</strong> {{ expertResponse.internalNote }}</p><div v-if="isAdmin && expertResponse.status === 'pending_admin_review'" class="detail-response-review"><label>Nota para el cliente (opcional)<textarea v-model="responsePublicNotes[expertResponse.id]" rows="3" maxlength="5000" placeholder="Se enviará al aprobar la respuesta"></textarea></label><label>Nota interna (solo administración)<textarea v-model="responseInternalNotes[expertResponse.id]" rows="3" maxlength="5000" placeholder="No se enviará al cliente"></textarea></label><div class="detail-response-actions"><button type="button" class="danger-link" :disabled="responseReviewSavingId === expertResponse.id" @click="reviewRequestResponse(expertResponse, 'reject')">Devolver al experto</button><button type="button" class="primary-button compact" :disabled="responseReviewSavingId === expertResponse.id" @click="reviewRequestResponse(expertResponse, 'approve')">{{ responseReviewSavingId === expertResponse.id ? 'Procesando…' : 'Aprobar y enviar' }}</button></div></div></div></section>
          <section v-if="isAdmin || isAgent" v-show="requestDetailTab === 'activity'" class="detail-section"><h3>Estado de la solicitud</h3><p v-if="requestActivityNotice" class="security-notice" role="status">{{ requestActivityNotice }}</p><p v-if="requestActivityError" class="request-error" role="alert">{{ requestActivityError }}</p><div class="request-transition-actions"><button v-if="!['closed','cancelled'].includes(requestDetail.request.status)" type="button" class="secondary-button compact" :disabled="requestTransitionSaving" @click="transitionRequest('close')">Cerrar solicitud</button><button v-if="!['closed','cancelled'].includes(requestDetail.request.status)" type="button" class="danger-link" :disabled="requestTransitionSaving" @click="transitionRequest('cancel')">Cancelar solicitud</button><button v-if="isAdmin && ['closed','cancelled'].includes(requestDetail.request.status)" type="button" class="primary-button compact" :disabled="requestTransitionSaving" @click="transitionRequest('reopen')">Reabrir solicitud</button></div><small class="activity-private-hint">El motivo es obligatorio y cada cambio queda auditado.</small></section>
          <section v-show="requestDetailTab === 'activity'" class="detail-section"><h3>Notas internas</h3><form class="request-comment-form" @submit.prevent="addRequestInternalComment"><label for="request-internal-comment">Solo visible para el equipo operativo</label><textarea id="request-internal-comment" v-model="requestInternalComment" rows="3" maxlength="5000" placeholder="Escribe una nota interna…"></textarea><button class="secondary-button compact" type="submit" :disabled="requestCommentSaving || !requestInternalComment.trim()">{{ requestCommentSaving ? 'Guardando…' : 'Agregar nota' }}</button></form></section>
          <section v-show="requestDetailTab === 'activity'" class="detail-section"><h3>Actividad de la solicitud</h3><div v-if="requestActivityError" class="request-error" role="alert">{{ requestActivityError }}</div><ol class="request-activity-timeline"><li v-for="activity in requestDetail.activity || []" :key="activity.id" :class="{ 'activity-comment': activity.kind === 'internal_comment' }"><span class="activity-dot"></span><div><strong>{{ tx(activity.summary) }}</strong><p v-if="activity.body">{{ tx(activity.body) }}</p><small>{{ activity.actorName }} · {{ formatDate(activity.occurredAt) }}</small></div></li><li v-if="!(requestDetail.activity || []).length" class="activity-empty">No hay actividad registrada.</li></ol></section>
          <section v-show="requestDetailTab === 'history'" class="detail-section"><h3>Historial del cliente</h3><div class="request-history"><div v-for="historyItem in requestDetail.history" :key="historyItem.id" class="request-history-item"><div><strong>{{ historyItem.reference }}</strong><span>{{ labelValue(historyItem.serviceType) }} · {{ labelValue(historyItem.productType) }}</span></div><span :class="['status-pill', statusClass(historyItem.status)]"><i></i>{{ labelValue(historyItem.status) }}</span></div></div></section>
          <section v-if="requestDetailTab === 'attachments' && canReadAttachments" class="detail-section attachments-section"><div class="panel-heading"><div><h3>{{ tx('Documentos adjuntos') }}</h3><p>{{ tx('Agrupados por categoría y estado. El permiso y la titularidad se validan en el servidor.') }}</p></div><span class="attachment-count">{{ visibleAttachments.length }}</span></div><p v-if="!visibleAttachments.length && !attachmentGaps.length" class="detail-empty">{{ locale === 'en' ? 'No documents attached.' : 'No hay documentos adjuntos.' }}</p><div v-if="attachmentGaps.length" class="attachment-gaps"><h4>{{ tx('Documentos faltantes') }}</h4><ul><li v-for="gap in attachmentGaps" :key="gap.category || gap.code"><strong>{{ tx(gap.label || gap.labelEs || gap.label_es || gap.category) }}</strong><span>{{ tx('Faltan') }}: {{ Math.max(Number(gap.minFiles || gap.required || 1) - Number(gap.validatedCount || gap.validated_count || 0), 0) }}</span></li></ul></div><div v-for="group in attachmentGroups" :key="group.category" class="attachment-group"><h4>{{ group.category }}</h4><article v-for="attachment in group.items" :key="attachment.id" class="attachment-card"><div class="attachment-copy"><strong>{{ attachment.originalName || attachment.name || 'Documento sin nombre' }}</strong><span>{{ attachment.mimeType || attachment.mime_type || 'MIME no informado' }} · {{ attachment.sizeBytes ? `${Math.ceil(attachment.sizeBytes / 1024)} KB` : 'Tamaño no informado' }}</span></div><span :class="['status-pill', attachmentStatusClass(attachment)]"><i></i>{{ attachmentStatus(attachment) }}</span><button v-if="isDownloadableAttachment(attachment)" type="button" class="secondary-button compact" @click="downloadAttachment(attachment)">{{ tx('Descargar') }}</button><span v-else class="attachment-unavailable">{{ tx('No disponible') }}</span></article></div></section>
        </template>
      </section>
    </aside>
    <aside v-if="clientDetailId" class="workspace-detail">
      <section class="request-detail-panel client-detail-panel" :aria-label="tx('Ficha del cliente')" @keydown.esc="closeClientDetail">
        <button type="button" class="workspace-back-link" @click="closeClientDetail">← {{ locale === 'en' ? 'Back to list' : 'Volver al listado' }}</button>
        <button class="request-detail-close" type="button" :aria-label="tx('Cerrar ficha del cliente')" @click="closeClientDetail">×</button>
        <div v-if="clientDetailLoading" class="module-state" aria-live="polite">{{ tx('Cargando cliente…') }}</div>
        <div v-else-if="clientDetailError" class="module-state module-state-error" role="alert">
          <p>{{ tx(clientDetailError) }}</p>
          <div class="detail-error-actions">
            <button type="button" class="secondary-button compact" @click="openClientDetail({ id: clientDetailId })">{{ tx('Reintentar') }}</button>
            <button type="button" class="secondary-button compact" @click="closeClientDetail">{{ tx('Cerrar') }}</button>
          </div>
        </div>
        <template v-else-if="selectedClient">
          <p class="eyebrow">{{ tx('Ficha del cliente') }}</p>
          <h2>{{ selectedClient.client.fullName }}</h2>
          <dl class="detail-grid">
            <div><dt>{{ tx('Registro') }}</dt><dd>{{ formatDate(selectedClient.client.createdAt) }}</dd></div>
            <div><dt>{{ tx('Correo electrónico') }}</dt><dd>{{ selectedClient.client.email || '—' }}</dd></div>
            <div><dt>{{ tx('Teléfono') }}</dt><dd>{{ selectedClient.client.phone || '—' }}</dd></div>
            <div><dt>WhatsApp</dt><dd>{{ selectedClient.client.whatsapp || '—' }}</dd></div>
          </dl>
          <section class="detail-section">
            <h3>{{ tx('Resumen de la relación') }}</h3>
            <div class="client-metrics">
              <div class="client-metric"><strong>{{ selectedClient.metrics.totalRequests }}</strong><span>{{ tx('Solicitudes totales') }}</span></div>
              <div class="client-metric"><strong>{{ selectedClient.metrics.openRequests }}</strong><span>{{ tx('Abiertas') }}</span></div>
              <div class="client-metric"><strong>{{ selectedClient.metrics.closedRequests }}</strong><span>{{ tx('Cerradas') }}</span></div>
              <div class="client-metric"><strong>{{ selectedClient.metrics.approvedPayments }}</strong><span>{{ tx('Pagos aprobados') }}</span></div>
              <div class="client-metric"><strong>{{ selectedClient.metrics.pendingPayments }}</strong><span>{{ tx('Pagos pendientes') }}</span></div>
            </div>
          </section>
          <section class="detail-section">
            <h3>{{ tx('Solicitudes del cliente') }}</h3>
            <p v-if="!selectedClient.requests.length" class="detail-empty">{{ tx('Este cliente aún no tiene solicitudes.') }}</p>
            <div v-else class="request-history">
              <div v-for="request in selectedClient.requests" :key="request.id" class="request-history-item client-history-item">
                <div>
                  <strong>{{ request.reference }}</strong>
                  <span>{{ request.serviceType ? labelValue(request.serviceType) : '—' }} · {{ request.productType ? labelValue(request.productType) : '—' }}</span>
                  <span>{{ formatDate(request.createdAt) }}</span>
                </div>
                <div class="client-history-actions">
                  <span :class="['status-pill', statusClass(request.status)]"><i></i>{{ labelValue(request.status) }}</span>
                  <span :class="['status-pill', request.paymentStatus ? statusClass(request.paymentStatus) : 'status-blue']"><i></i>{{ request.paymentStatus ? paymentLabel(request.paymentStatus) : tx('Sin iniciar') }}</span>
                  <button type="button" class="request-link" @click="openClientRequest(request)">{{ tx('Ver solicitud') }} →</button>
                </div>
              </div>
            </div>
          </section>
        </template>
      </section>
    </aside>
    </template>
  </OperationsShell>
</template>

<style scoped>
.advanced-filter-toolbar{display:flex;align-items:center;gap:12px;margin:0 0 12px}.filter-active-note{color:#397aa2;font-size:10px;font-weight:700}.advanced-filters{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:16px;padding:17px}.advanced-filters label{display:grid;gap:6px;color:#526174;font-size:10px;font-weight:700}.advanced-filters select,.advanced-filters input{min-height:36px;padding:0 9px;border:1px solid #d8e0ea;border-radius:6px;color:#344b60;background:#fff;font-size:11px}.advanced-filter-actions{display:flex;align-items:end;justify-content:flex-end;gap:8px;grid-column:1/-1}
.dashboard-state p{margin:0 0 14px}.progress-track span.progress-empty{min-width:0}
.request-tabs{margin:0 0 16px}.request-tabs button{font-size:12px}
.agent-list-action{display:flex;justify-content:flex-end;margin-bottom:12px}.agent-list-action .primary-button{min-height:36px}.requests-panel .primary-button{display:none}
.agent-actions{display:flex;align-items:center;gap:15px;margin:-4px 0 16px}.agent-actions .primary-button{min-height:36px}.agent-request-card{position:relative;margin-bottom:16px;padding:22px}.agent-request-card .panel-heading{margin-bottom:18px}.agent-request-card h2{margin:0 0 6px;color:#223b53;font-size:16px}.agent-request-card .request-detail-close{position:static;flex-shrink:0}.agent-request-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.agent-request-form label{display:grid;gap:6px;color:#526174;font-size:11px;font-weight:700}.agent-request-form input,.agent-request-form select{min-height:39px;padding:0 10px;border:1px solid #d8e0ea;border-radius:7px;color:#1d2939;background:#fff;font-size:11px}.agent-request-form .request-error,.agent-request-form .form-actions{grid-column:1/-1}.agent-request-form .form-actions{margin-top:3px}.agent-request-form .primary-button{min-height:38px}.agent-actions .security-notice{margin:0;padding:8px 10px;font-size:10px}
.operations-loading{display:grid;place-items:center;min-height:100vh;color:#31516c;background:#f7f9fc;font-size:14px;font-weight:700}
:global(*){box-sizing:border-box}:global(body){margin:0;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#f6f8fb;color:#1d2939}:global(button),:global(input){font:inherit}
.operations-login{min-height:100vh;display:grid;grid-template-columns:minmax(320px,44%) 1fr;background:#f7f9fc}.login-showcase{position:relative;display:flex;flex-direction:column;justify-content:space-between;min-height:100vh;padding:46px clamp(32px,7vw,100px);overflow:hidden;color:#e8f2f9;background:radial-gradient(circle at 18% 25%,rgba(51,150,194,.32),transparent 30%),linear-gradient(145deg,#092b46,#0c4365 56%,#0f6d7d)}.login-showcase:after{content:'';position:absolute;right:-120px;bottom:-180px;width:470px;height:470px;border:1px solid rgba(255,255,255,.14);border-radius:50%;box-shadow:0 0 0 58px rgba(255,255,255,.025),0 0 0 116px rgba(255,255,255,.025)}.showcase-top,.sidebar-brand{position:relative;z-index:1;display:flex;align-items:center;gap:12px;font-size:14px;font-weight:700}.showcase-copy{position:relative;z-index:1;max-width:530px;margin:auto 0}.showcase-copy h1{max-width:530px;margin:16px 0 22px;font-size:clamp(36px,4.4vw,62px);line-height:1.02;letter-spacing:-.055em;color:#fff}.showcase-copy>p:not(.eyebrow){max-width:430px;margin:0;color:#bed4e1;font-size:17px;line-height:1.7}.showcase-footer{position:relative;z-index:1;display:flex;align-items:center;gap:9px;color:#a8c8d8;font-size:12px}.status-dot{width:8px;height:8px;border-radius:50%;background:#68d391;box-shadow:0 0 0 5px rgba(104,211,145,.13)}.operations-login-panel{display:grid;place-items:center;padding:40px;background:#fff}.login-form-wrap{width:min(430px,100%)}.brand-mark{display:inline-grid;place-items:center;width:44px;height:44px;border-radius:13px;font-size:12px;font-weight:900;letter-spacing:-.04em}.brand-mark-light{color:#0b3a58;background:#f2fbff}.brand-mark-dark{color:#fff;background:#0d4263;box-shadow:0 8px 18px rgba(13,66,99,.2)}.eyebrow{margin:0 0 9px;color:#397aa2;font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase}.eyebrow-light{color:#8dd7e2}.login-form-wrap .eyebrow{margin-top:34px}.login-form-wrap h2{margin:0 0 12px;color:#15283c;font-size:32px;letter-spacing:-.04em}.login-description{margin:0;color:#718096;line-height:1.6}form{display:grid;gap:18px;margin-top:32px}label{display:grid;gap:8px;color:#344054;font-size:13px;font-weight:700}input{width:100%;min-height:49px;padding:0 14px;border:1px solid #d8e0ea;border-radius:9px;outline:0;color:#1d2939;background:#fff;transition:border .2s,box-shadow .2s}input:focus{border-color:#3c8eae;box-shadow:0 0 0 4px rgba(60,142,174,.1)}.primary-button,.secondary-button{min-height:45px;display:inline-flex;align-items:center;justify-content:center;gap:14px;border:0;border-radius:8px;padding:0 18px;color:#fff;background:#0e4567;font-weight:800;cursor:pointer;box-shadow:0 8px 16px rgba(14,69,103,.14)}.primary-button:hover{background:#0a3855}.primary-button:disabled{opacity:.6;cursor:wait}.primary-button span{font-size:19px;font-weight:400}.login-help{margin:28px 0 0;color:#98a2b3;font-size:12px;line-height:1.6}.operations-error{margin:-2px 0 0;color:#b54747;font-size:13px}
.operations-shell{min-height:100vh;display:flex;color:#1d2939;background:#f6f8fb}.operations-sidebar{width:252px;display:flex;flex-direction:column;flex-shrink:0;padding:27px 15px 18px;color:#c8d8e4;background:#092d48}.sidebar-brand{margin:0 11px 57px;color:#fff}.sidebar-brand>span:last-child{display:grid;gap:2px;font-size:14px}.sidebar-brand small{color:#88a7ba;font-size:10px;font-weight:500}.sidebar-label{margin:0 12px 10px;color:#7597ad;font-size:10px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}nav,.sidebar-bottom-menu{display:grid;gap:4px}.sidebar-bottom-menu{margin-top:31px}.operations-menu-item{position:relative;display:flex;align-items:center;gap:13px;min-height:43px;padding:0 12px;border:0;border-radius:8px;color:#b8cedb;background:transparent;text-align:left;font-size:13px;cursor:pointer;transition:background .2s,color .2s}.operations-menu-item:hover,.operations-menu-item.active{color:#fff;background:rgba(103,184,203,.16)}.operations-menu-item.active:before{content:'';position:absolute;left:-15px;width:3px;height:23px;border-radius:0 3px 3px 0;background:#69c6cb}.menu-icon{display:grid;place-items:center;width:25px;height:25px;border-radius:7px;color:#8cb4c8;font-size:11px;font-weight:800}.active .menu-icon{color:#82d2d1;background:rgba(115,210,210,.14)}.menu-count{margin-left:auto;padding:3px 7px;border-radius:9px;color:#a9e2e0;background:rgba(109,203,202,.16);font-size:10px}.sidebar-profile{display:flex;align-items:center;gap:10px;margin-top:auto;padding:15px 8px 2px;border-top:1px solid rgba(255,255,255,.1)}.sidebar-profile>div:nth-child(2){display:grid;gap:3px;min-width:0;flex:1}.sidebar-profile strong{overflow:hidden;color:#fff;font-size:11px;text-overflow:ellipsis;white-space:nowrap}.sidebar-profile span{color:#82a3b6;font-size:10px}.sidebar-profile button{border:0;color:#91afbe;background:transparent;cursor:pointer;font-size:18px}.operations-content{flex:1;min-width:0;padding:0 clamp(24px,4vw,58px) 48px}.operations-topbar{display:flex;align-items:center;justify-content:space-between;height:82px;border-bottom:1px solid #e5eaf0}.breadcrumb{display:flex;align-items:center;gap:10px;color:#98a2b3;font-size:12px}.breadcrumb b{color:#c5ccd5;font-weight:400}.breadcrumb strong{color:#344054}.topbar-actions{display:flex;align-items:center;gap:18px}.search-box{display:flex;align-items:center;gap:7px;width:205px;min-height:35px;padding:0 10px;border:1px solid #e2e8f0;border-radius:7px;background:#fff}.search-box span{color:#98a2b3;font-size:20px;transform:rotate(-20deg)}.search-box input{min-height:31px;padding:0;border:0;font-size:11px;box-shadow:none}.icon-button{position:relative;width:32px;height:32px;border:0;color:#667085;background:transparent;font-size:19px;cursor:pointer}.icon-button i{position:absolute;top:5px;right:4px;width:5px;height:5px;border-radius:50%;background:#e26868}.avatar{display:grid;place-items:center;width:36px;height:36px;border-radius:50%;color:#fff;background:linear-gradient(145deg,#347b99,#153e60);font-size:11px;font-weight:800}.avatar-small{width:30px;height:30px;flex-shrink:0;font-size:9px}.dashboard-view{padding-top:39px}.dashboard-heading{display:flex;align-items:end;justify-content:space-between;gap:20px;margin-bottom:29px}.dashboard-heading h1{margin:0 0 9px;color:#142c43;font-size:28px;letter-spacing:-.045em}.dashboard-heading h1 span{color:#e8ae58;font-size:17px;vertical-align:4px}.dashboard-heading>div>p:last-child{margin:0;color:#7d8999;font-size:13px}.secondary-button{color:#31516c;background:#fff;border:1px solid #dce5ed;box-shadow:0 3px 8px rgba(28,53,77,.04);font-size:12px}.secondary-button:hover{background:#f7fafc}.secondary-button.compact{min-height:36px;padding:0 13px;font-size:11px}.metric-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px}.metric-card{padding:18px 19px 17px;border:1px solid #e5eaf0;border-radius:10px;background:#fff;box-shadow:0 4px 12px rgba(25,47,70,.025)}.metric-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px}.metric-icon{display:grid;place-items:center;width:30px;height:30px;border-radius:8px;font-size:11px;font-weight:900}.tone-blue{color:#3983b2;background:#e7f3fa}.tone-amber{color:#bd8235;background:#fff4df}.tone-violet{color:#7769bb;background:#efedff}.tone-green{color:#398d73;background:#e5f6ef}.metric-trend{padding:4px 6px;border-radius:5px;font-size:9px;font-weight:800}.trend-blue{color:#4182a6;background:#edf7fb}.trend-amber{color:#b27a30;background:#fff8ea}.trend-violet{color:#7368af;background:#f4f2ff}.trend-green{color:#348267;background:#edf9f4}.metric-card>strong{display:block;margin-bottom:5px;color:#172f47;font-size:27px;letter-spacing:-.05em}.metric-card h3{margin:0 0 5px;color:#526174;font-size:12px;font-weight:700}.metric-card p{margin:0;color:#9aa5b3;font-size:10px}
.dashboard-grid{display:grid;grid-template-columns:minmax(0,1.08fr) minmax(350px,.92fr);gap:15px;margin-top:18px}.panel{border:1px solid #e5eaf0;border-radius:10px;background:#fff;box-shadow:0 4px 12px rgba(25,47,70,.025)}.pipeline-panel,.activity-panel{min-height:277px;padding:20px}.panel-heading{display:flex;align-items:start;justify-content:space-between;gap:15px}.panel-heading h2{margin:0 0 6px;color:#223b53;font-size:14px;letter-spacing:-.02em}.panel-heading p{margin:0;color:#98a2b3;font-size:10px}.more-button{padding:0;border:0;color:#8a96a5;background:transparent;font-size:10px;cursor:pointer}.pipeline-list{display:grid;gap:20px;margin-top:28px}.pipeline-row{display:grid;gap:8px}.pipeline-label{display:flex;justify-content:space-between;color:#687588;font-size:11px}.pipeline-label strong{color:#243d54}.progress-track{height:7px;overflow:hidden;border-radius:5px;background:#edf1f5}.progress-track span{display:block;height:100%;min-width:12%;border-radius:inherit}.progress-blue{background:#4b9bc0}.progress-violet{background:#8f83d1}.progress-amber{background:#e2ab55}.progress-green{background:#5bb394}.panel-footer{display:flex;align-items:center;gap:18px;margin-top:22px;color:#8995a4;font-size:10px}.panel-footer span{display:inline-flex;align-items:center;gap:5px}.panel-footer strong{color:#526174}.panel-footer a{margin-left:auto;color:#3d84a7;text-decoration:none;font-weight:800}.legend-dot{width:7px;height:7px;border-radius:50%}.dot-blue{background:#4b9bc0}.dot-gray{background:#cbd5df}.activity-list{display:grid;gap:14px;margin-top:21px}.activity-item{display:flex;align-items:center;gap:10px}.avatar-activity{width:29px;height:29px;font-size:9px}.avatar-blue{color:#347da7;background:#e8f4fa}.avatar-green{color:#39836d;background:#e5f5ee}.avatar-violet{color:#7165af;background:#eeecff}.avatar-amber{color:#ac7733;background:#fff3dd}.activity-copy{display:grid;gap:3px;min-width:0;flex:1}.activity-copy strong{color:#46566a;font-size:10px}.activity-copy span,.activity-item time{color:#9aa5b3;font-size:9px}.activity-item time{white-space:nowrap}.centered{justify-content:center}.requests-panel{margin-top:18px;padding:20px 20px 4px}.table-wrap{overflow-x:auto;margin-top:19px}table{width:100%;border-collapse:collapse;min-width:700px}th{padding:0 10px 12px;color:#9aa5b3;font-size:9px;font-weight:700;text-align:left}td{padding:13px 10px;border-top:1px solid #f0f2f5;color:#687588;font-size:10px}td:first-child,th:first-child{padding-left:0}.request-id{color:#3b7e9f;font-size:10px}.status-pill{display:inline-flex;align-items:center;gap:5px;padding:5px 8px;border-radius:5px;font-size:9px;font-weight:700;white-space:nowrap}.status-pill i{width:5px;height:5px;border-radius:50%}.status-blue{color:#367ca2;background:#eaf5fa}.status-blue i{background:#49a0c3}.status-green{color:#348267;background:#e9f7f0}.status-green i{background:#54b58d}.status-amber{color:#a9752d;background:#fff5e4}.status-amber i{background:#dfaa52}.status-red{color:#b54747;background:#fff0f1}.status-red i{background:#ed1c24}.notification-action{min-height:29px;padding:0 10px;border:1px solid #d8e5ee;border-radius:6px;color:#28627f;background:#f5fafc;font-size:9px;font-weight:800;white-space:nowrap;cursor:pointer}.notification-action:hover{color:#fff;background:#0e4567}.notification-action:disabled{opacity:.55;cursor:wait}.row-action{padding:0 4px;border:0;color:#9ca8b5;background:transparent;cursor:pointer}.module-view{padding-top:39px}.module-heading{display:flex;align-items:end;justify-content:space-between;gap:20px;margin-bottom:16px}.module-heading h1{margin:0 0 8px;color:#142c43;font-size:28px;letter-spacing:-.045em}.module-heading>div>p:last-child{margin:0;color:#7d8999;font-size:13px}.module-search{display:flex;align-items:center;gap:8px;margin-bottom:16px;padding:0 8px 0 12px;border:1px solid #e2e8f0;border-radius:8px;background:#fff}.module-search>span{color:#98a2b3;font-size:20px;transform:rotate(-20deg)}.module-search input{min-height:40px;padding:0;border:0;box-shadow:none;font-size:11px}.module-search input:focus{box-shadow:none}.module-search button{min-height:29px;padding:0 12px;border:0;border-radius:6px;color:#fff;background:#0e4567;font-size:10px;font-weight:800;cursor:pointer}.data-panel{padding:20px 20px 4px}.data-summary{display:flex;align-items:baseline;gap:8px;padding-bottom:4px;color:#98a2b3;font-size:11px}.data-summary strong{color:#173a55;font-size:24px;letter-spacing:-.05em}.data-table{min-width:780px}.data-table th{padding-top:10px}.data-table td{font-size:11px}.table-person{display:flex;align-items:center;gap:9px;color:#344b60}.avatar-table{width:27px;height:27px;flex-shrink:0;font-size:8px}.count-badge,.source-badge{display:inline-flex;padding:4px 7px;border-radius:5px;color:#397aa2;background:#eaf5fa;font-size:10px;font-weight:800}.source-badge{color:#667085;background:#f1f3f6;font-weight:600}.muted-cell{color:#a0acb8;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:9px!important}.empty-row{padding:40px 0!important;color:#98a2b3;text-align:center}.pagination-bar{display:flex;align-items:center;justify-content:space-between;padding:14px 0 12px;color:#98a2b3;font-size:10px}.pagination-bar>div{display:flex;gap:7px}.pagination-bar button{padding:7px 10px;border:1px solid #dce5ed;border-radius:6px;color:#526174;background:#fff;font-size:10px;cursor:pointer}.pagination-bar button:disabled{opacity:.45;cursor:not-allowed}.module-state{margin-top:20px;padding:45px 20px;color:#718096;text-align:center}.module-state-error{color:#b54747}.empty-module{display:grid;place-items:start;max-width:600px;margin:60px auto;padding:40px}.empty-module h1{margin:0 0 9px}.empty-module>p:not(.eyebrow){margin:0 0 24px;color:#7d8999}
.request-link,.client-link{padding:0;border:0;color:#3b7e9f;background:transparent;font-size:inherit;font-weight:700;text-align:left;cursor:pointer}.client-link{color:#344b60;font-weight:500}.request-link:hover,.client-link:hover{text-decoration:underline}.request-detail-backdrop{position:fixed;inset:0;z-index:20;display:flex;justify-content:flex-end;background:rgba(9,30,48,.28)}.request-detail-panel{position:relative;width:min(520px,100%);height:100%;overflow-y:auto;padding:42px 34px;background:#fff;box-shadow:-14px 0 35px rgba(16,39,59,.14)}.request-detail-close{position:absolute;top:18px;right:22px;width:32px;height:32px;border:1px solid #dce5ed;border-radius:50%;color:#526174;background:#fff;font-size:22px;line-height:1;cursor:pointer}.request-detail-panel h2{margin:0 0 12px;color:#142c43;font-size:25px;letter-spacing:-.04em}.detail-section{margin-top:30px;padding-top:21px;border-top:1px solid #e5eaf0}.detail-section h3{margin:0 0 15px;color:#223b53;font-size:13px}.detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:17px 20px;margin:0}.detail-grid div{min-width:0}.detail-grid dt{margin-bottom:5px;color:#98a2b3;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}.detail-grid dd{margin:0;overflow-wrap:anywhere;color:#344b60;font-size:12px;line-height:1.45}.request-history{display:grid;gap:10px}.request-history-item{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;border:1px solid #edf1f5;border-radius:8px}.request-history-item>div{display:grid;gap:4px;min-width:0}.request-history-item strong{color:#3b7e9f;font-size:11px}.request-history-item span:not(.status-pill){color:#7d8999;font-size:10px}@media(max-width:980px){.operations-login{grid-template-columns:1fr}.login-showcase{min-height:360px}.showcase-copy h1{font-size:40px}.operations-login-panel{min-height:560px}.operations-sidebar{width:220px}.metric-grid{grid-template-columns:repeat(2,1fr)}.dashboard-grid{grid-template-columns:1fr}}
.request-comment-form{display:grid;gap:9px}.request-comment-form label,.activity-private-hint{color:#8290a0;font-size:10px}.request-comment-form textarea{width:100%;min-height:78px;padding:10px;border:1px solid #d8e0ea;border-radius:7px;color:#344b60;font:inherit;font-size:11px;resize:vertical}.request-comment-form .secondary-button{justify-self:start}.request-transition-actions{display:flex;flex-wrap:wrap;gap:9px;align-items:center}.activity-private-hint{display:block;margin-top:10px}.request-activity-timeline{display:grid;gap:0;margin:0;padding:0;list-style:none}.request-activity-timeline li{position:relative;display:grid;grid-template-columns:13px minmax(0,1fr);gap:10px;padding-bottom:16px}.request-activity-timeline li:not(:last-child)::before{position:absolute;top:11px;bottom:0;left:5px;width:1px;background:#e5ebf1;content:""}.activity-dot{position:relative;z-index:1;width:11px;height:11px;border:2px solid #5c9bb8;border-radius:50%;background:#fff}.request-activity-timeline li.activity-comment .activity-dot{border-color:#8d80cf}.request-activity-timeline li>div{display:grid;gap:5px}.request-activity-timeline strong{color:#344b60;font-size:11px}.request-activity-timeline p{margin:0;padding:9px 10px;border-radius:7px;color:#526174;background:#f5f8fb;font-size:11px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}.request-activity-timeline small{color:#98a2b3;font-size:9px}.request-activity-timeline .activity-empty{display:block;padding:12px;color:#98a2b3;font-size:11px}
@media(max-width:720px){.operations-shell{display:block}.operations-sidebar{width:100%;padding:18px 15px}.sidebar-brand{margin-bottom:24px}.sidebar-label,.sidebar-bottom-menu{display:none}.operations-sidebar nav{grid-template-columns:repeat(2,1fr)}.sidebar-profile{margin-top:17px}.operations-content{padding:0 16px 32px}.operations-topbar{height:68px}.search-box{display:none}.dashboard-view{padding-top:28px}.dashboard-heading{display:block}.dashboard-heading .secondary-button{margin-top:18px}.metric-grid{gap:9px}.metric-card{padding:14px}.metric-card>strong{font-size:23px}.metric-trend{display:none}.pipeline-panel,.activity-panel,.requests-panel{padding:16px}.operations-login-panel{padding:30px 22px}}
.security-notice{margin:0 0 14px;padding:11px 13px;border-radius:7px;color:#347b63;background:#e9f7f0;font-size:11px;font-weight:700}.security-tabs{display:flex;gap:4px;margin-bottom:16px;border-bottom:1px solid #e5eaf0}.security-tabs button{padding:10px 15px;border:0;border-bottom:2px solid transparent;color:#8995a4;background:transparent;font-size:11px;font-weight:800;cursor:pointer}.security-tabs button.active{color:#0e4567;border-bottom-color:#0e4567}.security-tabs span{display:inline-grid;place-items:center;min-width:20px;margin-left:5px;padding:3px 5px;border-radius:8px;color:#397aa2;background:#eaf5fa;font-size:9px}.security-grid{display:grid;grid-template-columns:minmax(280px,.7fr) minmax(0,1.3fr);gap:16px}.security-form,.security-list{padding:20px}.security-form{display:grid;align-content:start;gap:14px}.security-form .panel-heading{margin-bottom:5px}.security-form h2,.security-list h2{margin:0 0 5px;color:#223b53;font-size:14px}.security-form .panel-heading p,.security-list .panel-heading p{margin:0;color:#98a2b3;font-size:10px}.security-form label{gap:7px;font-size:10px}.security-form input,.security-form select{min-height:40px}.security-form>.primary-button{margin-top:4px}.security-list{min-height:330px}.security-list-item{display:flex;align-items:center;gap:10px;padding:14px 0;border-top:1px solid #f0f2f5}.security-list-item>div:nth-child(2){display:grid;gap:3px;min-width:0;flex:1}.security-list-item strong{overflow:hidden;color:#344b60;font-size:11px;text-overflow:ellipsis;white-space:nowrap}.security-list-item span{overflow:hidden;color:#98a2b3;font-size:10px;text-overflow:ellipsis;white-space:nowrap}.security-item-meta{display:grid;justify-items:end;gap:5px}.security-item-meta small{color:#7e8d9d;font-size:9px}.security-status{padding:4px 7px;border-radius:5px;color:#348267!important;background:#e9f7f0;font-size:9px!important;font-weight:800}.security-status.inactive{color:#b54747!important;background:#fff0f1}.role-item .security-item-meta{margin-left:auto}.permission-picker{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:0;padding:10px;border:1px solid #e5eaf0;border-radius:7px}.permission-picker legend{padding:0 0 6px;border:0;font-size:10px}.permission-option{display:flex!important;grid-template-columns:auto 1fr!important;align-items:start;gap:7px!important;padding:5px;border-radius:5px;background:#f8fafc;font-size:9px!important}.permission-option input{width:auto;min-height:auto;margin-top:2px}.permission-option span{display:grid;gap:2px}.permission-option strong{color:#526174;font-size:9px}.permission-option small{color:#9aa5b3;font-size:8px}.service-config-form{margin-bottom:16px}.service-config-form .panel-heading{margin-bottom:4px}.service-price-fields{display:grid;grid-template-columns:1fr 160px;gap:14px}.notification-info{display:flex;align-items:center;gap:10px;margin-bottom:16px;padding:12px 14px;border:1px solid #dce7f0;border-radius:8px;color:#687588;background:#eef5fb;font-size:11px}.notification-info p{margin:0;line-height:1.5}.notification-info strong{color:#223b53}.rule-form{margin-top:16px}.rule-form-fields{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:14px}.recipient-picker{grid-template-columns:repeat(3,1fr)}.empty-inline{grid-column:1/-1;color:#98a2b3;font-size:10px}.notification-rules{margin-top:16px}@media(max-width:980px){.security-grid{grid-template-columns:1fr}.rule-form-fields{grid-template-columns:1fr}.recipient-picker{grid-template-columns:1fr 1fr}}@media(max-width:620px){.permission-picker,.recipient-picker{grid-template-columns:1fr}}
.security-view:has(.notification-info) .notification-info{align-items:flex-start;padding:15px 16px;background:linear-gradient(135deg,#eef7fb,#f7fbfd);box-shadow:0 5px 14px rgba(31,82,108,.04)}
.security-view:has(.notification-info) .notification-info:before{content:'Cómo funciona';display:block;flex:0 0 auto;margin:2px 2px 0 0;color:#397aa2;font-size:10px;font-weight:900;letter-spacing:.08em;text-transform:uppercase}
.security-view:has(.notification-info) .security-grid{position:relative;margin-top:31px}
.security-view:has(.notification-info) .security-grid:before{content:'1  ·  Agrega los correos';position:absolute;top:-25px;left:0;color:#397aa2;font-size:10px;font-weight:900;letter-spacing:.05em;text-transform:uppercase}
.security-view:has(.notification-info) .rule-form{position:relative;margin-top:44px}
.security-view:has(.notification-info) .rule-form:before{content:'2  ·  Define cuándo se envía';position:absolute;top:-28px;left:0;color:#7769bb;font-size:10px;font-weight:900;letter-spacing:.05em;text-transform:uppercase}
.security-view:has(.notification-info) .notification-rules{position:relative;margin-top:41px}
.security-view:has(.notification-info) .notification-rules:before{content:'3  ·  Revisa las reglas activas';position:absolute;top:-27px;left:0;color:#398d73;font-size:10px;font-weight:900;letter-spacing:.05em;text-transform:uppercase}
.service-config-form{display:none}
.sidebar-head{display:block}.mobile-menu-toggle{display:none}
@media(max-width:720px){.operations-sidebar{padding:12px 14px 10px}.sidebar-head{display:flex;align-items:center;justify-content:space-between;gap:12px}.sidebar-brand{margin:0}.mobile-menu-toggle{display:inline-flex;align-items:center;gap:8px;padding:8px 11px;border:1px solid rgba(255,255,255,.2);border-radius:7px;color:#d7e8f1;background:rgba(255,255,255,.06);font-size:11px;font-weight:800;cursor:pointer}.mobile-menu-toggle span:first-child{font-size:16px;line-height:1}.operations-sidebar nav{display:none;grid-template-columns:1fr;gap:3px;margin-top:12px}.operations-sidebar nav.open{display:grid}.operations-menu-item{min-height:39px;font-size:12px}.sidebar-profile{margin-top:12px;padding:10px 5px 0}}
</style>



<style scoped>
.detail-empty{padding:14px;border:1px dashed #dce5ed;border-radius:8px;color:#98a2b3;font-size:10px}.request-response-item{display:grid;gap:10px;padding:14px;border:1px solid #e5eaf0;border-radius:8px;background:#fbfcfe}.request-response-item+.request-response-item{margin-top:10px}.request-response-heading{display:flex;align-items:start;justify-content:space-between;gap:10px}.request-response-heading>div{display:grid;gap:4px}.request-response-heading strong{color:#344b60;font-size:11px}.request-response-heading span:not(.status-pill){color:#7d8999;font-size:10px}.request-response-body{margin:0;padding:12px;border-radius:7px;color:#344b60;background:#fff;font-size:11px;line-height:1.6;white-space:pre-wrap}.request-response-pending{margin:0;color:#98a2b3;font-size:10px}.request-response-note{margin:0;padding-top:10px;border-top:1px solid #e5eaf0;color:#526174;font-size:10px;line-height:1.5}.request-response-note strong{color:#344b60}.assignment-controls{display:flex;align-items:end;gap:10px;max-width:520px}.assignment-controls label{display:grid;flex:1;gap:6px;color:#526174;font-size:10px;font-weight:700}.assignment-controls select{min-height:38px;padding:0 10px;border:1px solid #d8e0ea;border-radius:6px;color:#344b60;background:#fff;font-size:11px}.assignment-current{margin:0 0 12px;color:#526174;font-size:11px}.assignment-history{display:grid;gap:8px;margin:14px 0 0;padding:0;list-style:none}.assignment-history li{display:grid;gap:3px;padding:9px 11px;border:1px solid #edf1f5;border-radius:7px}.assignment-history strong{color:#344b60;font-size:10px}.assignment-history span{color:#98a2b3;font-size:9px}@media(max-width:520px){.assignment-controls{align-items:stretch;flex-direction:column}}
.attachments-section .panel-heading{margin-bottom:16px}.attachments-section .panel-heading h3{margin-bottom:4px}.attachment-count{display:inline-grid;place-items:center;min-width:20px;padding:3px 6px;border-radius:8px;color:#397aa2;background:#eaf5fa;font-size:9px;font-weight:800}.attachment-group+.attachment-group{margin-top:18px}.attachment-group h4{margin:0 0 8px;color:#526174;font-size:10px;text-transform:uppercase;letter-spacing:.06em}.attachment-card{display:flex;align-items:center;gap:10px;padding:11px 0;border-top:1px solid #edf1f5}.attachment-copy{display:grid;gap:4px;min-width:0;flex:1}.attachment-copy strong{overflow:hidden;color:#344b60;font-size:11px;text-overflow:ellipsis;white-space:nowrap}.attachment-copy span{color:#98a2b3;font-size:10px}.attachment-card .secondary-button{flex:0 0 auto}.attachment-unavailable{color:#98a2b3;font-size:10px;white-space:nowrap}
.attachment-gaps{padding:10px 12px;border:1px solid #f0dfb9;border-radius:7px;background:#fffaf0}.attachment-gaps ul{display:grid;gap:6px;margin:8px 0 0;padding:0;list-style:none}.attachment-gaps li{display:flex;justify-content:space-between;gap:12px;color:#6c5732;font-size:10px}
.payment-diagnosis,.payment-delivery-status{margin:12px 0 0;padding:11px 12px;border:1px solid #dce7ef;border-radius:7px;color:#526174;background:#f7fafc;font-size:10px;line-height:1.5}.payment-diagnosis.is-error{border-color:#f3c6c6;color:#a33a3a;background:#fff6f6}.payment-delivery-status{color:#397aa2}
.status-orange{color:#9a5c12;background:#fff0dc}.status-orange i{background:#dd8c2f}
.brand-logo{display:block;width:44px;height:44px;flex:0 0 44px;border:1px solid rgba(255,255,255,.26);border-radius:10px;background:#fff;object-fit:contain}.brand-logo-login{width:58px;height:58px;padding:3px;border-color:#e4e9ef;border-radius:12px}
.request-detail-panel{width:min(72vw,1100px)}
.request-detail-tabs{display:flex;gap:4px;overflow-x:auto;margin:18px 0 8px;border-bottom:1px solid #e5eaf0;scrollbar-width:thin}
.request-detail-tabs button{flex:0 0 auto;padding:10px 14px;border:0;border-bottom:2px solid transparent;color:#718096;background:transparent;font:inherit;font-size:11px;font-weight:800;cursor:pointer}
.request-detail-tabs button[aria-pressed="true"]{border-bottom-color:#0e4567;color:#0e4567}
.request-detail-tabs button:focus-visible{outline:2px solid #3b91b8;outline-offset:-2px}
.request-question-text{margin:0;padding:14px;border:1px solid #dce7ef;border-radius:8px;color:#344b60;background:#f7fafc;font-size:12px;line-height:1.6;white-space:pre-wrap}
.similar-review-in-detail{padding:14px;border:1px solid #f1d5a9;border-radius:9px;background:#fffbf2}
.similar-review-in-detail>p{color:#66778a;font-size:11px;line-height:1.5}
.similar-review-candidate{display:grid;gap:8px;margin-top:10px;padding:12px;border:1px solid #e2e8ef;border-radius:8px;background:#fff}
.similar-review-candidate label{display:flex;align-items:center;gap:9px;cursor:pointer}
.similar-review-candidate input[type="radio"]{appearance:auto!important;display:inline-block!important;flex:0 0 16px;width:16px!important;height:16px!important;min-height:16px!important;margin:0!important;padding:0!important;accent-color:#0e4567;cursor:pointer}
.similar-review-candidate label span{display:grid;gap:3px}
.similar-review-candidate label strong{color:#304a62;font-size:11px}
.similar-review-candidate small{color:#8291a3;font-size:10px}
.similar-review-candidate p{margin:0;color:#526174;font-size:11px;line-height:1.5;white-space:pre-wrap}
.similar-review-answer{display:grid;gap:6px;margin-top:11px;color:#526174;font-size:10px;font-weight:700}
.similar-review-answer textarea{width:100%;padding:10px;border:1px solid #d8e0ea;border-radius:7px;color:#344b60;background:#fff;font:inherit;font-size:11px;line-height:1.5;resize:vertical}
.request-detail-panel.client-detail-panel{width:min(680px,100%)}
.client-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(94px,1fr));gap:9px}
.client-metric{padding:11px 12px;border:1px solid #e5eaf0;border-radius:8px;background:#fbfcfe}
.client-metric strong{display:block;color:#142c43;font-size:19px;letter-spacing:-.04em}
.client-metric span{display:block;margin-top:3px;color:#98a2b3;font-size:9px;line-height:1.35}
.client-history-item{align-items:flex-start}
.client-history-actions{display:grid;justify-items:end;gap:6px;flex-shrink:0}
.client-history-actions .request-link{font-size:10px}
.client-detail-panel .module-state p{margin:0 0 14px}
.detail-error-actions{display:flex;justify-content:center;gap:8px}
@media(max-width:520px){.client-history-item{flex-direction:column;align-items:stretch}.client-history-actions{justify-items:start}}
.detail-response-review{display:grid;gap:12px;padding-top:10px;border-top:1px solid #e5eaf0}.detail-response-review label{display:grid;gap:6px;color:#526174;font-size:10px;font-weight:700}.detail-response-review textarea{width:100%;padding:10px;border:1px solid #d8e0ea;border-radius:7px;resize:vertical;color:#344b60;background:#fff;font:inherit;font-size:11px}.detail-response-actions{display:flex;justify-content:flex-end;align-items:center;gap:9px}.detail-response-actions .primary-button{min-height:36px;padding:0 13px}.detail-response-actions .danger-link{min-height:36px;padding:0 12px;border:1px solid #f0c5c5;border-radius:7px;color:#b54747;background:#fff;font-size:11px;font-weight:700;cursor:pointer}.detail-response-actions button:disabled{opacity:.55;cursor:not-allowed}
@media(max-width:720px){.request-detail-panel{width:100%;max-width:none;padding:36px 20px}}
</style>
<style>
/* Keep operational text readable across admin, agent, reviewer, and expert roles. */
.operations-shell { font-size: 14px; }
.operations-shell .operations-menu-item { font-size: 14px; }
.operations-shell .breadcrumb { font-size: 13px; }
.operations-shell .sidebar-label { font-size: 11px; }
.operations-shell .sidebar-brand small,
.operations-shell .sidebar-profile span,
.operations-shell .sidebar-profile strong { font-size: 12px; }
.operations-shell .search-box input { font-size: 13px; }
.operations-shell .module-heading .eyebrow { font-size: 12px; }
.operations-shell .module-heading h1 { font-size: clamp(30px, 2.5vw, 36px); }
.operations-shell .module-heading p:last-child { font-size: 15px; }
.operations-shell .list-view-header h2 { font-size: 16px; }
.operations-shell .list-view-header p { font-size: 12px; }
.operations-shell .list-view-summary { font-size: 13px; }
.operations-shell .list-view-summary strong { font-size: 26px; }
.operations-shell .list-view-table th { font-size: 11px; }
.operations-shell .list-view-table td { font-size: 12px; }
.operations-shell .list-view-table td::before { font-size: 11px; }
.operations-shell .list-view-pagination,
.operations-shell .list-view-pagination button { font-size: 12px; }
.operations-shell .status-pill { font-size: 11px; }
.operations-shell .primary-button,
.operations-shell .secondary-button,
.operations-shell .list-view-header-actions button,
.operations-shell .list-view-table button { font-size: 12px; }
.operations-shell .security-view label,
.operations-shell .catalog-view .catalog-form-grid label,
.operations-shell .catalog-view .link-form label,
.operations-shell .agent-request-form label,
.operations-shell .advanced-filters label,
.operations-shell .assignment-controls label,
.operations-shell .detail-response-review label { font-size: 12px; }
.operations-shell .security-view input,
.operations-shell .security-view select,
.operations-shell .security-view textarea,
.operations-shell .catalog-view .catalog-form-grid input,
.operations-shell .catalog-view .catalog-form-grid select,
.operations-shell .catalog-view .catalog-form-grid textarea,
.operations-shell .catalog-view .link-form input,
.operations-shell .catalog-view .link-form select,
.operations-shell .agent-request-form input,
.operations-shell .agent-request-form select,
.operations-shell .advanced-filters input,
.operations-shell .advanced-filters select,
.operations-shell .assignment-controls select,
.operations-shell .detail-response-review textarea { font-size: 13px; }
.operations-shell .request-response-body { font-size: 13px; }
.operations-shell .request-response-heading strong,
.operations-shell .assignment-current,
.operations-shell .assignment-history strong { font-size: 12px; }
.operations-shell .request-response-heading span:not(.status-pill),
.operations-shell .request-response-pending,
.operations-shell .request-response-note,
.operations-shell .assignment-history span,
.operations-shell .payment-diagnosis,
.operations-shell .payment-delivery-status { font-size: 11px; }
@media (max-width: 720px) {
  .operations-shell .operations-menu-item { font-size: 14px; }
  .operations-shell .list-view-table td { font-size: 13px; }
  .operations-shell .list-view-table td::before { font-size: 12px; }
}
</style>

<style scoped>
.workspace-detail{min-width:0;width:100%}
.workspace-detail .request-detail-panel{position:relative;width:100%;max-width:none;height:auto;min-height:calc(100dvh - 66px);overflow:visible;padding:28px 25px 40px;border:0;background:#fff;box-shadow:none}
.workspace-detail .request-detail-panel:before{display:none}
.workspace-detail .request-detail-panel h2{margin:8px 36px 10px 0;font-size:25px;overflow-wrap:anywhere;letter-spacing:-.03em;color:#182d3d}
.workspace-detail .eyebrow{color:#137c80;font-size:10px}
.workspace-detail .request-detail-close{top:24px;right:24px;display:grid;place-items:center;width:30px;height:30px;padding:0;font-weight:400;color:#0e4567}
.request-detail-client-context{margin:0 0 20px;color:#687e90;font-size:12px;line-height:1.5}
.detail-status-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:20px 0;padding:14px;border:1px solid #e6edf2;border-radius:7px;background:#f8fafc}
.detail-status-summary>div{display:flex;flex-direction:column;align-items:flex-start;gap:8px;min-width:0}
.detail-status-summary small{color:#687e90;font-size:11px}
.detail-status-summary .status-pill{white-space:normal;line-height:1.4}
.workspace-detail .request-detail-tabs{flex-wrap:wrap;overflow:visible;gap:0 6px;margin:0 -5px 22px}
.workspace-detail .request-detail-tabs button{padding:12px 5px;font-size:12px;font-weight:500}
.workspace-detail .detail-section{margin-top:24px;padding:24px 0 0;border:0;border-top:1px solid #dee6ed;border-radius:0;background:#fff}
.workspace-detail .detail-section h3{font-size:15px;color:#182d3d}
.workspace-detail .detail-grid{gap:20px}
.workspace-detail .detail-grid dt{font-size:11px;font-weight:400;text-transform:none;letter-spacing:0;color:#687e90}
.workspace-detail .detail-grid dd{font-size:13px;color:#182d3d}
.detail-section-heading{display:flex;justify-content:space-between;gap:12px;align-items:baseline}
.detail-next-step{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px;border:1px solid #cfe7e8;border-radius:7px;background:#edf6f5}
.detail-next-step>div{display:grid;gap:7px}.detail-next-step small{color:#137c80;font-size:9px;letter-spacing:.06em}.detail-next-step strong{font-size:13px;color:#182d3d}.detail-next-step span{font-size:12px;color:#687e90}
.request-identity .request-link{display:block;color:#0e4567;font-size:14px;letter-spacing:.01em;overflow-wrap:anywhere}
.request-identity .client-link,.request-client-name{display:block;margin-top:5px;color:#586a7a;font-size:12px}
.request-cell-secondary{display:block;margin-top:5px;color:#687e90;font-size:11px}
.request-date{max-width:140px;color:#687e90}
.request-row-open{display:grid;place-items:center;min-width:30px;min-height:30px;border:0;border-radius:4px;color:#0e4567;background:transparent;font-size:24px;cursor:pointer}
.request-row-open:hover{background:#eaf3f6}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}
.module-view{margin-top:0;padding-top:0}.dashboard-view{padding-top:0}.module-heading{align-items:center;margin-bottom:24px}.module-heading h1{font-size:30px;letter-spacing:-.04em}.module-heading .eyebrow{color:#137c80;font-size:10px}.module-heading p:last-child{color:#586a7a;font-size:13px}
.module-heading .secondary-button,.list-view .primary-button{min-height:38px;padding:0 12px;font-size:12px;font-weight:600;box-shadow:none;border-radius:6px}
.list-view .module-search{display:flex;align-items:center;gap:8px;margin:0;background:#fff;border:1px solid #dee6ed;border-radius:6px;padding:0 10px;box-shadow:none}
.list-view .module-search input{flex:1;min-width:0;min-height:39px;padding:0;border:0;font-size:12px;background:transparent;box-shadow:none}
.list-view .module-search button{min-height:30px;padding:0 10px;border:0;border-radius:4px;background:#eaf3f6;color:#0e4567;font-size:12px}
.list-view .request-tabs{gap:24px;margin:0 0 16px;border-bottom:1px solid #dee6ed}
.list-view .request-tabs button{border-radius:0;background:transparent;padding:0 0 12px;border:0;border-bottom:2px solid transparent;font-size:12px}
.list-view .request-tabs button.active{border-bottom-color:#0e4567;color:#0e4567;box-shadow:none}
.list-view .advanced-filter-toolbar{margin:12px 0 0;flex-wrap:wrap}
.list-view .advanced-filters{margin:14px 0 0;padding:16px;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));background:#fff;box-shadow:none}
@media(max-width:720px){
 .workspace-detail .request-detail-panel{min-height:calc(100dvh - 132px);padding:24px 18px 36px}
 .workspace-detail .request-detail-panel h2{font-size:22px}
 .detail-status-summary{gap:8px;padding:12px}.detail-status-summary .status-pill{font-size:10px}
 .module-heading{align-items:flex-start;gap:12px;flex-wrap:wrap}
 .module-heading h1{font-size:28px}.module-heading p:last-child{font-size:13px}
 .request-date{max-width:none}
}
</style>

<style scoped>
.module-heading-actions{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.module-heading-actions .primary-button{min-height:38px;padding:0 12px;box-shadow:none;font-size:12px;font-weight:600}
.workspace-search-row{display:flex;align-items:center;gap:12px}
.workspace-search-row .module-search{flex:1;min-width:0}
.workspace-result-count{flex-shrink:0;color:#687e90;font-size:11px;white-space:nowrap}
@media(max-width:620px){.workspace-search-row{align-items:stretch;flex-direction:column;gap:8px}.workspace-result-count{align-self:flex-end}}
</style>

<style scoped>
.workspace-back-link{display:none;padding:0;margin:0 40px 24px 0;border:0;background:transparent;color:#0e4567;font:inherit;font-size:12px;cursor:pointer}
@media(max-width:1100px){.workspace-back-link{display:block}}
</style>
