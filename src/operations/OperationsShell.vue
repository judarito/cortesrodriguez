<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { House, Users, FileText, CreditCard, Files, ChartNoAxesCombined, ShieldCheck, Settings, LayoutGrid, Link, MessageSquare, Copy, Bell, PanelLeftClose, LogOut } from 'lucide-vue-next'
import LanguageToggle from '../shared/components/LanguageToggle.vue'
import logoUrl from '../assets/logo-cortes-rodriguez.png'
import { sharedText } from '../lib/translations.js'

const props = defineProps({
  brandSubtitle: { type: String, default: 'Operaciones' },
  breadcrumbLabel: { type: String, default: 'Operaciones' },
  currentPage: { type: String, default: '' },
  activePage: { type: String, default: '' },
  locale: { type: String, default: 'es' },
  userName: { type: String, default: '' },
  userRole: { type: String, default: '' },
  menuLabel: { type: String, default: '' },
  secondaryMenuLabel: { type: String, default: 'Administración' },
  logoutLabel: { type: String, default: '' },
  searchPlaceholder: { type: String, default: '' },
  menuItems: { type: Array, default: () => [] },
  showSearch: { type: Boolean, default: true },
  detailOpen: { type: Boolean, default: false },
})
const emit = defineEmits(['select', 'logout', 'update:locale', 'close-detail'])
const mobileMenuOpen = ref(false)
const detailPanel = ref(null)
const groups = computed(() => [...new Set(props.menuItems.map((item) => item.group).filter(Boolean))])
const activeGroup = computed(() => props.menuItems.find((item) => item.label === props.activePage)?.group)
const menuIcons = { Inicio: House, Clientes: Users, Solicitudes: FileText, Pagos: CreditCard, Documentos: Files, Reportes: ChartNoAxesCombined, 'Usuarios y roles': ShieldCheck, Configuración: Settings, 'Servicios y consultas': LayoutGrid, 'Enlaces de agentes': Link, 'Feedback de clientes': MessageSquare, 'Preguntas similares': Copy, 'Excepciones de notificaciones': Bell }
const groupIcons = [FileText, ShieldCheck, LayoutGrid, ChartNoAxesCombined]
let detailTrigger = null
watch(() => props.detailOpen, async (open) => {
  if (open) detailTrigger = document.activeElement
  await nextTick()
  if (open) detailPanel.value?.focus({ preventScroll: true })
  else if (detailTrigger?.isConnected) detailTrigger.focus({ preventScroll: true })
})
const initials = computed(() => {
  const name = props.userName.trim()
  if (name.includes('@')) return name.split('@')[0].slice(0, 2).toUpperCase()
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
})
const effectiveMenuLabel = computed(() => props.menuLabel || sharedText(props.locale, 'mainMenu'))
const effectiveLogoutLabel = computed(() => props.logoutLabel || sharedText(props.locale, 'signOut'))
const effectiveSearchPlaceholder = computed(() => props.searchPlaceholder || sharedText(props.locale, 'searchPlatform'))

function select(item) {
  mobileMenuOpen.value = false
  emit('select', item)
}
function groupLabel(group) {
  if (props.locale !== 'en') return group
  return { Operación: 'Operations', Administración: 'Administration', 'Configuración comercial': 'Commercial setup', 'Calidad y comunicación': 'Quality & communication' }[group] || group
}
</script>

<template>
  <main :class="['operations-shell', { 'has-workspace-detail': detailOpen }]">
    <aside class="operations-rail" :aria-label="locale === 'en' ? 'Workspaces' : 'Espacios de trabajo'">
      <img :src="logoUrl" alt="Cortés Rodríguez Asesores" />
      <button v-for="(group, index) in groups" :key="group" type="button" :class="{ active: activeGroup === group }" :title="groupLabel(group)" :aria-label="groupLabel(group)" @click="select(menuItems.find((item) => item.group === group))">
        <component :is="groupIcons[index] || LayoutGrid" :size="18" aria-hidden="true" />
        <small>{{ groupLabel(group).split(' ')[0] }}</small>
      </button>
      <PanelLeftClose class="rail-bottom" :size="18" aria-hidden="true" />
    </aside>
    <aside class="operations-sidebar">
      <div class="sidebar-head">
        <div class="sidebar-brand">
          <img class="brand-logo" :src="logoUrl" alt="Cortés Rodríguez Asesores" />
          <span><strong>{{ brandSubtitle }}</strong><small>{{ locale === 'en' ? 'Workspace' : 'Espacio de trabajo' }}</small></span>
        </div>
        <button class="mobile-menu-toggle" type="button" :aria-expanded="mobileMenuOpen" aria-controls="operations-navigation" @click="mobileMenuOpen = !mobileMenuOpen">
          <span aria-hidden="true">☰</span><span>{{ effectiveMenuLabel }}</span>
        </button>
      </div>

      <nav id="operations-navigation" :class="{ open: mobileMenuOpen }" :aria-label="effectiveMenuLabel">
        <template v-for="(item, index) in menuItems" :key="item.permission || item.label">
          <div v-if="item.group && (index === 0 || item.group !== menuItems[index - 1]?.group)" class="sidebar-label sidebar-group-label">{{ groupLabel(item.group) }}</div>
          <a v-if="item.href" :href="item.href" :aria-current="activePage === item.label ? 'page' : undefined" :class="['operations-menu-item', { active: activePage === item.label }]">
            <span class="menu-icon"><component :is="menuIcons[item.label] || LayoutGrid" :size="17" aria-hidden="true" /></span><span>{{ item.displayLabel || item.label }}</span>
          </a>
          <button v-else type="button" :aria-current="activePage === item.label ? 'page' : undefined" :class="['operations-menu-item', { active: activePage === item.label }]" @click="select(item)">
            <span class="menu-icon"><component :is="menuIcons[item.label] || LayoutGrid" :size="17" aria-hidden="true" /></span><span>{{ item.displayLabel || item.label }}</span>
            <span v-if="item.badge" class="menu-count">{{ item.badge }}</span>
          </button>
        </template>
      </nav>
      <div class="sidebar-profile">
        <div class="avatar avatar-small">{{ initials }}</div>
        <div><strong>{{ userName }}</strong><span>{{ userRole }}</span></div>
        <button type="button" :aria-label="effectiveLogoutLabel" :title="effectiveLogoutLabel" @click="emit('logout')"><LogOut :size="17" aria-hidden="true" /></button>
      </div>
    </aside>

    <section class="operations-content">
      <header class="operations-topbar">
        <div class="breadcrumb"><span>{{ breadcrumbLabel }}</span><b>/</b><strong>{{ currentPage }}</strong></div>
        <div class="topbar-actions">
          <LanguageToggle :model-value="locale" @update:model-value="emit('update:locale', $event)" />
          <label v-if="showSearch" class="search-box"><span aria-hidden="true">⌕</span><input :aria-label="effectiveSearchPlaceholder" :placeholder="effectiveSearchPlaceholder" /></label>
          <slot name="topbar-actions" />
        </div>
      </header>
      <div class="operations-workspace">
        <div class="operations-workspace-main"><slot /></div>
        <aside v-if="detailOpen && $slots.detail" ref="detailPanel" class="operations-workspace-detail" @keydown.esc="emit('close-detail')" tabindex="-1" :aria-label="locale === 'en' ? 'Record detail' : 'Detalle del registro'"><slot name="detail" /></aside>
      </div>
    </section>
  </main>
</template>

<style>
.operations-shell{display:flex;min-height:100vh;color:#182d3d;background:#f4f7fa}
.operations-rail{position:sticky;top:0;display:flex;flex-direction:column;align-items:center;gap:24px;width:64px;height:100dvh;flex:0 0 64px;padding:22px 7px;background:#08283f;color:#b1c8d6}
.operations-rail>img{width:35px;height:38px;object-fit:contain;border-radius:7px;background:#fff;margin-bottom:16px}
.operations-rail button{display:flex;flex-direction:column;align-items:center;gap:7px;width:50px;padding:10px 3px;border:0;border-radius:7px;color:inherit;background:transparent;cursor:pointer}
.operations-rail button.active{color:#fff;background:#28526b}
.operations-rail small{max-width:48px;overflow:hidden;text-overflow:ellipsis;font-size:9px}
.rail-bottom{margin-top:auto}
.operations-shell .operations-sidebar{position:sticky;top:0;width:220px;height:100dvh;display:flex;flex-direction:column;flex-shrink:0;padding:24px 12px 16px;color:#4b6273;background:#fff;border-right:1px solid #dee6ed;box-shadow:none;overflow-y:auto;scrollbar-width:thin}
.sidebar-brand{display:flex;align-items:center;gap:10px;margin:0 10px 26px;color:#182d3d}
.sidebar-brand .brand-logo{display:none}
.sidebar-brand>span{display:flex;flex-direction:column-reverse;gap:9px;font-size:16px}
.sidebar-brand small{font-size:11px;color:#687e90;font-weight:400}
.sidebar-label{margin:0 12px 8px;color:#627887;font-size:9px;font-weight:600;letter-spacing:.1em;text-transform:uppercase}
.sidebar-group-label{margin-top:26px}
.sidebar-group-label:first-child{margin-top:0}
.operations-sidebar nav{display:grid;gap:3px;margin-bottom:24px}
.operations-menu-item{position:relative;display:flex;align-items:center;gap:9px;width:100%;min-height:38px;padding:8px 10px;border:0;border-radius:6px;color:#4b6273;background:transparent;text-align:left;font:inherit;font-size:12px;text-decoration:none;cursor:pointer;line-height:1.4}
.operations-menu-item:hover{background:#f4f7fa}
.operations-menu-item.active{color:#0e4567;background:#eaf3f6;box-shadow:inset 3px 0 #137c80}
.operations-menu-item.active:before{display:none}
.menu-icon{display:flex;flex:0 0 17px;color:#668292}
.menu-count{margin-left:auto;padding:2px 6px;border-radius:5px;color:#0e4567;background:#d5e8ee;font-size:10px}
.sidebar-profile{display:flex;align-items:center;gap:9px;margin-top:auto;padding:17px 0 0;border-top:1px solid #dee6ed}
.sidebar-profile>div:nth-child(2){display:grid;gap:4px;min-width:0;flex:1}
.sidebar-profile strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#182d3d;font-size:12px}
.sidebar-profile span{color:#586a7a;font-size:10px}
.sidebar-profile button{padding:6px;border:0;background:transparent;color:#587486;cursor:pointer}
.operations-content{flex:1;min-width:0;padding:0}
.operations-topbar{display:flex;align-items:center;justify-content:space-between;gap:18px;height:66px;padding:0 26px;border-bottom:1px solid #dee6ed;background:#fff}
.breadcrumb{display:flex;align-items:center;gap:13px;color:#586a7a;font-size:12px;min-width:0}
.breadcrumb b{font-weight:400}.breadcrumb strong{color:#182d3d}
.topbar-actions{display:flex;align-items:center;gap:16px}
.search-box{display:flex;align-items:center;gap:8px;width:210px;padding:0 10px;min-height:34px;border:1px solid #dee6ed;border-radius:6px;color:#687e90}
.search-box input{width:100%;min-width:0;min-height:32px;padding:0;border:0;box-shadow:none;font-size:12px}
.avatar{display:grid;place-items:center;width:32px;height:32px;flex-shrink:0;border-radius:50%;color:#315773;background:#deebf4;font-size:11px;font-weight:700}
.avatar-small{width:30px;height:30px}
.operations-workspace{display:flex;align-items:flex-start;min-height:calc(100dvh - 66px)}
.operations-workspace-main{flex:1;min-width:0;padding:26px}
.operations-workspace-detail{position:sticky;top:0;width:46%;flex:0 0 46%;height:100dvh;overflow:auto;overscroll-behavior:contain;border-left:1px solid #c9d9e3;background:#fff;box-shadow:-8px 0 24px #092d4807;outline:0}
.operations-shell button:focus-visible,.operations-shell a:focus-visible{outline:2px solid #137c80;outline-offset:3px}
.mobile-menu-toggle{display:none}
@media(min-width:1101px){.has-workspace-detail .search-box{display:none}}
@media(max-width:1300px){.operations-rail{width:54px;flex-basis:54px}.operations-shell .operations-sidebar{width:200px}.operations-workspace-main{padding:22px}}
@media(max-width:1100px){
 .has-workspace-detail .operations-workspace-main{display:none}
 .operations-workspace-detail{position:relative;top:auto;width:100%;flex-basis:100%;height:auto;min-height:calc(100dvh - 66px);border-left:0;overflow:visible}
 .search-box{display:none}
}
@media(max-width:720px){
 .operations-shell{display:block}.operations-rail{display:none}
 .operations-shell .operations-sidebar{position:relative;width:100%;height:auto;overflow:visible;padding:12px 16px}
 .sidebar-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
 .sidebar-brand{margin:0}.sidebar-brand .brand-logo{display:block;width:36px;height:36px;object-fit:contain}
 .sidebar-brand>span{flex-direction:column;gap:2px;font-size:13px}.sidebar-brand small{font-size:10px}
 .mobile-menu-toggle{display:inline-flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid #dee6ed;border-radius:6px;background:#fff;color:#0e4567;font:inherit;font-size:12px;cursor:pointer}
 .operations-sidebar nav{display:none;margin:20px 0 12px}.operations-sidebar nav.open{display:grid}
 .sidebar-group-label{display:block;margin-top:18px}
 .sidebar-profile{display:none}.operations-sidebar:has(nav.open) .sidebar-profile{display:flex}
 .operations-topbar{height:60px;padding:0 16px}.breadcrumb{font-size:11px;gap:7px}.topbar-actions{gap:10px}
 .operations-workspace-main{padding:22px 16px}.operations-workspace{min-height:calc(100dvh - 132px)}
}
</style>
