
// Espejo de api-sistema-sarita/src/modules/documentos-salida/interfaces/documento-salida.interface.ts

export type CodigoTipoOrdenSalida =
  | 'ORDEN_SALIDA_VENTA'
  | 'ORDEN_SALIDA_INTERNA'
  | 'RECARGA_PLANTA_EXTERNA'
  | 'TRASLADO'

export type NombreEstadoCicloSalida = 'BORRADOR' | 'GENERADA' | 'EMITIDA_SUNAT' | 'ANULADA'

export interface DocumentoSalidaDetalle {
  id: number
  item: number
  id_producto: number | null
  codigo_producto: string | null
  descripcion: string | null
  id_balon: number | null
  codigo_balon: string | null
  /** Solo en el detalle propio: sirven para la card del cilindro. */
  id_tipo_balon?: number | null
  nombre_tipo_balon?: string | null
  nombre_almacen_balon?: string | null
  /**
   * Capacidad del tipo de cilindro y su unidad. En planta externa el editor las
   * suma por gas para topar cuánta cantidad se puede declarar que sale.
   */
  capacidad_balon?: number | null
  unidad_capacidad_balon?: string | null
  /** Id de esa unidad: Compras la usa como U.M. de sus líneas de gas. */
  id_unidad_capacidad_balon?: number | null
  /** Gas del cilindro: una ficha de lote y protocolo cubre un solo gas. */
  id_producto_gas_balon?: number | null
  nombre_producto_gas_balon?: string | null
  codigo_producto_gas_balon?: string | null
  numero_serie_balon?: string | null
  id_lote_protocolo_vigente?: number | null
  cantidad: number
  id_unidad_medida: number | null
  nombre_unidad_medida: string | null
  codigo_unidad_medida: string | null
  nombre_producto: string | null
  glosa: string | null
  id_movimiento: number | null
  /**
   * De dónde sale la fila: `VENTA` = ítem del comprobante, `PRESTAMO` =
   * cilindro entregado en préstamo por esa misma venta (llega por JOIN a
   * bal_prestamo_detalle), `PROPIO` = línea registrada en el documento.
   */
  origen_detalle: 'VENTA' | 'PRESTAMO' | 'PROPIO'
  /** Recarga en planta externa: situación del cilindro. */
  llego?: boolean | null
  fecha_llegada?: string | null
  id_almacen_llegada?: number | null
  nombre_almacen_llegada?: string | null
  serie_guia_ingreso?: string | null
  numero_guia_ingreso?: string | null
  /** Gas con que llegó sin comprobante (U.M. de su capacidad): ya está en el stock. */
  cantidad_gas_llegada?: number | null
  id_comprobante_compra?: number | null
  comprobante_compra?: string | null
}

/** Compra vigente vinculada a una recarga en planta externa. */
export interface DocumentoSalidaCompra {
  id: number
  serie: string | null
  numero: string | null
  fecha: string
  total_importe: number
  total_cilindros: number
}

/** Situación de una recarga en planta externa, para filtrar el listado. */
export type AvanceRecargaFiltro = 'FALTAN_CILINDROS' | 'FALTA_COMPROBANTE' | 'COMPLETA'

export interface DocumentoSalidaReferencia {
  id: number
  id_tipo_comprobante: number | null
  nombre_tipo_comprobante: string | null
  codigo_tipo_comprobante: string | null
  id_comprobante: number | null
  serie: string | null
  numero: string | null
  fecha: string | null
}

export interface DocumentoSalida {
  id_actividad_reparto?: number | null
  /** Reparto sin terminar: una guía de recarga no admite compras ni ingresos mientras lo tenga. */
  id_reparto_activo?: number | null
  estado_reparto_activo?: string | null
  id_empresa?: number | null;
  id: number
  numero: string
  id_tipo_orden: number
  nombre_tipo_orden: CodigoTipoOrdenSalida
  id_estado_ciclo: number
  nombre_estado_ciclo: NombreEstadoCicloSalida
  emitido_sunat: boolean
  id_venta: number | null
  serie_venta: string | null
  numero_venta: string | null
  id_doc_salida_origen: number | null
  id_sucursal: number
  nombre_sucursal: string | null
  id_almacen: number
  nombre_almacen: string | null
  /** Destino del traslado: mueve el stock y da el punto de llegada de la GRE. */
  id_almacen_destino?: number | null
  nombre_almacen_destino?: string | null
  direccion_almacen_destino?: string | null
  id_distrito_almacen_destino?: number | null
  id_provincia_almacen_destino?: number | null
  id_departamento_almacen_destino?: number | null
  id_pais_almacen_destino?: number | null
  /** Ubicación del almacén: origen por defecto de la guía de remisión. */
  direccion_almacen?: string | null
  id_distrito_almacen?: number | null
  id_provincia_almacen?: number | null
  id_departamento_almacen?: number | null
  id_pais_almacen?: number | null
  ubigeo_almacen?: string | null
  id_cliente: number | null
  nombre_cliente: string | null
  id_destinatario: number | null
  destinatario_nombre: string | null
  destinatario_documento: string | null
  nombre_destinatario: string | null
  documento_destinatario: string | null
  /** Documento del cliente: destinatario por defecto cuando no hay uno aparte. */
  documento_cliente?: string | null
  id_proveedor: number | null
  nombre_proveedor: string | null
  documento_proveedor?: string | null
  fecha: string
  fecha_emision_gre?: string | null;
  gre_estado_envio?: string | null;
  /** Entorno del PSE (beta/produccion) con el que se envió el último intento. */
  gre_entorno?: string | null;
  fecha_traslado: string | null
  fecha_retorno: string | null
  id_tipo_guia_remision: number | null
  nombre_tipo_guia_remision: string | null
  codigo_tipo_guia: string | null
  serie: string | null
  numero_sunat: string | null
  id_estado_sunat: number | null
  nombre_estado_sunat: string | null
  ticket_sunat: string | null
  hash_documento: string | null
  id_motivo_traslado: number | null
  nombre_motivo_traslado: string | null
  id_modalidad_traslado: number | null
  nombre_modalidad_traslado: string | null
  /** Código SUNAT de la modalidad (01 público / 02 privado). */
  codigo_modalidad_traslado?: string | null
  id_unidad_medida: number | null
  nombre_unidad_medida: string | null
  peso_bruto: number | null
  numero_bultos: number | null
  direccion_origen: string | null
  id_distrito_origen: number | null
  ubigeo_origen: string | null
  id_provincia_origen: number | null
  id_departamento_origen: number | null
  id_pais_origen: number | null
  direccion_llegada: string | null
  id_distrito_llegada: number | null
  ubigeo_llegada: string | null
  id_provincia_llegada: number | null
  id_departamento_llegada: number | null
  id_pais_llegada: number | null
  direccion_entrega: string | null
  referencia_entrega: string | null
  latitud: number | null
  longitud: number | null
  id_distrito_entrega: number | null
  nombre_distrito_entrega: string | null
  ubigeo_entrega: string | null
  id_provincia_entrega: number | null
  id_departamento_entrega: number | null
  id_pais_entrega: number | null
  id_direccion_cliente: number | null
  id_transportista: number | null
  nombre_transportista: string | null
  id_chofer: number | null
  nombre_chofer: string | null
  id_vehiculo: number | null
  placa_vehiculo: string | null
  id_responsable: number | null
  id_comprobante_compra: number | null
  serie_guia_salida: string | null
  numero_guia_salida: string | null
  serie_guia_ingreso: string | null
  numero_guia_ingreso: string | null
  serie_factura: string | null
  numero_factura: string | null
  fecha_llegada_almacen: string | null
  lote: string | null
  fecha_vencimiento_lote: string | null
  fecha_prueba_hidrostatica: string | null
  id_lote_protocolo?: number | null
  /** Almacén al que llegaron los cilindros de planta externa. Distinto del origen. */
  id_almacen_retorno?: number | null
  nombre_almacen_retorno?: string | null
  /**
   * Los envases ya entraron al almacén (ENTRADA_PLANTA_EXTERNA vigente). Es el
   * único signo de que la recarga volvió: `fecha_llegada_almacen` se guarda con
   * el retorno pero no lo prueba.
   */
  retorno_fisico?: boolean
  observaciones: string | null
  /** Texto público de la guía: viaja a SUNAT y se imprime. */
  glosa?: string | null
  estado: number
  fecha_creacion: string
  fecha_modificacion: string | null
  nombre_usuario_creacion: string | null
  detalle_desde_venta: boolean
  venta_anulada: boolean
  detalle: DocumentoSalidaDetalle[]
  /** Avance de la recarga en planta externa (null en otros documentos). */
  total_cilindros?: number | null
  total_llegados?: number | null
  total_con_comprobante?: number | null
  compras?: DocumentoSalidaCompra[]
  referencias: DocumentoSalidaReferencia[]
}

export interface DocumentoSalidaListItem {
  id: number
  numero: string
  id_tipo_orden: number
  nombre_tipo_orden: CodigoTipoOrdenSalida
  id_estado_ciclo: number
  nombre_estado_ciclo: NombreEstadoCicloSalida
  emitido_sunat: boolean
  serie: string | null
  numero_sunat: string | null
  id_estado_sunat: number | null
  nombre_estado_sunat: string | null
  id_venta: number | null
  serie_venta: string | null
  numero_venta: string | null
  fecha: string
  fecha_emision_gre?: string | null;
  gre_estado_envio?: string | null;
  fecha_traslado: string | null
  fecha_llegada_almacen: string | null
  id_sucursal: number
  nombre_sucursal: string | null
  id_almacen: number
  nombre_almacen: string | null
  id_almacen_destino?: number | null
  nombre_almacen_destino?: string | null
  /** Almacén al que llegaron los cilindros de planta externa. Distinto del origen. */
  id_almacen_retorno?: number | null
  nombre_almacen_retorno?: string | null
  /** Los envases ya entraron al almacén: la recarga volvió de verdad. */
  retorno_fisico?: boolean
  /** Ubicación del almacén: origen por defecto de la guía de remisión. */
  direccion_almacen?: string | null
  id_distrito_almacen?: number | null
  id_provincia_almacen?: number | null
  id_departamento_almacen?: number | null
  id_pais_almacen?: number | null
  ubigeo_almacen?: string | null
  id_cliente: number | null
  nombre_cliente: string | null
  id_proveedor: number | null
  nombre_proveedor: string | null
  documento_proveedor?: string | null
  id_comprobante_compra: number | null
  lote: string | null
  observaciones: string | null
  detalle_desde_venta: boolean
  total_items: number
  /** Líneas propias con cilindro / con producto (total_items las mezcla). */
  total_cilindros?: number
  total_productos?: number
  /** Solo recarga en planta externa. */
  total_llegados?: number | null
  total_con_comprobante?: number | null
  fecha_creacion: string
}

export interface DocumentoSalidaListResumen {
  total: number
  borrador: number
  generada: number
  emitida_sunat: number
  anulada: number
}

export interface DocumentoSalidaListFilters {
  buscar?: string
  pagina?: number
  limite?: number
  idTipoOrden?: number
  codigoTipoOrden?: CodigoTipoOrdenSalida
  idEstadoCiclo?: number
  idSucursal?: number
  idAlmacen?: number
  idCliente?: number
  /** Proveedor de la orden (recarga en planta externa). */
  idProveedor?: number
  /** Uno o varios estados de ciclo separados por coma, p. ej. 'GENERADA,EMITIDA_SUNAT'. */
  codigoEstadoCiclo?: string
  emitidoSunat?: boolean
  fechaDesde?: string
  fechaHasta?: string
  /** Solo órdenes sin actividad vigente (excluye BORRADOR/ANULADA). */
  sinActividadVigente?: boolean
  /** Solo recargas en planta externa ya generadas. */
  avanceRecarga?: AvanceRecargaFiltro
}

export interface CreateDocumentoSalidaPayload {
  codigoTipoOrden: CodigoTipoOrdenSalida
  idSucursal: number
  idAlmacen: number
  /** Obligatorio en TRASLADO: a qué almacén va la carga. Distinto del origen. */
  idAlmacenDestino?: number
  idVenta?: number
  idCliente?: number
  idDestinatario?: number
  idProveedor?: number
  idDocSalidaOrigen?: number
  fecha?: string
  fechaTraslado?: string
  observaciones?: string
  /** Se piden al crear y la guía de remisión los reutiliza. */
  pesoBruto?: number
  numeroBultos?: number
  idUsuarioAuditoria?: number
}

export interface CrearDesdeVentaPayload {
  idVenta: number
  idDestinatario?: number
  fechaTraslado?: string
  idUsuarioAuditoria?: number
}

export interface CreateDocumentoSalidaDetallePayload {
  idProducto?: number
  idBalon?: number
  cantidad: number
  descripcion?: string
  idUnidadMedida?: number
  glosa?: string
  idUsuarioAuditoria?: number
}

export interface ActualizarDocumentoSalidaDetallePayload {
  /** Omitir para no cambiarla. */
  cantidad?: number
  /** Cadena vacía para borrarla; omitir para no cambiarla. */
  glosa?: string
  idUsuarioAuditoria?: number
}

export interface ActualizarDocumentoSalidaPayload {
  /** Cadena vacía para borrarlas; omitir para no cambiarlas. */
  observaciones?: string
  idUsuarioAuditoria?: number
}

export interface ConvertirGrePayload {
  fechaEmisionGre: string
  idEmpresa: number;
  idTipoGuiaRemision?: number
  serie: string
  /** Cadena vacía para borrarla; omitir para no cambiarla. */
  glosa?: string
  idMotivoTraslado?: number
  idModalidadTraslado?: number
  idTransportista?: number
  idChofer?: number
  idVehiculo?: number
  idUnidadMedida?: number
  pesoBruto?: number
  numeroBultos?: number
  direccionOrigen?: string
  idDistritoOrigen?: number
  direccionLlegada?: string
  idDistritoLlegada?: number
  fechaTraslado?: string
  idUsuarioAuditoria?: number
}

export interface FinalizarRecargaPayload {
  idComprobanteCompra?: number
  fechaLlegadaAlmacen: string
  idAlmacen: number
  idProveedor?: number
  lote?: string
  fechaVencimientoLote?: string
  fechaPruebaHidrostatica?: string
  /** Ficha ICP con la que volvieron los cilindros (Fase 5). */
  idLoteProtocolo?: number
  /** Cilindros que llegaron; sin enviar = todos los que siguen en planta. */
  balones?: number[]
  /** Gas con que llegó cada cilindro que aún no tiene comprobante. */
  gasLlegados?: { idBalon: number; cantidad: number }[]
  /** Guía de remisión con la que el proveedor los devolvió. */
  serieGuiaIngreso?: string
  numeroGuiaIngreso?: string
  guardarBalonesAlmacen?: boolean
  idUsuarioAuditoria?: number
}

export interface ActualizarTrasladoPayload {
  idTipoGuiaRemision?: number
  idChofer?: number
  idVehiculo?: number
  idTransportista?: number
  fechaTraslado?: string
  idMotivoTraslado?: number
  idModalidadTraslado?: number
  pesoBruto?: number
  numeroBultos?: number
  idUnidadMedida?: number
  idUsuarioAuditoria?: number
}

export interface RegistrarDireccionEntregaPayload {
  idDireccionCliente?: number
  direccionEntrega?: string
  referenciaEntrega?: string
  latitud?: number
  longitud?: number
  idDistritoEntrega?: number
  /** Dirección manual: guardarla también en la ficha del cliente/proveedor (mapa). Default true. */
  guardarEnCliente?: boolean
  idUsuarioAuditoria?: number
}

export interface AnularDocumentoSalidaPayload {
  motivo?: string
  idUsuarioAuditoria?: number
}

export interface EmitirDocumentoSalidaResponse {
  documento: DocumentoSalida
  sunat: {
    estado: string
    entorno?: string | null
    hash?: string | null
    ticket?: string | null
    respuesta?: unknown
    /** Explicación cuando SUNAT no recibió la guía (p. ej. 401 por credenciales). */
    mensaje?: string | null
    diagnostico?: GreDiagnostico
  }
}

export interface GreDiagnostico {
  tipo: 'aceptacion' | 'rechazo' | 'acceso' | 'validacion' | 'pendiente'
  titulo: string
  mensaje: string
  accion: string
  codigo: string | null
  problemas: string[]
}

export type GreSeveridad = 'error' | 'advertencia'

/** Problema de la prevalidación GRE; `campo` apunta al dato a corregir. */
export interface GreProblema {
  codigo: string
  campo: string
  mensaje: string
  severidad: GreSeveridad
}

export interface GreResumenEmision {
  empresa: string | null
  ruc: string | null
  entorno: string | null
  tipo: string | null
  serie: string | null
  numero: string | null
  fechaOrden: string | null
  fechaEmisionGre: string | null
  fechaTraslado: string | null
  chofer: string | null
  licencia: string | null
  placa: string | null
  transportista: string | null
  destinatario: string | null
  estadoEnvio: string | null
}

export interface ValidarGreResponse {
  listo: boolean
  entorno: string | null
  problemas: GreProblema[]
  resumen: GreResumenEmision
}

export interface GreIntento {
  id: number
  estado: string
  entorno: string | null
  id_empresa: number | null
  ruc_emisor: string | null
  ticket: string | null
  consultas: number
  proxima_consulta: string | null
  creado: string
  actualizado: string
  respuesta: unknown
  diagnostico?: GreDiagnostico
  consultas_detalle: { id: number; creado: string; respuesta: unknown }[]
}

export interface GreHistorialResponse {
  intentos: GreIntento[]
}

export interface SiguienteNumeroDocumentoSalidaResponse {
  numero: string
}

/** Serie de guía de remisión con su correlativo (GET /documentos-salida/series-gre). */
export interface SerieGre {
  serie: string
  ultimo_numero: string | null
  siguiente_numero: string
  total: number
}

export interface SeriesGreResponse {
  series: SerieGre[]
}

/**
 * Línea que el usuario está armando en el editor.
 *
 * Los campos `nombre*`/`codigo*` son solo para pintar la fila: al crear una
 * orden nueva las líneas viven en memoria hasta que el documento existe, y
 * entonces no hay `doc_salida_detalle` de donde leer esos textos.
 */
export interface DocSalidaLineaBorrador {
  idProducto?: number
  idBalon?: number
  cantidad: number
  glosa?: string
  nombreProducto?: string
  codigoProducto?: string
  nombreUnidadMedida?: string
  codigoBalon?: string
  idTipoBalon?: number
  nombreTipoBalon?: string
  nombreAlmacenBalon?: string
  /** Gas del cilindro: agrupa la fila de cantidad en planta externa. */
  idProductoGas?: number
  nombreProductoGas?: string
  /** Capacidad del tipo de cilindro, para topar la cantidad declarada. */
  capacidadBalon?: number
  unidadCapacidadBalon?: string
}

/**
 * Línea normalizada que consume el editor del detalle, venga de un borrador en
 * memoria o del detalle ya guardado en la BD.
 *
 * El detalle se arma en dos planos: una fila por cilindro, que solo mueve el
 * envase, y una fila por producto con la cantidad TOTAL que sale. Los productos
 * no se teclean uno por uno: se derivan de los tipos de los balones agregados.
 * Por eso el editor necesita, de cada fila de balón, su tipo (para agrupar) y
 * su capacidad (para topar la suma).
 */
export interface DocSalidaDetalleLinea {
  /** Índice en el borrador, o id del detalle si el documento ya existe. */
  key: string
  tipo: 'BALON' | 'PRODUCTO'
  idBalon?: number | null
  idProducto?: number | null
  cantidad: number
  glosa?: string | null
  /** Identidad del cilindro. */
  codigoBalon?: string | null
  idTipoBalon?: number | null
  nombreTipoBalon?: string | null
  nombreAlmacenBalon?: string | null
  idProductoGas?: number | null
  nombreProductoGas?: string | null
  capacidadBalon?: number | null
  unidadCapacidadBalon?: string | null
  /** Identidad del producto. */
  nombreProducto?: string | null
  codigoProducto?: string | null
  nombreUnidadMedida?: string | null
  /** Las líneas que vienen de una venta no se pueden tocar desde aquí. */
  removible: boolean
}

/**
 * "El producto X de esta orden debe quedar en cantidad N." El editor no sabe si
 * la línea ya existe: el padre resuelve si toca crearla, actualizarla o
 * quitarla (cantidad 0). Sirve igual para los gases derivados de los balones y
 * para los productos que se agregan a mano.
 */
export interface DocSalidaProductoCantidad {
  idProducto: number
  cantidad: number
  nombreProducto?: string
  codigoProducto?: string
  nombreUnidadMedida?: string
}
