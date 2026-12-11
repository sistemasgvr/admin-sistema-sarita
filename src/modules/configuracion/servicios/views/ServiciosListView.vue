<template>
  <div>
    <PageBreadcrumb page-title="Servicios externos" />

    <!-- data-tutorial: anclas de la ruta guiada de Soporte (Configuración › servicios externos). -->
    <AppTable
      data-tutorial="servicios-tabla"
      :columns="columns"
      :rows="rows"
      row-key="id"
      :loading="isLoading"
    >
      <template #toolbar>
        <AppListToolbar
          :on-export="exportarListado"
          v-model:search="buscar"
          search-placeholder="Código, nombre o URL..."
        >
          <template #actions>
            <button
              v-if="canCreate"
              type="button"
              data-tutorial="servicios-nuevo"
              class="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs transition hover:bg-brand-600"
              @click="openCreateModal"
            >
              <AppIcon :name="ICONS.plus" :size="18" />
              Nuevo
            </button>
          </template>
        </AppListToolbar>
      </template>

      <template #cell-tiene_contrasena="{ row }">
        <AppBadge :color="row.tiene_contrasena ? 'success' : 'neutral'">
          {{ row.tiene_contrasena ? 'Configurada' : 'Sin contraseña' }}
        </AppBadge>
      </template>

      <template #actions="{ row }">
        <button
          v-if="canEdit"
          type="button"
          data-tutorial="servicios-editar"
          title="Editar"
          class="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-500/10"
          @click="openEditModal(row)"
        >
          <AppIcon :name="ICONS.pencil" :size="16" />
          <!-- Editar -->
        </button>

        <button
          v-if="canDelete"
          type="button"
          data-tutorial="servicios-eliminar"
          title="Eliminar"
          class="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-error-500 hover:bg-error-500/10"
          @click="openDeleteModal(row)"
        >
          <AppIcon :name="ICONS.trash" :size="16" />
          <!-- Eliminar -->
        </button>
      </template>

      <template #footer>
        <AppPagination
          v-model:pagina="pagina"
          v-model:limite="limite"
          :meta="serviciosQuery.data.value?.meta"
          :disabled="isLoading"
        />
      </template>
    </AppTable>

    <ServicioFormModal
      v-model="formModalOpen"
      :mode="formMode"
      :servicio="selectedServicio"
      @saved="onServicioSaved"
    />

    <AppModal
      v-model="deleteModalOpen"
      title="Eliminar servicio externo"
      subtitle="Esta acción desactivará el servicio en el sistema."
      size="sm"
    >
      <p class="text-sm text-gray-600 dark:text-gray-400">
        ¿Confirmas que deseas eliminar
        <span class="font-medium text-gray-800 dark:text-white/90">
          {{ servicioToDelete?.nombre }}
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
import { configuracionServiciosService } from '@/modules/configuracion/servicios/services/configuracion-servicios.service'

import { computed, ref, watch } from 'vue'
import PageBreadcrumb from '@/modules/admin/components/PageBreadcrumb.vue'
import ServicioFormModal from '@/modules/configuracion/servicios/components/ServicioFormModal.vue'
import { useDeleteConfiguracionServicioMutation } from '@/modules/configuracion/servicios/composables/useConfiguracionServicioMutations'
import { useConfiguracionServiciosQuery } from '@/modules/configuracion/servicios/composables/useConfiguracionServiciosQuery'
import type {
  ConfiguracionServicio,
  ConfiguracionServicioFormMode,
  ConfiguracionServicioListFilters,
} from '@/modules/configuracion/servicios/interfaces/configuracion-servicio.interface'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { useTutorialAutoStart } from '@/modules/soporte/composables/useTutorialAutoStart'
import { createConfiguracionServiciosTutorial } from '@/modules/soporte/tutorials/configuracion-servicios.tutorial'
import { AppBadge, AppListToolbar, AppModal, AppPagination, AppTable } from '@/shared/components'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ICONS } from '@/shared/constants/icons'
import { PermisoBanderas } from '@/shared/constants/permissions'
import type { TableColumn } from '@/shared/interfaces/table.interface'

const authStore = useAuthStore()

useTutorialAutoStart('configuracion-servicios', createConfiguracionServiciosTutorial)

const buscar = ref('')
const pagina = ref(1)
const limite = ref(10)

const filters = ref<ConfiguracionServicioListFilters>({
  buscar: '',
  pagina: 1,
  limite: 10,
})

const serviciosQuery = useConfiguracionServiciosQuery(filters)
const deleteMutation = useDeleteConfiguracionServicioMutation()

const formModalOpen = ref(false)
const formMode = ref<ConfiguracionServicioFormMode>('create')
const selectedServicio = ref<ConfiguracionServicio | null>(null)

const deleteModalOpen = ref(false)
const servicioToDelete = ref<ConfiguracionServicio | null>(null)

const canCreate = computed(() =>
  authStore.hasPermission(PermisoBanderas.CONFIGURACION_SERVICIOS_CREAR),
)
const canEdit = computed(() =>
  authStore.hasPermission(PermisoBanderas.CONFIGURACION_SERVICIOS_EDITAR),
)
const canDelete = computed(() =>
  authStore.hasPermission(PermisoBanderas.CONFIGURACION_SERVICIOS_ELIMINAR),
)

const isLoading = computed(() => serviciosQuery.isFetching.value)
const rows = computed(() => serviciosQuery.data.value?.data ?? [])

const columns = computed<TableColumn<ConfiguracionServicio>[]>(() => [
  { key: 'codigo', label: 'Código' },
  { key: 'nombre', label: 'Nombre' },
  { key: 'usuario', label: 'Usuario' },
  { key: 'email', label: 'Correo' },
  { key: 'url', label: 'URL' },
  { key: 'tiene_contrasena', label: 'Contraseña' },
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
  selectedServicio.value = null
  formModalOpen.value = true
}

const openEditModal = (servicio: ConfiguracionServicio) => {
  formMode.value = 'edit'
  selectedServicio.value = servicio
  formModalOpen.value = true
}

const openDeleteModal = (servicio: ConfiguracionServicio) => {
  servicioToDelete.value = servicio
  deleteModalOpen.value = true
}

const confirmDelete = async () => {
  if (!servicioToDelete.value) return

  try {
    await deleteMutation.mutateAsync(servicioToDelete.value.id)
    deleteModalOpen.value = false
    servicioToDelete.value = null
  } catch {
    // toast en mutation
  }
}

const onServicioSaved = () => {
  selectedServicio.value = null
}

// Reporte simple de todas las páginas, con los filtros actuales del listado.
const exportarListado = () =>
  exportarListadoExcel({
    nombre: 'Servicios',
    listar: configuracionServiciosService.listar,
    filtros: filters.value,
    campos: [
      ['codigo', 'Código', 'texto'],
      ['nombre', 'Servicio'],
      ['usuario', 'Usuario', 'texto'],
      ['email', 'Correo'],
      ['url', 'URL', 'texto'],
      ['observacion', 'Observación'],
      ['estado', 'Estado', 'estado'],
    ],
  })
</script>
