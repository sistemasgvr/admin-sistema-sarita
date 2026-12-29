import type { TributoVinculado } from '@/modules/tributos-sunat/interfaces/tributo.interface'
export type CompraFormMode = 'create' | 'edit'

export interface CompraListItem {
  id: number
  serie: string | null
  numero: string | null
  fecha: string
  /** Fecha del comprobante del proveedor; null = pendiente de comprobante. */
  fecha_emision?: string | null
  id_proveedor: number | null
  nombre_proveedor?: string | null
  proveedor?: string | null
  id_almacen: number | null
  almacen: string | null
  id_tipo_registro?: number | null
  tipo_registro?: string | null
  id_categoria_gasto?: number | null
  categoria_gasto?: string | null
  sub_total: number | null
  total_importe: number
  porcentaje_igv?: number | string | null
  estado: number
  tiene_comprobante?: boolean
  tiene_movimientos_inventario: boolean
  id_comprobante_referencia: number | null
}

export interface CompraCabecera {
  id: number
  id_tipo_comprobante: number | null
  tipo_comprobante: string | null
  serie: string | null
  numero: string | null
  fecha: string
  /** Fecha del comprobante del proveedor; null = pendiente de comprobante. */
  fecha_emision?: string | null
  id_proveedor: number | null
  proveedor: string | null
  proveedor_documento: string | null
  id_tipo_registro: number | null
  tipo_registro: string | null
  id_categoria_gasto: number | null
  categoria_gasto: string | null
  id_sucursal: number | null
  sucursal: string | null
  id_almacen: number | null
  almacen: string | null
  id_moneda: number | null
  moneda: string | null
  id_condicion_pago: number | null
  condicion_pago: string | null
  /** Compra al contado: cómo se pagó (NULL si es al crédito o anterior a este dato). */
  id_medio_pago?: number | null
  medio_pago?: string | null
  id_cuenta_bancaria?: number | null
  cuenta_bancaria?: string | null
  numero_operacion?: string | null
  sub_total: number | null
  igv: number | null
  /** % de IGV de la compra (0..100; 18 por defecto y en compras anteriores al dato). */
  porcentaje_igv?: number | string | null
  total_importe: number
  afecta_inventario: boolean
  declarar_sunat: boolean
  glosa: string | null
  id_estado: number | null
  estado_pago: string | null
  estado: number
  id_comprobante_referencia: number | null
  id_recarga_planta: number | null
  numero_recarga_planta: string | null
  tiene_movimientos_inventario: boolean
  gas_retorno_planta?: 'INGRESADO' | 'PARCIAL' | 'PENDIENTE' | null
  puede_modificarse_parcial: boolean
  fecha_creacion: string | null
  fecha_modificacion: string | null
}

export interface CompraDetalle {
  id: number
  item: number
  id_producto: number | null
  codigo_producto: string | null
  nombre_producto: string | null
  descripcion: string
  id_unidad_medida: number | null
  unidad_medida: string | null
  id_almacen: number | null
  almacen: string | null
  cantidad: number
  precio_unitario: number | null
  importe: number
  afecta_stock: boolean
  /** Del producto: un gas admite cantidades fraccionadas aunque su U.M. sea UNID. */
  es_gas?: boolean
  /** Recarga en planta: gas que ya entró al stock al llegar sus cilindros sin comprobante. */
  gas_ya_ingresado?: number | null
  /** Todo su gas ya había ingresado: la cantidad no se puede cambiar ni quitar la línea. */
  cantidad_bloqueada?: boolean
  id_clasificacion_gasto: number | null
  clasificacion_gasto: string | null
  id_estado_pago: number | null
  fecha_pago: string | null
  estado: number
}

export interface CompraCuotaPagar {
  id: number
  numero_cuota: number
  fecha_vencimiento: string | null
  monto_pendiente: number
  monto_abonado: number
  saldo: number
}

export interface CompraCuentaPorPagar {
  id: number
  descripcion: string | null
  numero_cuotas_total: number | null
  monto_pendiente: number
  monto_abonado: number
  saldo: number
  fecha_vencimiento: string | null
  cuotas: CompraCuotaPagar[]
}

export interface Compra {
  /** Documentos de retenciones vinculados (solo lectura; se crean en su módulo). */
  retenciones?: TributoVinculado[]
  cabecera: CompraCabecera
  detalle: CompraDetalle[]
  cuenta_por_pagar?: CompraCuentaPorPagar | null
}

export interface CompraListFilters {
  buscar?: string
  pagina?: number
  limite?: number
  fechaDesde?: string
  fechaHasta?: string
  idProveedor?: number
  idAlmacen?: number
  estado?: number
  idTipoRegistro?: number
  idCategoriaGasto?: number
  /** true = solo las que no tienen comprobante del proveedor. */
  sinComprobante?: boolean
}

export interface CreateCompraDetallePayload {
  idClasificacionGasto?: number
  idProducto: number
  descripcion?: string
  idUnidadMedida?: number
  cantidad: number
  precioUnitario?: number
  idAlmacen?: number
  /** false = línea de costo (p.ej. recarga planta); no genera INGRESO. */
  afectaStock?: boolean
}

export interface CreateCompraPayload {
  idUsuarioAuditoria: number
  idTipoComprobante?: number
  serie?: string
  numero?: string
  /** Fecha de gasto: el pago se registra en la caja de ese día. */
  fecha: string
  idProveedor?: number
  /** Fecha de emisión del comprobante; vacía = pendiente de comprobante. */
  fechaEmision?: string
  idAlmacen?: number
  idComprobanteReferencia?: number
  idRecargaPlanta?: number
  /**
   * Si true y hay idRecargaPlanta: registra el ingreso de los cilindros de
   * balonesLlegados (ENTRADA_PLANTA_EXTERNA).
   */
  guardarBalonesAlmacen?: boolean
  /** Cilindros de la orden que cubre este comprobante. */
  balonesCubiertos?: number[]
  /** Cilindros que llegaron, estén o no en el comprobante. */
  balonesLlegados?: number[]
  /** Gas con que llegó cada cilindro que no está en este comprobante. */
  gasLlegados?: { idBalon: number; cantidad: number }[]
  fechaLlegadaAlmacen?: string
  lote?: string
  fechaVencimientoLote?: string
  fechaPruebaHidrostatica?: string
  /** GRE con la que el proveedor devuelve los cilindros (referencial; se guarda en la orden). */
  serieGuiaIngreso?: string
  numeroGuiaIngreso?: string
  idTipoRegistro?: number
  idCategoriaGasto?: number
  idSucursal?: number
  idMoneda?: number
  idCondicionPago?: number
  declararSunat?: boolean
  glosa?: string
  fechaVencimiento?: string
  cuotas?: { fechaPago: string; monto?: number }[]
  /** Compra al contado: medio con el que se pagó; el pago sale de la caja de la sucursal. */
  idMedioPago?: number
  idCuentaBancaria?: number
  numeroOperacion?: string
  /** % de IGV de la compra (0..100, 2 decimales). Si se omite, 18. */
  porcentajeIgv?: number
  /** Opcional: la compra puede registrarse sin líneas y recibirlas después. */
  detalles?: CreateCompraDetallePayload[]
}

export interface ActualizarCompraCabeceraPayload {
  idUsuarioAuditoria: number
  glosa?: string
  idCondicionPago?: number
  idCategoriaGasto?: number
  declararSunat?: boolean
  fechaVencimiento?: string
  cuotas?: { fechaPago: string; monto?: number }[]
  /** Compra al contado: medio con el que se pagó; el pago sale de la caja de la sucursal. */
  idMedioPago?: number
  idCuentaBancaria?: number
  numeroOperacion?: string
  /** Nuevo % de IGV (0..100): recalcula base imponible e IGV. Si se omite se conserva. */
  porcentajeIgv?: number
  /** Nueva fecha de gasto: mueve el pago a la caja de esa fecha (debe estar abierta). */
  fecha?: string
  /** null vacía la fecha de emisión (vuelve a pendiente de comprobante). */
  fechaEmision?: string | null
  /** null vacía el tipo de comprobante. */
  idTipoComprobante?: number | null
  /** "" vacía la serie/número. */
  serie?: string
  numero?: string
}

export interface CreateCompraDetalleLineaPayload {
  idUsuarioAuditoria: number
  idProducto: number
  cantidad: number
  precioUnitario?: number
  idClasificacionGasto?: number
  descripcion?: string
  idUnidadMedida?: number
  idAlmacen?: number
}

export interface ActualizarCompraDetallePayload {
  idUsuarioAuditoria: number
  cantidad?: number
  precioUnitario?: number
}

export interface EliminarCompraResponse {
  eliminado: boolean
  id: number
}

export interface CompraLineaForm {
  key: string
  idProducto: number
  productoLabel: string
  cantidad: number
  precioUnitario: number
  idUnidadMedida?: number | null
  nombreUnidadMedida?: string | null
  esGas?: boolean
  esServicio?: boolean
  esAlquilable?: boolean
  nombreCategoria?: string | null
  marca?: string | null
  presentacion?: string | null
  /** Snapshot UI: si el producto genera ingreso al registrar la compra */
  afectaStock?: boolean
  /** Suma de capacidades de los cilindros de la orden que cargan este gas. */
  capacidadRecarga?: number
  /** Máximo que puede llevar la línea: lo ya ingresado más la capacidad de los demás cilindros. */
  topeRecarga?: number
  /** Cantidad propuesta: lo anotado al llegar o, si no hay, la capacidad. */
  sugeridaRecarga?: number
  /** Gas de estos cilindros que ya entró al stock cuando llegaron sin comprobante. */
  yaIngresadoRecarga?: number
  /** Cuántos de los cilindros tienen ese gas ya ingresado. */
  cilindrosYaIngresados?: number
  /** Todos ya habían ingresado: la cantidad no se puede cambiar. */
  cantidadBloqueada?: boolean
  /** Cilindros de la orden de recarga que alimentan esta línea de gas. */
  cilindrosRecarga?: number
  /** Tipos de balón que cargan este gas (badge estilo DocSalida). */
  tiposRecarga?: { nombre: string; cantidad: number }[]
}

/** Cilindro comprado que entra al libro con la compra (Fase 7, apunte 4.b.iv). */
export interface CompraBalonPayload {
  codigoBalon: string
  numeroSerie?: string
  idTipoBalon: number
  idProductoGas?: number
  idMarcaCilindro?: number
  fechaFabricacion?: string
  fechaUltimaPruebaHidrostatica?: string
  /** Gas que trae el cilindro; si es > 0 entra al stock del producto. */
  cantidadGas?: number
}

export interface RegistrarBalonesCompraPayload {
  balones: CompraBalonPayload[]
  idUsuarioAuditoria: number
}

export interface RegistrarBalonesCompraResult {
  creados: number
  idBalones: number[]
  gasIngresado?: number
}

/** Archivo adjunto a una compra (factura del proveedor, guía, foto). */
export interface CompraAdjunto {
  id: number
  id_compra: number
  id_archivo: number
  descripcion: string | null
  nombre_original: string
  ruta: string
  mime_type: string | null
  tamanio_bytes: number | null
  fecha_creacion: string
  usuario_creacion: string | null
}
