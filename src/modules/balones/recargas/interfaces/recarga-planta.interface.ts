import type { AvanceRecargaFiltro } from '@/modules/documentos-salida/interfaces/documento-salida.interface'

export interface RecargaPlantaDetalle {
  id?: number
  id_recarga_planta?: number
  id_balon: number
  codigo_balon?: string | null
  /** Preferir gas del cilindro (id_producto_gas_balon); fallback id_producto de la línea OS. */
  id_producto?: number | null
  nombre_producto?: string | null
  codigo_producto?: string | null
  /**
   * Capacidad real del cilindro (capacidad_balon del OS). No confundir con
   * `cantidad`, que es la cantidad de gas declarada en la línea del documento.
   */
  capacidad?: number | null
  capacidad_balon?: number | null
  /** Cantidad de gas declarada en la línea del documento de salida (si aplica). */
  cantidad?: number | null
  id_unidad_medida?: number | null
  nombre_unidad_medida?: string | null
  unidad_capacidad_balon?: string | null
  /** Id de la U.M. de la capacidad del tipo de balón (U.M. de las líneas de gas en Compras). */
  id_unidad_capacidad_balon?: number | null
  lote?: string | null
  fecha_vencimiento_lote?: string | null
  fecha_prueba_hidrostatica?: string | null
  id_movimiento_recarga?: number | null
  observacion?: string | null
  nombre_estado_balon?: string | null
  nombre_tipo_balon?: string | null
  numero_serie_balon?: string | null
  /** Gas del cilindro: define si la orden admite ficha de lote y protocolo. */
  id_producto_gas_balon?: number | null
  nombre_producto_gas_balon?: string | null
  /** Ya entró al almacén (lo prueba su movimiento de inventario). */
  llego?: boolean | null
  fecha_llegada?: string | null
  nombre_almacen_llegada?: string | null
  serie_guia_ingreso?: string | null
  numero_guia_ingreso?: string | null
  /** Gas con que llegó sin comprobante (U.M. de su capacidad): ya está en el stock. */
  cantidad_gas_llegada?: number | null
  /** Compra vigente que cubre el cilindro. */
  id_comprobante_compra?: number | null
  comprobante_compra?: string | null
}

export interface RecargaPlanta {
  id: number
  numero?: string | null
  fecha_salida: string
  id_proveedor?: number | null
  nombre_proveedor?: string | null
  id_almacen?: number | null
  nombre_almacen?: string | null
  id_guia_salida?: number | null
  serie_guia_salida?: string | null
  numero_guia_salida?: string | null
  id_guia_retorno?: number | null
  serie_guia_ingreso?: string | null
  numero_guia_ingreso?: string | null
  id_comprobante_compra?: number | null
  serie_factura?: string | null
  numero_factura?: string | null
  fecha_llegada_almacen?: string | null
  /**
   * Los cilindros ya entraron al almacén. `fecha_llegada_almacen` acompaña al
   * retorno pero no lo prueba: sin este flag la orden puede tener fecha y los
   * envases seguir en planta.
   */
  retorno_fisico?: boolean | null
  id_almacen_retorno?: number | null
  nombre_almacen_retorno?: string | null
  lote?: string | null
  fecha_vencimiento_lote?: string | null
  fecha_prueba_hidrostatica?: string | null
  id_estado?: number | null
  nombre_estado?: string | null
  descripcion_estado?: string | null
  total_cilindros?: number | null
  total_llegados?: number | null
  total_con_comprobante?: number | null
  total_productos?: number | null
  observacion?: string | null
  detalles?: RecargaPlantaDetalle[]
  /** Reparto sin terminar: impide registrar la compra. */
  id_reparto_activo?: number | null
  estado_reparto_activo?: string | null
  puede_eliminar?: boolean | null
  motivo_bloqueo_eliminar?: string | null
  estado: number
  fecha_creacion: string
  fecha_modificacion?: string
}

export interface RecargaPlantaListFilters {
  buscar?: string
  pagina?: number
  limite?: number
  idProveedor?: number
  idAlmacen?: number
  idEstado?: number
  /** Estados de ciclo del documento separados por coma, p. ej. 'GENERADA,EMITIDA_SUNAT'. */
  codigoEstadoCiclo?: string
  avanceRecarga?: AvanceRecargaFiltro
  fechaDesde?: string
  fechaHasta?: string
}

/** Fila aplanada del protocolo operativo (ida / GRE / factura / retorno / lote / cilindro). */
export interface RecargaPlantaProtocoloFila {
  id_recarga_planta: number
  numero_orden?: string | null
  fecha_salida?: string | null
  id_proveedor?: number | null
  nombre_proveedor?: string | null
  id_almacen?: number | null
  nombre_almacen?: string | null
  serie_guia_salida?: string | null
  numero_guia_salida?: string | null
  serie_guia_ingreso?: string | null
  numero_guia_ingreso?: string | null
  serie_factura?: string | null
  numero_factura?: string | null
  fecha_llegada_almacen?: string | null
  lote?: string | null
  fecha_vencimiento_lote?: string | null
  fecha_prueba_hidrostatica?: string | null
  nombre_estado?: string | null
  id_detalle?: number | null
  id_balon?: number | null
  codigo_balon?: string | null
  id_producto?: number | null
  nombre_producto?: string | null
  codigo_producto?: string | null
  capacidad?: number | null
  nombre_unidad_medida?: string | null
  observacion_detalle?: string | null
  observacion_orden?: string | null
}

export interface RecargaPlantaDetallePayload {
  idBalon: number
  idProducto?: number
  capacidad?: number
  idUnidadMedida?: number
  observacion?: string
}

export interface CreateRecargaPlantaPayload {
  idUsuarioAuditoria: number
  fechaSalida: string
  idProveedor?: number
  idAlmacen?: number
  idGuiaSalida?: number
  serieGuiaSalida?: string
  numeroGuiaSalida?: string
  observacion?: string
  confirmarSalida?: boolean
  detalles: RecargaPlantaDetallePayload[]
}

export interface UpdateRecargaPlantaPayload {
  idUsuarioAuditoria: number
  fechaSalida?: string
  idProveedor?: number
  idAlmacen?: number
  idGuiaRetorno?: number
  serieGuiaIngreso?: string
  numeroGuiaIngreso?: string
  idComprobanteCompra?: number
  serieFactura?: string
  numeroFactura?: string
  fechaLlegadaAlmacen?: string
  lote?: string
  fechaVencimientoLote?: string
  fechaPruebaHidrostatica?: string
  observacion?: string
}

export type RecargaPlantaFormMode = 'create' | 'edit'
