export interface DevolucionFormLinea {
  idComprobanteDetalle: number
  idProducto?: number
  descripcion: string
  codigoBalon: string | null
  seleccionada: boolean
  /** Unidades; en líneas con balón, gas que regresa. */
  cantidad: number
  cantidadMax: number
  precioUnitario: number
  devolverBalon: boolean
  puedeDevolverBalon: boolean
  /** Saldo de la garantía del balón prestado (0 si no tiene). */
  garantiaSaldo?: number
  /** Garantía que se le devuelve al cliente con el balón. */
  montoGarantia?: number
}

export interface DevolucionFormValidable {
  lineas: DevolucionFormLinea[]
  monto: number
  idMedioPago: number | null
}

const redondear = (valor: number) => Math.round(valor * 100) / 100

/** Cantidad de producto/gas que regresa: solo cuenta si la línea está marcada. */
export function cantidadQueRegresa(linea: Pick<DevolucionFormLinea, 'seleccionada' | 'cantidad'>) {
  return linea.seleccionada ? Number(linea.cantidad) || 0 : 0
}

/** El balón se marca aparte: puede volver solo el envase, solo el gas, o ambos. */
export function cuentaComoItem(linea: DevolucionFormLinea) {
  return cantidadQueRegresa(linea) > 0 || linea.devolverBalon
}

/** Garantía que se devuelve: solo si el balón regresa, y nunca más que su saldo. */
export function montoGarantiaLinea(linea: DevolucionFormLinea) {
  if (!linea.devolverBalon) return 0
  return Math.min(Math.max(Number(linea.montoGarantia) || 0, 0), Number(linea.garantiaSaldo) || 0)
}

export function totalGarantia(lineas: DevolucionFormLinea[]) {
  return redondear(lineas.reduce((acc, l) => acc + montoGarantiaLinea(l), 0))
}

/** Al marcar el balón se propone devolver todo el saldo de su garantía; al desmarcarlo, nada. */
export function marcarBalonLinea<T extends DevolucionFormLinea>(linea: T, valor: boolean): T {
  return { ...linea, devolverBalon: valor, montoGarantia: valor ? Number(linea.garantiaSaldo) || 0 : 0 }
}

/** El monto nunca pasa de lo que aún se puede devolver de la venta. */
export function limitarMonto(texto: string, max: number): string {
  return Number(texto || 0) > Number(max) ? Number(max).toFixed(2) : texto
}

export function calcularMontoSugerido(
  lineas: Pick<DevolucionFormLinea, 'seleccionada' | 'cantidad' | 'precioUnitario'>[],
): number {
  return redondear(
    lineas
      .filter((l) => l.seleccionada)
      .reduce((acc, l) => acc + Number(l.cantidad || 0) * Number(l.precioUnitario || 0), 0),
  )
}

/** El monto es dinero que se entrega al cliente: no toca la deuda del comprobante. */
export function validarDevolucion(
  form: DevolucionFormValidable,
  limites: { montoMax: number },
): string | null {
  const monto = Number(form.monto) || 0
  const items = form.lineas.filter(cuentaComoItem)

  if (!items.length && monto <= 0) return 'Marca al menos un ítem o ingresa un monto'

  for (const linea of items.filter((l) => l.seleccionada)) {
    if (Number(linea.cantidad) < 0) return `La cantidad de ${linea.descripcion} no puede ser negativa`
    if (Number(linea.cantidad) > Number(linea.cantidadMax)) {
      return linea.codigoBalon
        ? `El gas devuelto de ${linea.codigoBalon} no puede superar ${linea.cantidadMax}`
        : `La cantidad de ${linea.descripcion} no puede superar ${linea.cantidadMax}`
    }
  }

  // El gas solo vuelve dentro de un balón: al menos uno de ese producto debe regresar.
  const mismoProducto = (a: DevolucionFormLinea, b: DevolucionFormLinea) =>
    (a.idProducto ?? a.descripcion) === (b.idProducto ?? b.descripcion)
  const gasSinBalon = items.find(
    (l) =>
      l.codigoBalon &&
      cantidadQueRegresa(l) > 0 &&
      !form.lineas.some((b) => b.devolverBalon && mismoProducto(b, l)),
  )
  if (gasSinBalon) return `Para devolver gas de ${gasSinBalon.descripcion} marca al menos un balón en el que regresa`

  if (monto > Number(limites.montoMax)) {
    return `El monto no puede superar S/ ${Number(limites.montoMax).toFixed(2)}`
  }

  const garantiaExcedida = form.lineas.find(
    (l) => l.devolverBalon && (Number(l.montoGarantia) || 0) > (Number(l.garantiaSaldo) || 0),
  )
  if (garantiaExcedida) {
    return `La garantía de ${garantiaExcedida.codigoBalon} no puede superar S/ ${(Number(garantiaExcedida.garantiaSaldo) || 0).toFixed(2)}`
  }

  if ((monto > 0 || totalGarantia(form.lineas) > 0) && form.idMedioPago == null) {
    return 'Elige el medio de pago con que se devuelve el dinero'
  }

  return null
}
