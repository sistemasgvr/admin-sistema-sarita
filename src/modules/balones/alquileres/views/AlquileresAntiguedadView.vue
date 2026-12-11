<template>
  <div>
    <PageBreadcrumb
      v-if="!embedded"
      page-title="Días de atraso"
      :items="breadcrumbItems"
    />

    <div class="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
      <button
        v-for="card in resumenCards"
        :key="card.key"
        type="button"
        class="rounded-xl border px-4 py-3 text-left transition"
        :class="
          isRangoActivo(card.rango)
            ? card.activeClass
            : 'border-gray-200 bg-white hover:border-gray-300 dark:border-gray-800 dark:bg-white/[0.03]'
        "
        @click="aplicarRango(card.rango)"
      >
        <div class="flex items-start justify-between gap-2">
          <p class="text-theme-xs text-gray-500 dark:text-gray-400">{{ card.label }}</p>
          <span
            class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
            :class="card.iconClass"
          >
            <AppIcon :name="card.icon" :size="15" />
          </span>
        </div>
        <p class="mt-1 text-xl font-semibold text-gray-800 dark:text-white/90">
          {{ card.count }}
        </p>
      </button>
    </div>

    <AppTable :columns="columns" :rows="rows" row-key="id_alquiler" :loading="isLoading">
      <template #toolbar>
        <AppListToolbar
          v-model:search="buscar"
          v-model:filters="dynamicFilters"
          :filter-fields="filterFields"
          search-placeholder="Cliente, número, accesorio..."
          @filter-change="onFiltersChange"
        >
          <template #actions>
            <button
              type="button"
              class="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 shadow-theme-xs transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
              :disabled="!rows.length"
              @click="exportExcelFile"
            >
              <AppIcon :name="ICONS.download" :size="18" />
              Exportar Excel
            </button>
          </template>
        </AppListToolbar>
      </template>

      <template #cell-cliente="{ row }">
        <p class="font-medium text-gray-800 dark:text-white/90">
          {{ row.nombre_cliente || '—' }}
        </p>
        <p v-if="row.numero_alquiler" class="text-theme-xs text-gray-500">
          {{ row.numero_alquiler }}
        </p>
      </template>

      <template #cell-accesorio="{ row }">
        <p class="font-medium text-gray-800 dark:text-white/90">
          {{ row.nombre_producto || '—' }}
        </p>
        <p v-if="row.codigo_producto" class="text-theme-xs text-gray-500">
          {{ row.codigo_producto }}
        </p>
      </template>

      <template #cell-fecha_inicio_alquiler="{ value }">
        <span class="whitespace-nowrap">
          {{ typeof value === 'string' && value ? value.slice(0, 10) : '—' }}
        </span>
      </template>

      <template #cell-fecha_fin_pactada="{ value }">
        <span class="whitespace-nowrap">
          {{ typeof value === 'string' && value ? value.slice(0, 10) : '—' }}
        </span>
      </template>

      <template #cell-dias_en_alquiler="{ row }">
        <span class="font-medium">{{ row.dias_en_alquiler ?? '—' }}</span>
      </template>

      <template #cell-dias_atraso="{ row }">
        <span
          v-if="row.dias_atraso != null && row.dias_atraso > 0"
          class="font-medium text-error-600 dark:text-error-400"
        >
          {{ row.dias_atraso }}
        </span>
        <span v-else class="text-gray-400">—</span>
      </template>

      <template #cell-rango_antiguedad="{ row }">
        <AppBadge size="sm" :color="rangoBadgeColor(row.rango_antiguedad)">
          {{ rangoLabel(row.rango_antiguedad) }}
        </AppBadge>
      </template>

      <template #actions="{ row }">
        <div class="inline-flex items-center justify-end gap-1.5">
          <button
            type="button"
            title="Ver detalle del alquiler"
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 text-gray-600 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
            @click="openAlquilerDetail(row)"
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
          :meta="query.data.value?.meta"
          :disabled="isLoading"
        />
      </template>
    </AppTable>

    <AlquilerDetailModal v-model="alquilerDetailOpen" :alquiler-id="alquilerToViewId" />

    <AlquilerDevolverReguladorModal
      v-model="devolverModalOpen"
      :alquiler="alquilerToDevolver"
      @saved="onDevolucionSaved"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import PageBreadcrumb from '@/modules/admin/components/PageBreadcrumb.vue'
import AlquilerDetailModal from '@/modules/balones/alquileres/components/AlquilerDetailModal.vue'
import AlquilerDevolverReguladorModal from '@/modules/balones/alquileres/components/AlquilerDevolverReguladorModal.vue'
import { useAlquileresAntiguedadQuery } from '@/modules/balones/alquileres/composables/useAlquileresAntiguedadQuery'
import type {
  AlquilerAntiguedadFilters,
  AlquilerAntiguedadItem,
  AlquilerAntiguedadResumen,
  RangoAntiguedadAlquiler,
} from '@/modules/balones/alquileres/interfaces/alquiler-antiguedad.interface'
import type { Alquiler } from '@/modules/balones/alquileres/interfaces/alquiler.interface'
import { balonesBreadcrumbItems } from '@/modules/balones/config/balones-breadcrumb'
import { useClientesQuery } from '@/modules/clientes/composables/useClientesQuery'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import {
  AppActionMenu,
  AppBadge,
  AppListToolbar,
  AppPagination,
  AppTable,
} from '@/shared/components'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ICONS, type IconName } from '@/shared/constants/icons'
import { PermisoBanderas } from '@/shared/constants/permissions'
import type { ActionMenuItem } from '@/shared/interfaces/action-menu.interface'
import type { BadgeColor } from '@/shared/interfaces/badge.interface'
import type {
  DynamicFilterFieldDef,
  DynamicFilterValues,
} from '@/shared/interfaces/dynamic-filter.interface'
import type { TableColumn } from '@/shared/interfaces/table.interface'
import { toastApiError } from '@/shared/composables/useToast'
import { exportarListadoExcel } from '@/shared/utils/exportarListadoExcel'
import { seccionCruzada } from '@/shared/utils/excelResumen'
import { alquileresAntiguedadService } from '@/modules/balones/alquileres/services/alquileres-antiguedad.service'

withDefaults(
  defineProps<{
    embedded?: boolean
  }>(),
  {
    embedded: false,
  },
)

const router = useRouter()
const authStore = useAuthStore()

const buscar = ref('')
const dynamicFilters = ref<DynamicFilterValues>({
  soloPendientes: true,
})
const pagina = ref(1)
const limite = ref(50)

const filters = ref<AlquilerAntiguedadFilters>({
  buscar: '',
  pagina: 1,
  limite: 50,
  soloPendientes: true,
})

const query = useAlquileresAntiguedadQuery(filters)
const clientesFilters = ref({ pagina: 1, limite: 200, soloActivos: 1 as number })
const clientesQuery = useClientesQuery(clientesFilters)

const alquilerDetailOpen = ref(false)
const alquilerToViewId = ref<number | null>(null)

const devolverModalOpen = ref(false)
const alquilerToDevolver = ref<Alquiler | null>(null)

const canDevolver = computed(() => authStore.hasPermission(PermisoBanderas.ALQUILERES_BALON_EDITAR))

const breadcrumbItems = computed(() => [
  ...balonesBreadcrumbItems('Alquileres').slice(0, 1),
  { label: 'Alquileres', to: '/admin/balones/alquileres' },
  { label: 'Días de atraso' },
])

const isLoading = computed(() => query.isFetching.value)
const rows = computed(() => query.data.value?.data ?? [])
const resumen = computed(
  () => (query.data.value?.meta?.resumen ?? {}) as AlquilerAntiguedadResumen,
)

const isRangoActivo = (rango?: RangoAntiguedadAlquiler) =>
  (filters.value.rangoDias ?? undefined) === rango

const resumenCards = computed(() => [
  {
    key: 'todos',
    label: 'Todos',
    count: resumen.value.total_pendientes ?? 0,
    rango: undefined as RangoAntiguedadAlquiler | undefined,
    icon: ICONS.list as IconName,
    iconClass: 'bg-brand-100 text-brand-600 dark:bg-brand-500/20 dark:text-brand-300',
    activeClass: 'border-brand-300 bg-brand-50 dark:border-brand-500/40 dark:bg-brand-500/10',
  },
  {
    key: 'critico',
    label: '180+ días',
    count: resumen.value.critico_180 ?? 0,
    rango: 'CRITICO_180' as const,
    icon: ICONS.alertTriangle as IconName,
    iconClass: 'bg-error-100 text-error-600 dark:bg-error-500/20 dark:text-error-300',
    activeClass: 'border-error-300 bg-error-50 dark:border-error-500/40 dark:bg-error-500/10',
  },
  {
    key: 'seguimiento',
    label: '90–180 días',
    count: resumen.value.seguimiento_90_180 ?? 0,
    rango: 'SEGUIMIENTO_90_180' as const,
    icon: ICONS.alertCircle as IconName,
    iconClass: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
    activeClass: 'border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10',
  },
  {
    key: 'atencion',
    label: '30–90 días',
    count: resumen.value.atencion_30_90 ?? 0,
    rango: 'ATENCION_30_90' as const,
    icon: ICONS.clock as IconName,
    iconClass: 'bg-warning-100 text-warning-700 dark:bg-warning-500/20 dark:text-warning-300',
    activeClass:
      'border-warning-300 bg-warning-50 dark:border-warning-500/40 dark:bg-warning-500/10',
  },
  {
    key: 'reciente',
    label: '< 30 días',
    count: resumen.value.reciente_0_30 ?? 0,
    rango: 'RECIENTE_0_30' as const,
    icon: ICONS.check as IconName,
    iconClass: 'bg-success-100 text-success-700 dark:bg-success-500/20 dark:text-success-300',
    activeClass:
      'border-success-300 bg-success-50 dark:border-success-500/40 dark:bg-success-500/10',
  },
])

const filterFields = computed<DynamicFilterFieldDef[]>(() => [
  {
    key: 'idCliente',
    label: 'Cliente',
    type: 'select',
    placeholder: 'Todos',
    disabled: clientesQuery.isLoading.value,
    options: (clientesQuery.data.value?.data ?? []).map((cliente) => ({
      label:
        cliente.razon_social ||
        [cliente.nombres, cliente.apellido_paterno].filter(Boolean).join(' ') ||
        cliente.numero_documento,
      value: cliente.id,
    })),
  },
  {
    key: 'soloPendientes',
    label: 'Solo pendientes',
    type: 'checkbox',
    placeholder: 'Sin devolución',
  },
])

const columns = computed<TableColumn<AlquilerAntiguedadItem>[]>(() => [
  { key: 'cliente', label: 'Cliente' },
  { key: 'accesorio', label: 'Regulador / accesorio' },
  { key: 'nombre_almacen', label: 'Almacén' },
  { key: 'fecha_inicio_alquiler', label: 'Desde', cellClass: 'whitespace-nowrap' },
  { key: 'fecha_fin_pactada', label: 'Fin pactado', cellClass: 'whitespace-nowrap' },
  { key: 'dias_en_alquiler', label: 'Días fuera', cellClass: 'whitespace-nowrap' },
  { key: 'dias_atraso', label: 'Días de atraso', cellClass: 'whitespace-nowrap' },
  { key: 'rango_antiguedad', label: 'Alerta', cellClass: 'whitespace-nowrap' },
])

const rangoLabel = (rango: RangoAntiguedadAlquiler) => {
  if (rango === 'CRITICO_180') return '180+ días'
  if (rango === 'SEGUIMIENTO_90_180') return '90–180'
  if (rango === 'ATENCION_30_90') return '30–90'
  if (rango === 'RECIENTE_0_30') return '< 30'
  return 'Devuelto'
}

const rangoBadgeColor = (rango: RangoAntiguedadAlquiler): BadgeColor => {
  if (rango === 'CRITICO_180') return 'error'
  if (rango === 'SEGUIMIENTO_90_180') return 'warning'
  if (rango === 'ATENCION_30_90') return 'warning'
  if (rango === 'RECIENTE_0_30') return 'success'
  return 'neutral'
}

function actionItemsForRow(row: AlquilerAntiguedadItem): ActionMenuItem[] {
  const pendiente = !row.fecha_devolucion
  return [
    {
      key: 'devolver',
      label: 'Devolver regulador',
      icon: ICONS.clipboardCheck,
      hidden: !canDevolver.value || !pendiente,
    },
    {
      key: 'detalle-alquiler',
      label: 'Ver detalle del alquiler',
      icon: ICONS.eye,
    },
    {
      key: 'mapa-cliente',
      label: 'Ver cliente en el mapa',
      icon: ICONS.mapPin,
      disabled: !row.id_cliente,
    },
  ]
}

function openAlquilerDetail(row: AlquilerAntiguedadItem) {
  alquilerToViewId.value = row.id_alquiler
  alquilerDetailOpen.value = true
}

function openDevolver(row: AlquilerAntiguedadItem) {
  // El modal solo necesita id, número y nombre del accesorio.
  alquilerToDevolver.value = {
    id: row.id_alquiler,
    numero_alquiler: row.numero_alquiler ?? '',
    id_cliente: row.id_cliente ?? 0,
    id_almacen: row.id_almacen ?? 0,
    fecha_inicio: row.fecha_inicio_alquiler ?? '',
    nombre_producto_regulador: row.nombre_producto,
    estado: 1,
    fecha_creacion: '',
  }
  devolverModalOpen.value = true
}

function openClienteMapa(row: AlquilerAntiguedadItem) {
  if (!row.id_cliente) return
  router.push({
    name: 'admin-clientes-mapa',
    query: {
      idCliente: String(row.id_cliente),
      ...(row.nombre_cliente ? { buscar: row.nombre_cliente } : {}),
    },
  })
}

function onActionSelect(key: string, row: AlquilerAntiguedadItem) {
  switch (key) {
    case 'devolver':
      openDevolver(row)
      return
    case 'detalle-alquiler':
      openAlquilerDetail(row)
      return
    case 'mapa-cliente':
      openClienteMapa(row)
      return
  }
}

function onDevolucionSaved() {
  query.refetch()
}

let buscarTimeout: ReturnType<typeof setTimeout> | undefined

const syncFilters = () => {
  const active = dynamicFilters.value
  filters.value = {
    buscar: buscar.value.trim(),
    pagina: pagina.value,
    limite: limite.value,
    idCliente: active.idCliente != null ? Number(active.idCliente) : undefined,
    rangoDias: (active.rangoDias as string | undefined) || undefined,
    soloPendientes: active.soloPendientes !== false,
  }
}

const onFiltersChange = () => {
  pagina.value = 1
  syncFilters()
}

const aplicarRango = (rango?: RangoAntiguedadAlquiler) => {
  dynamicFilters.value = {
    ...dynamicFilters.value,
    rangoDias: rango,
  }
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

const rangoExcel = (rango: RangoAntiguedadAlquiler) => {
  if (rango === 'CRITICO_180') return 'Más de 180 días'
  if (rango === 'SEGUIMIENTO_90_180') return '90 a 180 días'
  if (rango === 'ATENCION_30_90') return '30 a 90 días'
  if (rango === 'RECIENTE_0_30') return 'Menos de 30 días'
  return 'Devuelto'
}

// Exporta todas las páginas con los filtros actuales (no solo la página visible).
const exportExcelFile = async () => {
  try {
    await exportarListadoExcel({
      nombre: 'Alquileres por días de atraso',
      listar: alquileresAntiguedadService.listar,
      filtros: filters.value,
      campos: [
        ['nombre_cliente', 'Cliente'],
        ['numero_alquiler', 'N° alquiler'],
        ['nombre_producto', 'Accesorio'],
        ['codigo_producto', 'Código'],
        ['nombre_almacen', 'Almacén'],
        ['fecha_inicio_alquiler', 'Desde', 'fecha'],
        ['fecha_fin_pactada', 'Fin pactado', 'fecha'],
        ['dias_en_alquiler', 'Días fuera', 'numero'],
        ['dias_atraso', 'Días de atraso', 'numero'],
        [(r) => rangoExcel(r.rango_antiguedad), 'Antigüedad'],
      ],
      resumen: {
        agrupar: [
          [(r) => rangoExcel(r.rango_antiguedad), 'Antigüedad'],
          ['nombre_producto', 'Accesorio'],
        ],
        kpis: (rows) => [
          { label: 'Con atraso', value: rows.filter((r) => (Number(r.dias_atraso) || 0) > 0).length, tono: 'alerta' },
          {
            label: 'Mayor atraso (días)',
            value: Math.max(0, ...rows.map((r) => Number(r.dias_atraso) || 0)),
            tono: 'aviso',
          },
        ],
        secciones: (rows) => [
          seccionCruzada(rows, {
            titulo: 'Alquileres por cliente y antigüedad',
            columna: 'Cliente',
            fila: (r) => r.nombre_cliente,
            columnaClave: (r) => rangoExcel(r.rango_antiguedad),
            ordenColumnas: ['Más de 180 días', '90 a 180 días', '30 a 90 días', 'Menos de 30 días', 'Devuelto'],
            limite: 40,
          }),
        ],
      },
    })
  } catch (error) {
    toastApiError(error, 'No se pudo exportar el Excel')
  }
}

</script>
