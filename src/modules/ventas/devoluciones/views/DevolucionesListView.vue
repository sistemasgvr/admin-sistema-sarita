<template>
  <div>
    <PageBreadcrumb page-title="Devoluciones" :items="breadcrumbItems" />

    <AppTable :columns="columns" :rows="rows" row-key="id" :loading="devolucionesQuery.isFetching.value">
      <template #toolbar>
        <AppListToolbar
          v-model:search="buscar"
          v-model:filters="dynamicFilters"
          :filter-fields="filterFields"
          search-placeholder="Código, comprobante o cliente..."
          @filter-change="onFiltersChange"
        >
          <template #actions>
            <button
              v-if="canCreate"
              type="button"
              class="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600"
              @click="origenModalOpen = true"
            >
              <AppIcon :name="ICONS.plus" :size="18" />
              Nueva devolución
            </button>
          </template>
        </AppListToolbar>
      </template>

      <template #cell-codigo="{ row }">
        <p class="font-medium text-gray-800 dark:text-white/90">{{ row.codigo }}</p>
        <p v-if="row.nombreMotivo" class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{{ row.nombreMotivo }}</p>
      </template>

      <template #cell-fecha="{ value }">{{ formatFecha(String(value)) }}</template>

      <template #cell-monto="{ row }">
        <p class="tabular-nums font-medium">{{ formatMoney(row.monto) }}</p>
        <p v-if="row.nombreMedioPago" class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{{ row.nombreMedioPago }}</p>
        <p v-if="Number(row.montoAplicadoDeuda) > 0" class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
          Incluye {{ formatMoney(row.montoAplicadoDeuda) }} descontados de la deuda
        </p>
        <p v-if="Number(row.montoGarantia) > 0" class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
          Más {{ formatMoney(row.montoGarantia) }} de garantía devuelta
        </p>
      </template>

      <template #cell-estado="{ value }">
        <AppBadge :color="value === 0 ? 'error' : 'success'">{{ value === 0 ? 'Anulada' : 'Vigente' }}</AppBadge>
      </template>

      <template #actions="{ row }">
        <div class="inline-flex items-center justify-end gap-1.5">
          <button
            v-if="canView"
            type="button"
            title="Ver detalle"
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 text-gray-600 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
            @click="verDetalle(row)"
          >
            <AppIcon :name="ICONS.eye" :size="15" />
          </button>
          <button
            v-if="canAnular && row.estado !== 0"
            type="button"
            title="Anular"
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 transition hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
            @click="abrirAnular(row)"
          >
            <AppIcon :name="ICONS.ban" :size="15" />
          </button>
        </div>
      </template>

      <template #footer>
        <AppPagination
          v-model:pagina="pagina"
          v-model:limite="limite"
          :meta="devolucionesQuery.data.value?.meta"
          :disabled="devolucionesQuery.isFetching.value"
        />
      </template>
    </AppTable>

    <p class="mt-3 text-xs text-gray-500 dark:text-gray-400">
      La suma de devoluciones vigentes se resta de las ventas netas del dashboard.
    </p>

    <NotaCreditoOrigenModal
      v-model="origenModalOpen"
      title="Nueva devolución"
      subtitle="Busca la venta de la que regresan productos o dinero"
      :incluir-vsd="true"
      @selected="onOrigenSelected"
    />
    <DevolucionModal v-model="devolucionModalOpen" :id-comprobante="idComprobanteOrigen" @created="verDetalleId($event.id)" />
    <DevolucionDetailModal v-model="detailModalOpen" :devolucion-id="devolucionVerId" />

    <AppModal v-model="anularModalOpen" title="Anular devolución" :subtitle="devolucionAnular?.codigo" size="sm">
      <div class="space-y-3">
        <p class="text-sm text-gray-600 dark:text-gray-400">
          Se revierte el ingreso al almacén, los balones vuelven a su situación anterior, la deuda se restablece y,
          si el reembolso fue en efectivo, se quita el egreso de la caja (la caja debe seguir abierta).
        </p>
        <AppTextarea v-model="motivoAnulacion" label="Motivo" :rows="2" maxlength="300" required />
      </div>
      <template #footer>
        <button
          type="button"
          class="flex w-full justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 sm:w-auto"
          @click="anularModalOpen = false"
        >
          Cancelar
        </button>
        <button
          type="button"
          :disabled="!motivoAnulacion.trim() || anularMutation.isPending.value"
          class="flex w-full justify-center rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50 sm:w-auto"
          @click="confirmarAnular"
        >
          {{ anularMutation.isPending.value ? 'Anulando...' : 'Anular' }}
        </button>
      </template>
    </AppModal>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import DevolucionDetailModal from '@/modules/ventas/devoluciones/components/DevolucionDetailModal.vue'
import DevolucionModal from '@/modules/ventas/devoluciones/components/DevolucionModal.vue'
import {
  useAnularDevolucionMutation,
  useDevolucionesQuery,
} from '@/modules/ventas/devoluciones/composables/useDevoluciones'
import type {
  DevolucionListFilters,
  DevolucionListItem,
} from '@/modules/ventas/devoluciones/interfaces/devolucion.interface'
import NotaCreditoOrigenModal from '@/modules/ventas/comprobantes/components/NotaCreditoOrigenModal.vue'
import type { ComprobanteListItem } from '@/modules/ventas/comprobantes/interfaces/comprobante.interface'
import PageBreadcrumb from '@/modules/admin/components/PageBreadcrumb.vue'
import { ventasBreadcrumbItems } from '@/modules/ventas/config/ventas-breadcrumb'
import { useClientesQuery } from '@/modules/clientes/composables/useClientesQuery'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import {
  AppBadge,
  AppListToolbar,
  AppModal,
  AppPagination,
  AppTable,
  AppTextarea,
} from '@/shared/components'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ICONS } from '@/shared/constants/icons'
import { PermisoBanderas } from '@/shared/constants/permissions'
import type { DynamicFilterFieldDef, DynamicFilterValues } from '@/shared/interfaces/dynamic-filter.interface'
import type { TableColumn } from '@/shared/interfaces/table.interface'

const breadcrumbItems = ventasBreadcrumbItems('Devoluciones')
const authStore = useAuthStore()
const canCreate = computed(() => authStore.hasPermission(PermisoBanderas.DEVOLUCIONES_CREAR))
const canView = computed(() => authStore.hasPermission(PermisoBanderas.DEVOLUCIONES_VER))
const canAnular = computed(() => authStore.hasPermission(PermisoBanderas.DEVOLUCIONES_ANULAR))

const buscar = ref('')
const dynamicFilters = ref<DynamicFilterValues>({})
const pagina = ref(1)
const limite = ref(10)
const filters = ref<DevolucionListFilters>({ pagina: 1, limite: 10 })
const devolucionesQuery = useDevolucionesQuery(filters)
const anularMutation = useAnularDevolucionMutation()

const clientesFilters = ref({ pagina: 1, limite: 200, soloActivos: 1 as number })
const clientesQuery = useClientesQuery(clientesFilters)

const origenModalOpen = ref(false)
const devolucionModalOpen = ref(false)
const idComprobanteOrigen = ref<number | null>(null)
const detailModalOpen = ref(false)
const devolucionVerId = ref<number | null>(null)
const anularModalOpen = ref(false)
const devolucionAnular = ref<DevolucionListItem | null>(null)
const motivoAnulacion = ref('')

const rows = computed(() => devolucionesQuery.data.value?.data ?? [])

const columns: TableColumn[] = [
  { key: 'codigo', label: 'Devolución', mobile: 'primary' },
  { key: 'fecha', label: 'Fecha' },
  { key: 'comprobante', label: 'Comprobante' },
  { key: 'nombreCliente', label: 'Cliente' },
  { key: 'monto', label: 'Monto', align: 'right' },
  { key: 'estado', label: 'Estado' },
]

const filterFields = computed<DynamicFilterFieldDef[]>(() => [
  { key: 'fechaDesde', label: 'Desde', type: 'date' },
  { key: 'fechaHasta', label: 'Hasta', type: 'date' },
  {
    key: 'idCliente',
    label: 'Cliente',
    type: 'select',
    placeholder: 'Seleccionar cliente',
    disabled: clientesQuery.isLoading.value,
    options: (clientesQuery.data.value?.data ?? []).map((cliente) => ({
      value: cliente.id,
      label:
        cliente.razon_social ||
        [cliente.nombres, cliente.apellido_paterno].filter(Boolean).join(' ') ||
        cliente.numero_documento,
    })),
  },
  {
    key: 'incluirAnuladas',
    label: 'Estado',
    type: 'select',
    placeholder: 'Solo vigentes',
    options: [{ value: 1, label: 'Incluir anuladas' }],
  },
])

let buscarTimeout: ReturnType<typeof setTimeout> | undefined

function syncFilters() {
  const active = dynamicFilters.value
  filters.value = {
    buscar: buscar.value.trim() || undefined,
    pagina: pagina.value,
    limite: limite.value,
    fechaDesde: active.fechaDesde ? String(active.fechaDesde) : undefined,
    fechaHasta: active.fechaHasta ? String(active.fechaHasta) : undefined,
    idCliente: active.idCliente != null ? Number(active.idCliente) : undefined,
    incluirAnuladas: active.incluirAnuladas != null ? true : undefined,
  }
}

function onFiltersChange() {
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

watch([pagina, limite], syncFilters)

function onOrigenSelected(row: ComprobanteListItem) {
  idComprobanteOrigen.value = row.id
  devolucionModalOpen.value = true
}

function verDetalleId(id: number) {
  devolucionVerId.value = id
  detailModalOpen.value = true
}

function verDetalle(row: DevolucionListItem) {
  verDetalleId(row.id)
}

// Desde el kardex se llega con ?id=<devolución>: se abre su detalle.
const route = useRoute()
watch(
  () => route.query.id,
  (id) => {
    const numero = Number(id)
    if (Number.isInteger(numero) && numero > 0 && canView.value) verDetalleId(numero)
  },
  { immediate: true },
)

function abrirAnular(row: DevolucionListItem) {
  devolucionAnular.value = row
  motivoAnulacion.value = ''
  anularModalOpen.value = true
}

function confirmarAnular() {
  const row = devolucionAnular.value
  if (!row || !motivoAnulacion.value.trim()) return
  anularMutation.mutate(
    { id: row.id, motivo: motivoAnulacion.value.trim() },
    { onSuccess: () => (anularModalOpen.value = false) },
  )
}

function formatMoney(value: number) {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(Number(value) || 0)
}

function formatFecha(value: string) {
  const [y, m, d] = String(value ?? '').slice(0, 10).split('-')
  return y && m && d ? `${d}/${m}/${y}` : value
}
</script>
