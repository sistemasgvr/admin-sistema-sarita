import { describe, expect, it } from 'vitest'
import {
  calcularMontoSugerido,
  limitarMonto,
  marcarBalonLinea,
  montoGarantiaLinea,
  totalGarantia,
  validarDevolucion,
  type DevolucionFormLinea,
} from './devolucionCalculo'

describe('limitarMonto', () => {
  it('un monto mayor a lo devolvible de la venta se recorta al máximo', () => {
    expect(limitarMonto('1505', 350)).toBe('350.00')
  })
  it('un monto dentro del máximo queda igual', () => {
    expect(limitarMonto('120.5', 350)).toBe('120.5')
    expect(limitarMonto('', 350)).toBe('')
  })
})

function linea(parcial: Partial<DevolucionFormLinea> = {}): DevolucionFormLinea {
  return {
    idComprobanteDetalle: 1,
    descripcion: 'Oxígeno 10m³',
    codigoBalon: null,
    seleccionada: true,
    cantidad: 1,
    cantidadMax: 2,
    precioUnitario: 80,
    devolverBalon: false,
    puedeDevolverBalon: false,
    ...parcial,
  }
}

describe('calcularMontoSugerido', () => {
  it('suma cantidad × precio de las líneas marcadas', () => {
    expect(
      calcularMontoSugerido([
        linea({ cantidad: 1, precioUnitario: 80 }),
        linea({ cantidad: 0, precioUnitario: 45 }),
      ]),
    ).toBe(80)
  })

  it('ignora las líneas no marcadas y redondea a 2 decimales', () => {
    expect(
      calcularMontoSugerido([
        linea({ cantidad: 3, precioUnitario: 1.333333 }),
        linea({ seleccionada: false, cantidad: 5, precioUnitario: 10 }),
      ]),
    ).toBe(4)
  })
})

describe('validarDevolucion', () => {
  const limites = { montoMax: 250 }

  it('exige al menos un ítem o un monto', () => {
    expect(
      validarDevolucion({ lineas: [linea({ seleccionada: false })], monto: 0, idMedioPago: null }, limites),
    ).toBe('Marca al menos un ítem o ingresa un monto')
  })

  it('no deja superar la cantidad máxima de una línea', () => {
    expect(
      validarDevolucion({ lineas: [linea({ cantidad: 3, cantidadMax: 2 })], monto: 0, idMedioPago: null }, limites),
    ).toBe('La cantidad de Oxígeno 10m³ no puede superar 2')
  })

  it('en líneas con balón valida el gas devuelto', () => {
    expect(
      validarDevolucion(
        {
          lineas: [linea({ codigoBalon: '20Y335128', cantidad: 12, cantidadMax: 10, devolverBalon: true, puedeDevolverBalon: true })],
          monto: 0,
          idMedioPago: null,
        },
        limites,
      ),
    ).toBe('El gas devuelto de 20Y335128 no puede superar 10')
  })

  const gas = (id: number, extra: Partial<DevolucionFormLinea> = {}) =>
    linea({
      idComprobanteDetalle: id,
      idProducto: 5,
      descripcion: 'ARGON',
      codigoBalon: `B${id}`,
      cantidadMax: 10,
      puedeDevolverBalon: true,
      ...extra,
    })

  it('el gas no puede volver sin ningún balón de ese producto', () => {
    expect(
      validarDevolucion(
        { lineas: [gas(1, { cantidad: 4 }), gas(2, { seleccionada: false, cantidad: 0 })], monto: 0, idMedioPago: null },
        limites,
      ),
    ).toBe('Para devolver gas de ARGON marca al menos un balón en el que regresa')
  })

  it('basta con un balón marcado del mismo producto', () => {
    expect(
      validarDevolucion(
        { lineas: [gas(1, { cantidad: 10 }), gas(2, { cantidad: 4, devolverBalon: true })], monto: 0, idMedioPago: null },
        limites,
      ),
    ).toBeNull()
  })

  it('un producto sin balón no pide balón', () => {
    expect(validarDevolucion({ lineas: [linea({ idProducto: 9 })], monto: 0, idMedioPago: null }, limites)).toBeNull()
  })

  it('una línea marcada sin cantidad ni balón no cuenta como ítem', () => {
    expect(
      validarDevolucion({ lineas: [linea({ cantidad: 0 })], monto: 0, idMedioPago: null }, limites),
    ).toBe('Marca al menos un ítem o ingresa un monto')
  })

  it('no deja superar el monto máximo', () => {
    expect(validarDevolucion({ lineas: [], monto: 300, idMedioPago: 1 }, limites)).toBe(
      'El monto no puede superar S/ 250.00',
    )
  })

  it('pide el medio de pago siempre que haya monto a devolver', () => {
    expect(validarDevolucion({ lineas: [], monto: 50, idMedioPago: null }, limites)).toBe(
      'Elige el medio de pago con que se devuelve el dinero',
    )
  })

  it('sin monto (solo mercadería) no pide medio de pago', () => {
    expect(validarDevolucion({ lineas: [linea()], monto: 0, idMedioPago: null }, limites)).toBeNull()
  })

  it('un balón que regresa sin gas cuenta como ítem aunque la línea de gas no esté marcada', () => {
    expect(
      validarDevolucion(
        {
          lineas: [linea({ seleccionada: false, cantidad: 0, codigoBalon: '22K036011', devolverBalon: true, puedeDevolverBalon: true })],
          monto: 0,
          idMedioPago: null,
        },
        limites,
      ),
    ).toBeNull()
  })

  it('el gas no marcado no se valida contra su máximo', () => {
    expect(
      validarDevolucion(
        { lineas: [linea({ seleccionada: false, cantidad: 9, cantidadMax: 2, devolverBalon: true })], monto: 0, idMedioPago: null },
        limites,
      ),
    ).toBeNull()
  })

  it('acepta una devolución válida', () => {
    expect(validarDevolucion({ lineas: [linea()], monto: 80, idMedioPago: 1 }, limites)).toBeNull()
  })
})

describe('garantía del balón', () => {
  const conGarantia = (parcial: Partial<DevolucionFormLinea> = {}) =>
    linea({
      codigoBalon: '20Y335128',
      seleccionada: false,
      cantidad: 0,
      devolverBalon: true,
      puedeDevolverBalon: true,
      garantiaSaldo: 100,
      montoGarantia: 100,
      ...parcial,
    })

  it('marcar el balón propone devolver todo el saldo de su garantía; desmarcarlo lo quita', () => {
    expect(marcarBalonLinea(conGarantia({ devolverBalon: false, montoGarantia: 0 }), true)).toMatchObject({
      devolverBalon: true,
      montoGarantia: 100,
    })
    expect(marcarBalonLinea(conGarantia(), false)).toMatchObject({ devolverBalon: false, montoGarantia: 0 })
  })

  it('un balón sin garantía se marca sin monto de garantía', () => {
    expect(marcarBalonLinea(conGarantia({ devolverBalon: false, garantiaSaldo: 0, montoGarantia: 0 }), true))
      .toMatchObject({ devolverBalon: true, montoGarantia: 0 })
  })

  it('solo cuenta la garantía de los balones que regresan, sin pasar su saldo', () => {
    expect(montoGarantiaLinea(conGarantia({ montoGarantia: 60 }))).toBe(60)
    expect(montoGarantiaLinea(conGarantia({ devolverBalon: false, montoGarantia: 60 }))).toBe(0)
    expect(totalGarantia([conGarantia({ montoGarantia: 60 }), conGarantia({ montoGarantia: 40.5 }), linea()])).toBe(100.5)
  })

  it('devolver garantía pide el medio de pago aunque no haya dinero de la venta', () => {
    expect(validarDevolucion({ lineas: [conGarantia()], monto: 0, idMedioPago: null }, { montoMax: 0 })).toBe(
      'Elige el medio de pago con que se devuelve el dinero',
    )
    expect(validarDevolucion({ lineas: [conGarantia()], monto: 0, idMedioPago: 5 }, { montoMax: 0 })).toBeNull()
  })

  it('la garantía no puede superar su saldo', () => {
    expect(
      validarDevolucion({ lineas: [conGarantia({ montoGarantia: 120 })], monto: 0, idMedioPago: 5 }, { montoMax: 0 }),
    ).toBe('La garantía de 20Y335128 no puede superar S/ 100.00')
  })
})
