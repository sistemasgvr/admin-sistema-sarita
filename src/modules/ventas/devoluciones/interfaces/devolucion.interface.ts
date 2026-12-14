export type SituacionBalon =
  | 'PRESTAMO'
  | 'ALQUILER'
  | 'VENDIDO'
  | 'NO_ENTREGADO'
  | 'RETORNADO'
  | 'DEVUELTO'
  | 'NO_DISPONIBLE'

export interface DevolucionListFilters {
  buscar?: string
  pagina?: number
  limite?: number
  idCliente?: number
  fechaDesde?: string
  fechaHasta?: string
  incluirAnuladas?: boolean
}

export interface DevolucionListItem {
  id: number
  codigo: string
  fecha: string
  idComprobante: number
  comprobante: string
  idCliente: number
  nombreCliente: string
  monto: number
  montoAplicadoDeuda: number
  montoReembolso: number
  /** Garantía de los balones devuelta al cliente (aparte del valor de la venta). */
  montoGarantia: number
  nombreMedioPago: string | null
  nombreMotivo: string | null
  estado: number
}

export interface DevolucionDetalleLinea {
  id: number
  idComprobanteDetalle: number
  idProducto: number
  descripcion: string
  idBalon: number | null
  codigoBalon: string | null
  devolverBalon: boolean
  situacionBalon: SituacionBalon | null
  cantidad: number
  precioUnitario: number
  importe: number
  montoGarantia: number
}

export interface DevolucionMovimiento {
  id: number
  fecha: string
  tipo: string
  naturaleza: 'PRODUCTO' | 'BALON'
  producto: string | null
  codigoBalon: string | null
  cantidad: number
  estado: number
}

export interface Devolucion extends DevolucionListItem {
  codigoTipoComprobante: string
  idSucursal: number | null
  idAlmacen: number | null
  nombreAlmacen: string | null
  idMedioPago: number | null
  idCuentaBancaria: number | null
  numeroOperacion: string | null
  idMotivo: number | null
  observacion: string | null
  idCajaGasto: number | null
  motivoAnulacion: string | null
  fechaAnulacion: string | null
  fechaCreacion: string
  detalles: DevolucionDetalleLinea[]
  movimientos: DevolucionMovimiento[]
}

export interface ComprobanteDevolucionLinea {
  idComprobanteDetalle: number
  item: number
  idProducto: number
  descripcion: string
  nombreUnidadMedida: string | null
  idBalon: number | null
  codigoBalon: string | null
  situacionBalon: SituacionBalon | null
  puedeDevolverBalon: boolean
  cantidadVendida: number
  cantidadNcPrevia: number
  cantidadDevueltaPrevia: number
  cantidadMax: number
  precioUnitario: number
  /** Garantía con saldo del balón prestado; se puede devolver junto con el balón. */
  garantia: { id: number; saldo: number } | null
}

/** Crédito de la venta: lo abonado excluye los ajustes automáticos (NC, devoluciones). */
export interface CreditoComprobante {
  esCredito: boolean
  montoCredito: number
  montoAbonado: number
  saldoPendiente: number
}

export interface ComprobanteParaDevolucion {
  comprobante: {
    id: number
    serie: string
    numero: string
    fecha: string
    codigoTipo: string
    nombreTipo: string
    idCliente: number
    nombreCliente: string
    idAlmacen: number | null
    idSucursal: number | null
    totalImporte: number
    saldoPendiente: number
    montoDevuelto: number
    montoNc: number
    montoDevolvibleMax: number
  }
  credito: CreditoComprobante | null
  lineas: ComprobanteDevolucionLinea[]
  motivos: { id: number; nombre: string; descripcion: string | null }[]
}

export interface CreateDevolucionPayload {
  idComprobante: number
  fecha?: string
  idAlmacen?: number
  idMotivo?: number
  observacion?: string
  monto: number
  idMedioPago?: number
  idCuentaBancaria?: number
  numeroOperacion?: string
  lineas: { idComprobanteDetalle: number; cantidad: number; devolverBalon: boolean; montoGarantia: number }[]
}
