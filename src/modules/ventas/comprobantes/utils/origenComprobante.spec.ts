import { describe, expect, it } from 'vitest'
import type { ComprobanteListItem } from '@/modules/ventas/comprobantes/interfaces/comprobante.interface'
import { esOrigenDevolucion, esOrigenNotaCredito } from './origenComprobante'

function venta(parcial: Partial<ComprobanteListItem> = {}): ComprobanteListItem {
  return {
    id: 1,
    serie: 'B002',
    numero: '00000095',
    fecha: '2026-12-10',
    id_cliente: 1,
    codigo_tipo_comprobante: '03',
    nombre_tipo_comprobante: 'BOLETA',
    nombre_estado_sunat: 'ACEPTADO',
    estado: 1,
    ...parcial,
  } as ComprobanteListItem
}

describe('esOrigenDevolucion', () => {
  it('acepta boletas y facturas vigentes aunque SUNAT aún no las acepte', () => {
    expect(esOrigenDevolucion(venta({ nombre_estado_sunat: 'PENDIENTE' }))).toBe(true)
    expect(esOrigenDevolucion(venta({ nombre_estado_sunat: null }))).toBe(true)
    expect(esOrigenDevolucion(venta({ codigo_tipo_comprobante: '01', nombre_tipo_comprobante: 'FACTURA' }))).toBe(true)
  })

  it('rechaza las rechazadas, dadas de baja, anuladas o eliminadas', () => {
    expect(esOrigenDevolucion(venta({ nombre_estado_sunat: 'RECHAZADO' }))).toBe(false)
    expect(esOrigenDevolucion(venta({ nombre_estado_sunat: 'BAJA' }))).toBe(false)
    expect(esOrigenDevolucion(venta({ nombre_estado: 'ANULADO' }))).toBe(false)
    expect(esOrigenDevolucion(venta({ estado: 0 }))).toBe(false)
  })

  it('acepta ventas sin documento vigentes y no notas de crédito', () => {
    expect(esOrigenDevolucion(venta({ codigo_tipo_comprobante: 'VSD', nombre_tipo_comprobante: 'NOTA_VENTA', nombre_estado_sunat: null }))).toBe(true)
    expect(esOrigenDevolucion(venta({ codigo_tipo_comprobante: '07', nombre_tipo_comprobante: 'NOTA DE CREDITO' }))).toBe(false)
  })
})

describe('esOrigenNotaCredito', () => {
  it('la nota de crédito sigue exigiendo boleta o factura aceptada', () => {
    expect(esOrigenNotaCredito(venta())).toBe(true)
    expect(esOrigenNotaCredito(venta({ nombre_estado_sunat: 'PENDIENTE' }))).toBe(false)
    expect(esOrigenNotaCredito(venta({ codigo_tipo_comprobante: 'VSD', nombre_tipo_comprobante: 'NOTA_VENTA' }))).toBe(false)
  })
})
