<template>
  <AppModal v-model="open" :title="devolucion ? `Devolución ${devolucion.codigo}` : 'Devolución'" :subtitle="subtitulo" size="xl">
    <div v-if="query.isLoading.value" class="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
      Cargando...
    </div>

    <div v-else-if="devolucion" class="space-y-4">
      <div
        v-if="devolucion.estado === 0"
        class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
      >
        Anulada el {{ formatFecha(devolucion.fechaAnulacion) }}: {{ devolucion.motivoAnulacion }}
      </div>

      <DetailSectionCard title="Resumen" :icon="ICONS.receipt" :items="items" :full-width="true" />

      <DetailSectionCard title="Ítems devueltos" :icon="ICONS.package" :full-width="true">
        <p v-if="!devolucion.detalles.length" class="text-sm text-gray-500 dark:text-gray-400">
          Solo monto: no regresó mercadería.
        </p>
        <div v-else class="overflow-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <table class="min-w-full text-sm">
            <thead class="bg-gray-50 dark:bg-gray-900">
              <tr>
                <th class="px-3 py-2 text-left">Ítem</th>
                <th class="px-3 py-2 text-right">Cantidad</th>
                <th class="px-3 py-2 text-right">Precio</th>
                <th class="px-3 py-2 text-right">Importe</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="d in devolucion.detalles" :key="d.id" class="border-t border-gray-100 dark:border-gray-800">
                <td class="px-3 py-2">
                  <p class="font-medium text-gray-800 dark:text-white/90">{{ d.descripcion }}</p>
                  <p v-if="d.codigoBalon" class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                    Balón {{ d.codigoBalon }} · {{ d.devolverBalon ? 'regresó al almacén' : 'se quedó con el cliente' }}
                  </p>
                </td>
                <td class="px-3 py-2 text-right tabular-nums">{{ d.cantidad }}</td>
                <td class="px-3 py-2 text-right tabular-nums">{{ formatMoney(d.precioUnitario) }}</td>
                <td class="px-3 py-2 text-right tabular-nums">{{ formatMoney(d.importe) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </DetailSectionCard>

      <DetailSectionCard v-if="devolucion.movimientos.length" title="Movimientos de inventario" :icon="ICONS.refreshCw" :full-width="true">
        <ul class="divide-y divide-gray-100 text-sm dark:divide-gray-800">
          <li v-for="m in devolucion.movimientos" :key="m.id" class="flex justify-between gap-3 py-2">
            <span>
              {{ m.tipo }} · {{ m.naturaleza === 'BALON' ? `Balón ${m.codigoBalon}` : m.producto }}
              <span v-if="m.estado === 0" class="text-xs text-gray-500">(revertido)</span>
            </span>
            <span class="tabular-nums">{{ m.naturaleza === 'BALON' ? '1 envase' : m.cantidad }}</span>
          </li>
        </ul>
      </DetailSectionCard>
    </div>

    <template #footer>
      <button
        type="button"
        class="inline-flex items-center justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
        @click="open = false"
      >
        Cerrar
      </button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useDevolucionQuery } from '@/modules/ventas/devoluciones/composables/useDevoluciones'
import DetailSectionCard from '@/shared/components/detail/DetailSectionCard.vue'
import { AppModal } from '@/shared/components'
import { ICONS } from '@/shared/constants/icons'

const props = defineProps<{ modelValue: boolean; devolucionId: number | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const open = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
})

const query = useDevolucionQuery(computed(() => (props.modelValue ? props.devolucionId : null)))
const devolucion = computed(() => query.data.value ?? null)

const subtitulo = computed(() =>
  devolucion.value ? `${devolucion.value.comprobante} · ${devolucion.value.nombreCliente}` : undefined,
)

const items = computed(() => {
  const d = devolucion.value
  if (!d) return []
  return [
    { label: 'Fecha', value: formatFecha(d.fecha) },
    { label: 'Dinero entregado al cliente', value: formatMoney(d.montoReembolso) },
    ...(Number(d.montoAplicadoDeuda) > 0
      ? [{ label: 'Descontado de la cuenta por cobrar', value: formatMoney(d.montoAplicadoDeuda) }]
      : []),
    ...(Number(d.montoGarantia) > 0
      ? [{ label: 'Garantía devuelta (balones)', value: formatMoney(d.montoGarantia) }]
      : []),
    { label: 'Medio de pago', value: d.nombreMedioPago ?? '—' },
    { label: 'N° de operación', value: d.numeroOperacion ?? '—' },
    { label: 'Almacén de ingreso', value: d.nombreAlmacen ?? '—' },
    { label: 'Motivo', value: d.nombreMotivo ?? '—' },
    { label: 'Observación', value: d.observacion || '—' },
  ]
})

function formatMoney(value: number) {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(Number(value) || 0)
}

function formatFecha(value: string | null) {
  const [y, m, d] = String(value ?? '').slice(0, 10).split('-')
  return y && m && d ? `${d}/${m}/${y}` : '—'
}
</script>
