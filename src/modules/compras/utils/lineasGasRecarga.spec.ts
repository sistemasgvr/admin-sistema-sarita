import { describe, expect, it } from 'vitest'
import type { RecargaPlantaDetalle } from '@/modules/balones/recargas/interfaces/recarga-planta.interface'
import {
  cantidadAlCambiarSeleccion,
  errorCantidadRecarga,
  errorGasCilindro,
  gasSinComprobante,
  lineasGasRecarga,
  seleccionInicial,
} from './lineasGasRecarga'

const cil = (id: number, extra: Partial<RecargaPlantaDetalle> = {}): RecargaPlantaDetalle => ({
  id_balon: id,
  id_producto_gas_balon: 5,
  nombre_producto_gas_balon: 'Oxígeno',
  nombre_tipo_balon: 'Oxígeno 10',
  capacidad_balon: 10,
  id_unidad_capacidad_balon: 3,
  unidad_capacidad_balon: 'MT3',
  ...extra,
})

describe('lineasGasRecarga', () => {
  it('suma solo los cilindros marcados, una línea por gas', () => {
    const detalles = [
      cil(1),
      cil(2),
      cil(3),
      cil(4, { id_producto_gas_balon: 6, nombre_producto_gas_balon: 'Nitrógeno', capacidad_balon: 5 }),
    ]
    const lineas = lineasGasRecarga(detalles, [1, 3, 4])
    expect(lineas.map((l) => [l.idProducto, l.cantidad, l.capacidadRecarga, l.cilindrosRecarga])).toEqual([
      [5, 20, 20, 2],
      [6, 5, 5, 1],
    ])
    expect(lineas[0]).toMatchObject({
      key: 'recarga-planta-5',
      productoLabel: 'Oxígeno',
      idUnidadMedida: 3,
      nombreUnidadMedida: 'MT3',
      esGas: true,
      afectaStock: false,
      tiposRecarga: [{ nombre: 'Oxígeno 10', cantidad: 2 }],
    })
  })

  it('sin marcados no hay líneas; ignora cilindros sin gas o sin capacidad', () => {
    expect(lineasGasRecarga([cil(1)], [])).toEqual([])
    const raros = [cil(1, { id_producto_gas_balon: null }), cil(2, { capacidad_balon: null })]
    expect(lineasGasRecarga(raros, [1, 2])).toEqual([])
  })
})

describe('seleccionInicial', () => {
  it('marca los que llegaron y no tienen comprobante', () => {
    expect(
      seleccionInicial([
        cil(1, { llego: true }),
        cil(2, { llego: true, id_comprobante_compra: 9 }),
        cil(3),
      ]),
    ).toEqual([1])
  })
})

describe('autocompletado de la siguiente compra', () => {
  it('usa lo anotado al llegar y, en los demás, la capacidad', () => {
    const detalles = [cil(1, { llego: true, cantidad_gas_llegada: 9.5 }), cil(2, { llego: true }), cil(3)]
    expect(lineasGasRecarga(detalles, [1, 2, 3])[0]).toMatchObject({
      cantidad: 29.5,
      sugeridaRecarga: 29.5,
      capacidadRecarga: 30,
      yaIngresadoRecarga: 9.5,
      cilindrosYaIngresados: 1,
      cilindrosRecarga: 3,
    })
    expect(lineasGasRecarga(detalles, [1])[0]).toMatchObject({ cantidad: 9.5, capacidadRecarga: 10 })
  })
})

describe('gas que ya ingresó', () => {
  const llego = (id: number, gas: number) => cil(id, { llego: true, cantidad_gas_llegada: gas })
  it('si todos sus cilindros ya ingresaron, la cantidad queda bloqueada', () => {
    expect(lineasGasRecarga([llego(1, 9.5), llego(2, 8)], [1, 2])[0]).toMatchObject({
      cantidad: 17.5,
      cantidadBloqueada: true,
      topeRecarga: 17.5,
    })
  })
  it('si falta alguno se puede escribir, entre lo ya ingresado y lo que cabe en los demás', () => {
    const [linea] = lineasGasRecarga([llego(1, 9.5), cil(2)], [1, 2])
    expect(linea).toMatchObject({ cantidadBloqueada: false, topeRecarga: 19.5, capacidadRecarga: 20 })
    expect(errorCantidadRecarga({ ...linea, cantidad: 9.5 })).toBe('Debe superar 9.5 MT3, que ya ingresó')
    expect(errorCantidadRecarga({ ...linea, cantidad: 20 })).toBe(
      'Máximo 19.5 (lo ya ingresado más la capacidad de los demás)',
    )
    expect(errorCantidadRecarga({ ...linea, cantidad: 19 })).toBeUndefined()
  })
  it('sin nada ingresado el tope es la capacidad', () => {
    const [linea] = lineasGasRecarga([cil(1)], [1])
    expect(linea).toMatchObject({ cantidadBloqueada: false, topeRecarga: 10 })
    expect(errorCantidadRecarga({ ...linea, cantidad: 11 })).toBe('Máximo 10 (capacidad de los cilindros)')
    expect(errorCantidadRecarga({ ...linea, cantidad: 0 })).toBe('Indica cuánto ingresa')
  })
})

describe('gasSinComprobante', () => {
  it('lista los que llegaron ahora o antes y no cubre ningún comprobante', () => {
    const filas = gasSinComprobante(
      [
        cil(1),
        cil(2, { codigo_balon: 'B-2' }),
        cil(3, { llego: true, cantidad_gas_llegada: 9 }),
        cil(4, { llego: true, id_comprobante_compra: 7 }),
        cil(5),
        cil(6, { capacidad_balon: null }),
      ],
      [1],
      [1, 2, 6],
    )
    expect(filas.map((f) => [f.idBalon, f.yaIngreso, f.anotado, f.editable])).toEqual([
      [2, false, null, true],
      [3, true, 9, false],
      [6, false, null, false],
    ])
    expect(filas[0]).toMatchObject({ codigo: 'B-2', gas: 'Oxígeno', capacidad: 10, unidad: 'MT3' })
  })
})

describe('errorGasCilindro', () => {
  it('exige una cantidad mayor a cero y dentro de la capacidad', () => {
    expect(errorGasCilindro(0, 10)).toBe('Indica cuánto ingresa')
    expect(errorGasCilindro(10.5, 10)).toBe('Máximo 10')
    expect(errorGasCilindro(9.5, 10)).toBeUndefined()
  })
})

describe('cantidadAlCambiarSeleccion', () => {
  const de = (sugerida: number, tope = sugerida) => ({ sugerida, tope })
  it('una línea bloqueada siempre lleva lo ya ingresado', () => {
    expect(cantidadAlCambiarSeleccion(18, de(20), { ...de(9.5), bloqueada: true })).toBe(9.5)
    expect(cantidadAlCambiarSeleccion(11231, de(10), { ...de(10), bloqueada: true })).toBe(10)
  })
  it('sin ajustes del usuario sigue lo propuesto', () => {
    expect(cantidadAlCambiarSeleccion(20, de(20), de(30))).toBe(30)
    expect(cantidadAlCambiarSeleccion(10, de(10), de(19.5, 20))).toBe(19.5)
  })
  it('conserva la diferencia que escribió el usuario', () => {
    expect(cantidadAlCambiarSeleccion(18.5, de(20), de(30))).toBe(28.5)
    expect(cantidadAlCambiarSeleccion(18.1, de(20), de(10))).toBe(8.1)
  })
  it('si la selección no cambió no toca lo escrito, aunque supere el tope', () => {
    expect(cantidadAlCambiarSeleccion(25, de(20), de(20))).toBe(25)
  })
  it('si la diferencia ya no cabe, vuelve a lo propuesto', () => {
    expect(cantidadAlCambiarSeleccion(5, de(20), de(10))).toBe(10)
    expect(cantidadAlCambiarSeleccion(25, de(20), de(9.5, 10))).toBe(9.5)
  })
})
