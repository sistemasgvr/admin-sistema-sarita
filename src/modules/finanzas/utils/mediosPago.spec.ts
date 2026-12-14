import { describe, expect, it } from 'vitest'
import type { MedioPago } from '@/modules/finanzas/interfaces/cuenta.interface'
import { filtrarMediosPago } from './mediosPago'

function medio(nombre: string, parcial: Partial<MedioPago> = {}): MedioPago {
  return {
    id: nombre.length,
    nombre,
    configurado: true,
    esEfectivo: false,
    afectaCaja: true,
    requiereCuentaBancaria: false,
    requiereNumeroOperacion: false,
    esCredito: false,
    cuentas: [],
    ...parcial,
  }
}

const medios = [medio('EFECTIVO'), medio('YAPE'), medio('CREDITO', { esCredito: true }), medio('AJUSTE_NC')]

describe('filtrarMediosPago', () => {
  it('sin opciones deja todos los medios', () => {
    expect(filtrarMediosPago(medios, {}).map((m) => m.nombre)).toEqual(['EFECTIVO', 'YAPE', 'CREDITO', 'AJUSTE_NC'])
  })

  it('excluirCredito quita el crédito', () => {
    expect(filtrarMediosPago(medios, { excluirCredito: true }).map((m) => m.nombre)).toEqual([
      'EFECTIVO',
      'YAPE',
      'AJUSTE_NC',
    ])
  })

  it('excluirAjustes quita los medios internos AJUSTE_*', () => {
    expect(filtrarMediosPago(medios, { excluirCredito: true, excluirAjustes: true }).map((m) => m.nombre)).toEqual([
      'EFECTIVO',
      'YAPE',
    ])
  })
})
