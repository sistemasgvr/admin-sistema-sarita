<template>
  <AppModal
    v-model="open"
    title="Nota de crédito"
    :subtitle="comprobanteLabel"
    size="xl"
  >
    <div class="space-y-4">
      <DetailSectionCard title="Información" :icon="ICONS.alertCircle" :full-width="true">
        <div
          class="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200"
        >
          Se creará una nota de crédito (07) referida a este comprobante.
          Para boletas es el medio correcto de anulación/ajuste; para facturas también puede usarse
          en lugar de la comunicación de baja cuando corresponda.
        </div>
      </DetailSectionCard>

      <DetailCardsLayout :loading="origenQuery.isLoading.value" :sections="sections">
        <template #badges>
          <ListaOpcionBadge
            v-if="comprobante?.nombre_tipo_comprobante || comprobante?.codigo_tipo_comprobante"
            :value="comprobante.nombre_tipo_comprobante ?? comprobante.codigo_tipo_comprobante"
          />
          <ListaOpcionBadge
            v-if="comprobante?.nombre_estado_sunat"
            :value="comprobante.nombre_estado_sunat"
            raw
          />
        </template>
      </DetailCardsLayout>

      <DetailSectionCard title="Nota de crédito" :icon="ICONS.fileText" :full-width="true">
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AppSelect
            v-model="idMotivoNota"
            label="Motivo SUNAT"
            :options="motivoOptions"
            placeholder="Seleccionar motivo"
            :disabled="saving"
            required
          />
          <AppInput
            v-model="serie"
            label="Serie NC"
            placeholder="BC01 / FC01"
            :disabled="saving"
            required
          />
          <AppDatePicker
            v-model="fecha"
            label="Fecha"
            :disabled="saving"
            required
          />
          <div class="flex items-end pb-2">
            <AppCheckbox
              v-model="emitirTrasCrear"
              label="Emitir a SUNAT al crear"
              :disabled="saving"
            />
          </div>
        </div>
      </DetailSectionCard>

      <DetailSectionCard title="Detalle a acreditar" :icon="ICONS.clipboardList" :full-width="true">
        <div class="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <table class="min-w-full text-sm">
            <thead class="bg-gray-50 dark:bg-white/5">
              <tr>
                <th class="px-3 py-2 text-left">Producto</th>
                <th class="px-3 py-2 text-right">Cant.</th>
                <th class="px-3 py-2 text-right">P. unit.</th>
                <th class="px-3 py-2 text-right">Importe</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(linea, index) in lineas"
                :key="linea.key"
                class="border-t border-gray-100 dark:border-gray-800"
              >
                <td class="px-3 py-2">{{ linea.descripcion }}</td>
                <td class="px-3 py-2 text-right">
                  <CantidadUnidadInput
                    v-model="linea.cantidad"
                    :name="`nc-cantidad-${linea.key}`"
                    :nombre-unidad="linea.nombreUnidadMedida"
                    :max="linea.cantidadMax"
                    :hint="`Máx. ${linea.cantidadMax}`"
                    :disabled="saving"
                  />
                </td>
                <td class="px-3 py-2 text-right tabular-nums">
                  {{ formatMoney(linea.precioUnitario) }}
                </td>
                <td class="px-3 py-2 text-right tabular-nums">
                  {{ formatMoney(linea.cantidad * linea.precioUnitario) }}
                  <button
                    v-if="lineas.length > 1"
                    type="button"
                    class="ml-2 text-error-500 hover:underline"
                    :disabled="saving"
                    @click="lineas.splice(index, 1)"
                  >
                    Quitar
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="mt-3 text-right text-sm font-semibold text-gray-800 dark:text-white/90">
          Total NC: {{ formatMoney(totalEstimado) }}
        </p>
      </DetailSectionCard>
    </div>

    <template #footer>
      <button
        type="button"
        class="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
        :disabled="saving"
        @click="open = false"
      >
        Cancelar
      </button>
      <button
        type="button"
        class="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-70"
        :disabled="saving || !canSave"
        @click="confirm"
      >
        <AppIcon v-if="!saving" :name="ICONS.fileText" :size="16" />
        <AppIcon v-else :name="ICONS.refreshCw" :size="16" class="animate-spin" />
        {{ saving ? 'Procesando...' : emitirTrasCrear ? 'Crear y emitir NC' : 'Crear NC' }}
      </button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useComprobanteCatalogosPosQuery, useComprobanteQuery } from '@/modules/ventas/comprobantes/composables/useComprobantesQuery'
import {
  useCreateComprobanteMutation,
  useEmitirComprobanteMutation,
} from '@/modules/ventas/comprobantes/composables/useComprobanteMutations'
import type { ComprobanteListItem } from '@/modules/ventas/comprobantes/interfaces/comprobante.interface'
import { seriePorDefectoDesdeCodigo, validarSerieParaTipo } from '@/modules/ventas/comprobantes/utils/serieComprobante'
import { toSelectOptions } from '@/modules/catalogos/utils/toSelectOptions'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import DetailCardsLayout from '@/shared/components/detail/DetailCardsLayout.vue'
import DetailSectionCard from '@/shared/components/detail/DetailSectionCard.vue'
import type { DetailSection } from '@/shared/components/detail/detail.types'
import { AppCheckbox, AppDatePicker, AppInput, AppModal, AppSelect, ListaOpcionBadge } from '@/shared/components'
import AppIcon from '@/shared/components/AppIcon.vue'
import CantidadUnidadInput from '@/modules/ventas/comprobantes/components/CantidadUnidadInput.vue'
import { validarCantidadSegunUnidad } from '@/modules/ventas/comprobantes/utils/unidadMedidaCantidad'
import { toastApiError, toastWarning } from '@/shared/composables/useToast'
import { ICONS } from '@/shared/constants/icons'
import { hoyIsoLima } from '@/shared/utils/date'

interface LineaNc {
  key: string
  idProducto: number
  descripcion: string
  nombreUnidadMedida?: string | null
  cantidad: number
  cantidadMax: number
  precioUnitario: number
  descuento: number
  porcentajeIgv: number
  idAfectacionIgv?: number
  idBalon?: number | null
  noMueveKardex?: boolean
}

const props = defineProps<{
  modelValue: boolean
  comprobante: ComprobanteListItem | null
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const authStore = useAuthStore()
const createMutation = useCreateComprobanteMutation()
const emitirMutation = useEmitirComprobanteMutation()
const catalogosQuery = useComprobanteCatalogosPosQuery()

const origenId = computed(() => (props.modelValue ? props.comprobante?.id ?? null : null))
const origenQuery = useComprobanteQuery(origenId)

const idMotivoNota = ref<number | ''>('')
const serie = ref('')
const fecha = ref(hoyIsoLima())
const emitirTrasCrear = ref(true)
const lineas = ref<LineaNc[]>([])

const open = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
})

const comprobanteLabel = computed(() => {
  if (!props.comprobante) return undefined
  return `${props.comprobante.serie}-${props.comprobante.numero}`
})

const motivoOptions = computed(() =>
  toSelectOptions(catalogosQuery.data.value?.motivosNotaCredito ?? []),
)

const idTipoNotaCredito = computed(() => {
  const tipos = catalogosQuery.data.value?.tiposComprobante ?? []
  const found = tipos.find(
    (t) =>
      t.descripcion === '07' ||
      t.nombre.toUpperCase().includes('NOTA_CREDITO') ||
      t.nombre.toUpperCase().includes('NOTA CREDITO'),
  )
  return found?.id ?? null
})

const sections = computed<DetailSection[]>(() => {
  const row = props.comprobante
  if (!row) return []
  return [
    {
      title: 'Comprobante origen',
      icon: ICONS.receipt,
      fullWidth: true,
      items: [
        { label: 'Número', value: `${row.serie}-${row.numero}` },
        {
          label: 'Tipo',
          value: row.nombre_tipo_comprobante ?? row.codigo_tipo_comprobante ?? '—',
        },
        { label: 'Cliente', value: row.nombre_cliente ?? '—' },
        { label: 'Fecha', value: row.fecha ?? '—' },
        {
          label: 'Total',
          value: formatMoney(Number(row.total_importe ?? 0)),
        },
      ],
    },
  ]
})

const totalEstimado = computed(() =>
  lineas.value.reduce((acc, linea) => acc + Number(linea.cantidad) * Number(linea.precioUnitario), 0),
)

const saving = computed(
  () => createMutation.isPending.value || emitirMutation.isPending.value,
)

const canSave = computed(
  () =>
    Boolean(idMotivoNota.value) &&
    Boolean(serie.value.trim()) &&
    Boolean(fecha.value) &&
    Boolean(idTipoNotaCredito.value) &&
    lineas.value.length > 0 &&
    lineas.value.every((l) => l.cantidad > 0 && l.cantidad <= l.cantidadMax),
)

watch(
  () => props.modelValue,
  (isOpen) => {
    if (!isOpen) return
    idMotivoNota.value = ''
    fecha.value = hoyIsoLima()
    emitirTrasCrear.value = true
    serie.value = seriePorDefectoDesdeCodigo('07', '', props.comprobante?.serie)
  },
)

watch(
  () => origenQuery.data.value,
  (data) => {
    if (!data) return

    // Restante devolvible por producto: vendido − NCs previas − devoluciones (misma regla que SQL).
    const vendidoPorProducto = new Map<number, number>()
    const ncPreviasPorProducto = new Map<number, number>()
    for (const detalle of data.detalles ?? []) {
      const idProducto = detalle.id_producto
      vendidoPorProducto.set(
        idProducto,
        (vendidoPorProducto.get(idProducto) ?? 0) + Number(detalle.cantidad),
      )
      // Ambos valores vienen por producto (repetidos en cada línea), no por línea.
      const ncPrev =
        Number(detalle.cantidad_nc_previa ?? 0) + Number(detalle.cantidad_devuelta_previa ?? 0)
      if (!ncPreviasPorProducto.has(idProducto) || ncPrev > 0) {
        ncPreviasPorProducto.set(idProducto, ncPrev)
      }
    }

    const restantePorProducto = new Map<number, number>()
    for (const [idProducto, vendido] of vendidoPorProducto) {
      const restante = Math.max(0, vendido - (ncPreviasPorProducto.get(idProducto) ?? 0))
      restantePorProducto.set(idProducto, restante)
    }

    lineas.value = (data.detalles ?? [])
      .map((detalle, index) => {
        const restanteProducto = restantePorProducto.get(detalle.id_producto) ?? 0
        const cantidadOrigen = Number(detalle.cantidad)
        const cantidadMax = Math.min(cantidadOrigen, restanteProducto)
        // Asignación greedy por línea del mismo producto.
        const asignada = Math.min(cantidadOrigen, restantePorProducto.get(detalle.id_producto) ?? 0)
        restantePorProducto.set(
          detalle.id_producto,
          Math.max(0, (restantePorProducto.get(detalle.id_producto) ?? 0) - asignada),
        )
        return {
          key: `${detalle.id ?? detalle.id_producto}-${index}`,
          idProducto: detalle.id_producto,
          descripcion:
            detalle.descripcion || detalle.nombre_producto || `Producto ${detalle.id_producto}`,
          nombreUnidadMedida: detalle.nombre_unidad_medida ?? null,
          cantidad: asignada,
          cantidadMax,
          precioUnitario: Number(detalle.precio_unitario),
          descuento: Number(detalle.descuento ?? 0),
          porcentajeIgv: Number(detalle.porcentaje_igv ?? 18),
          idAfectacionIgv: detalle.id_afectacion_igv ?? undefined,
          idBalon: detalle.id_balon ?? null,
          // Recarga (gas+cilindro): el stock se restaura vía custodia RECARGA, no INGRESO.
          noMueveKardex: detalle.id_balon != null,
        }
      })
      .filter((linea) => linea.cantidadMax > 0)
  },
)

function formatMoney(value: number) {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(value)
}

async function confirm() {
  const row = props.comprobante
  const origen = origenQuery.data.value
  const userId = authStore.user?.id
  const tipoNc = idTipoNotaCredito.value

  if (!row || !origen || !userId || !tipoNc || !canSave.value) return

  const serieError = validarSerieParaTipo('07', serie.value, row.serie)
  if (serieError) {
    toastWarning(serieError)
    return
  }

  for (const linea of lineas.value) {
    if (Number(linea.cantidad) > Number(linea.cantidadMax)) {
      toastWarning(
        `La cantidad de ${linea.descripcion} no puede superar ${linea.cantidadMax}`,
      )
      return
    }
    const errorCantidad = validarCantidadSegunUnidad(
      Number(linea.cantidad),
      linea.nombreUnidadMedida,
      linea.descripcion,
    )
    if (errorCantidad) {
      toastWarning(errorCantidad)
      return
    }
  }

  try {
    const creado = await createMutation.mutateAsync({
      idUsuarioAuditoria: userId,
      idTipoComprobante: tipoNc,
      serie: serie.value.trim().toUpperCase(),
      fecha: fecha.value,
      idCliente: origen.id_cliente,
      idComprobanteOrigen: row.id,
      idMotivoNota: Number(idMotivoNota.value),
      idMoneda: origen.id_moneda ?? undefined,
      idMedioPago: origen.id_medio_pago ?? undefined,
      idAlmacen: origen.id_almacen ?? undefined,
      idTipoOperacionSunat: origen.id_tipo_operacion_sunat ?? undefined,
      glosa: `NC de ${row.serie}-${row.numero}`,
      detalles: lineas.value.map((linea) => ({
        idProducto: linea.idProducto,
        cantidad: Number(linea.cantidad),
        precioUnitario: Number(linea.precioUnitario),
        descuento: linea.descuento || undefined,
        porcentajeIgv: linea.porcentajeIgv,
        idAfectacionIgv: linea.idAfectacionIgv,
        descripcion: linea.descripcion,
        idBalon: linea.idBalon ?? undefined,
        noMueveKardex: linea.noMueveKardex || undefined,
      })),
    })

    if (emitirTrasCrear.value && creado?.id) {
      await emitirMutation.mutateAsync({
        id: creado.id,
        idUsuarioAuditoria: userId,
      })
    }

    open.value = false
  } catch (error) {
    if (!createMutation.isError.value && !emitirMutation.isError.value) {
      toastApiError(error, 'No se pudo crear la nota de crédito')
    }
  }
}
</script>
