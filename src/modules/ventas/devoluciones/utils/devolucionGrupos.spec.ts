import { describe, expect, it } from 'vitest'
import type { DevolucionLineaUi } from './devolucionLineas'
import {
  agruparPorProducto,
  aplicarGrupos,
  motivoBalonNoDisponible,
  motivoSinGas,
  repartirCantidad,
} from './devolucionGrupos'

function linea(parcial: Partial<DevolucionLineaUi> = {}): DevolucionLineaUi {
  return {
    idComprobanteDetalle: 1,
    idProducto: 5,
    descripcion: 'ARGON',
    codigoBalon: '22K036011',
    unidad: 'MT3',
    situacionBalon: 'PRESTAMO',
    seleccionada: false,
    cantidad: 0,
    cantidadTexto: '',
    cantidadMax: 10,
    cantidadVendida: 10,
    cantidadPrevia: 0,
    precioUnitario: 35,
    devolverBalon: false,
    puedeDevolverBalon: true,
    ...parcial,
  }
}

describe('agruparPorProducto', () => {
  it('dos balones del mismo gas y precio son un solo producto', () => {
    const grupos = agruparPorProducto([
      linea({ idComprobanteDetalle: 1, codigoBalon: 'A' }),
      linea({ idComprobanteDetalle: 2, codigoBalon: 'B', cantidadMax: 6, cantidadPrevia: 4 }),
    ])
    expect(grupos).toHaveLength(1)
    expect(grupos[0]).toMatchObject({
      descripcion: 'ARGON',
      unidad: 'MT3',
      precioUnitario: 35,
      cantidadVendida: 20,
      cantidadPrevia: 4,
      cantidadMax: 16,
      idsDetalle: [1, 2],
    })
    expect(grupos[0].balones.map((b) => b.codigoBalon)).toEqual(['A', 'B'])
  })

  it('el mismo producto a otro precio queda en otra fila', () => {
    const grupos = agruparPorProducto([
      linea({ idComprobanteDetalle: 1 }),
      linea({ idComprobanteDetalle: 2, precioUnitario: 30 }),
    ])
    expect(grupos).toHaveLength(2)
  })

  it('un producto sin balón no tiene envases', () => {
    const [grupo] = agruparPorProducto([linea({ codigoBalon: null, situacionBalon: null, puedeDevolverBalon: false })])
    expect(grupo.balones).toEqual([])
  })
})

describe('repartirCantidad', () => {
  const lineas = [
    linea({ idComprobanteDetalle: 1, codigoBalon: 'A' }),
    linea({ idComprobanteDetalle: 2, codigoBalon: 'B' }),
  ]

  it('llena primero los balones que el cliente devuelve', () => {
    const conB = lineas.map((l) => (l.idComprobanteDetalle === 2 ? { ...l, devolverBalon: true } : l))
    expect(repartirCantidad(conB, 15)).toEqual(new Map([[2, 10], [1, 5]]))
  })

  it('sin balones marcados reparte en el orden de la venta', () => {
    expect(repartirCantidad(lineas, 15)).toEqual(new Map([[1, 10], [2, 5]]))
  })

  it('no pasa del máximo de cada línea', () => {
    expect(repartirCantidad(lineas, 99)).toEqual(new Map([[1, 10], [2, 10]]))
  })
})

describe('aplicarGrupos', () => {
  it('marca solo las líneas que reciben cantidad', () => {
    const lineas = [linea({ idComprobanteDetalle: 1 }), linea({ idComprobanteDetalle: 2, codigoBalon: 'B' })]
    const [grupo] = agruparPorProducto(lineas)
    const resultado = aplicarGrupos(lineas, { [grupo.clave]: { seleccionada: true, cantidadTexto: '4' } })
    expect(resultado.map((l) => [l.seleccionada, l.cantidad])).toEqual([
      [true, 4],
      [false, 0],
    ])
  })

  it('un grupo sin marcar no devuelve nada aunque tenga cantidad escrita', () => {
    const lineas = [linea()]
    const [grupo] = agruparPorProducto(lineas)
    const [resultado] = aplicarGrupos(lineas, { [grupo.clave]: { seleccionada: false, cantidadTexto: '4' } })
    expect(resultado).toMatchObject({ seleccionada: false, cantidad: 0 })
  })
})

describe('motivoSinGas', () => {
  const grupoCon = (...situaciones: DevolucionLineaUi['situacionBalon'][]) =>
    agruparPorProducto(
      situaciones.map((s, i) => linea({ idComprobanteDetalle: i + 1, codigoBalon: `B${i}`, situacionBalon: s, cantidadMax: 0 })),
    )[0]

  it('balones que aún no se entregan: corregir con NC o anulando la salida', () => {
    expect(motivoSinGas(grupoCon('NO_ENTREGADO', 'NO_ENTREGADO'))).toBe(
      'Según el sistema los balones aún no se entregan al cliente: corrige con nota de crédito o anulando la salida.',
    )
  })

  it('balones que ya volvieron: la venta cerró su ciclo', () => {
    expect(motivoSinGas(grupoCon('RETORNADO', 'DEVUELTO'))).toBe(
      'Los balones ya volvieron a la empresa: la venta cerró su ciclo y no corresponde devolución.',
    )
  })

  it('sin balones: ya se devolvió todo', () => {
    expect(motivoSinGas(agruparPorProducto([linea({ codigoBalon: null, cantidadMax: 0 })])[0])).toBe(
      'Ya se devolvió o acreditó todo.',
    )
  })
})

describe('motivoBalonNoDisponible', () => {
  it('un balón retornado explica que el ciclo terminó', () => {
    expect(motivoBalonNoDisponible('RETORNADO')).toBe('Ya volvió a la empresa: la venta cerró su ciclo.')
  })
})
