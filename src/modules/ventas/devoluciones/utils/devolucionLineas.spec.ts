import { describe, expect, it } from 'vitest'
import type { ComprobanteDevolucionLinea } from '@/modules/ventas/devoluciones/interfaces/devolucion.interface'
import { crearLineaUi, refrescarLineas } from './devolucionLineas'

function origen(parcial: Partial<ComprobanteDevolucionLinea> = {}): ComprobanteDevolucionLinea {
  return {
    idComprobanteDetalle: 7,
    item: 1,
    idProducto: 3,
    descripcion: 'Oxígeno medicinal',
    nombreUnidadMedida: 'm³',
    idBalon: 11,
    codigoBalon: '20Y335128',
    situacionBalon: 'PRESTAMO',
    puedeDevolverBalon: true,
    cantidadVendida: 10,
    cantidadNcPrevia: 1,
    cantidadDevueltaPrevia: 2,
    cantidadMax: 7,
    precioUnitario: 8,
    garantia: null,
    ...parcial,
  }
}

describe('crearLineaUi', () => {
  it('arranca sin marcar y suma NC y devoluciones previas', () => {
    const linea = crearLineaUi(origen())
    expect(linea).toMatchObject({
      seleccionada: false,
      cantidadTexto: '',
      devolverBalon: false,
      cantidadMax: 7,
      cantidadPrevia: 3,
      unidad: 'm³',
    })
  })
})

describe('crearLineaUi con garantía', () => {
  it('trae el saldo de la garantía del balón y arranca sin monto', () => {
    expect(crearLineaUi(origen({ garantia: { id: 5, saldo: 100 } }))).toMatchObject({ garantiaSaldo: 100, montoGarantia: 0 })
    expect(crearLineaUi(origen({ garantia: null }))).toMatchObject({ garantiaSaldo: 0, montoGarantia: 0 })
  })

  it('una recarga conserva la garantía del balón marcado, recortada al nuevo saldo', () => {
    const previa = { ...crearLineaUi(origen({ garantia: { id: 5, saldo: 100 } })), devolverBalon: true, montoGarantia: 100 }
    const [linea] = refrescarLineas([previa], [origen({ garantia: { id: 5, saldo: 70 } })])
    expect(linea).toMatchObject({ devolverBalon: true, montoGarantia: 70, garantiaSaldo: 70 })
  })
})

describe('refrescarLineas', () => {
  it('una recarga del mismo comprobante conserva lo que el usuario marcó', () => {
    const previa = { ...crearLineaUi(origen()), seleccionada: true, cantidadTexto: '5', devolverBalon: true }
    const [linea] = refrescarLineas([previa], [origen()])
    expect(linea).toMatchObject({ seleccionada: true, cantidadTexto: '5', devolverBalon: true })
  })

  it('si el máximo bajó, recorta la cantidad y desmarca el balón que ya no se puede devolver', () => {
    const previa = { ...crearLineaUi(origen()), seleccionada: true, cantidadTexto: '5', devolverBalon: true }
    const [linea] = refrescarLineas([previa], [origen({ cantidadMax: 3, puedeDevolverBalon: false })])
    expect(linea).toMatchObject({ cantidadMax: 3, cantidadTexto: '3', devolverBalon: false, puedeDevolverBalon: false })
  })

  it('una línea nueva entra sin marcar', () => {
    const [, nueva] = refrescarLineas([crearLineaUi(origen())], [origen(), origen({ idComprobanteDetalle: 8 })])
    expect(nueva).toMatchObject({ idComprobanteDetalle: 8, seleccionada: false })
  })
})
