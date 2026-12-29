<template>
  <div>
    <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
      <p class="text-xs text-gray-500 dark:text-gray-400">
        {{ cubiertos.length }} de {{ detalles.length }} en este comprobante<template v-if="conLlegada">
          · {{ llegados.length }} por ingresar al almacén</template
        >
      </p>
      <button
        v-if="libres.length"
        type="button"
        class="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-60 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        :disabled="disabled || libres.every((id) => cubiertos.includes(id))"
        @click="cubiertos = [...libres]"
      >
        Marcar todos los pendientes
      </button>
    </div>

    <div class="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
      <table class="min-w-full text-sm">
        <thead class="bg-gray-50 text-left text-gray-600 dark:bg-white/5 dark:text-gray-300">
          <tr>
            <th class="w-28 px-3 py-2 font-medium">En este comprobante</th>
            <th v-if="conLlegada" class="w-20 px-3 py-2 font-medium">Llegó</th>
            <th class="px-3 py-2 font-medium">Cilindro</th>
            <th class="px-3 py-2 font-medium">Gas</th>
            <th class="px-3 py-2 font-medium">Situación</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="c in detalles"
            :key="c.id_balon"
            class="border-t border-gray-100 text-gray-600 dark:border-gray-800 dark:text-gray-400"
          >
            <td class="px-3 py-2">
              <AppCheckbox
                v-if="esLibre(c)"
                :id="`cubierto-${c.id_balon}`"
                :model-value="cubiertos.includes(c.id_balon)"
                :disabled="disabled"
                @update:model-value="(v) => (cubiertos = alternar(cubiertos, c.id_balon, v))"
              >
                <span class="sr-only">{{ c.codigo_balon }} en este comprobante</span>
              </AppCheckbox>
              <span v-else class="text-gray-400">—</span>
            </td>
            <td v-if="conLlegada" class="px-3 py-2">
              <AppIcon
                v-if="c.llego"
                :name="ICONS.check"
                :size="16"
                class="text-success-600 dark:text-success-500"
                title="Ya ingresó al almacén"
              />
              <AppCheckbox
                v-else
                :id="`llego-${c.id_balon}`"
                :model-value="llegados.includes(c.id_balon)"
                :disabled="disabled"
                @update:model-value="(v) => (llegados = alternar(llegados, c.id_balon, v))"
              >
                <span class="sr-only">{{ c.codigo_balon }} llegó</span>
              </AppCheckbox>
            </td>
            <td class="px-3 py-2">
              <p class="font-medium text-gray-800 dark:text-white/90">{{ c.codigo_balon ?? '—' }}</p>
              <p v-if="c.nombre_tipo_balon" class="text-xs text-gray-400">{{ c.nombre_tipo_balon }}</p>
            </td>
            <td class="px-3 py-2">
              {{ c.nombre_producto_gas_balon ?? c.nombre_producto ?? '—' }}
              <p v-if="c.capacidad_balon" class="text-xs text-gray-400">
                {{ c.capacidad_balon }} {{ c.unidad_capacidad_balon ?? '' }}
              </p>
            </td>
            <td class="px-3 py-2">
              <div class="flex flex-wrap gap-1.5">
                <AppBadge size="sm" :color="situacionCilindro(c).colorIngreso">
                  {{ situacionCilindro(c).ingreso }}
                </AppBadge>
                <AppBadge v-if="!esLibre(c)" size="sm" color="neutral">
                  {{ situacionCilindro(c).comprobante }}
                </AppBadge>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { RecargaPlantaDetalle } from '@/modules/balones/recargas/interfaces/recarga-planta.interface'
import { situacionCilindro } from '@/modules/balones/recargas/utils/avanceRecarga'
import { AppBadge, AppCheckbox } from '@/shared/components'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ICONS } from '@/shared/constants/icons'

const props = defineProps<{
  detalles: RecargaPlantaDetalle[]
  /** Compra que se está corrigiendo: sus cilindros también se pueden marcar. */
  idCompra?: number | null
  /** Muestra la columna para indicar cuáles llegaron. */
  conLlegada?: boolean
  disabled?: boolean
}>()

/** Ids de los cilindros que cubre el comprobante. */
const cubiertos = defineModel<number[]>('cubiertos', { required: true })
/** Ids de los que llegaron ahora, estén o no en el comprobante. */
const llegados = defineModel<number[]>('llegados', { default: () => [] })

function esLibre(c: RecargaPlantaDetalle) {
  return c.id_comprobante_compra == null || c.id_comprobante_compra === props.idCompra
}

const libres = computed(() => props.detalles.filter(esLibre).map((c) => c.id_balon))

function alternar(ids: number[], id: number, marcado: boolean) {
  return marcado ? [...ids.filter((x) => x !== id), id] : ids.filter((x) => x !== id)
}
</script>
