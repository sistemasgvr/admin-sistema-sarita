import type { RecargaPlantaDetalle } from '@/modules/balones/recargas/interfaces/recarga-planta.interface'

export const RECARGA_LINEA_PREFIX = 'recarga-planta-'

export interface LineaGasRecarga {
  key: string
  idProducto: number
  productoLabel: string
  cantidad: number
  precioUnitario: number
  idUnidadMedida: number | null
  nombreUnidadMedida: string | null
  esGas: true
  afectaStock: false
  capacidadRecarga: number
  topeRecarga: number
  sugeridaRecarga: number
  yaIngresadoRecarga: number
  cilindrosYaIngresados: number
  cantidadBloqueada: boolean
  cilindrosRecarga: number
  tiposRecarga: { nombre: string; cantidad: number }[]
}

/** Al elegir la guía: lo que ya llegó y aún espera su comprobante. */
export function seleccionInicial(detalles: RecargaPlantaDetalle[]): number[] {
  return detalles.filter((d) => d.llego && d.id_comprobante_compra == null).map((d) => d.id_balon)
}

/**
 * Una fila por gas (como "Productos según los balones" del documento de salida)
 * con los cilindros marcados: su capacidad total es la referencia y el tope. La
 * cantidad arranca con lo anotado al llegar cada cilindro sin comprobante (ese gas
 * ya está en el stock y no se repite) y, en los demás, con su capacidad. Si todos
 * ya ingresaron, la cantidad queda bloqueada: la compra solo asocia el comprobante.
 */
export function lineasGasRecarga(
  detalles: RecargaPlantaDetalle[],
  idsMarcados: number[],
): LineaGasRecarga[] {
  const marcados = new Set(idsMarcados)
  const grupos = new Map<number, LineaGasRecarga>()

  for (const balon of detalles) {
    if (!marcados.has(balon.id_balon)) continue
    const idGas = balon.id_producto_gas_balon ?? balon.id_producto
    const capacidad = Number(balon.capacidad_balon ?? balon.capacidad) || 0
    if (idGas == null || capacidad <= 0) continue

    const nombreGas =
      balon.nombre_producto_gas_balon?.trim() || balon.nombre_producto?.trim() || `Gas ${idGas}`

    let linea = grupos.get(idGas)
    if (!linea) {
      linea = {
        key: `${RECARGA_LINEA_PREFIX}${idGas}`,
        idProducto: idGas,
        productoLabel: balon.codigo_producto
          ? `${balon.codigo_producto} - ${nombreGas}`
          : nombreGas,
        cantidad: 0,
        precioUnitario: 0,
        // La cantidad es una suma de capacidades: su U.M. es la de la capacidad
        // del tipo de balón. La línea del cilindro en la orden no trae unidad, y
        // sin id la API no puede convertir a la unidad del producto.
        idUnidadMedida: balon.id_unidad_capacidad_balon ?? balon.id_unidad_medida ?? null,
        nombreUnidadMedida: balon.unidad_capacidad_balon ?? balon.nombre_unidad_medida ?? null,
        esGas: true,
        afectaStock: false,
        capacidadRecarga: 0,
        topeRecarga: 0,
        sugeridaRecarga: 0,
        yaIngresadoRecarga: 0,
        cilindrosYaIngresados: 0,
        cantidadBloqueada: false,
        cilindrosRecarga: 0,
        tiposRecarga: [],
      }
      grupos.set(idGas, linea)
    }

    linea.capacidadRecarga = redondear(linea.capacidadRecarga + capacidad)
    const anotado = balon.llego ? (balon.cantidad_gas_llegada ?? null) : null
    linea.sugeridaRecarga = redondear(linea.sugeridaRecarga + (anotado ?? capacidad))
    linea.cantidad = linea.sugeridaRecarga
    linea.topeRecarga = linea.sugeridaRecarga
    if (anotado != null) {
      linea.yaIngresadoRecarga = redondear(linea.yaIngresadoRecarga + anotado)
      linea.cilindrosYaIngresados += 1
    }
    linea.cilindrosRecarga += 1
    linea.cantidadBloqueada = linea.cilindrosYaIngresados === linea.cilindrosRecarga
    const nombreTipo = balon.nombre_tipo_balon?.trim() || 'Sin tipo'
    const tipo = linea.tiposRecarga.find((t) => t.nombre === nombreTipo)
    if (tipo) tipo.cantidad += 1
    else linea.tiposRecarga.push({ nombre: nombreTipo, cantidad: 1 })
  }

  return [...grupos.values()]
}

/**
 * Al marcar o desmarcar un cilindro la cantidad propuesta cambia: la escrita la
 * sigue, conservando lo que el usuario ya había corregido a mano. Lo que ya ingresó
 * al stock no admite correcciones.
 */
export function cantidadAlCambiarSeleccion(
  cantidad: number,
  anterior: { sugerida: number; tope: number },
  nueva: { sugerida: number; tope: number; bloqueada?: boolean },
): number {
  if (nueva.bloqueada) return nueva.sugerida
  if (nueva.sugerida === anterior.sugerida && nueva.tope === anterior.tope) return cantidad
  const ajustada = redondear(nueva.sugerida + (cantidad - anterior.sugerida))
  return ajustada > 0 && ajustada <= nueva.tope ? ajustada : nueva.sugerida
}

export function textoCantidad(cantidad: number, unidad?: string | null) {
  if (!(cantidad > 0)) return '—'
  const texto = cantidad.toLocaleString('es-PE', { maximumFractionDigits: 2 })
  return unidad?.trim() ? `${texto} ${unidad.trim()}` : texto
}

/**
 * Lo que ingresa por gas lo pone el usuario entre lo que ya entró al stock y lo que
 * cabe en los cilindros que faltan. El servidor aplica la misma regla.
 */
export function errorCantidadRecarga(linea: {
  cantidad: number
  nombreUnidadMedida?: string | null
  topeRecarga?: number
  yaIngresadoRecarga?: number
  cantidadBloqueada?: boolean
}): string | undefined {
  if (linea.cantidadBloqueada) return undefined
  const cantidad = Number(linea.cantidad)
  if (!(cantidad > 0)) return 'Indica cuánto ingresa'
  const yaIngresado = Number(linea.yaIngresadoRecarga ?? 0)
  const tope = Number(linea.topeRecarga ?? 0)
  if (tope > 0 && cantidad > tope) {
    return yaIngresado > 0
      ? `Máximo ${textoCantidad(tope)} (lo ya ingresado más la capacidad de los demás)`
      : `Máximo ${textoCantidad(tope)} (capacidad de los cilindros)`
  }
  if (yaIngresado > 0 && cantidad <= yaIngresado) {
    return `Debe superar ${textoCantidad(yaIngresado, linea.nombreUnidadMedida)}, que ya ingresó`
  }
  return undefined
}

export interface FilaGasSinComprobante {
  idBalon: number
  codigo: string
  gas: string
  tipo: string | null
  capacidad: number
  unidad: string | null
  /** Ya había entrado al almacén antes: su gas no se pide ni se vuelve a mover. */
  yaIngreso: boolean
  /** Lo anotado cuando llegó (solo si ya ingresó). */
  anotado: number | null
  /** Tiene gas y capacidad: se puede indicar cuánto trae. */
  editable: boolean
}

/** Cilindros que llegaron (ahora o antes) y que ningún comprobante cubre todavía. */
export function gasSinComprobante(
  detalles: RecargaPlantaDetalle[],
  idsCubiertos: number[],
  idsLlegados: number[],
): FilaGasSinComprobante[] {
  return detalles
    .filter(
      (d) =>
        d.id_comprobante_compra == null &&
        !idsCubiertos.includes(d.id_balon) &&
        (d.llego || idsLlegados.includes(d.id_balon)),
    )
    .map((d) => {
      const capacidad = Number(d.capacidad_balon ?? d.capacidad) || 0
      const idGas = d.id_producto_gas_balon ?? d.id_producto
      return {
        idBalon: d.id_balon,
        codigo: d.codigo_balon ?? `#${d.id_balon}`,
        gas: d.nombre_producto_gas_balon?.trim() || d.nombre_producto?.trim() || 'Sin gas asociado',
        tipo: d.nombre_tipo_balon?.trim() || null,
        capacidad,
        unidad: d.unidad_capacidad_balon ?? d.nombre_unidad_medida ?? null,
        yaIngreso: Boolean(d.llego),
        anotado: d.llego ? (d.cantidad_gas_llegada ?? null) : null,
        editable: !d.llego && idGas != null && capacidad > 0,
      }
    })
}

/** Lo que trae un cilindro no puede pasar de su capacidad. */
export function errorGasCilindro(cantidad: number, capacidad: number): string | undefined {
  if (!(cantidad > 0)) return 'Indica cuánto ingresa'
  if (cantidad > capacidad) {
    return `Máximo ${capacidad.toLocaleString('es-PE', { maximumFractionDigits: 2 })}`
  }
  return undefined
}

function redondear(valor: number) {
  return Math.round(valor * 10000) / 10000
}
