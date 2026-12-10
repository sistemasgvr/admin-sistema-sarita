<template>
  <div v-if="aviso" :class="['mt-3 rounded-lg border px-3 py-2.5 text-sm', clases]" role="alert">
    <p class="font-medium">{{ aviso.titulo }}</p>
    <p class="mt-1">{{ aviso.texto }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ComprobanteListItem } from '@/modules/ventas/comprobantes/interfaces/comprobante.interface'
import { esVentaSinDocumentoTipo } from '@/modules/ventas/comprobantes/constants/tipoComprobante'

const props = defineProps<{ comprobante: ComprobanteListItem | null }>()

const soles = (v: number) =>
  new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(v)

const aviso = computed(() => {
  const c = props.comprobante
  if (!c) return null

  const monto = Number(c.credito_monto ?? 0)
  const saldo = Number(c.credito_saldo ?? 0)
  const abonado = Number(c.credito_abonado ?? 0)
  const tieneCredito = c.credito_monto != null && monto > 0
  const credito = `${soles(monto)} (saldo ${soles(saldo)})`

  const desdeVsd =
    c.id_comprobante_origen != null &&
    esVentaSinDocumentoTipo({
      codigo: c.codigo_tipo_comprobante_origen,
      nombre: c.nombre_tipo_comprobante_origen,
    })
  const refVsd = `${c.serie_comprobante_origen ?? ''}-${c.numero_comprobante_origen ?? ''}`

  if (desdeVsd) {
    return {
      tipo: 'warning' as const,
      titulo: tieneCredito
        ? `El crédito quedará activo y volverá a ${refVsd}`
        : `La venta ${refVsd} sigue vigente`,
      texto: tieneCredito
        ? `Este comprobante se emitió desde ${refVsd}. La cuenta por cobrar de ${credito} no se borra: vuelve a apuntar a ${refVsd}, igual que el inventario y los cilindros.`
        : `Este comprobante se emitió desde ${refVsd}. El inventario y los cilindros vuelven a esa venta; no se devuelven al almacén.`,
    }
  }

  if (tieneCredito) {
    return {
      tipo: 'error' as const,
      titulo: 'Tiene un crédito activo que se dará de baja',
      texto:
        abonado > 0
          ? `La cuenta por cobrar de ${credito} ya tiene abonos por ${soles(abonado)}. Para eliminar, primero anula esos pagos en Finanzas.`
          : `Al eliminar, la cuenta por cobrar de ${credito} se dará de baja y dejará de aparecer en Finanzas.`,
    }
  }

  return null
})

const clases = computed(() =>
  aviso.value?.tipo === 'error'
    ? 'border-error-200 bg-error-50 text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400'
    : 'border-warning-300 bg-warning-50 text-warning-700 dark:border-warning-500/40 dark:bg-warning-500/10 dark:text-warning-400',
)
</script>
