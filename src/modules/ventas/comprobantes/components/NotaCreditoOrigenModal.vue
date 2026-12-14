<template>
  <AppModal
    v-model="open"
    :title="title ?? 'Nueva nota de crédito'"
    :subtitle="subtitle ?? 'Busca la boleta o factura a corregir'"
    size="xl"
  >
    <div class="space-y-4">
      <DetailSectionCard title="Documento origen" :icon="ICONS.search" :full-width="true">
        <AppInput v-model="buscar" label="Buscar venta" placeholder="Serie-número o cliente..." />
        <p class="mt-2 text-xs text-gray-500 dark:text-gray-400">
          {{
            incluirVsd
              ? 'Se muestran boletas y facturas vigentes (aunque SUNAT aún no las acepte) y ventas sin documento.'
              : 'Solo se muestran boletas y facturas aceptadas por SUNAT.'
          }}
        </p>
      </DetailSectionCard>

      <DetailSectionCard title="Resultados" :icon="ICONS.receipt" :full-width="true">
        <p role="status" class="mb-2 min-h-5 text-sm text-gray-500 dark:text-gray-400">
          {{ loading ? 'Buscando comprobantes...' : '' }}
        </p>
        <div class="h-80">
          <div
            v-if="!resultados.length && !loading"
            class="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
          >
            {{
              buscar.trim()
                ? incluirVsd
                  ? 'No se encontraron ventas vigentes con ese criterio.'
                  : 'No se encontraron boletas/facturas aceptadas con ese criterio.'
                : 'Escribe para buscar o espera el listado reciente de ventas.'
            }}
          </div>
          <div
            v-show="resultados.length || loading"
            :aria-busy="loading"
            class="h-full overflow-auto rounded-xl border border-gray-200 dark:border-gray-800"
          >
            <table class="min-w-full text-sm">
              <thead class="sticky top-0 bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th class="px-3 py-2 text-left">Comprobante</th>
                  <th class="px-3 py-2 text-left">Cliente</th>
                  <th class="px-3 py-2 text-left">Fecha</th>
                  <th class="px-3 py-2 text-right">Total</th>
                  <th class="px-3 py-2 text-right">Acción</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in resultados"
                  :key="row.id"
                  class="border-t border-gray-100 dark:border-gray-800"
                >
                  <td class="px-3 py-2">
                    <p class="font-medium text-gray-800 dark:text-white/90">
                      {{ row.serie }}-{{ row.numero }}
                    </p>
                    <div class="mt-1">
                      <ListaOpcionBadge
                        :value="row.nombre_tipo_comprobante ?? row.codigo_tipo_comprobante"
                      />
                    </div>
                  </td>
                  <td class="px-3 py-2">
                    <p class="max-w-sm truncate" :title="row.nombre_cliente ?? undefined">{{ row.nombre_cliente ?? '—' }}</p>
                  </td>
                  <td class="px-3 py-2">{{ formatFecha(row.fecha) }}</td>
                  <td class="px-3 py-2 text-right tabular-nums">
                    {{ formatMoney(Number(row.total_importe ?? 0)) }}
                  </td>
                  <td class="px-3 py-2 text-right">
                    <button
                      type="button"
                      :disabled="loading"
                      class="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-600 disabled:opacity-50"
                      @click="seleccionar(row)"
                    >
                      Usar
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </DetailSectionCard>
    </div>

    <template #footer>
      <button
        type="button"
        class="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
        @click="open = false"
      >
        Cancelar
      </button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useComprobanteCatalogosPosQuery } from '@/modules/ventas/comprobantes/composables/useComprobantesQuery'
import type { ComprobanteListItem } from '@/modules/ventas/comprobantes/interfaces/comprobante.interface'
import { comprobantesService } from '@/modules/ventas/comprobantes/services/comprobantes.service'
import { esOrigenDevolucion, esOrigenNotaCredito } from '@/modules/ventas/comprobantes/utils/origenComprobante'
import DetailSectionCard from '@/shared/components/detail/DetailSectionCard.vue'
import { AppInput, AppModal, ListaOpcionBadge } from '@/shared/components'
import { toastApiError } from '@/shared/composables/useToast'
import { useDebouncedSearch } from '@/shared/composables/useDebouncedSearch'
import { ICONS } from '@/shared/constants/icons'

const props = defineProps<{
  modelValue: boolean
  title?: string
  subtitle?: string
  /**
   * Devoluciones: acepta ventas sin documento y boletas/facturas vigentes aunque SUNAT
   * aún no las acepte. Sin esta opción (nota de crédito) solo boletas/facturas aceptadas.
   */
  incluirVsd?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  selected: [comprobante: ComprobanteListItem]
}>()

const catalogosQuery = useComprobanteCatalogosPosQuery()
const buscar = ref('')
const {
  results: resultados,
  loading,
  search,
  cancel,
} = useDebouncedSearch(buscarVentas, {
  onError: (error) => toastApiError(error, 'No se pudieron buscar las ventas'),
})

const open = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
})

const idEstadoAceptado = computed(() => {
  const estados = catalogosQuery.data.value?.estadosSunat ?? []
  return estados.find((e) => e.nombre.toUpperCase() === 'ACEPTADO')?.id ?? null
})

watch(
  () => props.modelValue,
  (isOpen) => {
    cancel()
    resultados.value = []
    if (!isOpen) return
    buscar.value = ''
    search('', true)
  },
  { immediate: true },
)

watch(
  buscar,
  () => {
    if (props.modelValue) search(buscar.value)
  },
  { flush: 'sync' },
)

watch(idEstadoAceptado, (id) => {
  if (props.modelValue && id != null) {
    search(buscar.value, true)
  }
})

function esOrigenValido(row: ComprobanteListItem) {
  return props.incluirVsd ? esOrigenDevolucion(row) : esOrigenNotaCredito(row)
}

async function buscarVentas(term: string) {
  const response = await comprobantesService.listar({
    buscar: term || undefined,
    // Las VSD no pasan por SUNAT: con incluirVsd el filtro de estado va en el cliente.
    idEstadoSunat: props.incluirVsd ? undefined : (idEstadoAceptado.value ?? undefined),
    pagina: 1,
    limite: props.incluirVsd ? 50 : 30,
  })

  return (response.data ?? []).filter(esOrigenValido)
}

function formatMoney(value: number) {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(value)
}

function formatFecha(value: string) {
  const base = String(value ?? '').slice(0, 10)
  const [y, m, d] = base.split('-')
  if (!y || !m || !d) return value
  return `${d}/${m}/${y}`
}

function seleccionar(row: ComprobanteListItem) {
  emit('selected', row)
  open.value = false
}
</script>
