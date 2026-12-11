<template>
  <div>
    <PageBreadcrumb page-title="Ruta pueblos" :items="breadcrumbItems" />

    <AppTable :columns="columns" :rows="rows" row-key="id" :loading="isLoading">
      <template #toolbar>
        <AppListToolbar
          :on-export="exportarListado"
          v-model:search="buscar"
          v-model:filters="dynamicFilters"
          :filter-fields="filterFields"
          search-placeholder="Almacén, chofer, observación..."
          @filter-change="onFiltersChange"
        >
          <template #actions>
            <button
              v-if="canCreate"
              type="button"
              data-tutorial="rutas-nueva"
              class="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600"
              @click="formOpen = true"
            >
              <AppIcon :name="ICONS.plus" :size="18" />
              Nueva ruta
            </button>
          </template>
        </AppListToolbar>
      </template>

      <template #cell-fecha="{ row }">
        <span class="whitespace-nowrap">{{ formatListDate(row.fecha) }}</span>
      </template>

      <template #cell-nombre_almacen="{ row }">
        <div class="min-w-0">
          <p class="truncate">{{ row.nombre_almacen || '—' }}</p>
          <p v-if="row.observacion" class="truncate text-xs text-gray-500 dark:text-gray-400">
            {{ row.observacion }}
          </p>
        </div>
      </template>

      <template #cell-nombre_estado="{ value }">
        <ListaOpcionBadge :value="value as string" />
      </template>

      <template #cell-cilindros="{ row }">
        <span class="tabular-nums" :title="'Retornados / total'">
          {{ row.total_retornados ?? 0 }}/{{ row.total_cilindros ?? 0 }}
        </span>
      </template>

      <template #cell-m3="{ row }">
        <div class="text-right text-sm tabular-nums">
          <p>{{ Number(row.m3_calculado ?? 0).toFixed(row.control_gas_manual ? 4 : 2) }} calc.</p>
          <p v-if="row.m3_reportado_ventas != null" class="text-xs text-gray-500">
            {{ Number(row.m3_reportado_ventas).toFixed(row.control_gas_manual ? 4 : 2) }} rep.
          </p>
        </div>
      </template>

      <template #cell-descuadre="{ row }">
        <span
          v-if="row.descuadre_m3 != null"
          class="tabular-nums text-sm font-medium"
          :class="
            Math.abs(Number(row.descuadre_m3)) > Number(row.tolerancia_m3 ?? 0.5)
              ? 'text-error-600'
              : 'text-success-600'
          "
        >
          {{ Number(row.descuadre_m3).toFixed(3) }}
        </span>
        <span v-else class="text-gray-400">—</span>
      </template>

      <template #actions="{ row }">
        <div class="inline-flex items-center justify-end gap-1.5">
          <button
            v-if="canView"
            type="button"
            title="Ver detalle"
            data-tutorial="rutas-ver"
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 text-gray-600 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
            @click="openDetail(row)"
          >
            <AppIcon :name="ICONS.eye" :size="15" />
          </button>
          <AppActionMenu
            data-tutorial="rutas-acciones"
            v-if="actionsFor(row).length"
            :items="actionsFor(row)"
            :execute="(k) => onAction(k, row)"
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

    <RutaPuebloFormModal v-model="formOpen" @saved="refresh" />
    <RutaPuebloDetailModal v-model="detailOpen" :ruta-id="rutaActivaId" />
    <RutaPuebloRetornoModal v-model="retornoOpen" :ruta-id="rutaActivaId" @saved="refresh" />
    <RutaPuebloCerrarModal v-model="cerrarOpen" :ruta-id="rutaActivaId" @saved="refresh" />

    <AppConfirmDialog
      v-model="iniciarOpen"
      title="Iniciar ruta"
      variant="info"
      confirm-label="Iniciar"
      loading-label="Iniciando..."
      :loading="iniciarMutation.isPending.value"
      @confirm="confirmarIniciar"
    >
      La ruta quedará en estado En ruta como registro histórico. El stock y la ubicación de los cilindros se mantienen. ¿Continuar?
    </AppConfirmDialog>

    <AppConfirmDialog
      v-model="cancelarOpen"
      title="Cancelar ruta"
      variant="warning"
      confirm-label="Cancelar ruta"
      loading-label="Cancelando..."
      :loading="updateMutation.isPending.value"
      @confirm="confirmarCancelar"
    >
      ¿Cancelar este registro de ruta? Esta acción no modifica el inventario ni la ubicación de los cilindros.
    </AppConfirmDialog>

    <AppConfirmDialog
      v-model="eliminarOpen"
      title="Eliminar ruta"
      variant="danger"
      confirm-label="Sí, eliminar"
      loading-label="Eliminando..."
      :loading="deleteMutation.isPending.value"
      @confirm="confirmarEliminar"
    >
      Baja lógica de la ruta. ¿Continuar?
    </AppConfirmDialog>
  </div>
</template>

<script setup lang="ts">
import { exportarListadoExcel } from '@/shared/utils/exportarListadoExcel'
import { contar, sumar } from '@/shared/utils/excelResumen'
import { rutasPueblosService } from '@/modules/balones/rutas-pueblos/services/rutas-pueblos.service'

import { computed, ref, watch } from 'vue'
import {
  useDeleteRutaPuebloMutation,
  useIniciarRutaPuebloMutation,
  useUpdateRutaPuebloMutation,
} from '@/modules/balones/rutas-pueblos/composables/useRutasPueblosMutations'
import { useRutasPueblosQuery } from '@/modules/balones/rutas-pueblos/composables/useRutasPueblosQuery'
import RutaPuebloCerrarModal from '@/modules/balones/rutas-pueblos/components/RutaPuebloCerrarModal.vue'
import RutaPuebloDetailModal from '@/modules/balones/rutas-pueblos/components/RutaPuebloDetailModal.vue'
import RutaPuebloFormModal from '@/modules/balones/rutas-pueblos/components/RutaPuebloFormModal.vue'
import RutaPuebloRetornoModal from '@/modules/balones/rutas-pueblos/components/RutaPuebloRetornoModal.vue'
import { useListaOpcionesQuery } from '@/modules/catalogos/composables/useListaOpcionesQuery'
import { ListaIds } from '@/shared/constants/lista-ids'
import {
  type RutaPueblo,
  type RutaPuebloListFilters,
} from '@/modules/balones/rutas-pueblos/interfaces/ruta-pueblo.interface'
import { balonesBreadcrumbItems } from '@/modules/balones/config/balones-breadcrumb'
import PageBreadcrumb from '@/modules/admin/components/PageBreadcrumb.vue'
import { useTutorialAutoStart } from '@/modules/soporte/composables/useTutorialAutoStart'
import { createBalonesRutasPueblosTutorial } from '@/modules/soporte/tutorials/balones-rutas-pueblos.tutorial'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { useAlmacenesQuery } from '@/modules/configuracion/almacenes/composables/useAlmacenesQuery'
import {
  AppActionMenu,
  AppConfirmDialog,
  AppListToolbar,
  AppPagination,
  AppTable,
  ListaOpcionBadge,
} from '@/shared/components'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ICONS } from '@/shared/constants/icons'
import { PermisoBanderas } from '@/shared/constants/permissions'
import { formatListDate } from '@/shared/utils/date'
import type { ActionMenuItem } from '@/shared/interfaces/action-menu.interface'
import type { DynamicFilterFieldDef, DynamicFilterValues } from '@/shared/interfaces/dynamic-filter.interface'

useTutorialAutoStart('balones-rutas-pueblos', createBalonesRutasPueblosTutorial)

const authStore = useAuthStore()

const buscar = ref('')
const dynamicFilters = ref<DynamicFilterValues>({})
const pagina = ref(1)
const limite = ref(10)
const formOpen = ref(false)
const detailOpen = ref(false)
const retornoOpen = ref(false)
const cerrarOpen = ref(false)
const iniciarOpen = ref(false)
const cancelarOpen = ref(false)
const eliminarOpen = ref(false)
const rutaActivaId = ref<number | null>(null)
const rutaSeleccionada = ref<RutaPueblo | null>(null)

const filters = ref<RutaPuebloListFilters>({
  buscar: '',
  pagina: 1,
  limite: 10,
})

const almacenesFilters = ref({ pagina: 1, limite: 200 })
const almacenesQuery = useAlmacenesQuery(almacenesFilters)

let buscarTimeout: ReturnType<typeof setTimeout> | undefined

function syncFilters() {
  const active = dynamicFilters.value
  filters.value = {
    buscar: buscar.value.trim(),
    pagina: pagina.value,
    limite: limite.value,
    estadoNombre:
      active.estadoNombre != null && String(active.estadoNombre) !== ''
        ? String(active.estadoNombre)
        : undefined,
    idAlmacen: active.idAlmacen != null ? Number(active.idAlmacen) : undefined,
    fechaDesde: active.fechaDesde ? String(active.fechaDesde) : undefined,
    fechaHasta: active.fechaHasta ? String(active.fechaHasta) : undefined,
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
  }, 300)
})

watch([pagina, limite], () => {
  syncFilters()
})

syncFilters()

const query = useRutasPueblosQuery(filters)
const estadoRutaQuery = useListaOpcionesQuery(ref(ListaIds.ESTADO_RUTA_PUEBLO))
const estadosRutaOptions = computed(() =>
  (estadoRutaQuery.data.value ?? []).map((o) => ({
    value: o.descripcion ?? o.nombre,
    label: o.nombre,
  })),
)
const iniciarMutation = useIniciarRutaPuebloMutation()
const updateMutation = useUpdateRutaPuebloMutation()
const deleteMutation = useDeleteRutaPuebloMutation()

const rows = computed(() => query.data.value?.data ?? [])
const isLoading = computed(() => query.isFetching.value)
const breadcrumbItems = balonesBreadcrumbItems('Ruta pueblos')

const canCreate = computed(() => authStore.hasPermission(PermisoBanderas.RUTAS_PUEBLOS_CREAR))
const canView = computed(() => authStore.hasPermission(PermisoBanderas.RUTAS_PUEBLOS_VER))
const canEdit = computed(() => authStore.hasPermission(PermisoBanderas.RUTAS_PUEBLOS_EDITAR))
const canDelete = computed(() => authStore.hasPermission(PermisoBanderas.RUTAS_PUEBLOS_ELIMINAR))

const filterFields = computed<DynamicFilterFieldDef[]>(() => [
  {
    key: 'estadoNombre',
    label: 'Estado',
    type: 'select',
    placeholder: 'Seleccionar estado',
    options: estadosRutaOptions.value,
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

const columns = [
  { key: 'fecha', label: 'Fecha' },
  { key: 'nombre_almacen', label: 'Almacén' },
  { key: 'nombre_chofer', label: 'Chofer' },
  { key: 'nombre_estado', label: 'Estado' },
  { key: 'cilindros', label: 'Cil.' },
  { key: 'm3', label: 'm³' },
  { key: 'descuadre', label: 'Descuadre' },
]

function refresh() {
  void query.refetch()
}

function openDetail(row: RutaPueblo) {
  if (!canView.value) return
  rutaActivaId.value = row.id
  detailOpen.value = true
}

function openRetorno(row: RutaPueblo) {
  if (!canView.value) return
  rutaActivaId.value = row.id
  retornoOpen.value = true
}

function openCerrar(row: RutaPueblo) {
  if (!canView.value) return
  rutaActivaId.value = row.id
  cerrarOpen.value = true
}

function askIniciar(row: RutaPueblo) {
  rutaSeleccionada.value = row
  iniciarOpen.value = true
}

function actionsFor(row: RutaPueblo): ActionMenuItem[] {
  const items: ActionMenuItem[] = []
  const estado = row.nombre_estado
  if (canEdit.value && estado === 'ABIERTA') {
    items.push({ key: 'iniciar', label: 'Iniciar ruta', icon: ICONS.mapPin })
  }
  if (canEdit.value && canView.value && estado === 'EN_RUTA') {
    items.push({ key: 'retorno', label: 'Registrar retorno', icon: ICONS.truck })
  }
  if (
    canEdit.value &&
    canView.value &&
    estado === 'EN_RUTA' &&
    Number(row.total_retornados) >= Number(row.total_cilindros)
  ) {
    items.push({ key: 'cerrar', label: 'Cerrar ruta', icon: ICONS.clipboardCheck })
  }
  if (canEdit.value && estado !== 'CERRADA' && estado !== 'CANCELADA') {
    items.push({ key: 'cancelar', label: 'Cancelar', icon: ICONS.x, danger: true })
  }
  if (canDelete.value && estado !== 'EN_RUTA') {
    items.push({ key: 'eliminar', label: 'Eliminar', icon: ICONS.trash, danger: true })
  }
  return items
}

function onAction(key: string, row: RutaPueblo) {
  rutaSeleccionada.value = row
  if (key === 'iniciar') askIniciar(row)
  if (key === 'retorno') openRetorno(row)
  if (key === 'cerrar') openCerrar(row)
  if (key === 'cancelar') cancelarOpen.value = true
  if (key === 'eliminar') eliminarOpen.value = true
}

async function confirmarIniciar() {
  const userId = authStore.user?.id
  const row = rutaSeleccionada.value
  if (!userId || !row) return
  await iniciarMutation.mutateAsync({ id: row.id, idUsuarioAuditoria: userId })
  iniciarOpen.value = false
}

async function confirmarCancelar() {
  const userId = authStore.user?.id
  const row = rutaSeleccionada.value
  if (!userId || !row) return
  await updateMutation.mutateAsync({
    id: row.id,
    payload: { idUsuarioAuditoria: userId, estadoNombre: 'CANCELADA' },
  })
  cancelarOpen.value = false
}

async function confirmarEliminar() {
  const userId = authStore.user?.id
  const row = rutaSeleccionada.value
  if (!userId || !row) return
  await deleteMutation.mutateAsync({ id: row.id, idUsuarioAuditoria: userId })
  eliminarOpen.value = false
}

// Reporte simple de todas las páginas, con los filtros actuales del listado.
const exportarListado = () =>
  exportarListadoExcel({
    nombre: 'Rutas a pueblos',
    listar: rutasPueblosService.listar,
    filtros: filters.value,
    campos: [
      ['fecha', 'Fecha', 'fecha'],
      ['nombre_almacen', 'Almacén'],
      ['nombre_chofer', 'Chofer'],
      ['nombre_usuario_responsable', 'Responsable'],
      ['nombre_estado', 'Estado'],
      ['total_cilindros', 'Cilindros salidos', 'cantidad'],
      ['total_retornados', 'Cilindros retornados', 'cantidad'],
      ['m3_reportado_ventas', 'm³ vendidos (reportado)', 'numero'],
      ['m3_calculado', 'm³ calculado', 'numero'],
      ['descuadre_m3', 'Descuadre (m³)', 'numero'],
      ['observacion', 'Observación'],
    ],
    resumen: {
      agrupar: [
        ['nombre_estado', 'Estado'],
        ['nombre_chofer', 'Chofer'],
        ['nombre_almacen', 'Almacén'],
      ],
      kpis: (rows) => [
        { label: 'Cilindros salidos', value: sumar(rows, (r) => r.total_cilindros), tono: 'info' },
        { label: 'Cilindros retornados', value: sumar(rows, (r) => r.total_retornados), tono: 'exito' },
        { label: 'm³ vendidos (reportado)', value: sumar(rows, (r) => r.m3_reportado_ventas), tono: 'info' },
        {
          label: 'Rutas con descuadre',
          value: contar(rows, (r) => Math.abs(Number(r.descuadre_m3) || 0) > 0),
          tono: 'alerta',
          detalle: `${sumar(rows, (r) => r.descuadre_m3)} m³ de descuadre acumulado`,
        },
      ],
    },
  })
</script>
