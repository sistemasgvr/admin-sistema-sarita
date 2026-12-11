<template>
  <div>
    <PageBreadcrumb page-title="Movimientos de inventario" :items="breadcrumbItems" />

    <!-- data-tutorial: anclas de la ruta guiada de Soporte (Almacenes › movimientos). -->
    <AppTable data-tutorial="movimientos-tabla" :columns="columns" :rows="rows" row-key="id" :loading="isLoading">
      <template #toolbar>
        <AppListToolbar
          :on-export="exportarListado"
          v-model:search="buscar"
          v-model:filters="dynamicFilters"
          :filter-fields="filterFields"
          search-placeholder="Buscar por glosa, producto, balón..."
          @filter-change="onFiltersChange"
        >
          <template #actions>
            <button
              v-if="canCreate"
              type="button"
              data-tutorial="movimientos-nuevo"
              class="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-500 px-3 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600 sm:px-4"
              title="Nuevo movimiento"
              @click="crearModalOpen = true"
            >
              <AppIcon :name="ICONS.plus" :size="18" />
              <span class="hidden sm:inline">Nuevo movimiento</span>
            </button>
          </template>
        </AppListToolbar>
      </template>

      <template #cell-fecha="{ value }">
        <p class="font-medium text-gray-800 dark:text-white/90">{{ formatDateTime(value as string) }}</p>
      </template>

      <template #cell-naturaleza="{ value }">
        <AppBadge
          size="sm"
          :color="value === 'PRODUCTO' ? 'primary' : 'success'"
        >
          {{ value === 'PRODUCTO' ? 'Producto' : 'Balón' }}
        </AppBadge>
      </template>

      <template #cell-nombre_tipo_movimiento="{ value }">
        <ListaOpcionBadge :value="value as string" />
      </template>

      <template #cell-producto_balon="{ row }">
        <div>
          <p class="font-medium text-gray-800 dark:text-white/90">
            {{ row.nombre_producto ?? row.numero_serie_balon ?? '—' }}
          </p>
          <p v-if="row.nombre_cliente" class="text-xs text-gray-500 dark:text-gray-400">
            {{ row.nombre_cliente }}
          </p>
        </div>
      </template>

      <template #cell-cantidad="{ value }">
        <span class="tabular-nums font-medium">{{ value }}</span>
      </template>

      <template #cell-almacenes="{ row }">
        <div class="text-sm">
          <p v-if="row.nombre_almacen_origen" class="text-gray-600 dark:text-gray-400">
            {{ row.nombre_almacen_origen }}
          </p>
          <p v-if="row.nombre_almacen_destino" class="text-xs text-gray-500 dark:text-gray-400">
            → {{ row.nombre_almacen_destino }}
          </p>
          <p v-else-if="row.nombre_cliente" class="text-xs text-gray-500 dark:text-gray-400">
            → {{ row.nombre_cliente }} <span class="text-gray-400">(cliente)</span>
          </p>
          <span v-else-if="!row.nombre_almacen_origen" class="text-xs text-gray-400">—</span>
        </div>
      </template>

      <template #cell-documento_origen="{ row }">
        <RouterLink
          v-if="documentoOrigenTo(row)"
          :to="documentoOrigenTo(row)!"
          class="text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
        >
          {{ formatDocumentoOrigenLabel(row.nombre_tipo_documento_origen, row.id_documento_origen) }}
        </RouterLink>
        <span v-else class="text-sm text-gray-500 dark:text-gray-400">
          {{ formatDocumentoOrigenLabel(row.nombre_tipo_documento_origen, row.id_documento_origen) }}
        </span>
      </template>

      <template #cell-glosa="{ value }">
        <p class="max-w-[12rem] truncate text-sm text-gray-500 dark:text-gray-400" :title="String(value ?? '')">
          {{ value ?? '—' }}
        </p>
      </template>

      <template #cell-estado="{ row }">
        <AppBadge :color="row.estado === 1 ? 'success' : 'error'">
          {{ row.estado === 1 ? 'Activo' : 'Anulado' }}
        </AppBadge>
      </template>

      <template #actions="{ row }">
        <div class="inline-flex items-center justify-end gap-1.5">
          <button
            v-if="canDelete && row.estado === 1 && row.puede_anular"
            type="button"
            data-tutorial="movimientos-anular"
            title="Anular movimiento"
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 text-gray-600 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
            @click="openAnular(row)"
          >
            <AppIcon :name="ICONS.ban" :size="15" />
          </button>
        </div>
      </template>

      <template #footer>
        <AppPagination
          v-model:pagina="pagina"
          v-model:limite="limite"
          :meta="inventarioQuery.data.value?.meta"
          :disabled="isLoading"
        />
      </template>
    </AppTable>

    <InventarioMovimientoCrearModal v-model="crearModalOpen" :prefill="crearPrefill" />

    <AppModal v-model="anularModalOpen" title="Anular movimiento" size="sm">
      <p class="text-sm text-gray-600 dark:text-gray-400">
        ¿Confirmas que deseas anular este movimiento de inventario?
      </p>
      <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
        Esta acción no se puede deshacer.
      </p>

      <template #footer>
        <button
          type="button"
          class="flex w-full justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 sm:w-auto"
          :disabled="anularMutation.isPending.value"
          @click="anularModalOpen = false"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="flex w-full justify-center rounded-lg bg-error-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-error-600 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
          :disabled="anularMutation.isPending.value"
          @click="confirmAnular"
        >
          {{ anularMutation.isPending.value ? 'Anulando...' : 'Anular movimiento' }}
        </button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { seccionCruzada } from '@/shared/utils/excelResumen'
import { exportarListadoExcel, textoLista } from '@/shared/utils/exportarListadoExcel'
import { inventarioMovimientosService } from '@/modules/inventario/services/inventario-movimientos.service'

import { computed, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { useTutorialAutoStart } from '@/modules/soporte/composables/useTutorialAutoStart'
import { createInventarioMovimientosTutorial } from '@/modules/soporte/tutorials/inventario-movimientos.tutorial'
import { useInventarioMovimientosQuery } from '../composables/useInventarioMovimientosQuery'
import { useEliminarInventarioMovimientoMutation } from '../composables/useInventarioMovimientoMutations'
import type { InventarioMovimientoListItem, InventarioMovimientoFilters } from '../interfaces/inventario-movimiento.interface'
import {
  formatDocumentoOrigenLabel,
  resolveDocumentoOrigenRoute,
} from '../utils/documentoOrigenRoute'
import PageBreadcrumb from '@/modules/admin/components/PageBreadcrumb.vue'
import InventarioMovimientoCrearModal, {
  type InventarioMovimientoPrefill,
} from '../components/InventarioMovimientoCrearModal.vue'
import {
  AppBadge,
  AppListToolbar,
  AppModal,
  AppPagination,
  AppTable,
  ListaOpcionBadge,
} from '@/shared/components'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ICONS } from '@/shared/constants/icons'
import { PermisoBanderas } from '@/shared/constants/permissions'
import { formatDateTime } from '@/shared/utils/date'
import type { DynamicFilterFieldDef, DynamicFilterValues } from '@/shared/interfaces/dynamic-filter.interface'
import type { TableColumn } from '@/shared/interfaces/table.interface'

const breadcrumbItems = [
  { label: 'Inventario', path: '/admin/inventario' },
  { label: 'Movimientos' },
]

const authStore = useAuthStore()
const route = useRoute()
const router = useRouter()

const dynamicFilters = ref<DynamicFilterValues>({})
const buscar = ref('')
const pagina = ref(1)
const limite = ref(10)

const filters = ref<InventarioMovimientoFilters>({
  buscar: '',
  pagina: 1,
  limite: 10,
})

const inventarioQuery = useInventarioMovimientosQuery(filters)
const anularMutation = useEliminarInventarioMovimientoMutation()

const crearModalOpen = ref(false)
const crearPrefill = ref<InventarioMovimientoPrefill | null>(null)

useTutorialAutoStart('inventario-movimientos', createInventarioMovimientosTutorial)
const anularModalOpen = ref(false)
const movimientoToAnular = ref<InventarioMovimientoListItem | null>(null)

function parsePrefillFromQuery(): InventarioMovimientoPrefill | null {
  const tipoRaw = String(route.query.tipo ?? '').toUpperCase()
  const tipo =
    tipoRaw === 'AJUSTE' || tipoRaw === 'TRASLADO' ? tipoRaw : undefined
  const idProducto = Number(route.query.idProducto)
  const idAlmacen = Number(route.query.idAlmacen)
  const idBalon = Number(route.query.idBalon)
  if (!tipo && !idProducto && !idAlmacen && !idBalon) return null
  return {
    tipo,
    naturaleza: idBalon ? 'BALON' : 'PRODUCTO',
    idProducto: Number.isFinite(idProducto) && idProducto > 0 ? idProducto : undefined,
    idAlmacen: Number.isFinite(idAlmacen) && idAlmacen > 0 ? idAlmacen : undefined,
  }
}

function consumeQueryPrefill() {
  const prefill = parsePrefillFromQuery()
  if (!prefill?.tipo) return
  crearPrefill.value = prefill
  crearModalOpen.value = true
  const nextQuery = { ...route.query }
  delete nextQuery.tipo
  void router.replace({ query: nextQuery })
}

watch(
  () => route.query,
  () => {
    consumeQueryPrefill()
  },
  { immediate: true },
)

watch(crearModalOpen, (open) => {
  if (!open) crearPrefill.value = null
})

const canCreate = computed(() =>
  authStore.hasPermission(PermisoBanderas.INVENTARIO_MOVIMIENTOS_CREAR),
)
const canDelete = computed(() =>
  authStore.hasPermission(PermisoBanderas.INVENTARIO_MOVIMIENTOS_ELIMINAR),
)

function documentoOrigenTo(row: InventarioMovimientoListItem) {
  return resolveDocumentoOrigenRoute(
    row.nombre_tipo_documento_origen,
    row.id_documento_origen,
  )
}

const isLoading = computed(() => inventarioQuery.isFetching.value)
const rows = computed(() => inventarioQuery.data.value?.data ?? [])

const filterFields = computed<DynamicFilterFieldDef[]>(() => [
  {
    key: 'naturaleza',
    label: 'Naturaleza',
    type: 'select',
    placeholder: 'Todos',
    options: [
      { value: 'PRODUCTO', label: 'Producto' },
      { value: 'BALON', label: 'Balón' },
    ],
  },
  {
    key: 'fechaDesde',
    label: 'Desde',
    type: 'date',
  },
  {
    key: 'fechaHasta',
    label: 'Hasta',
    type: 'date',
  },
])

const columns: TableColumn[] = [
  { key: 'fecha', label: 'Fecha', mobile: 'primary' },
  { key: 'naturaleza', label: 'Naturaleza', mobile: 'badge' },
  { key: 'nombre_tipo_movimiento', label: 'Tipo movimiento' },
  { key: 'producto_balon', label: 'Producto / Balón' },
  { key: 'cantidad', label: 'Cantidad', align: 'right' },
  { key: 'almacenes', label: 'Almacén origen → destino / cliente' },
  { key: 'documento_origen', label: 'Documento origen' },
  { key: 'glosa', label: 'Glosa' },
  { key: 'estado', label: 'Estado' },
]

function syncFilters() {
  const active = dynamicFilters.value
  const idProducto = Number(route.query.idProducto)
  const idBalon = Number(route.query.idBalon)
  const idAlmacen = Number(route.query.idAlmacen)
  const naturalezaQuery = String(route.query.naturaleza ?? '').toUpperCase()
  const naturalezaFromQuery =
    naturalezaQuery === 'PRODUCTO' || naturalezaQuery === 'BALON'
      ? naturalezaQuery
      : undefined

  filters.value = {
    buscar: buscar.value.trim(),
    pagina: pagina.value,
    limite: limite.value,
    naturaleza:
      (active.naturaleza as InventarioMovimientoFilters['naturaleza']) ||
      naturalezaFromQuery ||
      undefined,
    fechaDesde: active.fechaDesde ? String(active.fechaDesde) : undefined,
    fechaHasta: active.fechaHasta ? String(active.fechaHasta) : undefined,
    idProducto: Number.isFinite(idProducto) && idProducto > 0 ? idProducto : undefined,
    idBalon: Number.isFinite(idBalon) && idBalon > 0 ? idBalon : undefined,
    idAlmacen: Number.isFinite(idAlmacen) && idAlmacen > 0 ? idAlmacen : undefined,
  }
}

function onFiltersChange() {
  pagina.value = 1
  syncFilters()
}

let buscarTimeout: ReturnType<typeof setTimeout> | undefined
watch(buscar, () => {
  clearTimeout(buscarTimeout)
  buscarTimeout = setTimeout(() => {
    pagina.value = 1
    syncFilters()
  }, 350)
})

watch([pagina, limite], () => {
  syncFilters()
})

watch(
  () => [route.query.idProducto, route.query.idBalon, route.query.idAlmacen, route.query.naturaleza],
  () => {
    syncFilters()
  },
)

function openAnular(row: InventarioMovimientoListItem) {
  movimientoToAnular.value = row
  anularModalOpen.value = true
}

async function confirmAnular() {
  const row = movimientoToAnular.value
  const userId = authStore.user?.id
  if (!row || !userId) return

  await anularMutation.mutateAsync({ id: row.id, idUsuarioAuditoria: userId })
  anularModalOpen.value = false
}

// Reporte simple de todas las páginas, con los filtros actuales del listado.
const exportarListado = () =>
  exportarListadoExcel({
    nombre: 'Movimientos de inventario',
    listar: inventarioMovimientosService.listar,
    filtros: filters.value,
    campos: [
      ['fecha', 'Fecha', 'fechaHora'],
      ['naturaleza', 'Naturaleza', 'lista'],
      ['nombre_tipo_movimiento', 'Tipo de movimiento', 'lista'],
      ['nombre_tipo_producto', 'Tipo de producto', 'lista'],
      ['codigo_producto', 'Código', 'texto'],
      ['nombre_producto', 'Producto'],
      ['numero_serie_balon', 'Serie cilindro', 'texto'],
      ['cantidad', 'Cantidad', 'numero'],
      ['nombre_unidad_medida', 'Unidad', 'lista'],
      ['nombre_almacen_origen', 'Almacén origen'],
      ['nombre_almacen_destino', 'Almacén destino'],
      ['stock_anterior', 'Stock anterior', 'numero'],
      ['stock_nuevo', 'Stock nuevo', 'numero'],
      ['nombre_cliente', 'Cliente'],
      ['numero_documento_cliente', 'Doc. cliente', 'texto'],
      ['nombre_tipo_documento_origen', 'Tipo de documento', 'lista'],
      ['codigo_documento_origen', 'Documento', 'texto'],
      ['importe_linea', 'Importe', 'importe'],
      ['moneda_documento', 'Moneda'],
      ['glosa', 'Glosa'],
      ['nombre_usuario_creacion', 'Usuario'],
    ],
    resumen: {
      agrupar: [
        ['naturaleza', 'Naturaleza'],
        ['nombre_tipo_movimiento', 'Tipo de movimiento'],
      ],
      secciones: (rows) => [
        seccionCruzada(rows, {
          titulo: 'Cantidad movida por producto',
          nota: 'Suma de cantidades por naturaleza del movimiento (entrada / salida / traslado).',
          columna: 'Producto',
          fila: (r) => [r.codigo_producto, r.nombre_producto].filter(Boolean).join(' — '),
          columnaClave: (r) => textoLista(r.naturaleza),
          valor: (r) => Number(r.cantidad) || 0,
          numFmt: '#,##0.##',
          limite: 50,
        }),
      ],
    },
  })
</script>
