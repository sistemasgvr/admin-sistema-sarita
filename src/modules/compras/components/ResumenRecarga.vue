<template>
  <DetailSectionCard
    v-if="idRecargaPlanta"
    title="Orden de recarga vinculada"
    :icon="ICONS.cylinder"
    :full-width="true"
  >
    <template v-if="editable && propios.length" #actions>
      <button
        type="button"
        class="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
        @click="abrirCorreccion"
      >
        <AppIcon :name="ICONS.pencil" :size="13" />
        Corregir cilindros
      </button>
    </template>

    <CompraRecargaPlantaDetalle
      :recarga="recargaDeLaCompra"
      :loading="recargaQuery.isLoading.value"
      :hint="hintDetalle"
    />

    <AppModal v-model="modalOpen" title="Cilindros de este comprobante" size="lg">
      <p class="mb-3 text-sm text-gray-600 dark:text-gray-400">
        Marca los cilindros que detalla el comprobante. El gas ingresado se ajusta a los que ya
        llegaron. Si todo el gas de un producto ya había ingresado, la compra toma esa cantidad y su
        total se recalcula.
      </p>
      <CompraCilindrosSelector
        v-model:cubiertos="seleccion"
        :detalles="cilindros"
        :id-compra="idCompra"
        :disabled="asignarMutation.isPending.value"
      />
      <template #footer>
        <button
          type="button"
          class="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 dark:border-gray-700 dark:text-gray-300"
          :disabled="asignarMutation.isPending.value"
          @click="modalOpen = false"
        >
          Cancelar
        </button>
        <button
          type="button"
          class="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-70"
          :disabled="!seleccion.length || asignarMutation.isPending.value"
          @click="guardar"
        >
          {{ asignarMutation.isPending.value ? 'Guardando...' : 'Guardar' }}
        </button>
      </template>
    </AppModal>
  </DetailSectionCard>
</template>

<script setup lang="ts">
import { computed, ref, toRef } from 'vue'
import { useRecargaPlantaQuery } from '@/modules/balones/recargas/composables/useRecargasPlantaQuery'
import CompraCilindrosSelector from '@/modules/compras/components/CompraCilindrosSelector.vue'
import CompraRecargaPlantaDetalle from '@/modules/compras/components/CompraRecargaPlantaDetalle.vue'
import { useAsignarCilindrosMutation } from '@/modules/compras/composables/useCompraMutations'
import { AppModal } from '@/shared/components'
import AppIcon from '@/shared/components/AppIcon.vue'
import DetailSectionCard from '@/shared/components/detail/DetailSectionCard.vue'
import { ICONS } from '@/shared/constants/icons'

const props = defineProps<{
  idRecargaPlanta: number | null
  /** La orden puede tener varias compras: solo se muestran los cilindros de esta. */
  idCompra: number | null
  editable?: boolean
}>()

const hintDetalle =
  'Estos son los cilindros que cubre esta compra. La cantidad del detalle de productos puede diferir de la capacidad del balón porque el gas se factura agrupado por producto.'

const recargaQuery = useRecargaPlantaQuery(toRef(props, 'idRecargaPlanta'))
const cilindros = computed(() => recargaQuery.data.value?.detalles ?? [])
const propios = computed(() =>
  cilindros.value.filter((c) => props.idCompra != null && c.id_comprobante_compra === props.idCompra),
)
const recargaDeLaCompra = computed(() =>
  recargaQuery.data.value ? { ...recargaQuery.data.value, detalles: propios.value } : null,
)

const asignarMutation = useAsignarCilindrosMutation()
const modalOpen = ref(false)
const seleccion = ref<number[]>([])

function abrirCorreccion() {
  seleccion.value = propios.value.map((c) => c.id_balon)
  modalOpen.value = true
}

async function guardar() {
  if (!props.idCompra || !seleccion.value.length) return
  await asignarMutation.mutateAsync({ id: props.idCompra, balones: seleccion.value })
  modalOpen.value = false
}
</script>
