import { describe, expect, it } from 'vitest'
import { avanceRecarga, situacionCilindro } from './avanceRecarga'

const enPlanta = { llego: false, id_comprobante_compra: null }
const facturado = { llego: false, id_comprobante_compra: 7, comprobante_compra: 'F001-330' }
const sinComprobante = { llego: true, fecha_llegada: '2026-12-20', id_comprobante_compra: null }
const completo = {
  llego: true,
  fecha_llegada: '2026-12-20',
  id_comprobante_compra: 7,
  comprobante_compra: 'F001-330',
}

describe('avanceRecarga', () => {
  it('cuenta por separado los que llegaron y los que tienen comprobante', () => {
    expect(avanceRecarga([enPlanta, facturado, sinComprobante, completo])).toEqual({
      total: 4,
      llegados: 2,
      conComprobante: 2,
      completa: false,
    })
  })

  it('está completa solo si todos llegaron y todos tienen comprobante', () => {
    expect(avanceRecarga([completo, completo]).completa).toBe(true)
    expect(avanceRecarga([completo, sinComprobante]).completa).toBe(false)
    expect(avanceRecarga([completo, facturado]).completa).toBe(false)
    expect(avanceRecarga([]).completa).toBe(false)
  })
})

describe('situacionCilindro', () => {
  it.each([
    [enPlanta, 'En planta', 'warning', 'Pendiente', 'neutral'],
    [facturado, 'En planta', 'warning', 'F001-330', 'success'],
    [sinComprobante, 'Ingresó 20/12/2026', 'success', 'Falta comprobante', 'warning'],
    [completo, 'Ingresó 20/12/2026', 'success', 'F001-330', 'success'],
  ])('%o', (cilindro, ingreso, colorIngreso, comprobante, colorComprobante) => {
    expect(situacionCilindro(cilindro)).toEqual({
      ingreso,
      colorIngreso,
      comprobante,
      colorComprobante,
    })
  })

  it('sin fecha de ingreso (guías antiguas) solo dice que ingresó', () => {
    expect(situacionCilindro({ llego: true }).ingreso).toBe('Ingresó')
  })
})
