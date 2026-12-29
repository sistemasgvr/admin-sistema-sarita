import type { BadgeColor } from '@/shared/interfaces/badge.interface'
import { formatListDate } from '@/shared/utils/date'

/** Lo que hace falta de un cilindro de la guía para saber en qué situación está. */
export interface CilindroRecarga {
  llego?: boolean | null
  fecha_llegada?: string | null
  id_comprobante_compra?: number | null
  comprobante_compra?: string | null
}

/** Llegar y tener comprobante son independientes: la guía está completa con ambos en todos. */
export function avanceRecarga(cilindros: CilindroRecarga[]) {
  const total = cilindros.length
  const llegados = cilindros.filter((c) => c.llego).length
  const conComprobante = cilindros.filter((c) => c.id_comprobante_compra != null).length
  return {
    total,
    llegados,
    conComprobante,
    completa: total > 0 && llegados === total && conComprobante === total,
  }
}

export function situacionCilindro(c: CilindroRecarga): {
  ingreso: string
  colorIngreso: BadgeColor
  comprobante: string
  colorComprobante: BadgeColor
} {
  const llego = Boolean(c.llego)
  const conComprobante = c.id_comprobante_compra != null
  return {
    ingreso: !llego
      ? 'En planta'
      : c.fecha_llegada
        ? `Ingresó ${formatListDate(c.fecha_llegada)}`
        : 'Ingresó',
    colorIngreso: llego ? 'success' : 'warning',
    comprobante: conComprobante
      ? c.comprobante_compra || `Compra #${c.id_comprobante_compra}`
      : llego
        ? 'Falta comprobante'
        : 'Pendiente',
    colorComprobante: conComprobante ? 'success' : llego ? 'warning' : 'neutral',
  }
}
