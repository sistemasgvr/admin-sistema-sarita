import type {
  ComprobanteDevolucionLinea,
  SituacionBalon,
} from '@/modules/ventas/devoluciones/interfaces/devolucion.interface'
import type { DevolucionFormLinea } from '@/modules/ventas/devoluciones/utils/devolucionCalculo'

/** Línea del formulario: lo que el usuario marca más los datos del comprobante. */
export interface DevolucionLineaUi extends DevolucionFormLinea {
  idProducto: number
  unidad: string
  situacionBalon: SituacionBalon | null
  cantidadVendida: number
  cantidadPrevia: number
  cantidadTexto: string
}

export function crearLineaUi(l: ComprobanteDevolucionLinea): DevolucionLineaUi {
  return {
    idComprobanteDetalle: l.idComprobanteDetalle,
    idProducto: l.idProducto,
    descripcion: l.descripcion,
    codigoBalon: l.codigoBalon,
    unidad: l.nombreUnidadMedida ?? '',
    situacionBalon: l.situacionBalon,
    seleccionada: false,
    cantidad: 0,
    cantidadTexto: '',
    cantidadMax: Number(l.cantidadMax),
    cantidadVendida: Number(l.cantidadVendida),
    cantidadPrevia: Number(l.cantidadNcPrevia) + Number(l.cantidadDevueltaPrevia),
    precioUnitario: Number(l.precioUnitario),
    devolverBalon: false,
    puedeDevolverBalon: l.puedeDevolverBalon,
    garantiaSaldo: Number(l.garantia?.saldo ?? 0),
    montoGarantia: 0,
  }
}

/**
 * Recarga del mismo comprobante (p. ej. al volver a la pestaña): actualiza máximos
 * sin perder lo que el usuario ya marcó, recortando lo que ya no cabe.
 */
export function refrescarLineas(
  actuales: DevolucionLineaUi[],
  nuevas: ComprobanteDevolucionLinea[],
): DevolucionLineaUi[] {
  const porId = new Map(actuales.map((l) => [l.idComprobanteDetalle, l]))
  return nuevas.map((origen) => {
    const fresca = crearLineaUi(origen)
    const previa = porId.get(origen.idComprobanteDetalle)
    if (!previa) return fresca
    const cantidad = Math.min(Number(previa.cantidadTexto || 0), fresca.cantidadMax)
    return {
      ...fresca,
      seleccionada: previa.seleccionada,
      cantidadTexto: previa.cantidadTexto === '' ? '' : String(Math.max(cantidad, 0)),
      devolverBalon: previa.devolverBalon && fresca.puedeDevolverBalon,
      montoGarantia:
        previa.devolverBalon && fresca.puedeDevolverBalon
          ? Math.min(Number(previa.montoGarantia) || 0, fresca.garantiaSaldo ?? 0)
          : 0,
    }
  })
}
