import type { TributoVinculado } from '@/modules/tributos-sunat/interfaces/tributo.interface'
export interface NotaFiscalCorreccion {
  id: number
  serie: string
  numero: number
  serie_original: string
  numero_original: string
  importe: string | number
  estado: 'EN_CURSO' | 'POR_CONFIRMAR' | 'ACEPTADO' | 'RECHAZADO'
  motivo: string
  pdf_disponible: boolean
}
export interface ComprobanteListItem {
  permite_edicion_segura?: boolean
  tiene_cambio_fisico?: boolean
  id: number
  id_tipo_comprobante: number
  nombre_tipo_comprobante?: string | null
  codigo_tipo_comprobante?: string | null
  serie: string
  numero: string
  fecha: string
  /** Día de la venta si fue anterior a la emisión (caja y libro diario); null = misma fecha. */
  fecha_venta?: string | null
  id_cliente: number
  nombre_cliente?: string | null
  documento_cliente?: string | null
  total_importe?: number | null
  id_estado?: number | null
  nombre_estado?: string | null
  id_estado_sunat?: number | null
  fecha_emision_cpe?: string | null
  estado_envio?: 'EN_CURSO' | 'POR_CONFIRMAR' | 'ERROR_ENVIO'
  reintento_permitido?: boolean
  estado_cdr_registrado?: string
  advertencia_cdr?: string
  motivo_rechazo_sunat?: string
  estado?: number
  nombre_estado_sunat?: string | null
  id_comprobante_origen?: number | null
  serie_comprobante_origen?: string | null
  numero_comprobante_origen?: string | null
  codigo_tipo_comprobante_origen?: string | null
  nombre_tipo_comprobante_origen?: string | null
  id_motivo_nota?: number | null
  nombre_motivo_nota?: string | null
  codigo_motivo_nota?: string | null
  id_comprobante_destino?: number | null
  serie_comprobante_destino?: string | null
  numero_comprobante_destino?: string | null
  codigo_tipo_comprobante_destino?: string | null
  nombre_tipo_comprobante_destino?: string | null
  id_actividad?: number | null
  titulo_actividad?: string | null
  nombre_tipo_actividad?: string | null
  nombre_estado_actividad?: string | null
  nombre_chofer_responsable?: string | null
  tiene_actividad?: boolean | null
  /** Orden de salida vigente ligada a esta venta (`doc_salida.id_venta`). */
  id_doc_salida?: number | null
  numero_doc_salida?: string | null
  /** Cuenta por cobrar vigente del comprobante; null = sin crédito activo. */
  credito_monto?: number | string | null
  credito_saldo?: number | string | null
  credito_abonado?: number | string | null
}

export interface ComprobanteDetalle {
  id_unidad_medida?: number | null
  id?: number
  item?: number
  id_producto: number
  codigo_producto?: string | null
  nombre_producto?: string | null
  es_gas?: boolean | null
  es_servicio?: boolean | null
  es_alquilable?: boolean | null
  descripcion?: string | null
  nombre_unidad_medida?: string | null
  cantidad: number
  cantidad_nc_previa?: number | null
  /** Cantidad del producto ya devuelta en devoluciones vigentes. */
  cantidad_devuelta_previa?: number | null
  cantidad_disponible_nc?: number | null
  precio_unitario: number
  descuento?: number | null
  porcentaje_igv?: number | null
  id_afectacion_igv?: number | null
  codigo_afectacion_igv?: string | null
  valor_venta?: number | null
  impuesto?: number | null
  importe?: number | null
  id_balon?: number | null
  codigo_balon?: string | null
  capacidad_cilindro?: number | null
  id_estado_cilindro?: number | null
  /**
   * Línea de garantía cobrada dentro de la venta. El POS ya no las crea —la
   * garantía vive en `garantias`— pero los comprobantes emitidos antes del
   * cambio las conservan, y el detalle las muestra en el bloque de garantía en
   * vez de entre los productos vendidos.
   */
  es_linea_garantia?: boolean | null
}

/** Un cilindro del préstamo ligado a la venta (JOIN, no es línea vendible). */
export interface ComprobanteBalonPrestamo {
  id: number
  /** ENTREGADO = se lo lleva el cliente; GARANTIA = lo deja como colateral. */
  rol: 'ENTREGADO' | 'GARANTIA' | string
  id_balon?: number | null
  codigo_balon?: string | null
  numero_serie?: string | null
  id_tipo_balon?: number | null
  nombre_tipo_balon?: string | null
  capacidad?: number | null
  id_estado_balon?: number | null
  nombre_estado_balon?: string | null
  id_producto?: number | null
  nombre_producto?: string | null
  fecha_entregado?: string | null
  fecha_prestamo?: string | null
  fecha_vencimiento?: string | null
  fecha_devolucion?: string | null
  id_estado?: number | null
  nombre_estado?: string | null
  motivo_especifico?: string | null
  observacion?: string | null
}

/** Préstamo de cilindros nacido de esta venta (JOIN). */
export interface ComprobantePrestamo {
  id: number
  numero_prestamo?: string | null
  id_tipo_prestamo?: number | null
  nombre_tipo_prestamo?: string | null
  id_almacen?: number | null
  nombre_almacen?: string | null
  fecha_salida?: string | null
  fecha_retorno_pactada?: string | null
  fecha_retorno_real?: string | null
  titulo?: string | null
  observacion?: string | null
  id_estado?: number | null
  nombre_estado?: string | null
  id_prestamo_origen?: number | null
  numero_prestamo_origen?: string | null
  balones: ComprobanteBalonPrestamo[]
}

/** Garantía en dinero cobrada junto a esta venta (JOIN). No es venta. */
export interface ComprobanteGarantia {
  id: number
  id_cliente: number
  id_prestamo?: number | null
  numero_prestamo?: string | null
  id_alquiler?: number | null
  numero_alquiler?: string | null
  id_producto?: number | null
  nombre_producto?: string | null
  cantidad_venta?: number | null
  id_unidad_medida?: number | null
  nombre_unidad_medida?: string | null
  ubicacion?: string | null
  fecha_registro?: string | null
  monto_cobrado?: number | null
  monto_devuelto?: number | null
  monto_saldo?: number | null
  id_estado?: number | null
  nombre_estado?: string | null
  id_medio_pago?: number | null
  nombre_medio_pago?: string | null
  observacion?: string | null
  /** Lo cobrado por esta garantía en ESTE comprobante. */
  monto_cobrado_comprobante?: number | null
}

export interface Comprobante extends ComprobanteListItem {
  version?: string
  /** Documentos de percepciones vinculados (solo lectura; se crean en su módulo). */
  percepciones?: TributoVinculado[]
  sub_total?: number | null
  descuento?: number | null
  valor_venta?: number | null
  igv?: number | null
  exonerado?: number | null
  glosa?: string | null
  observaciones?: string | null
  hash_documento?: string | null
  xml_firmado?: string | null
  ticket_sunat?: string | null
  id_comprobante_origen?: number | null
  serie_comprobante_origen?: string | null
  numero_comprobante_origen?: string | null
  codigo_tipo_comprobante_origen?: string | null
  id_motivo_nota?: number | null
  codigo_motivo_nota?: string | null
  nombre_motivo_nota?: string | null
  id_moneda?: number | null
  id_medio_pago?: number | null
  nombre_medio_pago?: string | null
  id_condicion_pago?: number | null
  nombre_condicion_pago?: string | null
  dias_credito?: number | null
  fecha_vencimiento?: string | null
  id_sucursal?: number | null
  id_almacen?: number | null
  id_tipo_operacion_sunat?: number | null
  /** Pestaña POS de emisión: accesorios|recarga|medicinal|industrial|mantenimiento */
  origen_pos?: string | null
  detalles: ComprobanteDetalle[]
  cuotas?: unknown[]
  /** Fase 3: desglose del cobro. Vacío en ventas a crédito y en las anteriores a F3. */
  pagos?: ComprobantePago[]
  /** Préstamos de cilindro de esta venta, con sus balones (JOIN). */
  prestamos?: ComprobantePrestamo[]
  /** Garantías cobradas junto a esta venta (JOIN). Fuera del total. */
  garantias?: ComprobanteGarantia[]
}

export interface ComprobanteListFilters {
  buscar?: string
  pagina?: number
  limite?: number
  idTipoComprobante?: number
  idCliente?: number
  idEstado?: number
  idEstadoSunat?: number
  fechaDesde?: string
  fechaHasta?: string
  serie?: string
  /** 1 = solo activos (default), 0 = solo inactivos/anulados, omitir = todos */
  soloActivos?: number
}

export interface ComprobanteDetallePayload {
  item?: number
  idUnidadMedida?: number
  capacidadCilindro?: number
  idEstadoCilindro?: number
  idProducto: number
  cantidad: number
  precioUnitario: number
  descuento?: number
  porcentajeIgv?: number
  idAfectacionIgv?: number
  descripcion?: string
  idBalon?: number
  /** true cuando otro proceso ya descuenta el stock de esta línea (recarga de mostrador) */
  noMueveKardex?: boolean
}

export interface CreateComprobantePayload {
  idUsuarioAuditoria: number
  idTipoComprobante: number
  serie: string
  numero?: string
  /** Fecha de emisión (SUNAT, correlativo). */
  fecha: string
  /** Día de la venta si fue anterior a la emisión: manda en la caja y el libro diario. */
  fechaVenta?: string
  idCliente: number
  detalles: ComprobanteDetallePayload[]
  idTipoOperacionSunat?: number
  idComprobanteOrigen?: number
  idMotivoNota?: number
  idMoneda?: number
  idMedioPago?: number
  idCondicionPago?: number
  fechaVencimiento?: string
  idSucursal?: number
  idAlmacen?: number
  glosa?: string
  observaciones?: string
  /** Pestaña POS: accesorios|recarga|medicinal|industrial|mantenimiento */
  origenPos?: string
  /** Recarga, préstamo, alquiler, garantía, mantenimiento y baja en la misma transacción del CPE */
  efectosPos?: EfectosPosPayload
  /** Desglose del cobro. Omitir en crédito. */
  pagos?: ComprobantePagoPayload[]
}

/** Una línea de cobro ya registrada, tal como la devuelve el detalle. */
export interface ComprobantePago {
  id: number
  item: number
  id_medio_pago: number
  nombre_medio_pago?: string | null
  id_cuenta_bancaria?: number | null
  cuenta_bancaria?: string | null
  monto: number
  numero_operacion?: string | null
  referencia?: string | null
  observacion?: string | null
}

/** Lo que se envía para completar o corregir el cobro de una venta ya emitida. */
export interface RegistrarCobroLineaPayload {
  idPago: number
  /** Nuevo medio de pago. Omitir para conservar el actual. */
  idMedioPago?: number
  numeroOperacion?: string
  referencia?: string
  observacion?: string
  idCuentaBancaria?: number
}

export interface RegistrarCobroPayload {
  pagos: RegistrarCobroLineaPayload[]
  idUsuarioAuditoria?: number
}

/** Una línea de cobro de la venta (Fase 3: cobro multi-medio). */
export interface ComprobantePagoPayload {
  idMedioPago: number
  /**
   * Monto cobrado por este medio. Puede omitirse cuando hay un solo pago: el
   * backend toma el total del comprobante.
   */
  monto?: number
  /** Obligatoria cuando el medio de pago no es efectivo. */
  idCuentaBancaria?: number
  numeroOperacion?: string
  referencia?: string
  observacion?: string
}


export interface EfectoPosGarantiaPayload {
  monto: number
  idProducto?: number
  cantidadVenta?: number
  idUnidadMedida?: number
  fechaRegistro?: string
  idMedioPago?: number
  /**
   * Cuenta de la empresa que recibe el depósito. Obligatoria cuando el medio la
   * exige (transferencia, billetera): sin ella el backend rechaza el cobro con
   * fin_validar_cuenta_medio_pago y falla la venta entera.
   */
  idCuentaBancaria?: number
  /** Voucher / constancia del depósito. */
  numeroOperacion?: string
  observacion?: string
}

export interface EfectoPosRecargaPayload {
  idBalon: number
  idProducto: number
  capacidad?: number
  idAlmacen?: number
  observacion?: string
  idBalonOrigen?: number
}

export interface EfectoPosPrestamoPayload {
  idTipoPrestamo: number
  idAlmacen?: number
  fechaSalida?: string
  fechaRetornoPactada?: string
  titulo?: string
  observacion?: string
  idEstado?: number
  idBalon?: number
  idProducto?: number
  fechaEntregado?: string
  fechaPrestamo?: string
  fechaVencimiento?: string
  observacionDetalle?: string
  garantia?: EfectoPosGarantiaPayload
  /** Cilindro que el cliente deja en garantía (Fase 4, apunte 1.c.viii). */
  garantiaBalon?: {
    codigoBalon: string
    numeroSerie?: string
    idTipoBalon?: number
    idProductoGas?: number
    fechaUltimaPruebaHidrostatica?: string
    observacion?: string
  }
  /** ID del préstamo activo que se renueva (Fase 4, apunte 1.c.ix). */
  idPrestamoRenovar?: number
  /** true (default) = reutiliza la garantía del préstamo que se renueva. */
  mantenerGarantiaPrestamo?: boolean
}

export interface EfectoPosAlquilerPayload {
  idAlmacen: number
  fechaInicio: string
  fechaFinPactada?: string
  tarifaDiaria?: number
  totalCobrado?: number
  idProductoRegulador?: number
  idProductoStock?: number
  observacion?: string
  periodo?: {
    fechaInicio: string
    fechaFin: string
    monto: number
    idProducto?: number
    observacion?: string
  }
  garantia?: EfectoPosGarantiaPayload
}

export interface EfectoPosMantenimientoPayload {
  idBalon: number
  fechaIngreso: string
  idTipoMantenimiento?: number
  descripcion?: string
  costo?: number
  observacion?: string
}

export interface EfectoPosBajaPayload {
  idBalon: number
  idMotivoBaja: number
  montoVenta?: number
  observacion?: string
  fechaBaja?: string
}

export interface EfectosPosPayload {
  recargas?: EfectoPosRecargaPayload[]
  prestamos?: EfectoPosPrestamoPayload[]
  alquileres?: EfectoPosAlquilerPayload[]
  mantenimientos?: EfectoPosMantenimientoPayload[]
  bajas?: EfectoPosBajaPayload[]
  /** Opt-in: generar GRE remitente junto al préstamo de cilindro. */
  generarGre?: boolean
}

export interface UpdateComprobantePayload {
  motivoCorreccion?: string
  versionEsperada?: string
  idUsuarioAuditoria: number
  fecha?: string
  idCliente?: number
  detalles?: ComprobanteDetallePayload[]
  idTipoOperacionSunat?: number
  idMoneda?: number
  idMedioPago?: number
  idAlmacen?: number
  glosa?: string
  observaciones?: string
  origenPos?: string
  /**
   * Reparto del cobro. Solo hace falta cuando la venta se cobró con varios
   * medios y la corrección cambia el total; con un solo medio la API lo ajusta.
   */
  pagos?: ComprobantePagoPayload[]
  /** Cilindros del detalle a reemplazar; `detalles` ya debe traer el balón nuevo. */
  cambiosBalon?: CambioBalonLineaPayload[]
}

/** Reemplazo de un cilindro del detalle, aplicado al guardar la corrección. */
export interface CambioBalonLineaPayload {
  idBalonActual: number
  idBalonNuevo: number
}

export interface OperacionesVsdBalon {
  id: number
  codigo_balon: string
  id_tipo_balon: number
  id_producto_gas: number
  id_propietario?: number | null
  id_cliente_propietario?: number | null
  estado: string
  cantidad_salida: number | null
}

export interface OperacionesVsd {
  balones: OperacionesVsdBalon[]
  historial: { id: number; tipo: string; motivo: string; fecha: string; datos: Record<string, unknown>; posterior: Record<string, unknown> }[]
}

export interface EmitirComprobanteResponse {
  comprobante: Comprobante
  sunat: {
    estado: string
    hash?: string | null
    ticket: string | null
    respuesta: unknown
  }
}

/** Boleta ↔ factura sobre el mismo comprobante (POST /comprobantes/:id/convertir-tipo). */
export interface ConvertirTipoComprobantePayload {
  codigoTipoDestino: '01' | '03'
  /** F### / B###; si se omite la API usa la misma numeración (B001 → F001). */
  serie?: string
}

export interface ConvertirTipoComprobanteResponse {
  id: number
  codigo_tipo_comprobante: '01' | '03'
  serie: string
  numero: string
  serie_anterior: string
  numero_anterior: string
}

export interface SiguienteNumeroResponse {
  serie: string
  id_tipo_comprobante: number
  ultimo_numero: string | null
  numero: string
}

export interface ComprobanteResumenDiarioItem {
  id: number
  codigo_tipo_comprobante?: string | null
  nombre_tipo_comprobante?: string | null
  serie: string
  numero: string
  fecha: string
  /** Día de la venta si fue anterior a la emisión (caja y libro diario); null = misma fecha. */
  fecha_venta?: string | null
  id_cliente: number
  nombre_cliente?: string | null
  documento_cliente?: string | null
  nombre_estado_sunat?: string | null
  total_importe?: number | null
}

export interface ResumenDiarioPreview {
  fecha: string
  cantidad: number
  total: number
  items: ComprobanteResumenDiarioItem[]
  yaInformados?: boolean
}

export interface ResumenDiarioListItem {
  id: number
  fecha: string
  correlativo: string
  identificador?: string | null
  ticket_sunat?: string | null
  id_estado_sunat?: number | null
  nombre_estado_sunat?: string | null
  moneda?: string | null
  cantidad_docs: number
  total_importe: number
  total_igv?: number | null
  total_valor_venta?: number | null
  fecha_creacion?: string | null
  nombre_usuario_creacion?: string | null
}

export interface ResumenDiarioDetalle {
  id: number
  id_resumen: number
  id_comprobante: number
  item: number
  serie?: string | null
  numero?: string | null
  codigo_tipo_comprobante?: string | null
  nombre_tipo_comprobante?: string | null
  fecha_comprobante?: string | null
  total_importe?: number | null
  nombre_estado_sunat?: string | null
  nombre_cliente?: string | null
  documento_cliente?: string | null
}

export interface ResumenDiario extends ResumenDiarioListItem {
  cdr_respuesta?: string | null
  observacion?: string | null
  detalles: ResumenDiarioDetalle[]
}

export interface ResumenDiarioListFilters {
  buscar?: string
  pagina?: number
  limite?: number
  idEstadoSunat?: number
  fechaDesde?: string
  fechaHasta?: string
}

export interface EnviarResumenDiarioPayload {
  idUsuarioAuditoria: number
  fecha: string
  correlativo?: string
  idsComprobante?: number[]
}

export interface EnviarResumenDiarioResponse {
  resumen: ResumenDiario
  fecha: string
  correlativo: string
  cantidad: number
  items: ComprobanteResumenDiarioItem[]
  sunat: {
    estado: string
    ticket: string | null
    respuesta: unknown
  }
}

export interface ConsultarEstadoResumenResponse {
  resumen: ResumenDiario
  sunat: {
    estado: string
    ticket: string | null
    respuesta: unknown
  }
}

export interface SiguienteCorrelativoResumenResponse {
  fecha: string
  ultimo_correlativo: string | null
  correlativo: string
}

export interface PosLineItem {
  montoDirecto?: number
  key: string
  idProducto: number
  codigo: string
  nombre: string
  cantidad: number
  precioUnitario: number
  idAfectacionIgv?: number
  afectaStock?: boolean
  /** Stock del almacén al momento de agregar (para validar cantidades). */
  stockDisponible?: number | null
  /** Nombre U.M. del producto (p. ej. UNID) para validar cantidades enteras. */
  nombreUnidadMedida?: string | null
  esGas?: boolean
  esServicio?: boolean
  esAlquilable?: boolean
  /** Origen del flujo Añadir en POS. */
  tipoPos?: 'accesorio' | 'gas' | 'alquiler' | 'servicio' | 'mantenimiento'
  /** Balón vinculado (recarga, entrega de cilindro o mantenimiento). */
  idBalon?: number
  /** Balón EMPRESA origen que surte la recarga cliente. */
  idBalonOrigen?: number
  /** Etiqueta legible del cilindro origen. */
  etiquetaBalonOrigen?: string
  /** Etiqueta legible del cilindro (código · tipo · …). */
  etiquetaBalon?: string
  capacidad?: number
  fechaInicioAlquiler?: string
  fechaFinAlquiler?: string
  observacionLinea?: string
  /**
   * Escenario al vender gas:
   * balon_cliente (recarga) | entregar_prestamo | comprar_balon.
   * Legacy: solo_gas / entregar_alquiler se normalizan en el POS.
   */
  escenarioGas?:
    | 'balon_cliente'
    | 'balon_cliente_no_registrado'
    | 'entregar_prestamo'
    | 'comprar_balon'
    | 'solo_gas'
    | 'entregar_alquiler'
  /** Precio del envase cuando se vende el cilindro junto con el gas. */
  precioBalon?: number
  /** Producto con el que se factura el envase (venta de cilindro). */
  idProductoEnvase?: number
  nombreProductoEnvase?: string
  /** Precio del periodo de alquiler cuando se entrega cilindro con el gas. */
  precioAlquiler?: number
  /** Producto/servicio con el que se factura el alquiler. */
  idProductoAlquiler?: number
  nombreProductoAlquiler?: string
  /** Depósito reembolsable al entregar cilindro en préstamo (editable en POS). */
  montoGarantia?: number
  /** Medio con el que se recibe la garantía (si montoGarantia > 0). */
  idMedioPagoGarantia?: number
  /** Cuenta de la empresa que recibe el depósito (medios que la exigen). */
  idCuentaBancariaGarantia?: number
  /** Voucher / constancia del depósito de garantía. */
  numeroOperacionGarantia?: string
  /** Comentario de la recepción de garantía. */
  observacionGarantia?: string
  /** Cilindro que el cliente deja en garantía (escenario entregar_prestamo). */
  garantiaBalon?: {
    codigoBalon: string
    numeroSerie?: string
    idTipoBalon?: number
    idProductoGas?: number
    fechaUltimaPruebaHidrostatica?: string
    observacion?: string
  }
  /** ID del préstamo activo que se renueva (Fase 4, apunte 1.c.ix). */
  idPrestamoRenovar?: number
  /** true (default) = reutiliza la garantía del préstamo que se renueva. */
  mantenerGarantiaPrestamo?: boolean
  /** Mantenimiento (registro independiente en balones). */
  esMantenimiento?: boolean
  idTipoMantenimiento?: number
  fechaIngresoMantenimiento?: string
  descripcionMantenimiento?: string
}

export interface ComprobanteValidez {
  fuente: string
  soloLectura: boolean
  consultadoEn: string
  consulta: { numRuc: string; codComp: string; numeroSerie: string; numero: number; fechaEmision: string; monto: number }
  codigo: string
  estado: string
  observaciones: string[]
}
