<template>
  <div>
    <PageBreadcrumb page-title="Tipos de balón" :items="breadcrumbItems" />

    <AppTable
      data-tutorial="tipos-tabla"
      :columns="columns"
      :rows="rows"
      row-key="id"
      :loading="isLoading"
    >
      <template #toolbar>
        <AppListToolbar
          :on-export="exportarListado"
          v-model:search="buscar"
          search-placeholder="Nombre o gas..."
        >
          <template #actions>
            <button
              v-if="canCreate"
              type="button"
              data-tutorial="tipos-nuevo"
              class="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600"
              @click="openCreateModal"
            >
              <AppIcon :name="ICONS.plus" :size="18" />
              Nuevo
            </button>
          </template>
        </AppListToolbar>
      </template>

      <template #cell-capacidad="{ row }">
        <span
          v-if="row.capacidad != null || row.capacidad_lb != null"
          class="whitespace-nowrap"
        >
          <template v-if="row.capacidad != null">
            {{ row.capacidad }}
            <span class="text-gray-400">{{ row.nombre_unidad_medida || 'm³' }}</span>
          </template>
          <template v-if="row.capacidad != null && row.capacidad_lb != null"> · </template>
          <template v-if="row.capacidad_lb != null">{{ row.capacidad_lb }} lb</template>
        </span>
        <span v-else class="text-gray-400">—</span>
      </template>

      <template #cell-peso="{ value }">
        <span v-if="value != null">{{ value }} kg</span>
        <span v-else class="text-gray-400">—</span>
      </template>

      <template #cell-vigencia_ph_anios="{ value }">
        <AppBadge
          v-if="value != null"
          size="sm"
          variant="light"
          color="success"
          title="Vigencia de prueba hidrostática (P.H.)"
        >
          {{ value }} {{ Number(value) === 1 ? 'año' : 'años' }}
        </AppBadge>
        <span v-else class="text-gray-400">—</span>
      </template>

      <template #cell-total_balones="{ value }">
        <AppBadge
          size="sm"
          variant="light"
          :color="Number(value ?? 0) > 0 ? 'primary' : 'neutral'"
          title="Cilindros activos asociados a este tipo"
        >
          {{ value ?? 0 }}
          {{ Number(value ?? 0) === 1 ? 'cilindro' : 'cilindros' }}
        </AppBadge>
      </template>

      <template #actions="{ row }">
        <div class="inline-flex items-center justify-end gap-1.5">
          <button
            v-if="canView"
            type="button"
            title="Ver detalle"
            data-tutorial="tipos-ver"
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-300 text-gray-600 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
            @click="openDetailModal(row)"
          >
            <AppIcon :name="ICONS.eye" :size="15" />
          </button>
          <AppActionMenu
            data-tutorial="tipos-acciones"
            :items="actionItemsForRow(row)"
            :execute="(key) => onActionSelect(key, row)"
          />
        </div>
      </template>

      <template #footer>
        <AppPagination
          v-model:pagina="pagina"
          v-model:limite="limite"
          :meta="tiposBalonQuery.data.value?.meta"
          :disabled="isLoading"
        />
      </template>
    </AppTable>

    <TipoBalonFormModal
      v-model="formModalOpen"
      :mode="formMode"
      :tipo-balon="selectedTipoBalon"
      @saved="onTipoBalonSaved"
    />

    <TipoBalonDetailModal v-model="detailModalOpen" :tipo-id="tipoToViewId" />

    <AppModal
      v-model="deleteModalOpen"
      title="Eliminar tipo de balón"
      :subtitle="
        deleteBlockedByCilindros
          ? 'Este tipo tiene cilindros activos asociados.'
          : 'No se puede eliminar si tiene cilindros o está en el catálogo de precios.'
      "
      size="sm"
    >
      <div
        v-if="deleteBlockedByCilindros"
        class="rounded-lg border border-error-200 bg-error-50 px-3 py-2.5 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-300"
      >
        No puedes eliminar
        <span class="font-medium">{{ tipoBalonToDelete?.nombre }}</span>
        porque tiene
        <span class="font-medium">{{ tipoBalonToDelete?.total_balones ?? 0 }}</span>
        cilindro(s) activo(s). Reasigna o da de baja esos cilindros e inténtalo de nuevo.
      </div>

      <p v-else class="text-sm text-gray-600 dark:text-gray-400">
        ¿Confirmas que deseas eliminar
        <span class="font-medium text-gray-800 dark:text-white/90">
          {{ tipoBalonToDelete?.nombre }}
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
          {{ deleteBlockedByCilindros ? 'Cerrar' : 'Cancelar' }}
        </button>
        <button
          v-if="!deleteBlockedByCilindros"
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
import { seccionPorGrupo, sumar } from '@/shared/utils/excelResumen'
import { tiposBalonService } from '@/modules/balones/tipos-balon/services/tipos-balon.service'

import { computed, ref, watch } from 'vue'
import PageBreadcrumb from '@/modules/admin/components/PageBreadcrumb.vue'
import { useTutorialAutoStart } from '@/modules/soporte/composables/useTutorialAutoStart'
import { createBalonesTiposTutorial } from '@/modules/soporte/tutorials/balones-tipos.tutorial'
import TipoBalonFormModal from '@/modules/balones/tipos-balon/components/TipoBalonFormModal.vue'
import TipoBalonDetailModal from '@/modules/balones/tipos-balon/components/TipoBalonDetailModal.vue'
import { useDeleteTipoBalonMutation } from '@/modules/balones/tipos-balon/composables/useTipoBalonMutations'
import { useTiposBalonQuery } from '@/modules/balones/tipos-balon/composables/useTiposBalonQuery'
import { balonesBreadcrumbItems } from '@/modules/balones/config/balones-breadcrumb'
import type {
  TipoBalon,
  TipoBalonFormMode,
  TipoBalonListFilters,
} from '@/modules/balones/tipos-balon/interfaces/tipo-balon.interface'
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
import type { ActionMenuItem } from '@/shared/interfaces/action-menu.interface'
import type { TableColumn } from '@/shared/interfaces/table.interface'

useTutorialAutoStart('balones-tipos', createBalonesTiposTutorial)

const authStore = useAuthStore()

const buscar = ref('')
const pagina = ref(1)
const limite = ref(10)

const filters = ref<TipoBalonListFilters>({
  buscar: '',
  pagina: 1,
  limite: 10,
})

const tiposBalonQuery = useTiposBalonQuery(filters)
const deleteMutation = useDeleteTipoBalonMutation()

const formModalOpen = ref(false)
const formMode = ref<TipoBalonFormMode>('create')
const selectedTipoBalon = ref<TipoBalon | null>(null)

const detailModalOpen = ref(false)
const tipoToViewId = ref<number | null>(null)

const deleteModalOpen = ref(false)
const tipoBalonToDelete = ref<TipoBalon | null>(null)
const deleteBlockedByCilindros = computed(
  () => Number(tipoBalonToDelete.value?.total_balones ?? 0) > 0,
)

const breadcrumbItems = computed(() => balonesBreadcrumbItems('Tipos de balón'))

const canCreate = computed(() => authStore.hasPermission(PermisoBanderas.TIPOS_BALON_CREAR))
const canView = computed(() => authStore.hasPermission(PermisoBanderas.TIPOS_BALON_VER))
const canEdit = computed(() => authStore.hasPermission(PermisoBanderas.TIPOS_BALON_EDITAR))
const canDelete = computed(() => authStore.hasPermission(PermisoBanderas.TIPOS_BALON_ELIMINAR))

const isLoading = computed(() => tiposBalonQuery.isFetching.value)
const rows = computed(() => tiposBalonQuery.data.value?.data ?? [])

const columns = computed<TableColumn<TipoBalon>[]>(() => [
  { key: 'nombre', label: 'Nombre' },
  { key: 'nombre_gas', label: 'Gas' },
  { key: 'capacidad', label: 'Capacidad' },
  { key: 'peso', label: 'Peso tara', cellClass: 'whitespace-nowrap' },
  { key: 'vigencia_ph_anios', label: 'Vigencia P.H.' },
  { key: 'total_balones', label: 'Cilindros' },
])

let buscarTimeout: ReturnType<typeof setTimeout> | undefined

const syncFilters = () => {
  filters.value = {
    buscar: buscar.value.trim(),
    pagina: pagina.value,
    limite: limite.value,
  }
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

const openCreateModal = () => {
  formMode.value = 'create'
  selectedTipoBalon.value = null
  formModalOpen.value = true
}

const openEditModal = (tipoBalon: TipoBalon) => {
  formMode.value = 'edit'
  selectedTipoBalon.value = tipoBalon
  formModalOpen.value = true
}

const openDetailModal = (tipoBalon: TipoBalon) => {
  tipoToViewId.value = tipoBalon.id
  detailModalOpen.value = true
}

const openDeleteModal = (tipoBalon: TipoBalon) => {
  tipoBalonToDelete.value = tipoBalon
  deleteModalOpen.value = true
}

function actionItemsForRow(row: TipoBalon): ActionMenuItem[] {
  const busy = deleteMutation.isPending.value
  const blockedByCilindros = Number(row.total_balones ?? 0) > 0

  return [
    {
      key: 'edit',
      label: 'Editar',
      icon: ICONS.pencil,
      disabled: busy,
      hidden: !canEdit.value,
    },
    {
      key: 'delete',
      label: blockedByCilindros ? 'Eliminar (tiene cilindros)' : 'Eliminar',
      icon: ICONS.trash,
      danger: !blockedByCilindros,
      disabled: busy || blockedByCilindros,
      hidden: !canDelete.value,
    },
  ]
}

function onActionSelect(key: string, row: TipoBalon) {
  if (key === 'edit') openEditModal(row)
  if (key === 'delete') openDeleteModal(row)
}

const confirmDelete = async () => {
  const currentUserId = authStore.user?.id
  if (!tipoBalonToDelete.value || !currentUserId) return

  try {
    await deleteMutation.mutateAsync({
      id: tipoBalonToDelete.value.id,
      idUsuarioAuditoria: currentUserId,
    })
    deleteModalOpen.value = false
    tipoBalonToDelete.value = null
  } catch {
    // toast en mutation
  }
}

const onTipoBalonSaved = () => {
  selectedTipoBalon.value = null
}

// Reporte simple de todas las páginas, con los filtros actuales del listado.
const exportarListado = () =>
  exportarListadoExcel({
    nombre: 'Tipos de cilindro',
    listar: tiposBalonService.listar,
    filtros: filters.value,
    campos: [
      ['nombre', 'Tipo de cilindro'],
      ['nombre_gas', 'Gas'],
      ['capacidad', 'Capacidad', 'numero'],
      ['nombre_unidad_medida', 'Unidad'],
      ['capacidad_lb', 'Capacidad (lb)', 'numero'],
      ['peso', 'Peso', 'numero'],
      ['peso_tara_lb', 'Peso tara (lb)', 'numero'],
      ['presion_llenado_psi', 'Presión de llenado (psi)', 'numero'],
      ['vigencia_ph_anios', 'Vigencia P.H. (años)', 'numero'],
      ['total_balones', 'Cilindros registrados', 'cantidad'],
      ['estado', 'Estado', 'estado'],
    ],
    resumen: {
      agrupar: [['nombre_gas', 'Gas']],
      kpis: (rows) => [
        { label: 'Cilindros registrados', value: sumar(rows, (r) => r.total_balones), tono: 'exito' },
      ],
      secciones: (rows) => [
        seccionPorGrupo(rows, {
          titulo: 'Cilindros registrados por tipo',
          columna: 'Tipo de cilindro',
          clave: (r) => r.nombre,
          conteo: false,
          medidas: [{ header: 'Cilindros', valor: (r) => Number(r.total_balones) || 0 }],
          ordenarPor: 'medida',
        }),
      ],
    },
  })
</script>
