<template>
  <div>
    <PageBreadcrumb page-title="Historial de caja" :items="breadcrumbItems" />

    <div class="space-y-4">
      <AppTable :columns="columns" :rows="rows" row-key="id" :loading="isLoading">
        <template #toolbar>
          <AppListToolbar
          :on-export="exportarListado"
            :show-search="false"
            v-model:filters="dynamicFilters"
            :filter-fields="filterFields"
            @filter-change="onFiltersChange"
          >
            <template #actions>
              <RouterLink
                :to="{ name: 'admin-ventas-caja' }"
                title="Ir a caja del día"
                class="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 lg:px-3 lg:py-2"
              >
                <AppIcon :name="ICONS.cashRegister" :size="16" />
                <span class="hidden lg:inline">Ir a caja del día</span>
              </RouterLink>
            </template>
          </AppListToolbar>
        </template>

        <template #cell-fecha="{ row }">
          <div>
            <p class="font-medium text-gray-800 dark:text-white/90">
              {{ formatListDate(row.fecha) }}
            </p>
            <p v-if="row.nombreSucursal" class="text-theme-xs text-gray-400">
              {{ row.nombreSucursal }}
            </p>
          </div>
        </template>

        <template #cell-estado="{ row }">
          <div class="flex flex-col gap-1">
            <AppBadge :color="row.estadoCaja === 'ABIERTA' ? 'success' : 'warning'" size="sm">
              {{ row.estadoCaja || '—' }}
            </AppBadge>
            <AppBadge
              v-if="esSesionPendiente(row)"
              color="error"
              size="sm"
            >
              Sin cierre diario
            </AppBadge>
          </div>
        </template>

        <template #cell-montos="{ row }">
          <div class="text-right text-theme-sm">
            <p class="font-semibold text-gray-800 dark:text-white/90">
              Inicial {{ formatCurrency(row.montoInicial) }}
            </p>
            <p v-if="row.estadoCaja === 'CERRADA'" class="text-theme-xs text-gray-400">
              Contado {{ formatCurrency(row.montoEfectivoContado ?? 0) }} · Dif.
              {{ formatCurrency(row.diferencia ?? 0) }}
            </p>
            <p v-else-if="row.montoEsperado != null" class="text-theme-xs text-gray-400">
              Esperado {{ formatCurrency(row.montoEsperado) }}
            </p>
          </div>
        </template>

        <template #cell-apertura="{ row }">
          <div class="text-theme-sm">
            <p class="text-gray-800 dark:text-white/90">{{ formatDateTime(row.fechaApertura) }}</p>
            <p v-if="row.usuarioApertura" class="text-theme-xs text-gray-400">
              {{ row.usuarioApertura }}
            </p>
          </div>
        </template>

        <template #cell-cierre="{ row }">
          <div class="text-theme-sm">
            <p class="text-gray-800 dark:text-white/90">{{ formatDateTime(row.fechaCierre) }}</p>
            <p v-if="row.usuarioCierre" class="text-theme-xs text-gray-400">
              {{ row.usuarioCierre }}
            </p>
          </div>
        </template>

        <template #cell-comentarios="{ row }">
          <div class="flex items-center gap-2">
            <span
              v-if="row.observacionApertura || row.observacionCierre"
              :title="tooltipComentarios(row)"
              class="inline-flex text-brand-500"
            >
              <AppIcon :name="ICONS.messageSquare" :size="16" />
            </span>
            <button
              type="button"
              class="text-theme-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
              @click="abrirBitacora(row)"
            >
              Ver bitácora ({{ row.cantidadEventos ?? 0 }})
            </button>
          </div>
        </template>

        <template #actions="{ row }">
          <button
            type="button"
            title="Ver detalle del día"
            class="inline-flex items-center rounded-lg px-2 py-1.5 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
            @click="abrirDia(row)"
          >
            <AppIcon :name="ICONS.eye" :size="16" />
          </button>
        </template>

        <template #footer>
          <AppPagination
            v-model:pagina="pagina"
            v-model:limite="limite"
            :meta="sesionesQuery.data.value?.meta"
            :disabled="isLoading"
          />
        </template>
      </AppTable>
    </div>

    <CajaBitacoraModal v-model="bitacoraOpen" :id-sesion="bitacoraIdSesion" />
  </div>
</template>

<script setup lang="ts">
import { contar, sumar } from '@/shared/utils/excelResumen'
import { exportarListadoExcel } from '@/shared/utils/exportarListadoExcel'
import { cajaService } from '@/modules/caja/services/caja.service'

import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import CajaBitacoraModal from '@/modules/caja/components/CajaBitacoraModal.vue'
import PageBreadcrumb from '@/modules/admin/components/PageBreadcrumb.vue'
import { ventasBreadcrumbItems } from '@/modules/ventas/config/ventas-breadcrumb'
import { useCajaSesionesQuery } from '@/modules/caja/composables/useCajaQuery'
import type {
  CajaSesion,
  CajaSesionesListFilters,
} from '@/modules/caja/interfaces/caja.interface'
import {
  AppBadge,
  AppListToolbar,
  AppPagination,
  AppTable,
} from '@/shared/components'
import AppIcon from '@/shared/components/AppIcon.vue'
import type { TableColumn } from '@/shared/interfaces/table.interface'
import type { DynamicFilterFieldDef, DynamicFilterValues } from '@/shared/interfaces/dynamic-filter.interface'
import { ICONS } from '@/shared/constants/icons'
import { formatCurrency } from '@/shared/utils/currency'
import { formatDateTime, formatListDate, hoyIsoLima } from '@/shared/utils/date'

const breadcrumbItems = ventasBreadcrumbItems('Historial de caja')
const router = useRouter()

const dynamicFilters = ref<DynamicFilterValues>({})
const pagina = ref(1)
const limite = ref(20)

const filterFields: DynamicFilterFieldDef[] = [
  { key: 'fechaDesde', label: 'Desde', type: 'date' },
  { key: 'fechaHasta', label: 'Hasta', type: 'date' },
  {
    key: 'estadoCaja',
    label: 'Estado',
    type: 'select',
    placeholder: 'Todos los estados',
    options: [
      { label: 'Abierta', value: 'ABIERTA' },
      { label: 'Cerrada', value: 'CERRADA' },
    ],
  },
]

function onFiltersChange() {
  pagina.value = 1
}

const filters = computed<CajaSesionesListFilters>(() => ({
  fechaDesde: String(dynamicFilters.value.fechaDesde || '') || undefined,
  fechaHasta: String(dynamicFilters.value.fechaHasta || '') || undefined,
  estadoCaja: String(dynamicFilters.value.estadoCaja || '') || undefined,
  pagina: pagina.value,
  limite: limite.value,
}))

const sesionesQuery = useCajaSesionesQuery(filters)
const rows = computed(() => sesionesQuery.data.value?.data ?? [])
const isLoading = computed(() => sesionesQuery.isLoading.value)

const columns: TableColumn[] = [
  { key: 'fecha', label: 'Fecha' },
  { key: 'estado', label: 'Estado' },
  { key: 'montos', label: 'Montos', align: 'right' },
  { key: 'apertura', label: 'Apertura' },
  { key: 'cierre', label: 'Cierre' },
  { key: 'comentarios', label: 'Comentarios' },
  { key: 'actions', label: '', align: 'right' },
]

const bitacoraOpen = ref(false)
const bitacoraIdSesion = ref<number | null>(null)

function abrirBitacora(row: CajaSesion) {
  bitacoraIdSesion.value = row.id
  bitacoraOpen.value = true
}

function tooltipComentarios(row: CajaSesion) {
  return `Apertura: ${row.observacionApertura || '—'}\nCierre: ${row.observacionCierre || '—'}`
}

function abrirDia(row: CajaSesion) {
  const fecha = String(row.fecha ?? '').slice(0, 10)
  void router.push({ name: 'admin-ventas-caja', query: fecha ? { fecha } : undefined })
}

function hoyLocal(): string {
  return hoyIsoLima()
}

function esSesionPendiente(row: CajaSesion) {
  return (
    row.estadoCaja === 'ABIERTA' &&
    Boolean(row.fecha) &&
    String(row.fecha).slice(0, 10) < hoyLocal()
  )
}

// Reporte simple de todas las páginas, con los filtros actuales del listado.
const exportarListado = () =>
  exportarListadoExcel({
    nombre: 'Historial de caja',
    listar: cajaService.listarSesiones,
    filtros: filters.value,
    campos: [
      ['fecha', 'Fecha', 'fecha'],
      ['nombreSucursal', 'Sucursal'],
      ['estadoCaja', 'Estado de caja'],
      ['usuarioApertura', 'Abierta por'],
      ['fechaApertura', 'Apertura', 'fechaHora'],
      ['usuarioCierre', 'Cerrada por'],
      ['fechaCierre', 'Cierre', 'fechaHora'],
      ['montoInicial', 'Monto inicial', 'importe'],
      ['montoEsperado', 'Monto esperado', 'importe'],
      ['montoEfectivoContado', 'Efectivo contado', 'importe'],
      ['diferencia', 'Diferencia', 'importe'],
      ['observacionApertura', 'Observación de apertura'],
      ['observacionCierre', 'Observación de cierre'],
    ],
    resumen: {
      agrupar: [
        ['nombreSucursal', 'Sucursal'],
        ['estadoCaja', 'Estado de caja'],
      ],
      kpis: (rows) => [
        {
          label: 'Cajas con faltante',
          value: contar(rows, (r) => Number(r.diferencia) < 0),
          tono: 'alerta',
          detalle: `${sumar(rows.filter((r) => Number(r.diferencia) < 0), (r) => r.diferencia)} en total`,
        },
        {
          label: 'Cajas con sobrante',
          value: contar(rows, (r) => Number(r.diferencia) > 0),
          tono: 'aviso',
          detalle: `${sumar(rows.filter((r) => Number(r.diferencia) > 0), (r) => r.diferencia)} en total`,
        },
      ],
    },
  })
</script>
