<template>
  <DetailSectionCard title="Avance de la recarga" :icon="ICONS.cylinder" :full-width="true">
    <template #actions>
      <div class="flex flex-wrap items-center gap-2">
        <button
          v-if="puedeRegistrarIngreso"
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-brand-500 px-3.5 py-2 text-xs font-semibold text-white shadow-theme-xs transition hover:bg-brand-600"
          @click="emit('registrar-ingreso')"
        >
          <AppIcon :name="ICONS.arrowDownToLine" :size="14" />
          Registrar ingreso
        </button>
        <RouterLink
          v-if="puedeRegistrarCompra"
          :to="{ name: 'admin-compras-nuevo', query: compraQuery }"
          class="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3.5 py-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        >
          <AppIcon :name="ICONS.receipt" :size="14" />
          Registrar compra
        </RouterLink>
      </div>
    </template>

    <div class="mb-3 flex flex-wrap items-center gap-2">
      <AppBadge :color="avance.llegados === avance.total ? 'success' : 'warning'">
        Llegaron {{ avance.llegados }} de {{ avance.total }}
      </AppBadge>
      <AppBadge :color="avance.conComprobante === avance.total ? 'success' : 'warning'">
        Con comprobante {{ avance.conComprobante }} de {{ avance.total }}
      </AppBadge>
      <AppBadge v-if="avance.completa" color="success" :icon="ICONS.check">Completa</AppBadge>
    </div>

    <div class="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
      <table class="min-w-full text-sm">
        <thead class="bg-gray-50 text-left text-gray-600 dark:bg-white/5 dark:text-gray-300">
          <tr>
            <th class="px-3 py-2 font-medium">Cilindro</th>
            <th class="px-3 py-2 font-medium">Gas</th>
            <th class="px-3 py-2 font-medium">Ingreso</th>
            <th class="px-3 py-2 font-medium">Guía del proveedor</th>
            <th class="px-3 py-2 font-medium">Comprobante</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="c in cilindros"
            :key="c.id"
            class="border-t border-gray-100 text-gray-600 dark:border-gray-800 dark:text-gray-400"
          >
            <td class="px-3 py-2">
              <p class="font-medium text-gray-800 dark:text-white/90">{{ c.codigo_balon ?? '—' }}</p>
              <p v-if="c.nombre_tipo_balon" class="text-xs text-gray-400">{{ c.nombre_tipo_balon }}</p>
            </td>
            <td class="px-3 py-2">{{ c.nombre_producto_gas_balon ?? '—' }}</td>
            <td class="px-3 py-2">
              <AppBadge size="sm" :color="c.situacion.colorIngreso">{{ c.situacion.ingreso }}</AppBadge>
              <p v-if="c.llego && c.nombre_almacen_llegada" class="mt-1 text-xs text-gray-400">
                {{ c.nombre_almacen_llegada }}
              </p>
            </td>
            <td class="px-3 py-2">
              {{ [c.serie_guia_ingreso, c.numero_guia_ingreso].filter(Boolean).join('-') || '—' }}
            </td>
            <td class="px-3 py-2">
              <RouterLink
                v-if="c.id_comprobante_compra && puedeVerCompras"
                :to="{ name: 'admin-compras-detalle', params: { id: c.id_comprobante_compra } }"
                class="font-medium text-brand-600 hover:underline dark:text-brand-400"
              >
                {{ c.situacion.comprobante }}
              </RouterLink>
              <AppBadge v-else size="sm" :color="c.situacion.colorComprobante">
                {{ c.situacion.comprobante }}
              </AppBadge>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="documento.compras?.length" class="mt-4">
      <p class="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
        Compras vinculadas
      </p>
      <ul class="space-y-1.5 text-sm text-gray-600 dark:text-gray-400">
        <li v-for="compra in documento.compras" :key="compra.id" class="flex flex-wrap gap-x-2">
          <RouterLink
            v-if="puedeVerCompras"
            :to="{ name: 'admin-compras-detalle', params: { id: compra.id } }"
            class="font-medium text-brand-600 hover:underline dark:text-brand-400"
          >
            {{ etiquetaCompra(compra) }}
          </RouterLink>
          <span v-else class="font-medium">{{ etiquetaCompra(compra) }}</span>
          <span>
            · {{ formatListDate(compra.fecha) }} · {{ compra.total_cilindros }}
            {{ compra.total_cilindros === 1 ? 'cilindro' : 'cilindros' }} ·
            {{ formatCurrency(compra.total_importe) }}
          </span>
        </li>
      </ul>
    </div>
  </DetailSectionCard>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { avanceRecarga, situacionCilindro } from '@/modules/balones/recargas/utils/avanceRecarga'
import type {
  DocumentoSalida,
  DocumentoSalidaCompra,
} from '@/modules/documentos-salida/interfaces/documento-salida.interface'
import { AppBadge } from '@/shared/components'
import AppIcon from '@/shared/components/AppIcon.vue'
import DetailSectionCard from '@/shared/components/detail/DetailSectionCard.vue'
import { ICONS } from '@/shared/constants/icons'
import { PermisoBanderas } from '@/shared/constants/permissions'
import { formatCurrency } from '@/shared/utils/currency'
import { formatListDate } from '@/shared/utils/date'

const props = defineProps<{
  documento: DocumentoSalida
  puedeRegistrarIngreso: boolean
  puedeRegistrarCompra: boolean
}>()

const emit = defineEmits<{ 'registrar-ingreso': [] }>()

const authStore = useAuthStore()
const puedeVerCompras = computed(() => authStore.hasPermission(PermisoBanderas.COMPRAS_VER))

const cilindros = computed(() =>
  props.documento.detalle
    .filter((linea) => linea.id_balon != null)
    .map((linea) => ({ ...linea, situacion: situacionCilindro(linea) })),
)
const avance = computed(() => avanceRecarga(cilindros.value))

/** La compra llega con proveedor, almacén y cilindros ya resueltos por la orden. */
const compraQuery = computed(() => {
  const doc = props.documento
  return {
    idRecargaPlanta: String(doc.id),
    ...(doc.id_proveedor ? { idProveedor: String(doc.id_proveedor) } : {}),
    ...(doc.id_almacen ? { idAlmacen: String(doc.id_almacen) } : {}),
  }
})

function etiquetaCompra(compra: DocumentoSalidaCompra) {
  return [compra.serie, compra.numero].filter(Boolean).join('-') || `Compra #${compra.id}`
}
</script>
