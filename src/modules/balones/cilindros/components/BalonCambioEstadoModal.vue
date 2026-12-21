<template>
  <AppModal
    v-model="open"
    title="Cambio manual de estado"
    :subtitle="codigoBalon ? `Cilindro ${codigoBalon}` : undefined"
    size="lg"
    :close-on-backdrop="false"
    @close="emit('cancelar')"
  >
    <div class="space-y-5 text-sm">
      <!-- 1. Transición de estado: lo primero que se lee -->
      <div class="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2 sm:gap-3">
        <div class="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-800 dark:bg-white/[0.03]">
          <p class="text-theme-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
            Estado actual
          </p>
          <p class="mt-1 text-base font-semibold text-gray-800 dark:text-white/90">{{ estadoActual }}</p>
        </div>
        <div class="flex items-center text-gray-400 dark:text-gray-500" aria-hidden="true">
          <AppIcon :name="ICONS.chevronRight" :size="20" />
        </div>
        <div
          class="rounded-xl border px-4 py-3"
          :class="
            hayPendientes
              ? 'border-warning-300 bg-warning-50 dark:border-warning-500/40 dark:bg-warning-500/10'
              : 'border-brand-300 bg-brand-50 dark:border-brand-500/30 dark:bg-brand-500/10'
          "
        >
          <p class="text-theme-xs font-medium uppercase tracking-wide text-gray-600 dark:text-gray-300">
            Nuevo estado
          </p>
          <p class="mt-1 text-base font-semibold text-gray-900 dark:text-white">{{ estadoNuevo }}</p>
        </div>
      </div>

      <!-- 2. Contexto del estado actual: dato de apoyo, discreto -->
      <dl class="grid grid-cols-1 gap-3 text-gray-600 dark:text-gray-400 sm:grid-cols-3">
        <div class="flex min-w-0 items-start gap-2">
          <AppIcon :name="ICONS.userCircle" :size="16" class="mt-0.5 shrink-0 text-gray-400" />
          <div class="min-w-0">
            <dt class="text-theme-xs text-gray-500 dark:text-gray-400">En poder de</dt>
            <dd class="truncate font-medium text-gray-800 dark:text-white/90" :title="contexto?.en_poder_de ?? undefined">
              {{ contexto?.en_poder_de || 'Nadie (no está con un cliente)' }}
            </dd>
          </div>
        </div>
        <div class="flex min-w-0 items-start gap-2">
          <AppIcon :name="ICONS.warehouse" :size="16" class="mt-0.5 shrink-0 text-gray-400" />
          <div class="min-w-0">
            <dt class="text-theme-xs text-gray-500 dark:text-gray-400">Almacén</dt>
            <dd class="truncate font-medium text-gray-800 dark:text-white/90">{{ contexto?.almacen || '—' }}</dd>
          </div>
        </div>
        <div class="flex min-w-0 items-start gap-2">
          <AppIcon :name="ICONS.history" :size="16" class="mt-0.5 shrink-0 text-gray-400" />
          <div class="min-w-0">
            <dt class="text-theme-xs text-gray-500 dark:text-gray-400">Último movimiento</dt>
            <dd v-if="contexto?.ultimo_movimiento" class="font-medium text-gray-800 dark:text-white/90">
              {{ formatListaOpcionLabel(contexto.ultimo_movimiento.tipo) }}
              <span v-if="contexto.ultimo_movimiento.documento" class="block text-theme-xs font-normal text-gray-500 dark:text-gray-400">
                {{ contexto.ultimo_movimiento.documento }}
                <template v-if="contexto.ultimo_movimiento.fecha">· {{ formatDateTime(contexto.ultimo_movimiento.fecha) }}</template>
              </span>
            </dd>
            <dd v-else class="text-gray-500 dark:text-gray-400">Sin movimientos (carga inicial)</dd>
          </div>
        </div>
      </dl>

      <!-- 3. Procesos pendientes: el bloque que decide -->
      <section aria-labelledby="procesos-pendientes-titulo">
        <div class="mb-2 flex items-center justify-between gap-2">
          <h3 id="procesos-pendientes-titulo" class="font-semibold text-gray-800 dark:text-white/90">
            Procesos pendientes
          </h3>
          <AppBadge v-if="!cargando" :color="hayPendientes ? 'error' : 'success'">
            {{ hayPendientes ? procesos.length : 'Ninguno' }}
          </AppBadge>
        </div>

        <div
          v-if="cargando"
          class="flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-3 text-gray-500 dark:border-gray-800 dark:text-gray-400"
        >
          <AppIcon :name="ICONS.loader" :size="16" class="animate-spin" />
          Revisando procesos pendientes…
        </div>

        <template v-else-if="hayPendientes">
          <ul class="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
            <li
              v-for="proceso in procesos"
              :key="`${proceso.tipo}-${proceso.id_referencia}`"
              class="flex items-start gap-3 px-4 py-3"
            >
              <span
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-error-500/10 text-error-600 dark:bg-error-500/15 dark:text-error-500"
                aria-hidden="true"
              >
                <AppIcon :name="iconoTipo(proceso.tipo)" :size="18" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="font-medium text-gray-800 dark:text-white/90">
                  {{ etiquetaTipo(proceso.tipo) }}
                  <span v-if="proceso.documento" class="font-semibold text-gray-900 dark:text-white">
                    · {{ proceso.documento }}
                  </span>
                </p>
                <p class="mt-0.5 text-gray-500 dark:text-gray-400">{{ proceso.descripcion }}</p>
              </div>
              <div class="flex shrink-0 flex-col items-end gap-1.5">
                <AppBadge v-if="proceso.estado_proceso" color="warning">
                  {{ formatListaOpcionLabel(proceso.estado_proceso) }}
                </AppBadge>
                <a
                  v-if="enlaceProceso(proceso)"
                  :href="enlaceProceso(proceso)"
                  target="_blank"
                  rel="noopener"
                  class="inline-flex items-center gap-1 text-theme-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
                >
                  Abrir
                  <AppIcon :name="ICONS.externalLink" :size="12" />
                </a>
              </div>
            </li>
          </ul>
          <p
            role="alert"
            class="mt-3 flex items-start gap-2 rounded-lg bg-error-500/10 px-3 py-2.5 text-error-600 dark:bg-error-500/10 dark:text-error-500"
          >
            <AppIcon :name="ICONS.alertTriangle" :size="16" class="mt-0.5 shrink-0" />
            <span>
              <strong>Termina estos procesos antes de cambiar el estado.</strong>
              Si igual continúas, el cambio y tu motivo quedarán en el historial del cilindro.
            </span>
          </p>
        </template>

        <div
          v-else
          class="flex items-center gap-2 rounded-xl border border-success-500/30 bg-success-50 px-4 py-3 text-success-600 dark:border-success-500/30 dark:bg-success-500/10 dark:text-success-500"
        >
          <AppIcon :name="ICONS.check" :size="16" class="shrink-0" />
          El cilindro no tiene procesos abiertos. El cambio quedará en su historial con tu motivo.
        </div>
      </section>

      <!-- 4. Justificación -->
      <section class="space-y-4 border-t border-gray-100 pt-4 dark:border-gray-800">
        <div>
          <AppTextarea
            v-model="motivo"
            label="Motivo del cambio de estado"
            required
            maxlength="400"
            placeholder="Ej.: El cilindro llegó físicamente al almacén; el recojo no se registró en la app."
            :error="intentoConfirmar ? errorMotivo : undefined"
          />
          <p
            class="mt-1 text-right text-theme-xs"
            :class="motivoCorto ? 'text-gray-500 dark:text-gray-400' : 'text-success-600 dark:text-success-500'"
          >
            {{ motivoCorto ? `Mínimo 10 caracteres · ${largoMotivo}/400` : `${largoMotivo}/400` }}
          </p>
        </div>

        <ClienteSelectField
          v-if="requiereCliente"
          v-model="idCliente"
          label="Cliente asociado"
          placeholder="Selecciona cliente"
          help="Cliente que tiene el cilindro (préstamo o en su poder)."
          required
          solo-clientes
          :error="intentoConfirmar ? errorCliente : undefined"
        />
      </section>
    </div>

    <template #footer>
      <button
        type="button"
        class="flex w-full justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-white/[0.03] sm:w-auto"
        @click="cancelar"
      >
        Cancelar y mantener estado
      </button>
      <button
        type="button"
        class="flex w-full justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
        :class="hayPendientes ? 'bg-warning-500 hover:bg-warning-600' : 'bg-brand-500 hover:bg-brand-600'"
        :disabled="cargando"
        @click="confirmar"
      >
        {{ hayPendientes ? 'Cambiar de todas formas' : 'Confirmar cambio' }}
      </button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import ClienteSelectField from '@/modules/clientes/components/ClienteSelectField.vue'
import type {
  BalonContextoEstado,
  BalonProcesoPendiente,
  TipoProcesoPendienteBalon,
} from '@/modules/balones/cilindros/interfaces/balon.interface'
import { AppBadge, AppModal, AppTextarea } from '@/shared/components'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ICONS } from '@/shared/constants/icons'
import { formatDateTime } from '@/shared/utils/date'
import { formatListaOpcionLabel } from '@/shared/utils/formatListaOpcion'

const props = defineProps<{
  codigoBalon?: string | null
  estadoActual: string
  estadoNuevo: string
  procesos: BalonProcesoPendiente[]
  contexto: BalonContextoEstado | null
  cargando?: boolean
  requiereCliente: boolean
  motivoInicial?: string
  idClienteInicial?: number
}>()

const emit = defineEmits<{
  confirmar: [datos: { motivo: string; idCliente?: number }]
  cancelar: []
}>()

const open = defineModel<boolean>({ default: false })
const router = useRouter()

const motivo = ref('')
const idCliente = ref<number | undefined>(undefined)
const intentoConfirmar = ref(false)

watch(open, (abierto) => {
  if (!abierto) return
  motivo.value = props.motivoInicial ?? ''
  idCliente.value = props.idClienteInicial
  intentoConfirmar.value = false
})

const hayPendientes = computed(() => !props.cargando && props.procesos.length > 0)

const TIPOS: Record<TipoProcesoPendienteBalon, { etiqueta: string; icono: string }> = {
  ACTIVIDAD: { etiqueta: 'Actividad', icono: ICONS.truck },
  RESERVA_VENTA: { etiqueta: 'Venta sin reparto', icono: ICONS.receipt },
  RESERVA_ORDEN_SALIDA: { etiqueta: 'Orden de salida sin reparto', icono: ICONS.fileText },
  RECARGA_PLANTA: { etiqueta: 'Recarga en planta', icono: ICONS.refreshCw },
  MANTENIMIENTO: { etiqueta: 'Mantenimiento', icono: ICONS.wrench },
  PRESTAMO: { etiqueta: 'Préstamo', icono: ICONS.handCoins },
  RUTA_PUEBLO: { etiqueta: 'Ruta a pueblos', icono: ICONS.car },
  SOLICITUD_BAJA: { etiqueta: 'Solicitud de baja', icono: ICONS.ban },
}

function etiquetaTipo(tipo: TipoProcesoPendienteBalon): string {
  return TIPOS[tipo]?.etiqueta ?? tipo
}

function iconoTipo(tipo: TipoProcesoPendienteBalon): string {
  return TIPOS[tipo]?.icono ?? ICONS.alertCircle
}

/** Enlace al detalle del proceso; se abre en otra pestaña para no perder el formulario. */
function enlaceProceso(proceso: BalonProcesoPendiente): string | undefined {
  const id = proceso.id_referencia
  const rutas: Partial<Record<TipoProcesoPendienteBalon, string>> = {
    ACTIVIDAD: `/operativa/actividades/${id}`,
    RESERVA_ORDEN_SALIDA: `/inventario/documentos-salida/${id}/editar`,
    RECARGA_PLANTA: `/balones/recargas/planta/${id}/editar`,
    PRESTAMO: `/balones/prestamos/${id}/editar`,
    MANTENIMIENTO: `/balones/mantenimientos/${id}/editar`,
    SOLICITUD_BAJA: '/balones/bajas-pendientes',
  }
  const ruta = rutas[proceso.tipo]
  if (!ruta) return undefined
  const resuelta = router.resolve(ruta)
  return resuelta.matched.length ? resuelta.href : undefined
}

const largoMotivo = computed(() => motivo.value.trim().length)
const motivoCorto = computed(() => largoMotivo.value < 10)

const errorMotivo = computed(() =>
  motivoCorto.value ? 'Indica el motivo del cambio de estado (mínimo 10 caracteres)' : undefined,
)
const errorCliente = computed(() =>
  props.requiereCliente && idCliente.value == null
    ? 'Selecciona el cliente que tiene el cilindro'
    : undefined,
)

function confirmar() {
  intentoConfirmar.value = true
  if (errorMotivo.value || errorCliente.value) return
  emit('confirmar', {
    motivo: motivo.value.trim(),
    idCliente: props.requiereCliente ? idCliente.value : undefined,
  })
  open.value = false
}

/** Botón Cancelar; la X / Esc del modal emiten cancelar desde @close. */
function cancelar() {
  open.value = false
  emit('cancelar')
}
</script>
