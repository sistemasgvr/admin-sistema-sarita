<template>
  <div>
    <PageBreadcrumb :page-title="pageTitle" :items="breadcrumbItems" />

    <!-- data-tutorial: anclas de la ruta guiada de Soporte (Configuración › vehiculos). -->
    <AppSummaryChips data-tutorial="vehiculos-resumen" :chips="summaryChips" />

    <AppTable
      data-tutorial="vehiculos-tabla"
      :columns="columns"
      :rows="rows"
      row-key="id"
      :loading="isLoading"
    >
      <template #toolbar>
        <AppListToolbar
          :on-export="exportarListado"
          v-model:search="buscar"
          v-model:filters="dynamicFilters"
          :filter-fields="filterFields"
          search-placeholder="Buscar por placa, marca o modelo..."
          @filter-change="onFiltersChange"
        >
          <template #actions>
            <button
              v-if="canCreate"
              type="button"
              data-tutorial="vehiculos-nuevo"
              class="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600"
              @click="openCreateModal"
            >
              <AppIcon :name="ICONS.plus" :size="18" />
              Nuevo
            </button>
          </template>
        </AppListToolbar>
      </template>

      <template #cell-vehiculo="{ row }">
        <p class="truncate font-medium text-gray-800 dark:text-white/90">
          {{ row.placa }}
        </p>
        <p class="text-xs text-gray-500 dark:text-gray-400">
          {{ [row.marca, row.modelo].filter(Boolean).join(' ') }}
        </p>
      </template>

      <template #cell-cliente="{ row }">
        <p class="truncate text-sm text-gray-700 dark:text-gray-300">
          {{ getClienteNombre(row) }}
        </p>
      </template>

      <template #cell-estado="{ row }">
        <AppBadge :color="row.estado === 1 ? 'success' : 'error'">
          {{ row.estado === 1 ? 'Activo' : 'Inactivo' }}
        </AppBadge>
      </template>

      <template #actions="{ row }">
        <button
          type="button"
          data-tutorial="vehiculos-ver"
          class="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/5"
          @click="openDetailModal(row)"
        >
          <AppIcon :name="ICONS.eye" :size="16" />
        </button>

        <button
          v-if="canEdit"
          type="button"
          data-tutorial="vehiculos-editar"
          class="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-500/10"
          @click="openEditModal(row)"
        >
          <AppIcon :name="ICONS.pencil" :size="16" />
        </button>

        <button
          v-if="canDelete && row.estado === 1"
          type="button"
          data-tutorial="vehiculos-eliminar"
          class="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-error-500 hover:bg-error-500/10"
          @click="openDeleteModal(row)"
        >
          <AppIcon :name="ICONS.trash" :size="16" />
        </button>
      </template>

      <template #footer>
        <AppPagination
          v-model:pagina="pagina"
          v-model:limite="limite"
          :meta="vehiculosQuery.data.value?.meta"
          :disabled="isLoading"
        />
      </template>
    </AppTable>

    <VehiculoFormModal
      v-model="formModalOpen"
      :mode="formMode"
      :vehiculo="selectedVehiculo"
      :solo-empresa="soloEmpresa"
      :default-cliente-id="
        soloEmpresa ? null : idClienteFiltro ? Number(idClienteFiltro) : null
      "
      @saved="onVehiculoSaved"
    />

    <VehiculoDetailModal v-model="detailModalOpen" :vehiculo="vehiculoToView" />

    <AppModal
      v-model="deleteModalOpen"
      title="Eliminar vehículo"
      subtitle="Esta acción desactivará el vehículo en el sistema (baja lógica)."
      size="sm"
    >
      <p class="text-sm text-gray-600 dark:text-gray-400">
        ¿Confirmas que deseas eliminar el vehículo con placa
        <span class="font-medium text-gray-800 dark:text-white/90">
          {{ vehiculoToDelete?.placa }}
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
import { nombreClienteRelacionado } from '@/modules/clientes/utils/exportExcelHelpers'
import { exportarListadoExcel } from '@/shared/utils/exportarListadoExcel'

import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import PageBreadcrumb from '@/modules/admin/components/PageBreadcrumb.vue'
import VehiculoDetailModal from '@/modules/vehiculos/components/VehiculoDetailModal.vue'
import VehiculoFormModal from '@/modules/vehiculos/components/VehiculoFormModal.vue'
import { useDeleteVehiculoMutation } from '@/modules/vehiculos/composables/useVehiculoMutations'
import { useVehiculosQuery } from '@/modules/vehiculos/composables/useVehiculosQuery'
import type {
  Vehiculo,
  VehiculoEstadoFiltro,
  VehiculoFormMode,
  VehiculoListFilters,
} from '@/modules/vehiculos/interfaces/vehiculo.interface'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { useTutorialAutoStart } from '@/modules/soporte/composables/useTutorialAutoStart'
import { createConfiguracionVehiculosTutorial } from '@/modules/soporte/tutorials/configuracion-vehiculos.tutorial'
import {
  AppBadge,
  AppListToolbar,
  AppModal,
  AppPagination,
  AppSummaryChips,
  AppTable,
} from '@/shared/components'
import AppIcon from '@/shared/components/AppIcon.vue'
import { useOpenIdFromRouteQuery } from '@/shared/composables/useOpenIdFromRouteQuery'
import { ICONS } from '@/shared/constants/icons'
import { vehiculosService } from '@/modules/vehiculos/services/vehiculos.service'
import { PermisoBanderas } from '@/shared/constants/permissions'
import { configuracionBreadcrumbItems } from '@/modules/configuracion/config/configuracion-breadcrumb'
import type { DynamicFilterFieldDef, DynamicFilterValues } from '@/shared/interfaces/dynamic-filter.interface'
import type { SelectOption } from '@/shared/interfaces/form.interface'
import type { SummaryChip } from '@/shared/interfaces/summary-chip.interface'
import type { TableColumn } from '@/shared/interfaces/table.interface'

/** Sentinel API: id_cliente IS NULL (flota de empresa). */
const ID_CLIENTE_EMPRESA = -1

const authStore = useAuthStore()
const route = useRoute()

const soloEmpresa = computed(() => Boolean(route.meta.soloEmpresa))
const pageTitle = computed(() =>
  soloEmpresa.value ? 'Vehículos de la empresa' : 'Vehículos',
)
const breadcrumbItems = computed(() =>
  soloEmpresa.value
    ? configuracionBreadcrumbItems('Vehículos')
    : [
        { label: 'Clientes', to: '/admin/clientes' },
        { label: 'Vehículos' },
      ],
)

const idClienteFiltro = ref<string | number>('')
const buscar = ref('')
const dynamicFilters = ref<DynamicFilterValues>({ estado: 'activos' })
const pagina = ref(1)
const limite = ref(10)

const estadoFiltroOptions: SelectOption[] = [
  { label: 'Todos', value: 'todos' },
  { label: 'Activos', value: 'activos' },
  { label: 'Inactivos', value: 'inactivos' },
]

const filterFields = computed<DynamicFilterFieldDef[]>(() => [
  {
    key: 'estado',
    label: 'Estado',
    type: 'select',
    placeholder: 'Todos',
    options: estadoFiltroOptions,
  },
])

const estadoFiltroActual = computed<VehiculoEstadoFiltro>(() => {
  const v = dynamicFilters.value.estado
  return v === 'activos' || v === 'inactivos' ? v : 'todos'
})

const buildIsActivos = (value: VehiculoEstadoFiltro): number | undefined => {
  switch (value) {
    case 'activos':
      return 1
    case 'inactivos':
      return 0
    case 'todos':
    default:
      return undefined
  }
}

const filters = ref<VehiculoListFilters>({
  buscar: '',
  pagina: 1,
  limite: 10,
  isActivos: 1,
  idCliente: soloEmpresa.value ? ID_CLIENTE_EMPRESA : undefined,
})

const vehiculosQuery = useVehiculosQuery(filters)
const deleteMutation = useDeleteVehiculoMutation()

// --- Chips de resumen (total / activos / inactivos, respetando búsqueda y cliente) ---
const breakdownFiltersBase = computed<VehiculoListFilters>(() => ({
  buscar: buscar.value.trim(),
  idCliente: soloEmpresa.value
    ? ID_CLIENTE_EMPRESA
    : idClienteFiltro.value
      ? Number(idClienteFiltro.value)
      : undefined,
  pagina: 1,
  limite: 1,
}))
const todosFilters = computed<VehiculoListFilters>(() => ({ ...breakdownFiltersBase.value }))
const activosFilters = computed<VehiculoListFilters>(() => ({ ...breakdownFiltersBase.value, isActivos: 1 }))
const inactivosFilters = computed<VehiculoListFilters>(() => ({ ...breakdownFiltersBase.value, isActivos: 0 }))
const todosQuery = useVehiculosQuery(todosFilters)
const activosQuery = useVehiculosQuery(activosFilters)
const inactivosQuery = useVehiculosQuery(inactivosFilters)

const summaryChips = computed<SummaryChip[]>(() => [
  // Antes usaba vehiculosQuery (la de la tabla, que respeta el filtro de Estado activo);
  // mismo defecto que en Clientes/Direcciones: "Total" mostraba solo el subconjunto filtrado.
  { label: 'Total vehículos', value: todosQuery.data.value?.meta?.total ?? 0, color: 'primary' },
  { label: 'Activos', value: activosQuery.data.value?.meta?.total ?? 0, color: 'success' },
  { label: 'Inactivos', value: inactivosQuery.data.value?.meta?.total ?? 0, color: 'error' },
])

const formModalOpen = ref(false)
const formMode = ref<VehiculoFormMode>('create')
const selectedVehiculo = ref<Vehiculo | null>(null)

const detailModalOpen = ref(false)
const vehiculoToView = ref<Vehiculo | null>(null)

const deleteModalOpen = ref(false)
const vehiculoToDelete = ref<Vehiculo | null>(null)

const currentUserId = computed(() => authStore.user?.id ?? null)

const canCreate = computed(() => authStore.hasPermission(PermisoBanderas.VEHICULOS_CREAR))

useTutorialAutoStart('configuracion-vehiculos', createConfiguracionVehiculosTutorial)
const canEdit = computed(() => authStore.hasPermission(PermisoBanderas.VEHICULOS_EDITAR))
const canDelete = computed(() => authStore.hasPermission(PermisoBanderas.VEHICULOS_ELIMINAR))

const isLoading = computed(() => vehiculosQuery.isFetching.value)
const rows = computed(() => vehiculosQuery.data.value?.data ?? [])

const getClienteNombre = (vehiculo: Vehiculo) => {
  if (vehiculo.cliente_razon_social) {
    return vehiculo.cliente_razon_social
  }

  const nombreCompleto = [
    vehiculo.cliente_nombres,
    vehiculo.cliente_apellido_paterno,
    vehiculo.cliente_apellido_materno,
  ]
    .filter(Boolean)
    .join(' ')
    .trim()

  return nombreCompleto || vehiculo.cliente_numero_documento || 'Sin cliente asignado'
}
const columns = computed<TableColumn<Vehiculo>[]>(() => {
  const cols: TableColumn<Vehiculo>[] = [{ key: 'vehiculo', label: 'Vehículo' }]
  if (!soloEmpresa.value) {
    cols.push({ key: 'cliente', label: 'Cliente / Proveedor' })
  }
  cols.push(
    { key: 'anio', label: 'Año' },
    { key: 'color', label: 'Color' },
    { key: 'estado', label: 'Estado' },
  )
  return cols
})

let buscarTimeout: ReturnType<typeof setTimeout> | undefined

onMounted(() => {
  if (soloEmpresa.value) {
    filters.value = { ...filters.value, idCliente: ID_CLIENTE_EMPRESA }
  } else {
    const idClienteQuery = route.query.idCliente
    if (idClienteQuery) {
      idClienteFiltro.value = Number(idClienteQuery)
    }
  }
  const buscarQuery = route.query.buscar
  if (typeof buscarQuery === 'string' && buscarQuery.trim()) {
    buscar.value = buscarQuery.trim()
  }
})

watch(idClienteFiltro, (value) => {
  if (soloEmpresa.value) return
  pagina.value = 1
  filters.value = {
    ...filters.value,
    idCliente: value ? Number(value) : undefined,
    pagina: 1,
  }
})

watch(buscar, (value) => {
  clearTimeout(buscarTimeout)
  buscarTimeout = setTimeout(() => {
    pagina.value = 1
    filters.value = {
      ...filters.value,
      buscar: value.trim(),
      pagina: 1,
    }
  }, 350)
})

const onFiltersChange = () => {
  pagina.value = 1
  filters.value = {
    ...filters.value,
    isActivos: buildIsActivos(estadoFiltroActual.value),
    pagina: 1,
  }
}

watch([pagina, limite], () => {
  filters.value = {
    ...filters.value,
    pagina: pagina.value,
    limite: limite.value,
  }
})

const openCreateModal = () => {
  formMode.value = 'create'
  selectedVehiculo.value = null
  formModalOpen.value = true
}

const openEditModal = (vehiculo: Vehiculo) => {
  formMode.value = 'edit'
  selectedVehiculo.value = vehiculo
  formModalOpen.value = true
}

const openDetailModal = (vehiculo: Vehiculo) => {
  vehiculoToView.value = vehiculo
  detailModalOpen.value = true
}

useOpenIdFromRouteQuery({
  onOpen: async (id) => {
    try {
      const vehiculo = await vehiculosService.obtenerPorId(id)
      openDetailModal(vehiculo)
    } catch {
      // sin permiso o no existe
    }
  },
})

const openDeleteModal = (vehiculo: Vehiculo) => {
  vehiculoToDelete.value = vehiculo
  deleteModalOpen.value = true
}

const confirmDelete = async () => {
  if (!vehiculoToDelete.value || !currentUserId.value) return

  try {
    await deleteMutation.mutateAsync({
      id: vehiculoToDelete.value.id,
      idUsuarioAuditoria: currentUserId.value,
    })
    deleteModalOpen.value = false
    vehiculoToDelete.value = null
  } catch {
    // toast en mutation
  }
}

const onVehiculoSaved = () => {
  selectedVehiculo.value = null
}

// Reporte simple de todas las páginas, con los filtros actuales del listado.
const exportarListado = () =>
  exportarListadoExcel({
    nombre: 'Vehículos',
    listar: vehiculosService.listar,
    filtros: filters.value,
    campos: [
      ['placa', 'Placa', 'texto'],
      ['placa2', 'Placa 2', 'texto'],
      ['nombre_tipo_vehiculo', 'Tipo de vehículo'],
      ['marca', 'Marca'],
      ['modelo', 'Modelo'],
      ['anio', 'Año', 'numero'],
      ['color', 'Color'],
      [(r) => nombreClienteRelacionado(r), 'Cliente'],
      ['cliente_numero_documento', 'Documento del cliente', 'texto'],
      ['estado', 'Estado', 'estado'],
    ],
    resumen: {
      agrupar: [
        ['nombre_tipo_vehiculo', 'Tipo de vehículo'],
        ['marca', 'Marca'],
        [(r) => nombreClienteRelacionado(r), 'Cliente'],
      ],
    },
  })
</script>