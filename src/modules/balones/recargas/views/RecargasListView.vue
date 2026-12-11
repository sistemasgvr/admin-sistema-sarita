<template>
  <div>
    <PageBreadcrumb
      v-if="!embedded"
      page-title="Recargas"
      :items="breadcrumbItems"
    />

    <AppTable :columns="columns" :rows="rows" row-key="id" :loading="isLoading">
      <template #toolbar>
        <AppListToolbar
          :on-export="exportarListado"
          v-model:search="buscar"
          v-model:filters="dynamicFilters"
          :filter-fields="filterFields"
          search-placeholder="Cilindro, cliente o comprobante..."
          @filter-change="onFiltersChange"
        >
          <template #actions>
            <RouterLink
              v-if="canCreate"
              :to="{ name: 'admin-ventas-pos', query: { tab: 'recarga' } }"
              class="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600"
            >
              <AppIcon :name="ICONS.plus" :size="18" />
              Recargar balón
            </RouterLink>
          </template>
        </AppListToolbar>
      </template>

      <template #cell-vigencia="{ row }">
        <DateRangeBadges
          :from="row.fecha_salida_almacen"
          :to="row.fecha_llegada_almacen"
        />
      </template>

      <template #cell-codigo_balon="{ value }">
        <p class="font-medium text-gray-800 dark:text-white/90">{{ value }}</p>
      </template>

      <template #cell-nombre_producto="{ value }">
        <span v-if="value">{{ value }}</span>
        <span v-else class="text-gray-400">—</span>
      </template>

      <template #cell-tipo_recarga_nombre="{ value }">
        <AppBadge v-if="value === 'CLIENTE'" color="primary">Mostrador</AppBadge>
        <AppBadge v-else-if="value === 'PLANTA_EXTERNA'" color="warning">Planta ext.</AppBadge>
        <span v-else class="text-gray-400">—</span>
      </template>

      <template #cell-nombre_cliente="{ value }">
        <span v-if="value">{{ value }}</span>
        <span v-else class="text-gray-400">—</span>
      </template>

      <template #cell-documentos="{ row }">
        <div class="space-y-0.5 text-sm text-gray-600 dark:text-gray-400">
          <p v-if="row.tipo_recarga_nombre === 'PLANTA_EXTERNA'" class="whitespace-nowrap">
            GRE: {{ formatDocumento(row.serie_guia_salida, row.numero_guia_salida) }}
          </p>
          <p class="whitespace-nowrap">
            {{ row.tipo_recarga_nombre === 'CLIENTE' ? 'Comp.' : 'Fac.' }}:
            {{ formatDocumento(row.serie_factura, row.numero_factura) }}
          </p>
        </div>
      </template>

      <template #cell-nombre_almacen="{ value }">
        <span v-if="value">{{ value }}</span>
        <span v-else class="text-gray-400">—</span>
      </template>

      <template #actions="{ row }">
        <div class="inline-flex items-center justify-end gap-1.5">
          <button
            v-if="canView"
            type="button"
            title="Ver detalle"
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 text-gray-600 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
            @click="openDetailModal(row)"
          >
            <AppIcon :name="ICONS.eye" :size="15" />
          </button>
          <AppActionMenu
            :items="actionItemsForRow(row)"
            :execute="(key) => onActionSelect(key, row)"
          />
        </div>
      </template>

      <template #footer>
        <AppPagination
          v-model:pagina="pagina"
          v-model:limite="limite"
          :meta="recargasQuery.data.value?.meta"
          :disabled="isLoading"
        />
      </template>
    </AppTable>

    <MovimientoRecargaDetailModal
      v-model="detailModalOpen"
      :recarga-id="recargaToViewId"
    />

    <AppModal
      v-model="deleteModalOpen"
      title="Eliminar recarga"
      subtitle="Esta acción dará de baja el registro de recarga."
      size="sm"
    >
      <p class="text-sm text-gray-600 dark:text-gray-400">
        ¿Confirmas que deseas eliminar la recarga del cilindro
        <span class="font-medium text-gray-800 dark:text-white/90">
          {{ recargaToDelete?.codigo_balon }}
        </span>
        con salida el
        <span class="font-medium text-gray-800 dark:text-white/90">
          {{ formatListDate(recargaToDelete?.fecha_salida_almacen) }}
        </span>
        ?
      </p>

      <template #footer>
        <button
          type="button"
          class="flex w-full justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-white/[0.03] sm:w-auto"
          :disabled="deleteMutation.isPending.value"
          @click="deleteModalOpen = false"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="flex w-full justify-center rounded-lg bg-error-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-error-600 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
          :disabled="deleteMutation.isPending.value"
          @click="confirmDelete"
        >
          {{ deleteMutation.isPending.value ? 'Eliminando...' : 'Eliminar' }}
        </button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { exportarListadoExcel } from '@/shared/utils/exportarListadoExcel'
import { movimientosRecargaService } from '@/modules/balones/recargas/services/movimientos-recarga.service'

import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import PageBreadcrumb from '@/modules/admin/components/PageBreadcrumb.vue'
import MovimientoRecargaDetailModal from '@/modules/balones/recargas/components/MovimientoRecargaDetailModal.vue'
import DateRangeBadges from '@/modules/balones/components/DateRangeBadges.vue'
import { useDeleteMovimientoRecargaMutation } from '@/modules/balones/recargas/composables/useMovimientoRecargaMutations'
import { useMovimientosRecargaQuery } from '@/modules/balones/recargas/composables/useMovimientosRecargaQuery'
import type {
  MovimientoRecarga,
  MovimientoRecargaListFilters,
} from '@/modules/balones/recargas/interfaces/movimiento-recarga.interface'
import { useBalonesQuery } from '@/modules/balones/cilindros/composables/useBalonesQuery'
import { balonesBreadcrumbItems } from '@/modules/balones/config/balones-breadcrumb'
import { useAlmacenesQuery } from '@/modules/configuracion/almacenes/composables/useAlmacenesQuery'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import {
  AppActionMenu,
  AppBadge,
  AppListToolbar,
  AppModal,
  AppPagination,
  AppTable,
} from '@/shared/components'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ICONS } from '@/shared/constants/icons'
import { PermisoBanderas } from '@/shared/constants/permissions'
import { formatListDate } from '@/shared/utils/date'
import type { ActionMenuItem } from '@/shared/interfaces/action-menu.interface'
import type { DynamicFilterFieldDef, DynamicFilterValues } from '@/shared/interfaces/dynamic-filter.interface'
import type { TableColumn } from '@/shared/interfaces/table.interface'

withDefaults(
  defineProps<{
    embedded?: boolean
  }>(),
  {
    embedded: false,
  },
)

const authStore = useAuthStore()
const router = useRouter()

const buscar = ref('')
const dynamicFilters = ref<DynamicFilterValues>({})
const pagina = ref(1)
const limite = ref(10)

const filters = ref<MovimientoRecargaListFilters>({
  buscar: '',
  pagina: 1,
  limite: 10,
})

const recargasQuery = useMovimientosRecargaQuery(filters)

const balonesFilters = ref({ pagina: 1, limite: 200 })
const balonesQuery = useBalonesQuery(balonesFilters)

const almacenesFilters = ref({ pagina: 1, limite: 200 })
const almacenesQuery = useAlmacenesQuery(almacenesFilters)

const detailModalOpen = ref(false)
const recargaToViewId = ref<number | null>(null)

const deleteModalOpen = ref(false)
const recargaToDelete = ref<MovimientoRecarga | null>(null)
const deleteMutation = useDeleteMovimientoRecargaMutation()

const breadcrumbItems = balonesBreadcrumbItems('Recargas')

const canCreate = computed(() =>
  authStore.hasPermission(PermisoBanderas.MOVIMIENTOS_RECARGA_CREAR),
)
const canView = computed(() =>
  authStore.hasPermission(PermisoBanderas.MOVIMIENTOS_RECARGA_VER),
)
const canEdit = computed(() =>
  authStore.hasPermission(PermisoBanderas.MOVIMIENTOS_RECARGA_EDITAR),
)
const canDelete = computed(() =>
  authStore.hasPermission(PermisoBanderas.MOVIMIENTOS_RECARGA_ELIMINAR),
)

const isLoading = computed(
  () => recargasQuery.isFetching.value || recargasQuery.isLoading.value,
)

const rows = computed(() => recargasQuery.data.value?.data ?? [])

const columns: TableColumn[] = [
  { key: 'vigencia', label: 'Fecha' },
  { key: 'tipo_recarga_nombre', label: 'Tipo' },
  { key: 'codigo_balon', label: 'Cilindro' },
  { key: 'nombre_cliente', label: 'Cliente' },
  { key: 'nombre_producto', label: 'Gas' },
  { key: 'documentos', label: 'Documentos' },
  { key: 'nombre_almacen', label: 'Almacén' },
]

const filterFields = computed<DynamicFilterFieldDef[]>(() => [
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
  {
    key: 'idBalon',
    label: 'Cilindro',
    type: 'select',
    placeholder: 'Seleccionar cilindro',
    disabled: balonesQuery.isLoading.value,
    options: (balonesQuery.data.value?.data ?? []).map((balon) => ({
      value: balon.id,
      label: balon.codigo_balon,
    })),
  },
  {
    key: 'idAlmacen',
    label: 'Almacén',
    type: 'select',
    placeholder: 'Seleccionar almacén',
    disabled: almacenesQuery.isLoading.value,
    options: (almacenesQuery.data.value?.data ?? []).map((almacen) => ({
      value: almacen.id,
      label: almacen.nombre,
    })),
  },
])

const formatDocumento = (serie?: string | null, numero?: string | null) => {
  if (!serie && !numero) return '—'
  if (serie && numero) return `${serie}-${numero}`
  return serie || numero || '—'
}

let buscarTimeout: ReturnType<typeof setTimeout> | undefined

const syncFilters = () => {
  const active = dynamicFilters.value

  filters.value = {
    buscar: buscar.value.trim(),
    pagina: pagina.value,
    limite: limite.value,
    fechaDesde: active.fechaDesde ? String(active.fechaDesde) : undefined,
    fechaHasta: active.fechaHasta ? String(active.fechaHasta) : undefined,
    idBalon: active.idBalon != null ? Number(active.idBalon) : undefined,
    idAlmacen: active.idAlmacen != null ? Number(active.idAlmacen) : undefined,
  }
}

const onFiltersChange = () => {
  pagina.value = 1
  syncFilters()
}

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

const goToOrdenesPlanta = () => {
  void router.push({ name: 'admin-balones-recargas', query: { tab: 'planta' } })
}

const openDetailModal = (row: MovimientoRecarga) => {
  recargaToViewId.value = row.id
  detailModalOpen.value = true
}

const openDeleteModal = (row: MovimientoRecarga) => {
  recargaToDelete.value = row
  deleteModalOpen.value = true
}

function actionItemsForRow(row: MovimientoRecarga): ActionMenuItem[] {
  const busy = deleteMutation.isPending.value
  const blockedDelete = row.puede_eliminar === false
  const esPlanta = row.tipo_recarga_nombre === 'PLANTA_EXTERNA'

  return [
    {
      key: 'orden-planta',
      label: 'Ver órdenes planta',
      icon: ICONS.clipboardList,
      disabled: busy,
      hidden: !(canEdit.value && esPlanta),
    },
    {
      key: 'delete',
      label: blockedDelete ? 'Eliminar (tiene P.H./comprobante)' : 'Eliminar',
      icon: ICONS.trash,
      danger: !blockedDelete,
      disabled: busy || blockedDelete,
      hidden: !canDelete.value || esPlanta,
    },
  ]
}

function onActionSelect(key: string, row: MovimientoRecarga) {
  if (key === 'orden-planta') goToOrdenesPlanta()
  if (key === 'delete') openDeleteModal(row)
}

const confirmDelete = async () => {
  const recarga = recargaToDelete.value
  const userId = authStore.user?.id
  if (!recarga || !userId) return

  try {
    await deleteMutation.mutateAsync({
      id: recarga.id,
      idUsuarioAuditoria: userId,
    })
    deleteModalOpen.value = false
    recargaToDelete.value = null
  } catch {
    // toast en mutation
  }
}

// Reporte simple de todas las páginas, con los filtros actuales del listado.
const exportarListado = () =>
  exportarListadoExcel({
    nombre: 'Recargas',
    listar: movimientosRecargaService.listar,
    filtros: filters.value,
    campos: [
      ['fecha_salida_almacen', 'Salida de almacén', 'fecha'],
      ['fecha_llegada_almacen', 'Llegada a almacén', 'fecha'],
      ['tipo_recarga_nombre', 'Tipo de recarga', 'lista'],
      ['codigo_balon', 'Código cilindro'],
      ['nombre_producto', 'Gas / producto'],
      [
        (r) => (r.capacidad != null ? `${r.capacidad}${r.nombre_unidad_medida ? ` ${r.nombre_unidad_medida}` : ''}` : ''),
        'Capacidad',
      ],
      ['nombre_cliente', 'Cliente'],
      ['documento_cliente', 'Documento cliente'],
      ['nombre_almacen', 'Almacén'],
      ['nombre_proveedor', 'Planta / proveedor'],
      [(r) => [r.serie_factura, r.numero_factura].filter(Boolean).join('-'), 'Factura'],
      ['lote', 'Lote'],
      [(r) => (r.fecha_llegada_almacen ? 'Recibido' : 'En planta'), 'Situación'],
      ['observacion', 'Observación'],
    ],
    resumen: {
      agrupar: [
        [(r) => (r.fecha_llegada_almacen ? 'Recibido' : 'En planta'), 'Situación'],
        ['tipo_recarga_nombre', 'Tipo de recarga'],
        [
          (r) =>
            [r.nombre_producto, r.capacidad != null ? `${r.capacidad} ${r.nombre_unidad_medida ?? ''}`.trim() : '']
              .filter(Boolean)
              .join(' — '),
          'Gas y capacidad',
        ],
        ['nombre_proveedor', 'Planta / proveedor'],
        ['nombre_almacen', 'Almacén'],
      ],
    },
  })
</script>
