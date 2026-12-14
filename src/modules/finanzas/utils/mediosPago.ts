import type { MedioPago } from '@/modules/finanzas/interfaces/cuenta.interface'

export interface FiltroMediosPago {
  excluirCredito?: boolean
  /** Quita los medios internos (AJUSTE_NC, ...) que el sistema usa por su cuenta. */
  excluirAjustes?: boolean
}

export function filtrarMediosPago(medios: MedioPago[], filtro: FiltroMediosPago): MedioPago[] {
  return medios.filter(
    (m) =>
      !(filtro.excluirCredito && m.esCredito) &&
      !(filtro.excluirAjustes && m.nombre.toUpperCase().startsWith('AJUSTE')),
  )
}
