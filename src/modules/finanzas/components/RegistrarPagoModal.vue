<template>
  <AppModal v-model="open" :title="titulo" :subtitle="subtitulo" size="md" :z-index="100000">
    <div v-if="cuenta" class="space-y-5">
      <!-- Resumen de la cuenta: quién, qué comprobante y cuánto falta -->
      <div
        class="flex items-center justify-between gap-4 rounded-2xl border border-gray-100 bg-gray-50/70 px-4 py-3.5 dark:border-gray-800 dark:bg-white/[0.03]"
      >
        <div class="min-w-0">
          <p class="text-theme-xs text-gray-400 dark:text-gray-500">{{ terceroLabel }}</p>
          <p class="truncate text-sm font-semibold text-gray-800 dark:text-white/90" :title="cuenta.tercero">
            {{ cuenta.tercero }}
          </p>
          <div class="mt-1.5 flex flex-wrap items-center gap-1.5 text-theme-xs">
            <span
              class="rounded-md bg-white px-1.5 py-0.5 font-medium text-gray-600 ring-1 ring-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:ring-gray-700"
            >
              {{ cuenta.comprobante || 'Sin comprobante' }}
            </span>
            <span
              v-if="cuenta.fecha_vencimiento"
              :class="vencida ? 'text-error-600 dark:text-error-500' : 'text-gray-500 dark:text-gray-400'"
            >
              {{ vencida ? 'Venció' : 'Vence' }} el {{ formatListDate(cuenta.fecha_vencimiento) }}
            </span>
          </div>
        </div>
        <div class="shrink-0 text-right">
          <p class="text-theme-xs text-gray-400 dark:text-gray-500">Saldo pendiente</p>
          <p class="text-xl font-semibold tabular-nums text-gray-800 dark:text-white/90">
            {{ formatCurrency(cuenta.saldo) }}
          </p>
        </div>
      </div>

      <!-- Monto y fecha -->
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <AppFormField label="Monto" required :error="errorMontoDisplay" :hint="ayudaMonto">
          <MoneyInput
            v-model="form.monto"
            placeholder="0.00"
            :state="errorMontoDisplay ? 'error' : 'default'"
            @blur="onBlurMonto"
          />
        </AppFormField>

        <AppFormField label="Fecha de pago" required :error="errores.fechaPago">
          <AppDatePicker
            v-model="form.fechaPago"
            :min="fechaMinimaPago"
            :state="errores.fechaPago ? 'error' : 'default'"
          />
        </AppFormField>
      </div>

      <div v-if="!esPagoTotal" class="-mt-4 flex">
        <button
          type="button"
          class="text-theme-xs font-medium text-brand-500 hover:text-brand-600 dark:text-brand-400"
          @click="form.monto = roundMoney(cuenta.saldo).toFixed(2)"
        >
          Usar el saldo completo ({{ formatCurrency(cuenta.saldo) }})
        </button>
      </div>

      <!-- Medio de pago y caja -->
      <div class="space-y-3">
        <MedioPagoCuentaField
          v-model:id-medio-pago="form.idMedioPago"
          v-model:id-cuenta-bancaria="form.idCuentaBancaria"
          v-model:numero-operacion="form.numeroOperacion"
          v-model:valido="pagoValido"
          :disabled="mutation.isPending.value"
          :mostrar-errores="intentoEnvio"
          :mostrar-siempre-numero-operacion="Boolean(medioSeleccionado) && !esEfectivo"
          numero-operacion-opcional
          medio-requerido
          excluir-credito
        />

        <!-- Solo el efectivo exige caja abierta; hay una caja por jornada, así que se toma sola. -->
        <div
          v-if="avisoCaja"
          class="flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-theme-sm"
          :class="avisoCajaClases"
          role="status"
        >
          <AppIcon :name="avisoCajaIcono" :size="18" class="mt-px shrink-0" />
          <div class="min-w-0 flex-1">
            <p class="font-medium">{{ avisoCaja.titulo }}</p>
            <p class="mt-0.5 opacity-90">{{ avisoCaja.texto }}</p>
            <button
              v-if="avisoCaja.tipo === 'error'"
              type="button"
              class="mt-1.5 font-medium underline underline-offset-2 hover:no-underline"
              @click="recargaCajas++"
            >
              Volver a consultar
            </button>
          </div>
        </div>

        <AppSelect
          v-if="esEfectivo && cajasAbiertas.length > 1"
          v-model="idSucursalSelect"
          label="Caja"
          required
          :options="sucursalOptions"
          placeholder="Selecciona la caja"
          :disabled="mutation.isPending.value"
          :error="errores.idSucursal"
        />
      </div>

      <!-- Datos opcionales, plegados para no alargar el modal -->
      <div class="border-t border-gray-100 pt-4 dark:border-gray-800">
        <button
          type="button"
          class="flex w-full items-center justify-between text-sm font-medium text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white/90"
          :aria-expanded="mostrarOpcionales"
          @click="mostrarOpcionales = !mostrarOpcionales"
        >
          <span>
            Referencia y observación
            <span class="font-normal text-gray-400 dark:text-gray-500">(opcional)</span>
          </span>
          <AppIcon
            :name="ICONS.chevronDown"
            :size="16"
            class="transition-transform duration-200"
            :class="mostrarOpcionales ? 'rotate-180' : ''"
          />
        </button>

        <div v-if="mostrarOpcionales" class="mt-3 space-y-4">
          <AppFormField label="Referencia" optional>
            <AppInput v-model="form.referencia" type="text" placeholder="Ej. abono acordado por teléfono" />
          </AppFormField>

          <AppFormField
            label="Observación"
            optional
            :error="errores.observacion"
            :hint="`${form.observacion.length}/${MAX_OBSERVACION_PAGO} caracteres`"
          >
            <AppTextarea
              v-model="form.observacion"
              :rows="2"
              :maxlength="MAX_OBSERVACION_PAGO"
              placeholder="Nota interna del pago"
            />
          </AppFormField>
        </div>
      </div>
    </div>

    <template #footer>
      <button
        type="button"
        class="flex w-full justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-white/[0.03] sm:w-auto"
        :disabled="mutation.isPending.value"
        @click="open = false"
      >
        Cancelar
      </button>
      <button
        type="button"
        class="flex w-full justify-center rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
        :disabled="mutation.isPending.value || !formularioValido"
        @click="submit"
      >
        {{ mutation.isPending.value ? 'Guardando...' : ctaLabel }}
      </button>
    </template>
  </AppModal>

  <AppConfirmDialog
    v-model="confirmDuplicadoOpen"
    :title="
      duplicadoInfo?.severidad === 'alta'
        ? tipo === 'PAGAR'
          ? 'Posible pago duplicado al proveedor'
          : 'Posible pago/cobranza duplicado (exacto)'
        : tipo === 'PAGAR'
          ? 'Posible pago duplicado al proveedor'
          : 'Posible pago/cobranza duplicado'
    "
    :variant="duplicadoInfo?.severidad === 'alta' ? 'danger' : 'warning'"
    :confirm-label="canForzarDuplicado ? 'Sí, registrar de todas formas' : 'No tienes permiso para forzar'"
    :loading="mutation.isPending.value"
    @confirm="canForzarDuplicado ? forzarPagoDuplicado() : null"
  >
    <span>
      {{ duplicadoInfo?.mensaje }}
      <template v-if="!canForzarDuplicado">
        <br /><br />
        <span class="text-theme-xs">
          Para registrar un pago que el sistema detecta como duplicado, necesitas el permiso
          <code>finanzas.forzar_duplicado</code>.
        </span>
      </template>
    </span>
  </AppConfirmDialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, toRef, watch } from 'vue'
import { AppConfirmDialog, AppDatePicker, AppInput, AppModal, AppSelect, AppTextarea, MoneyInput } from '@/shared/components'
import { cajaService } from '@/modules/caja/services/caja.service'
import type { CajaSesion } from '@/modules/caja/interfaces/caja.interface'
import { fetchAllPaginated } from '@/shared/utils/pagination'
import AppFormField from '@/shared/components/form/AppFormField.vue'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ICONS } from '@/shared/constants/icons'
import { useMoneyField } from '@/shared/composables/useMoneyField'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import MedioPagoCuentaField from '@/modules/finanzas/components/MedioPagoCuentaField.vue'
import { useMediosPagoQuery } from '@/modules/finanzas/composables/useMediosPagoQuery'
import { useRegistrarPagoMutation } from '@/modules/finanzas/composables/usePagoMutations'
import { finanzasService } from '@/modules/finanzas/services/finanzas.service'
import type {
  CuentaFinanciera,
  TipoCuenta,
} from '@/modules/finanzas/interfaces/cuenta.interface'
import type { DuplicadoPagoInfo } from '@/modules/finanzas/interfaces/garantia.interface'
import { PermisoBanderas } from '@/shared/constants/permissions'
import {
  formatCurrency,
  mensajeErrorMontoMoneda,
  parseMoneyInput,
  roundMoney,
} from '@/shared/utils/currency'
import { formatListDate, hoyIsoLima } from '@/shared/utils/date'

const props = defineProps<{
  cuenta: CuentaFinanciera | null
  tipo: TipoCuenta
}>()

const emit = defineEmits<{ saved: [] }>()
const MAX_OBSERVACION_PAGO = 500

const open = defineModel<boolean>({ required: true })

const authStore = useAuthStore()
const mutation = useRegistrarPagoMutation(props.tipo)

const esCobrar = computed(() => props.tipo === 'COBRAR')
const titulo = computed(() => (esCobrar.value ? 'Registrar cobranza' : 'Registrar pago'))
const subtitulo = computed(() =>
  esCobrar.value ? 'Aplica un abono a la cuenta por cobrar.' : 'Aplica un abono a la cuenta por pagar.',
)
const ctaLabel = computed(() => (esCobrar.value ? 'Registrar cobranza' : 'Registrar pago'))
const terceroLabel = computed(() => (esCobrar.value ? 'Cliente' : 'Proveedor'))

const hoy = hoyIsoLima

// La venta puede ser anterior a la emisión del comprobante: se cobra desde la venta.
const fechaMinimaPago = computed(
  () => props.cuenta?.fecha_minima_pago ?? props.cuenta?.fecha_emision ?? undefined,
)

const form = reactive({
  idSucursal: null as number | null,
  monto: '',
  fechaPago: hoy(),
  idMedioPago: null as number | null,
  idCuentaBancaria: null as number | null,
  numeroOperacion: '',
  referencia: '',
  observacion: '',
})

const pagoValido = ref(true)
const intentoEnvio = ref(false)

const errores = reactive<{
  monto?: string
  fechaPago?: string
  idSucursal?: string
  observacion?: string
}>({})
const cajasAbiertas = ref<CajaSesion[]>([])
const cargandoCajas = ref(false)
const errorCajas = ref('')
const recargaCajas = ref(0)
const sucursalOptions = computed(() =>
  cajasAbiertas.value.map((s) => ({
    value: s.idSucursal!,
    label: `${s.nombreSucursal || `Sucursal ${s.idSucursal}`} · Caja #${s.id}`,
  })),
)
const idSucursalSelect = computed({
  get: () => form.idSucursal ?? '',
  set: (value: string | number | null) => {
    form.idSucursal = value === '' || value == null ? null : Number(value)
    errores.idSucursal = undefined
  },
})

const moneyOpts = { min: 0.01 } as const
const { error: errorMonto, valido: montoValido, onBlur: onBlurMonto } = useMoneyField(
  toRef(form, 'monto'),
  moneyOpts,
)
const errorMontoDisplay = computed(() => errores.monto || errorMonto.value)

const mediosQuery = useMediosPagoQuery()
const medioSeleccionado = computed(
  () => (mediosQuery.data.value ?? []).find((m) => m.id === form.idMedioPago) ?? null,
)
/** Solo el efectivo exige caja abierta (misma regla que compras y que el backend). */
const esEfectivo = computed(() => medioSeleccionado.value?.esEfectivo === true)
const cajaEfectivoLista = computed(
  () =>
    !esEfectivo.value ||
    (!cargandoCajas.value &&
      !errorCajas.value &&
      cajasAbiertas.value.some((s) => s.idSucursal === form.idSucursal)),
)

const nombreMedio = (nombre: string) => nombre.charAt(0).toUpperCase() + nombre.slice(1).toLowerCase()
type AvisoCaja = { tipo: 'info' | 'ok' | 'error' | 'cargando'; titulo: string; texto: string }
const avisoCaja = computed<AvisoCaja | null>(() => {
  const medio = medioSeleccionado.value
  if (!medio) return null
  const fecha = form.fechaPago ? formatListDate(form.fechaPago) : 'la fecha del pago'
  if (!medio.esEfectivo) {
    return {
      tipo: 'info',
      titulo: 'No necesita caja abierta',
      texto: `${esCobrar.value ? 'El cobro' : 'El pago'} con ${nombreMedio(medio.nombre)} no mueve el efectivo del arqueo; se registra con fecha ${fecha}.`,
    }
  }
  if (cargandoCajas.value) {
    return { tipo: 'cargando', titulo: 'Buscando la caja del día', texto: `Consultando la caja del ${fecha}...` }
  }
  if (errorCajas.value) return { tipo: 'error', titulo: 'Sin caja para el efectivo', texto: errorCajas.value }
  if (cajasAbiertas.value.length > 1) {
    return {
      tipo: 'info',
      titulo: 'Varias cajas abiertas',
      texto: `Hay más de una caja abierta el ${fecha}: elige de cuál ${esCobrar.value ? 'entra' : 'sale'} el efectivo.`,
    }
  }
  const caja = cajasAbiertas.value[0]
  if (!caja) return null
  const sucursal = caja.nombreSucursal || `Sucursal ${caja.idSucursal}`
  return {
    tipo: 'ok',
    titulo: `${esCobrar.value ? 'Entra a' : 'Sale de'} la caja #${caja.id}`,
    texto: `Caja abierta de ${sucursal} del ${fecha}.`,
  }
})
const avisoCajaIcono = computed(() => {
  switch (avisoCaja.value?.tipo) {
    case 'error':
      return ICONS.alertCircle
    case 'ok':
      return ICONS.cashRegister
    case 'cargando':
      return ICONS.calendar
    default:
      return ICONS.info
  }
})

const montoNum = computed(() => parseMoneyInput(form.monto))
const esPagoTotal = computed(
  () => montoNum.value != null && roundMoney(montoNum.value) === roundMoney(props.cuenta?.saldo),
)
const ayudaMonto = computed(() => {
  const saldo = roundMoney(props.cuenta?.saldo)
  const monto = montoNum.value
  if (monto == null || monto <= 0 || roundMoney(monto) > saldo) return undefined
  const resto = roundMoney(saldo - roundMoney(monto))
  return resto > 0 ? `Quedará un saldo de ${formatCurrency(resto)}` : 'Cancela la cuenta por completo'
})
const vencida = computed(() => {
  const v = props.cuenta?.fecha_vencimiento
  return Boolean(v && v < hoy())
})
const mostrarOpcionales = ref(false)
const avisoCajaClases = computed(() => {
  switch (avisoCaja.value?.tipo) {
    case 'error':
      return 'border-error-500/30 bg-error-500/10 text-error-600 dark:text-error-500'
    case 'ok':
      return 'border-success-500/30 bg-success-50 text-success-600 dark:bg-success-500/10 dark:text-success-500'
    case 'info':
      return 'border-brand-100 bg-brand-50 text-brand-800 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-300'
    default:
      return 'border-gray-200 bg-gray-50 text-gray-600 dark:border-gray-800 dark:bg-white/[0.03] dark:text-gray-400'
  }
})

const formularioValido = computed(
  () =>
    montoValido.value &&
    form.idMedioPago != null &&
    cajaEfectivoLista.value &&
    pagoValido.value &&
    Boolean(form.fechaPago) &&
    (!fechaMinimaPago.value || form.fechaPago >= fechaMinimaPago.value),
)

const resetForm = () => {
  form.idSucursal = null
  errores.idSucursal = undefined
  form.monto = props.cuenta ? roundMoney(props.cuenta.saldo).toFixed(2) : ''
  // Si hoy es anterior a la fecha mínima (caso raro), usa la fecha mínima
  const h = hoy()
  form.fechaPago = fechaMinimaPago.value && h < fechaMinimaPago.value ? fechaMinimaPago.value : h
  form.idMedioPago = null
  form.idCuentaBancaria = null
  form.numeroOperacion = ''
  form.referencia = ''
  form.observacion = ''
  mostrarOpcionales.value = false
  errores.monto = undefined
  errores.fechaPago = undefined
  errores.observacion = undefined
  intentoEnvio.value = false
}

watch(open, (isOpen) => {
  if (isOpen) resetForm()
}, { immediate: true })

watch(
  [open, () => form.fechaPago, recargaCajas],
  async ([isOpen, fecha], _previous, onCleanup) => {
    let vigente = true
    onCleanup(() => { vigente = false })
    form.idSucursal = null
    cajasAbiertas.value = []
    errorCajas.value = ''
    cargandoCajas.value = false
    if (!isOpen || !fecha) return
    cargandoCajas.value = true
    try {
      const sesiones = await fetchAllPaginated(cajaService.listarSesiones, {
        fechaDesde: fecha,
        fechaHasta: fecha,
        estadoCaja: 'ABIERTA',
      }, 100)
      if (!vigente) return
      cajasAbiertas.value = sesiones.filter((s) => s.idSucursal != null && s.estadoCaja === 'ABIERTA')
      if (cajasAbiertas.value.length === 1) {
        form.idSucursal = cajasAbiertas.value[0]!.idSucursal!
      } else if (!cajasAbiertas.value.length) {
        errorCajas.value = `No hay caja abierta el ${formatListDate(fecha)}. Para ${esCobrar.value ? 'cobrar' : 'pagar'} en efectivo abre la caja de ese día en Ventas → Caja, o usa otro medio (tarjeta, Yape, transferencia).`
      }
    } catch {
      if (vigente) errorCajas.value = 'No se pudo consultar la caja de esta fecha.'
    } finally {
      if (vigente) cargandoCajas.value = false
    }
  },
  { immediate: true },
)

watch(
  () => form.fechaPago,
  (v) => {
    const minima = fechaMinimaPago.value
    if (v && (!minima || v >= minima)) errores.fechaPago = undefined
  },
)

watch(
  () => form.observacion,
  (v) => {
    if (v.length <= MAX_OBSERVACION_PAGO) errores.observacion = undefined
  },
)

const validar = (): boolean => {
  errores.idSucursal = undefined
  errores.monto = undefined
  errores.fechaPago = undefined
  errores.observacion = undefined
  let ok = true

  if (!form.idMedioPago) ok = false

  if (!cajaEfectivoLista.value) {
    errores.idSucursal = 'Selecciona la caja de la que sale el efectivo'
    ok = false
  }

  const msgMonto = mensajeErrorMontoMoneda(form.monto, moneyOpts)
  if (msgMonto) {
    errores.monto = msgMonto
    ok = false
  }

  const monto = parseMoneyInput(form.monto)
  const saldo = roundMoney(props.cuenta?.saldo)

  if (ok && monto != null && roundMoney(monto) > saldo) {
    errores.monto = `El monto no puede superar el saldo (${formatCurrency(saldo)})`
    ok = false
  }

  if (!form.fechaPago) {
    errores.fechaPago = 'La fecha de pago es obligatoria'
    ok = false
  } else if (fechaMinimaPago.value && form.fechaPago < fechaMinimaPago.value) {
    errores.fechaPago = `No puede ser anterior al ${formatListDate(fechaMinimaPago.value)}`
    ok = false
  }

  if (form.observacion.length > MAX_OBSERVACION_PAGO) {
    errores.observacion = `Máximo ${MAX_OBSERVACION_PAGO} caracteres`
    mostrarOpcionales.value = true
    ok = false
  }

  return ok
}

const duplicadoInfo = ref<DuplicadoPagoInfo | null>(null)
const confirmDuplicadoOpen = ref(false)
const canForzarDuplicado = computed(() =>
  authStore.hasPermission(PermisoBanderas.FINANZAS_FORZAR_DUPLICADO),
)

const ejecutarPago = async (forzar: boolean) => {
  if (mensajeErrorMontoMoneda(form.monto, moneyOpts) || !props.cuenta) return
  if (!validar()) return
  const montoFinal = roundMoney(parseMoneyInput(form.monto))

  try {
    await mutation.mutateAsync({
      idCuenta: props.cuenta.id,
      idSucursal: form.idSucursal ?? undefined,
      monto: montoFinal,
      fechaPago: form.fechaPago || undefined,
      idMedioPago: form.idMedioPago ?? undefined,
      idCuentaBancaria: form.idCuentaBancaria ?? undefined,
      numeroOperacion: form.numeroOperacion.trim() || undefined,
      referencia: form.referencia.trim() || undefined,
      observacion: form.observacion.trim() || undefined,
      idUsuarioAuditoria: authStore.user?.id ?? undefined,
      forzarDuplicado: forzar,
    })
    confirmDuplicadoOpen.value = false
    duplicadoInfo.value = null
    open.value = false
    emit('saved')
  } catch {
    // El toast lo maneja la mutación
  }
}

const submit = async () => {
  intentoEnvio.value = true
  if (!props.cuenta) return
  if (!pagoValido.value) return
  if (mensajeErrorMontoMoneda(form.monto, moneyOpts)) return
  if (!validar()) return

  const monto = roundMoney(parseMoneyInput(form.monto))

  // Chequeo previo de duplicado
  try {
    const info = await finanzasService.verificarDuplicadoPago({
      idCuenta: props.cuenta.id,
      fechaPago: form.fechaPago,
      monto,
      numeroComprobante:
        props.cuenta.comprobante?.trim() ||
        props.cuenta.numero_comprobante?.trim() ||
        undefined,
    })
    if (info.duplicado) {
      duplicadoInfo.value = info
      confirmDuplicadoOpen.value = true
      return
    }
  } catch {
    // Si el chequeo falla, seguimos: el backend volverá a chequear.
  }

  await ejecutarPago(false)
}

const forzarPagoDuplicado = () => ejecutarPago(true)
</script>
