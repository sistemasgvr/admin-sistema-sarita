<template>
  <AppModal v-model="open" title="Registrar ingreso de cilindros" size="md">
    <div class="grid grid-cols-1 gap-4">
      <AvisoRepartoActivo
        :id-reparto="documento?.id_reparto_activo"
        :estado="documento?.estado_reparto_activo"
        accion="registrar el ingreso"
      />
      <div>
        <div class="mb-2 flex items-center justify-between gap-2">
          <p class="text-sm font-medium text-gray-700 dark:text-gray-400">
            Cilindros que llegaron ({{ marcados.length }} de {{ enPlanta.length }} en planta)
          </p>
          <button
            type="button"
            class="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
            @click="marcados = todosMarcados ? [] : enPlanta.map((c) => c.id_balon as number)"
          >
            {{ todosMarcados ? 'Quitar todos' : 'Marcar todos' }}
          </button>
        </div>
        <ul
          class="max-h-56 divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200 dark:divide-gray-800 dark:border-gray-800"
        >
          <li
            v-for="c in enPlanta"
            :key="c.id"
            class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2"
            :class="pideGas(c) ? 'bg-amber-50 dark:bg-amber-500/10' : ''"
          >
            <AppCheckbox
              :model-value="marcados.includes(c.id_balon as number)"
              @update:model-value="(v) => alternar(c.id_balon as number, v)"
            >
              <span class="font-medium">{{ c.codigo_balon }}</span>
              <span class="ml-2 text-gray-500 dark:text-gray-400">
                {{ [c.nombre_tipo_balon, c.comprobante_compra].filter(Boolean).join(' · ') }}
              </span>
            </AppCheckbox>
            <div v-if="pideGas(c)" class="flex items-start gap-2">
              <span class="pt-2.5 text-xs text-gray-600 dark:text-gray-300">
                Gas que trae<template v-if="c.unidad_capacidad_balon"> ({{ c.unidad_capacidad_balon }})</template>
              </span>
              <div class="w-28">
                <AppInput
                  type="number"
                  min="0"
                  step="any"
                  :aria-label="`Gas que trae el cilindro ${c.codigo_balon}`"
                  :model-value="cantidadGas(c)"
                  :error="errorGasCilindro(cantidadGas(c), Number(c.capacidad_balon))"
                  @update:model-value="(v) => (gas[c.id_balon as number] = Number(v) || 0)"
                />
              </div>
            </div>
          </li>
        </ul>
      </div>
      <AppDatePicker
        v-model="form.fechaLlegadaAlmacen"
        label="Fecha de llegada al almacén"
        required
      />
      <AppSelect
        v-model="form.idAlmacen"
        label="Almacén de retorno"
        required
        :options="almacenOptions"
      />
      <div class="grid grid-cols-2 gap-4">
        <AppInput v-model="form.serieGuiaIngreso" label="Serie guía proveedor" placeholder="T001" :maxlength="10" />
        <AppInput
          v-model="form.numeroGuiaIngreso"
          label="Número guía proveedor"
          placeholder="00000002"
          :maxlength="15"
        />
      </div>
      <!--
        El lote y su vencimiento no se piden acá: son datos de la ficha ICP, que
        se registra con "Registrar lote y protocolo" y trae además los análisis y
        los envases aprobados. Duplicarlos en dos sitios los dejaba desalineados.
      -->
      <AppDatePicker
        v-model="form.fechaPruebaHidrostatica"
        label="Prueba hidrostática"
        hint="Se registra en el libro de P.H. de cada cilindro que vuelve."
      />
      <!--
        El ingreso es siempre físico: ya no hay opción de "solo anotar la
        fecha". Esa variante dejaba la orden marcada como retornada con los
        cilindros todavía en planta, sin gas ingresado, y bloqueaba el retorno
        de verdad desde Compras.
      -->
      <p
        class="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400"
      >
        Al guardar, los cilindros marcados quedan disponibles en el almacén y entra su gas: lo
        facturado si ya tienen comprobante; si no (resaltados), la cantidad que indiques. La compra
        que registres después tomará esa cantidad sin volver a ingresarla. Los demás siguen en planta.
      </p>
    </div>

    <template #footer>
      <button
        type="button"
        class="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 dark:border-gray-700 dark:text-gray-300"
        :disabled="mutation.isPending.value"
        @click="open = false"
      >
        Cancelar
      </button>
      <button
        type="button"
        class="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-70"
        :disabled="!puedeGuardar || mutation.isPending.value"
        @click="onGuardar"
      >
        {{ mutation.isPending.value ? 'Guardando...' : 'Guardar' }}
      </button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import AvisoRepartoActivo from '@/modules/documentos-salida/components/AvisoRepartoActivo.vue'
import { useFinalizarRecargaMutation } from '@/modules/documentos-salida/composables/useDocumentoSalidaMutations'
import type { DocumentoSalida } from '@/modules/documentos-salida/interfaces/documento-salida.interface'
import { errorGasCilindro } from '@/modules/compras/utils/lineasGasRecarga'
import { useAlmacenesQuery } from '@/modules/configuracion/almacenes/composables/useAlmacenesQuery'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { AppCheckbox, AppDatePicker, AppInput, AppModal, AppSelect } from '@/shared/components'
import { ref } from 'vue'

const props = defineProps<{ documento: DocumentoSalida | null | undefined }>()

const open = defineModel<boolean>({ default: false })

const authStore = useAuthStore()
const mutation = useFinalizarRecargaMutation()

const almacenesFilters = ref({ pagina: 1, limite: 200 })
const almacenesQuery = useAlmacenesQuery(almacenesFilters)
const almacenOptions = computed(() => {
  const lista = almacenesQuery.data.value?.data ?? []
  const idSucursalDoc = props.documento?.id_sucursal
  const filtrados =
    idSucursalDoc != null
      ? lista.filter((a) => Number(a.id_sucursal) === Number(idSucursalDoc))
      : lista
  return filtrados.map((a) => ({ value: a.id, label: a.nombre }))
})

const form = reactive({
  fechaLlegadaAlmacen: '',
  idAlmacen: '' as number | '',
  fechaPruebaHidrostatica: '',
  serieGuiaIngreso: '',
  numeroGuiaIngreso: '',
})

const enPlanta = computed(() =>
  (props.documento?.detalle ?? []).filter((linea) => linea.id_balon != null && !linea.llego),
)
const marcados = ref<number[]>([])
const todosMarcados = computed(() => marcados.value.length === enPlanta.value.length)

function alternar(id: number, marcado: boolean) {
  marcados.value = marcado
    ? [...marcados.value.filter((x) => x !== id), id]
    : marcados.value.filter((x) => x !== id)
}

type LineaCilindro = DocumentoSalida['detalle'][number]

/** Gas que trae cada cilindro marcado que aún no tiene comprobante; arranca en su capacidad. */
const gas = reactive<Record<number, number>>({})

function pideGas(c: LineaCilindro) {
  return (
    marcados.value.includes(c.id_balon as number) &&
    c.id_comprobante_compra == null &&
    c.id_producto_gas_balon != null &&
    Number(c.capacidad_balon) > 0
  )
}

function cantidadGas(c: LineaCilindro) {
  return gas[c.id_balon as number] ?? Number(c.capacidad_balon)
}

const conGas = computed(() => enPlanta.value.filter(pideGas))

const puedeGuardar = computed(
  () =>
    Boolean(form.fechaLlegadaAlmacen) &&
    form.idAlmacen !== '' &&
    marcados.value.length > 0 &&
    conGas.value.every((c) => !errorGasCilindro(cantidadGas(c), Number(c.capacidad_balon))),
)

watch(open, (abierto) => {
  if (!abierto || !props.documento) return
  // Por defecto vuelven al almacén del que salieron; el backend lo guarda como
  // almacén de retorno, sin pisar el origen de la orden.
  form.idAlmacen = props.documento.id_almacen_retorno ?? props.documento.id_almacen
  // Cada ingreso tiene sus propios datos: no se arrastran los del anterior.
  form.fechaLlegadaAlmacen = ''
  form.fechaPruebaHidrostatica = ''
  form.serieGuiaIngreso = ''
  form.numeroGuiaIngreso = ''
  marcados.value = enPlanta.value.map((c) => c.id_balon as number)
  for (const id of Object.keys(gas)) delete gas[Number(id)]
})

async function onGuardar() {
  if (!props.documento || !puedeGuardar.value) return
  await mutation.mutateAsync({
    id: props.documento.id,
    payload: {
      fechaLlegadaAlmacen: form.fechaLlegadaAlmacen,
      idAlmacen: Number(form.idAlmacen),
      fechaPruebaHidrostatica: form.fechaPruebaHidrostatica || undefined,
      balones: marcados.value,
      gasLlegados: conGas.value.map((c) => ({
        idBalon: c.id_balon as number,
        cantidad: cantidadGas(c),
      })),
      serieGuiaIngreso: form.serieGuiaIngreso.trim() || undefined,
      numeroGuiaIngreso: form.numeroGuiaIngreso.trim() || undefined,
      // Este modal registra una entrada física: siempre mueve inventario. Sin esto
      // el backend no guarda las fechas y la orden queda igual que antes.
      guardarBalonesAlmacen: true,
      idUsuarioAuditoria: authStore.user?.id,
    },
  })
  open.value = false
}
</script>
