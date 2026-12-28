<script setup>
import { onMounted, onUpdated, ref } from 'vue'
import { sharedText } from '../../lib/translations.js'

defineProps({
  title: { type: String, default: '' },
  description: { type: String, default: '' },
  count: { type: [Number, String], default: null },
  page: { type: Number, default: 1 },
  totalPages: { type: Number, default: 1 },
  locale: { type: String, default: 'es' },
  loading: { type: Boolean, default: false },
  empty: { type: Boolean, default: false },
  emptyText: { type: String, default: 'No encontramos registros.' },
  skeletonRows: { type: Number, default: 5 },
  variant: { type: String, default: 'table' },
  compact: { type: Boolean, default: false },
})

defineEmits(['previous', 'next'])

const listViewRoot = ref(null)
const columnCount = ref(6)

function syncResponsiveLabels() {
  const root = listViewRoot.value
  if (!root) return
  const headers = [...root.querySelectorAll('.list-view-table thead th')]
  if (headers.length) columnCount.value = headers.length
  root.querySelectorAll('.list-view-table tbody tr').forEach((row) => {
    [...row.children].forEach((cell, index) => {
      if (cell.tagName === 'TD' && headers[index]) cell.dataset.label = headers[index].textContent.trim()
    })
  })
}

onMounted(syncResponsiveLabels)
onUpdated(syncResponsiveLabels)
</script>

<template>
  <section :style="{ '--list-columns': Math.min(columnCount, 5) }" ref="listViewRoot" :class="['list-view panel', 'list-view-option-b', `list-view-${variant}`, { 'list-view-compact': compact }]">
    <header v-if="title || description || count !== null || $slots.actions" class="list-view-header">
      <div>
        <div v-if="count !== null" class="list-view-summary"><strong>{{ count }}</strong><span>{{ sharedText(locale, 'recordsFound') }}</span></div>
        <h2 v-if="title">{{ title }}</h2>
        <p v-if="description">{{ description }}</p>
      </div>
      <div class="list-view-header-actions"><slot name="actions" /></div>
    </header>
    <div v-if="$slots.toolbar" class="list-view-toolbar"><slot name="toolbar" /></div>
    <div v-if="loading" class="list-view-skeleton" role="status" aria-busy="true" :aria-label="sharedText(locale, 'loadingList')">
      <div v-for="row in skeletonRows" :key="row" class="list-view-skeleton-row">
        <span v-for="column in columnCount" :key="column" :class="['skeleton-bar', `skeleton-bar-${column % 3}`]"></span>
      </div>
    </div>
    <div v-else class="table-wrap list-view-table">
      <table>
        <thead><tr><slot name="columns" /></tr></thead>
        <tbody>
          <slot name="rows" />
          <tr v-if="empty"><td class="empty-row" :colspan="columnCount">{{ emptyText }}</td></tr>
        </tbody>
      </table>
    </div>
    <footer class="list-view-pagination">
      <span>{{ sharedText(locale, 'page') }} {{ page }} {{ sharedText(locale, 'of') }} {{ totalPages }}</span>
      <div><button type="button" :disabled="page <= 1 || loading" @click="$emit('previous')">{{ sharedText(locale, 'previous') }}</button><button type="button" :disabled="page >= totalPages || loading" @click="$emit('next')">{{ sharedText(locale, 'next') }}</button></div>
    </footer>
  </section>
</template>

<style>
.operations-shell .list-view.panel,.list-view{width:100%;min-width:0;overflow:hidden;padding:0;border:1px solid #dee6ed;border-radius:8px;background:#fff;box-shadow:none;color:#304a62;container-type:inline-size}
.list-view-header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 17px;border-bottom:1px solid #e8eef3}
.list-view-header h2{margin:0 0 5px;color:#183955;font-size:16px;letter-spacing:-.02em}
.list-view-header p{margin:0;color:#687e90;font-size:12px;line-height:1.5}
.list-view-summary{display:flex;align-items:baseline;gap:6px;margin-bottom:6px;color:#687e90;font-size:12px}
.list-view-summary strong{color:#0e4567;font-size:20px}
.list-view-header-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.list-view-toolbar{padding:16px 17px;border-bottom:1px solid #dee6ed;background:#f8fafc}
.list-view-table{width:100%;overflow:auto;margin:0}
.list-view .list-view-table table{min-width:0;width:100%;border-collapse:collapse;text-align:left}
.list-view .list-view-table th{padding:13px 16px;border-bottom:1px solid #dee6ed;background:#f8fafc;color:#586e80;font-size:11px;font-weight:600;white-space:nowrap}
.list-view .list-view-table td{padding:16px;border-bottom:1px solid #e8eef3;color:#405b72;font-size:13px;line-height:1.5;vertical-align:middle}
.list-view .list-view-table th:first-child,.list-view .list-view-table td:first-child{padding-left:17px}
.list-view-table tbody tr:last-child td{border-bottom:0}
.list-view-table tbody tr:hover{background:#f7fafc}
.list-view-table tbody tr.is-selected{background:#edf6f8}
.list-view-table tbody tr.is-selected td:first-child{box-shadow:inset 3px 0 #137c80}
.list-view-table td:empty:before{content:'—';color:#8291a5}
.list-view-table .empty-row::before{display:none}
.list-view-table .empty-row{padding:32px 16px;text-align:center;color:#687e90}
.list-view-pagination{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:15px 17px;border-top:1px solid #dee6ed;color:#687e90;font-size:12px}
.list-view-pagination>div{display:flex;gap:8px}
.list-view-pagination button{padding:8px 10px;border:1px solid #dce5ed;border-radius:6px;color:#0e4567;background:#fff;font:inherit;font-size:12px;cursor:pointer}
.list-view-pagination button:disabled{opacity:.45;cursor:not-allowed}
.list-view-pagination button:not(:disabled):hover{background:#eaf3f6}
.list-view button:focus-visible,.list-view a:focus-visible{outline:2px solid #137c80;outline-offset:3px}
.list-view-skeleton{display:grid;padding:0 17px}
.list-view-skeleton-row{display:grid;grid-template-columns:repeat(var(--list-columns,5),minmax(0,1fr));gap:14px;align-items:center;padding:22px 0;border-bottom:1px solid #edf1f5}
.skeleton-bar{display:block;height:11px;border-radius:20px;background:linear-gradient(90deg,#edf1f5 25%,#f8fafc 50%,#edf1f5 75%);background-size:200% 100%;animation:skeleton-shimmer 1.3s ease-in-out infinite}
.skeleton-bar-0{width:72%}.skeleton-bar-1{width:52%}.skeleton-bar-2{width:86%}
.list-view-compact .list-view-secondary{display:none}
/* Existing consumers can still explicitly request cards. */
.list-view-cards .list-view-table{padding:16px}
.list-view-cards table,.list-view-cards tbody{display:block}
.list-view-cards thead{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
.list-view-cards tbody tr{display:grid;grid-template-columns:repeat(var(--list-columns,5),minmax(0,1fr));gap:16px;margin-bottom:12px;padding:18px;border:1px solid #dee6ed;border-radius:8px}
.list-view.list-view-cards .list-view-table td{display:flex;flex-direction:column;gap:5px;padding:0;border:0;min-width:0;overflow-wrap:anywhere}
.list-view-cards td::before{content:attr(data-label);color:#687e90;font-size:11px}
.list-view-cards tr:has(.empty-row){display:block}
@container(max-width:480px){
 .list-view-header{align-items:flex-start;flex-wrap:wrap}
 .list-view-table table,.list-view-table tbody{display:block}
 .list-view-table thead{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
 .list-view-table tbody tr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;padding:17px;border-bottom:1px solid #dee6ed}
 .list-view .list-view-table td{display:flex;flex-direction:column;gap:5px;min-width:0;padding:0;border:0;overflow-wrap:anywhere}
 .list-view-table td::before{content:attr(data-label);color:#687e90;font-size:10px;font-weight:600}
 .list-view .list-view-table td:first-child{grid-column:1/-1;padding-left:0}
 .list-view-table tbody tr.is-selected{box-shadow:inset 3px 0 #137c80}
 .list-view-table tbody tr.is-selected td:first-child{box-shadow:none}
 .list-view-table tr:has(.empty-row){display:block}
 .list-view-compact .list-view-secondary{display:none}
}
@keyframes skeleton-shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
@media(prefers-reduced-motion:reduce){.skeleton-bar{animation:none}}
</style>
