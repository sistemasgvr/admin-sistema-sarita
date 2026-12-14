<template>
  <AppModal v-model="open" title="Nueva devolución" :subtitle="subtitulo" size="xl">
    <div v-if="query.isLoading.value" class="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
      Cargando comprobante...
    </div>

    <div
      v-else-if="query.isError.value"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
    >
      {{ errorCarga }}
    </div>

    <div v-else-if="info" class="space-y-4">
      <div class="grid grid-cols-2 gap-3 rounded-xl bg-gray-50 p-3 sm:grid-cols-4 dark:bg-white/[0.03]">
        <div class="col-span-2">
          <p class="text-xs text-gray-400 dark:text-gray-500">Cliente</p>
          <p class="truncate text-sm font-medium text-gray-800 dark:text-white/90">
            {{ info.comprobante.nombreCliente || '—' }}
          </p>
        </div>
        <div>
          <p class="text-xs text-gray-400 dark:text-gray-500">Total de la venta</p>
          <p class="text-sm text-gray-700 dark:text-gray-300">{{ formatMoney(info.comprobante.totalImporte) }}</p>
        </div>
        <div>
          <p class="text-xs text-gray-400 dark:text-gray-500">Puede devolver</p>
          <p class="text-sm font-semibold text-emerald-600 dark:text-emerald-400">{{ formatMoney(montoMax) }}</p>
          <p v-if="yaDevuelto > 0" class="text-xs text-gray-400 dark:text-gray-500">
            Ya devuelto: {{ formatMoney(yaDevuelto) }}
          </p>
        </div>
      </div>

      <div
        v-if="alerta"
        role="status"
        class="rounded-xl border px-4 py-3"
        :class="
          alerta.tono === 'aviso'
            ? 'border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10'
            : 'border-blue-200 bg-blue-50 dark:border-blue-500/30 dark:bg-blue-500/10'
        "
      >
        <p
          class="text-sm font-semibold"
          :class="alerta.tono === 'aviso' ? 'text-amber-800 dark:text-amber-300' : 'text-blue-800 dark:text-blue-300'"
        >
          {{ alerta.titulo }}
        </p>
        <dl class="mt-2 grid grid-cols-3 gap-3">
          <div>
            <dt class="text-xs text-gray-500 dark:text-gray-400">Crédito</dt>
            <dd class="text-sm tabular-nums text-gray-800 dark:text-white/90">{{ formatMoney(alerta.montoCredito) }}</dd>
          </div>
          <div>
            <dt class="text-xs text-gray-500 dark:text-gray-400">Abonado por el cliente</dt>
            <dd class="text-sm font-semibold tabular-nums text-gray-800 dark:text-white/90">
              {{ formatMoney(alerta.montoAbonado) }}
            </dd>
          </div>
          <div>
            <dt class="text-xs text-gray-500 dark:text-gray-400">Cuenta por cobrar</dt>
            <dd class="text-sm font-semibold tabular-nums text-gray-800 dark:text-white/90">
              {{ formatMoney(alerta.saldoPendiente) }}
            </dd>
          </div>
        </dl>
        <p class="mt-2 text-xs text-gray-600 dark:text-gray-300">{{ alerta.texto }}</p>
      </div>

      <DetailSectionCard
        title="Qué trae el cliente"
        :icon="ICONS.package"
        :full-width="true"
        description="Marca el producto y cuánto regresa. Si se vendió en varios balones, aparece en una sola fila."
      >
        <ul class="space-y-2">
          <li
            v-for="grupo in grupos"
            :key="grupo.clave"
            class="rounded-xl border px-4 py-3 transition-colors"
            :class="
              estados[grupo.clave]?.seleccionada
                ? 'border-brand-300 bg-brand-50/60 dark:border-brand-500/40 dark:bg-brand-500/5'
                : 'border-gray-200 dark:border-gray-800'
            "
          >
            <div
              class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 sm:grid-cols-[auto_minmax(0,1fr)_auto_7rem]"
            >
              <AppCheckbox
                :model-value="estados[grupo.clave]?.seleccionada ?? false"
                :disabled="grupo.cantidadMax <= 0"
                :aria-label="`Devolver ${grupo.descripcion}`"
                @update:model-value="(v: boolean) => marcarGrupo(grupo, v)"
              />
              <div class="min-w-0" :class="{ 'opacity-60': grupo.cantidadMax <= 0 }">
                <p class="font-medium text-gray-800 dark:text-white/90">{{ grupo.descripcion }}</p>
                <p class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  Vendido {{ formatCantidad(grupo.cantidadVendida, grupo.unidad) }}
                  <template v-if="grupo.balones.length > 1">en {{ grupo.balones.length }} balones</template>
                  · {{ formatMoney(grupo.precioUnitario) }} por {{ grupo.unidad || 'unidad' }}
                </p>
                <p v-if="grupo.cantidadPrevia > 0 && grupo.cantidadMax > 0" class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
                  Ya devuelto antes: {{ formatCantidad(grupo.cantidadPrevia, grupo.unidad) }}
                </p>
                <p v-if="grupo.cantidadMax <= 0" class="mt-0.5 text-xs text-amber-700 dark:text-amber-300">
                  {{ motivoSinGas(grupo) }}
                </p>
              </div>
              <div class="col-start-2 flex items-center gap-2 sm:col-start-auto">
                <div class="w-24">
                  <AppInput
                    :model-value="estados[grupo.clave]?.cantidadTexto ?? ''"
                    type="number"
                    min="0"
                    :max="grupo.cantidadMax"
                    step="any"
                    inputmode="decimal"
                    placeholder="0"
                    :disabled="!estados[grupo.clave]?.seleccionada"
                    :aria-label="`Cantidad de ${grupo.descripcion} que regresa`"
                    @update:model-value="(v: string | number | null) => cambiarCantidad(grupo, String(v ?? ''))"
                  />
                </div>
                <span class="whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                  de {{ formatCantidad(grupo.cantidadMax, grupo.unidad) }}
                </span>
              </div>
              <p class="col-start-2 text-right font-medium tabular-nums text-gray-800 sm:col-start-auto dark:text-white/90">
                {{ estados[grupo.clave]?.seleccionada ? formatMoney(importeGrupo(grupo)) : '—' }}
              </p>
            </div>

            <div
              v-if="grupo.balones.length"
              class="mt-3 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3 sm:pl-8 dark:border-gray-800"
            >
              <span class="text-xs text-gray-500 dark:text-gray-400">Envases que devuelve:</span>
              <label
                v-for="balon in grupo.balones"
                :key="balon.idComprobanteDetalle"
                class="inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm"
                :class="[
                  balon.puedeDevolverBalon ? 'cursor-pointer' : 'cursor-not-allowed opacity-60',
                  lineaDe(balon.idComprobanteDetalle)?.devolverBalon
                    ? 'border-brand-300 bg-white dark:border-brand-500/40 dark:bg-white/5'
                    : 'border-gray-200 dark:border-gray-700',
                ]"
                :title="balon.puedeDevolverBalon ? undefined : motivoBalonNoDisponible(balon.situacionBalon)"
              >
                <AppCheckbox
                  :model-value="lineaDe(balon.idComprobanteDetalle)?.devolverBalon ?? false"
                  :disabled="!balon.puedeDevolverBalon"
                  :aria-label="`Devolver envase ${balon.codigoBalon}`"
                  @update:model-value="(v: boolean) => marcarBalon(balon.idComprobanteDetalle, v)"
                />
                <span class="font-medium text-gray-800 dark:text-white/90">{{ balon.codigoBalon }}</span>
                <span class="rounded px-1.5 py-0.5 text-xs" :class="claseSituacion(balon.situacionBalon)">
                  {{ etiquetaSituacion(balon.situacionBalon) }}
                </span>
                <span v-if="saldoGarantia(balon.idComprobanteDetalle) > 0" class="text-xs text-gray-500 dark:text-gray-400">
                  Garantía {{ formatMoney(saldoGarantia(balon.idComprobanteDetalle)) }}
                </span>
              </label>
              <label
                v-for="balon in balonesConGarantia(grupo)"
                :key="`garantia-${balon.idComprobanteDetalle}`"
                class="flex w-full flex-wrap items-center gap-2 text-sm"
              >
                <span class="text-gray-600 dark:text-gray-300">Garantía de {{ balon.codigoBalon }} que le devuelves</span>
                <span class="w-28">
                  <MoneyInput
                    :model-value="garantiaTextos[balon.idComprobanteDetalle] ?? ''"
                    placeholder="0.00"
                    @update:model-value="(v: string) => cambiarGarantia(balon.idComprobanteDetalle, v)"
                  />
                </span>
                <span class="text-xs text-gray-500 dark:text-gray-400">
                  de {{ formatMoney(saldoGarantia(balon.idComprobanteDetalle)) }}
                </span>
              </label>
              <p
                v-if="faltaBalon(grupo)"
                class="w-full text-xs text-amber-700 dark:text-amber-300"
              >
                El gas regresa dentro de un balón: marca al menos uno.
              </p>
            </div>
          </li>
        </ul>

        <p class="mt-2 flex justify-end gap-6 px-4 text-sm">
          <span class="text-gray-500 dark:text-gray-400">Importe de lo que regresa</span>
          <span class="w-28 text-right font-semibold tabular-nums text-gray-800 dark:text-white/90">
            {{ formatMoney(importeLineas) }}
          </span>
        </p>
      </DetailSectionCard>

      <DetailSectionCard
        title="Dinero para el cliente"
        :icon="ICONS.wallet"
        :full-width="true"
        description="Queda como gasto de la devolución. Déjalo vacío si solo regresa mercadería."
      >
        <div class="space-y-4">
          <p
            v-if="sinDinero"
            class="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300"
          >
            {{ sinDinero }}
          </p>
          <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <AppFormField
              label="Monto a devolver"
              :required="false"
              :hint="montoRecortado ? `Se ajustó al máximo: ${formatMoney(montoMax)}` : undefined"
            >
              <MoneyInput v-model="montoTexto" placeholder="0.00" @update:model-value="montoTocado = true" />
              <button
                v-if="montoSugerido > 0 && monto !== montoSugerido"
                type="button"
                class="mt-1.5 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
                @click="usarSugerido"
              >
                {{ esCredito ? 'Usar lo que excede la deuda' : 'Usar el importe de lo que regresa' }}
                ({{ formatMoney(montoSugerido) }})
              </button>
            </AppFormField>
          </div>

          <p
            v-if="garantia > 0"
            class="flex justify-between gap-4 rounded-lg bg-gray-50 px-3 py-2 text-sm dark:bg-white/[0.03]"
          >
            <span class="text-gray-600 dark:text-gray-300">
              Garantía de los balones
              <span class="block text-xs text-gray-500 dark:text-gray-400">
                Se registra en Garantías como devolución, no como gasto.
              </span>
            </span>
            <span class="font-semibold tabular-nums text-gray-800 dark:text-white/90">{{ formatMoney(garantia) }}</span>
          </p>

          <MedioPagoCuentaField
            v-if="!sinDinero || garantia > 0"
            v-model:id-medio-pago="idMedioPago"
            v-model:id-cuenta-bancaria="idCuentaBancaria"
            v-model:numero-operacion="numeroOperacion"
            v-model:valido="pagoValido"
            label-medio="Medio con que le devuelves"
            :medio-requerido="conDinero"
            :mostrar-errores="intentoEnvio"
            :disabled="crearMutation.isPending.value"
            excluir-credito
            excluir-ajustes
          />

          <p
            v-if="garantia > 0 || (monto > 0 && medioSeleccionado?.esEfectivo)"
            class="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
          >
            {{
              garantia > 0
                ? 'La garantía se devuelve por caja: debe haber una caja abierta en la sucursal, sea cual sea el medio.'
                : 'El efectivo sale de la caja: debe haber una caja abierta en la sucursal.'
            }}
          </p>
        </div>
      </DetailSectionCard>

      <DetailSectionCard title="Datos de la devolución" :icon="ICONS.fileText" :full-width="true">
        <div class="grid gap-4 sm:grid-cols-3">
          <AppDatePicker v-model="fecha" label="Fecha" :max="hoy" required />
          <AppSelect
            v-model="idAlmacen"
            label="Almacén donde ingresa"
            placeholder="Seleccionar almacén"
            :options="opcionesAlmacen"
            :required="hayItems"
            :optional="!hayItems"
          />
          <AppSelect v-model="idMotivo" label="Motivo" placeholder="Seleccionar motivo" :options="opcionesMotivo" optional />
          <AppTextarea
            v-model="observacion"
            class="sm:col-span-3"
            label="Observación"
            :rows="2"
            maxlength="500"
            placeholder="Ej.: el cliente devolvió el balón completo"
            optional
          />
        </div>
      </DetailSectionCard>

      <div
        class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm dark:border-gray-800 dark:bg-white/5"
      >
        <span class="text-gray-600 dark:text-gray-300">
          {{ resumenFinal.items }}
          <span v-if="resumenFinal.deuda" class="block text-xs text-gray-500 dark:text-gray-400">{{ resumenFinal.deuda }}</span>
        </span>
        <span class="font-semibold text-gray-800 dark:text-white/90">{{ resumenFinal.dinero }}</span>
      </div>

      <p
        v-if="errorFormulario"
        role="alert"
        class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
      >
        {{ errorFormulario }}
      </p>
    </div>

    <template #footer>
      <button
        type="button"
        class="flex w-full justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-white/[0.03] sm:w-auto"
        :disabled="crearMutation.isPending.value"
        @click="open = false"
      >
        Cancelar
      </button>
      <button
        type="button"
        :disabled="!info || crearMutation.isPending.value"
        class="flex w-full justify-center rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
        @click="guardar"
      >
        {{ textoBoton }}
      </button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  useComprobanteParaDevolucionQuery,
  useCrearDevolucionMutation,
} from '@/modules/ventas/devoluciones/composables/useDevoluciones'
import type {
  Devolucion,
  SituacionBalon,
} from '@/modules/ventas/devoluciones/interfaces/devolucion.interface'
import {
  calcularMontoSugerido,
  cantidadQueRegresa,
  cuentaComoItem,
  limitarMonto,
  marcarBalonLinea,
  montoGarantiaLinea,
  totalGarantia,
  validarDevolucion,
} from '@/modules/ventas/devoluciones/utils/devolucionCalculo'
import {
  crearLineaUi,
  refrescarLineas,
  type DevolucionLineaUi as LineaUi,
} from '@/modules/ventas/devoluciones/utils/devolucionLineas'
import {
  alertaCredito,
  dineroMaximo,
  montoSugerido as calcularSugerido,
  sinDineroQueDevolver,
  textoDeuda,
} from '../utils/devolucionCredito'
import {
  agruparPorProducto,
  aplicarGrupos,
  type EstadoGrupo,
  motivoBalonNoDisponible,
  motivoSinGas,
  type GrupoProducto,
} from '@/modules/ventas/devoluciones/utils/devolucionGrupos'
import { useAlmacenesQuery } from '@/modules/configuracion/almacenes/composables/useAlmacenesQuery'
import { useMediosPagoQuery } from '@/modules/finanzas/composables/useMediosPagoQuery'
import MedioPagoCuentaField from '@/modules/finanzas/components/MedioPagoCuentaField.vue'
import DetailSectionCard from '@/shared/components/detail/DetailSectionCard.vue'
import {
  AppCheckbox,
  AppDatePicker,
  AppFormField,
  AppInput,
  AppModal,
  AppSelect,
  AppTextarea,
  MoneyInput,
} from '@/shared/components'
import { ICONS } from '@/shared/constants/icons'
import { getApiErrorMessage } from '@/shared/composables/useToast'
import { hoyIsoLima } from '@/shared/utils/date'

const props = defineProps<{ modelValue: boolean; idComprobante: number | null }>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  created: [devolucion: Devolucion]
}>()

const open = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
})

const idComprobanteActivo = computed(() => (props.modelValue ? props.idComprobante : null))
const query = useComprobanteParaDevolucionQuery(idComprobanteActivo)
const mediosPagoQuery = useMediosPagoQuery()
const almacenesQuery = useAlmacenesQuery(ref({ pagina: 1, limite: 200 }))
const crearMutation = useCrearDevolucionMutation()

const hoy = hoyIsoLima()
const lineas = ref<LineaUi[]>([])
/** Lo que el usuario marca por producto; las líneas del comprobante se calculan de aquí. */
const estados = reactive<Record<string, EstadoGrupo>>({})
/** Texto del monto de garantía por línea de balón (lo que escribe el usuario). */
const garantiaTextos = reactive<Record<number, string>>({})
const fecha = ref(hoy)
const idAlmacen = ref<number | null>(null)
const idMotivo = ref<number | null>(null)
const observacion = ref('')
const montoTexto = ref('')
const montoTocado = ref(false)
const montoRecortado = ref(false)
const idMedioPago = ref<number | null>(null)
const idCuentaBancaria = ref<number | null>(null)
const numeroOperacion = ref('')
const pagoValido = ref(true)
const intentoEnvio = ref(false)
const errorFormulario = ref('')

const info = computed(() => query.data.value ?? null)
const errorCarga = computed(() => getApiErrorMessage(query.error.value, 'No se pudo cargar el comprobante'))

const subtitulo = computed(() => {
  const c = info.value?.comprobante
  return c
    ? `${c.serie}-${c.numero} · ${c.nombreCliente} · venta ${formatMoney(c.totalImporte)}`
    : 'Elige qué regresa y cuánto se devuelve'
})

const montosComprobante = computed(() =>
  info.value ? { ...info.value.comprobante, credito: info.value.credito } : null,
)
const esCredito = computed(() => Boolean(info.value?.credito?.esCredito))
const alerta = computed(() => (montosComprobante.value ? alertaCredito(montosComprobante.value) : null))
// Dinero que se puede entregar: en una venta a crédito el saldo se cancela, queda lo abonado.
const montoMax = computed(() => (montosComprobante.value ? dineroMaximo(montosComprobante.value) : 0))
/** Por qué no hay dinero que devolver (p. ej. venta a crédito sin pagos); vacío si lo hay. */
const sinDinero = computed(() => (montosComprobante.value ? sinDineroQueDevolver(montosComprobante.value) : ''))
const yaDevuelto = computed(() => {
  const c = info.value?.comprobante
  return c ? Number(c.montoDevuelto) + Number(c.montoNc) : 0
})

const grupos = computed(() => agruparPorProducto(lineas.value))
const lineasCalculo = computed(() => aplicarGrupos(lineas.value, estados))
const hayItems = computed(() => lineasCalculo.value.some(cuentaComoItem))
const importeLineas = computed(() => calcularMontoSugerido(lineasCalculo.value))
const montoSugerido = computed(() =>
  montosComprobante.value ? calcularSugerido(montosComprobante.value, importeLineas.value) : 0,
)
const monto = computed(() => Number(montoTexto.value || 0))
const garantia = computed(() => totalGarantia(lineasCalculo.value))
/** Sale dinero hacia el cliente: valor de la venta o garantía de los balones. */
const conDinero = computed(() => monto.value > 0 || garantia.value > 0)
const totalEntrega = computed(() => Math.round((monto.value + garantia.value) * 100) / 100)

const mediosDisponibles = computed(() =>
  (mediosPagoQuery.data.value ?? []).filter(
    (m) => m.configurado && !m.esCredito && !m.nombre.toUpperCase().startsWith('AJUSTE'),
  ),
)
const medioSeleccionado = computed(() => mediosDisponibles.value.find((m) => m.id === idMedioPago.value) ?? null)
const opcionesAlmacen = computed(() =>
  (almacenesQuery.data.value?.data ?? [])
    .filter((a) => a.estado && (info.value?.comprobante.idSucursal == null || a.id_sucursal === info.value.comprobante.idSucursal))
    .map((a) => ({ value: a.id, label: a.nombre })),
)
const opcionesMotivo = computed(() =>
  (info.value?.motivos ?? []).map((m) => ({ value: m.id, label: m.descripcion || m.nombre })),
)

const textoBoton = computed(() => {
  if (crearMutation.isPending.value) return 'Registrando...'
  return conDinero.value ? `Registrar y entregar ${formatMoney(totalEntrega.value)}` : 'Registrar devolución'
})

const resumenFinal = computed(() => {
  const productos = grupos.value
    .filter((g) => estados[g.clave]?.seleccionada && cantidadGrupo(g) > 0)
    .map((g) => `${formatCantidad(cantidadGrupo(g), g.unidad)} de ${g.descripcion}`)
  const envases = lineas.value.filter((l) => l.devolverBalon).length
  if (envases) productos.push(`${envases} ${envases === 1 ? 'envase' : 'envases'}`)
  return {
    items: productos.length ? `Regresa: ${productos.join(', ')}` : 'No regresa mercadería',
    dinero: conDinero.value
      ? `Entregas ${formatMoney(totalEntrega.value)}${
          garantia.value > 0 && monto.value > 0 ? ` (${formatMoney(garantia.value)} de garantía)` : garantia.value > 0 ? ' de garantía' : ''
        }${medioSeleccionado.value ? ` por ${nombreMedio(medioSeleccionado.value.nombre)}` : ''}`
      : 'Sin entrega de dinero',
    deuda: montosComprobante.value ? textoDeuda(montosComprobante.value, importeLineas.value) : '',
  }
})

// Comprobante cuyas líneas están en el formulario: una recarga del mismo solo
// actualiza máximos y no borra lo que el usuario marcó.
let idInicializado: number | null = null

function inicializarLineas() {
  const data = info.value
  if (!data) return
  if (data.comprobante.id === idInicializado) {
    lineas.value = refrescarLineas(lineas.value, data.lineas)
    for (const l of lineas.value) {
      if (Number(garantiaTextos[l.idComprobanteDetalle] || 0) > (l.montoGarantia ?? 0)) {
        garantiaTextos[l.idComprobanteDetalle] = l.montoGarantia ? l.montoGarantia.toFixed(2) : ''
      }
    }
    for (const grupo of grupos.value) {
      const estado = estados[grupo.clave]
      if (estado && Number(estado.cantidadTexto || 0) > grupo.cantidadMax) {
        estado.cantidadTexto = grupo.cantidadMax > 0 ? String(grupo.cantidadMax) : ''
        estado.seleccionada = estado.seleccionada && grupo.cantidadMax > 0
      }
    }
    return
  }
  idInicializado = data.comprobante.id
  lineas.value = data.lineas.map(crearLineaUi)
  for (const clave of Object.keys(estados)) delete estados[clave]
  for (const id of Object.keys(garantiaTextos)) delete garantiaTextos[Number(id)]
  for (const grupo of grupos.value) estados[grupo.clave] = { seleccionada: false, cantidadTexto: '' }
  idAlmacen.value = data.comprobante.idAlmacen
}

watch(info, inicializarLineas, { immediate: true })

watch(
  () => props.modelValue,
  (abierto) => {
    if (!abierto) return
    fecha.value = hoyIsoLima()
    idMotivo.value = null
    observacion.value = ''
    montoTexto.value = ''
    montoTocado.value = false
    montoRecortado.value = false
    idMedioPago.value = null
    idCuentaBancaria.value = null
    numeroOperacion.value = ''
    errorFormulario.value = ''
    intentoEnvio.value = false
    idInicializado = null
    inicializarLineas()
  },
)

// Mientras el usuario no escriba un monto, sigue a la sugerencia (a crédito, lo que excede la deuda).
watch(montoSugerido, (valor) => {
  if (!montoTocado.value) montoTexto.value = valor > 0 ? valor.toFixed(2) : ''
})

// El monto no puede pasar de lo que aún se puede devolver de la venta.
watch(montoTexto, (valor) => {
  const limitado = limitarMonto(valor, montoMax.value)
  if (limitado !== valor) {
    montoRecortado.value = true
    montoTexto.value = limitado
  } else if (valor !== montoMax.value.toFixed(2)) {
    montoRecortado.value = false
  }
})

watch(idMedioPago, () => {
  errorFormulario.value = ''
})

function lineaDe(idDetalle: number) {
  return lineas.value.find((l) => l.idComprobanteDetalle === idDetalle)
}

function cantidadGrupo(grupo: GrupoProducto) {
  const estado = estados[grupo.clave]
  if (!estado?.seleccionada) return 0
  return Math.min(Math.max(Number(estado.cantidadTexto || 0), 0), grupo.cantidadMax)
}

/** Hay gas para devolver de este producto pero ninguno de sus balones está marcado. */
function faltaBalon(grupo: GrupoProducto) {
  return (
    grupo.balones.length > 0 &&
    cantidadGrupo(grupo) > 0 &&
    !grupo.balones.some((b) => lineaDe(b.idComprobanteDetalle)?.devolverBalon)
  )
}

function importeGrupo(grupo: GrupoProducto) {
  return Math.round(cantidadGrupo(grupo) * grupo.precioUnitario * 100) / 100
}

function marcarGrupo(grupo: GrupoProducto, valor: boolean) {
  estados[grupo.clave] = {
    seleccionada: valor,
    cantidadTexto: valor && grupo.cantidadMax > 0 ? String(grupo.cantidadMax) : '',
  }
}

function cambiarCantidad(grupo: GrupoProducto, texto: string) {
  const estado = estados[grupo.clave]
  if (!estado) return
  estado.cantidadTexto = Number(texto || 0) > grupo.cantidadMax ? String(grupo.cantidadMax) : texto
}

function marcarBalon(idDetalle: number, valor: boolean) {
  lineas.value = lineas.value.map((l) => (l.idComprobanteDetalle === idDetalle ? marcarBalonLinea(l, valor) : l))
  const propuesta = lineaDe(idDetalle)?.montoGarantia ?? 0
  garantiaTextos[idDetalle] = propuesta > 0 ? propuesta.toFixed(2) : ''
}

function saldoGarantia(idDetalle: number) {
  return lineaDe(idDetalle)?.garantiaSaldo ?? 0
}

/** Balones marcados que tienen garantía por devolver. */
function balonesConGarantia(grupo: GrupoProducto) {
  return grupo.balones.filter((b) => lineaDe(b.idComprobanteDetalle)?.devolverBalon && saldoGarantia(b.idComprobanteDetalle) > 0)
}

/** La garantía nunca pasa de su saldo. */
function cambiarGarantia(idDetalle: number, texto: string) {
  const linea = lineaDe(idDetalle)
  if (!linea) return
  const saldo = linea.garantiaSaldo ?? 0
  const limitado = limitarMonto(texto, saldo)
  garantiaTextos[idDetalle] = limitado
  linea.montoGarantia = Number(limitado || 0)
}

function etiquetaSituacion(situacion: SituacionBalon | null) {
  const etiquetas: Record<SituacionBalon, string> = {
    PRESTAMO: 'En préstamo',
    ALQUILER: 'Alquilado',
    VENDIDO: 'Vendido · se reactiva',
    NO_ENTREGADO: 'No entregado',
    RETORNADO: 'Ya retornó',
    DEVUELTO: 'Ya devuelto',
    NO_DISPONIBLE: 'No disponible',
  }
  return situacion ? etiquetas[situacion] : ''
}

function claseSituacion(situacion: SituacionBalon | null) {
  if (situacion === 'PRESTAMO' || situacion === 'ALQUILER') {
    return 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
  }
  if (situacion === 'VENDIDO') return 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300'
  return 'bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400'
}

/** "TRANSFERENCIA_BANCARIA" → "Transferencia bancaria". */
function nombreMedio(nombre: string) {
  const texto = nombre.replace(/_/g, ' ').toLowerCase()
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

function formatCantidad(valor: number, unidad: string) {
  const numero = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 4 }).format(Number(valor) || 0)
  return unidad ? `${numero} ${unidad}` : numero
}

function usarSugerido() {
  montoTexto.value = montoSugerido.value > 0 ? montoSugerido.value.toFixed(2) : ''
  montoTocado.value = true
}

function guardar() {
  const c = info.value?.comprobante
  if (!c) return
  intentoEnvio.value = true
  const error =
    validarDevolucion(
      { lineas: lineasCalculo.value, monto: monto.value, idMedioPago: idMedioPago.value },
      { montoMax: montoMax.value },
    ) ??
    (hayItems.value && idAlmacen.value == null ? 'Elige el almacén donde ingresa lo devuelto' : null) ??
    (conDinero.value && !pagoValido.value ? 'Completa la cuenta y el número de operación del pago' : null)
  errorFormulario.value = error ?? ''
  if (error) return

  crearMutation.mutate(
    {
      idComprobante: c.id,
      fecha: fecha.value || undefined,
      idAlmacen: idAlmacen.value ?? undefined,
      idMotivo: idMotivo.value ?? undefined,
      observacion: observacion.value.trim() || undefined,
      monto: monto.value,
      idMedioPago: conDinero.value ? (idMedioPago.value ?? undefined) : undefined,
      idCuentaBancaria: conDinero.value ? (idCuentaBancaria.value ?? undefined) : undefined,
      numeroOperacion: conDinero.value ? numeroOperacion.value.trim() || undefined : undefined,
      lineas: lineasCalculo.value.filter(cuentaComoItem).map((l) => ({
        idComprobanteDetalle: l.idComprobanteDetalle,
        cantidad: cantidadQueRegresa(l),
        devolverBalon: l.devolverBalon,
        montoGarantia: montoGarantiaLinea(l),
      })),
    },
    {
      onSuccess: (devolucion) => {
        emit('created', devolucion)
        open.value = false
      },
    },
  )
}

function formatMoney(value: number) {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(Number(value) || 0)
}
</script>

