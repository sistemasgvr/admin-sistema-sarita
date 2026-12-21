export type TipoCuenta = 'COBRAR' | 'PAGAR'

export type EstadoCuenta = 'PENDIENTE' | 'PARCIAL' | 'VENCIDO' | 'PAGADO'

/** Campos comunes de una cuenta financiera (los devuelve el backend en snake_case). */
export interface CuentaFinancieraBase {
  id: number
  id_tipo_cuenta: number
  tipo: string
  /** Nullable desde la unificación: puede venir como texto libre en `tercero_nombre`. */
  id_tercero: number | null
  tercero_nombre: string | null
  tercero: string
  documento_tercero: string | null
  id_comprobante_venta: number | null
  id_comprobante_compra: number | null
  /** Cuotas dentro de un plan (auto-referencia). */
  id_cuenta_padre: number | null
  numero_cuota: number | null
  numero_cuotas_total: number | null
  /** Contexto de préstamo (solo cabecera). */
  descripcion: string | null
  id_banco: number | null
  tasa_interes: number | null
  /** N° de comprobante libre (para cuentas manuales sin FK). */
  numero_comprobante: string | null
  comprobante: string | null
  fecha_emision: string | null
  /** Primera fecha de pago permitida: la de venta si es anterior a la emisión. */
  fecha_minima_pago?: string | null
  fecha_vencimiento: string | null
  monto_pendiente: number
  monto_abonado: number
  saldo: number
  estado_calculado: EstadoCuenta
  observacion: string | null
}

/** Fila de listado (incluye días de vencimiento y flag es_plan). */
export interface CuentaFinanciera extends CuentaFinancieraBase {
  dias_vencido: number
  es_plan: boolean
}

/** Cuota hija de un plan (viene dentro del detalle de la cabecera). */
export interface CuotaHija {
  id: number
  numeroCuota: number
  fechaVencimiento: string | null
  montoPendiente: number
  montoAbonado: number
  saldo: number
  estadoCalculado: EstadoCuenta
}

/** Pago aplicado a una cuenta (camelCase, tal como lo arma la función de detalle). */
export interface PagoFinanciero {
  id: number
  fechaPago: string
  monto: number
  idMedioPago: number | null
  medioPago: string | null
  idCuentaBancaria: number | null
  numeroOperacion: string | null
  referencia: string | null
  observacion: string | null
  fechaCreacion: string
  /** Usuario que registró el pago. */
  usuarioRegistro?: string | null
}

/** Pago eliminado: se conserva para auditoría. */
export interface PagoEliminado {
  id: number
  fechaPago: string
  monto: number
  medioPago: string | null
  numeroOperacion: string | null
  referencia: string | null
  observacion: string | null
  fechaCreacion: string
  usuarioRegistro: string | null
  fechaEliminacion: string | null
  usuarioEliminacion: string | null
}

/** Detalle de una cuenta con su historial de pagos y (si aplica) sus cuotas hijas. */
export interface CuentaFinancieraDetalle extends CuentaFinancieraBase {
  banco: string | null
  cuotas: CuotaHija[]
  pagos: PagoFinanciero[]
  pagos_eliminados?: PagoEliminado[]
  nombre_usuario_creacion?: string | null
  fecha_creacion?: string | null
  nombre_usuario_modificacion?: string | null
  fecha_modificacion?: string | null
}

export interface ResumenCuentas {
  totalPendiente: number
  cantidadCuentas: number
  totalVencido: number
  cantidadVencidas: number
  cantidadTerceros: number
}

export interface SaldoPorTercero {
  id_tercero: number | null
  tercero: string
  documento_tercero: string | null
  cantidad_cuentas: number
  debe: number
  abonado: number
  saldo: number
}

export interface ResumenSaldosPorTercero {
  fechaCorte?: string
  totalDebe?: number
  totalAbonado?: number
  totalSaldo?: number
  cantidadTerceros?: number
}

export interface SaldoPorTerceroFilters {
  buscar?: string
  fechaCorte?: string
  soloPendientes?: number
  pagina?: number
  limite?: number
}

/** Cuenta de la empresa asociada a un medio de pago (Fase 3). */
export interface MedioPagoCuenta {
  id: number
  alias: string | null
  titular: string | null
  numeroCuenta: string | null
  telefonoBilletera: string | null
  banco: string | null
  esPredeterminada: boolean
}

export interface MedioPago {
  id: number
  nombre: string
  /**
   * `false` cuando el medio existe en el catálogo pero no tiene fila en
   * `fin_medio_pago_config`. Usarlo lanza error en el backend, así que la UI lo
   * deshabilita en vez de dejar que el cobro falle al guardar.
   */
  configurado: boolean
  esEfectivo: boolean
  afectaCaja: boolean
  requiereCuentaBancaria: boolean
  requiereNumeroOperacion: boolean
  esCredito: boolean
  /** Cuentas de la empresa que aceptan este medio. */
  cuentas: MedioPagoCuenta[]
}

export interface CuentaListFilters {
  buscar?: string
  estado?: EstadoCuenta
  soloPendientes?: number
  idTercero?: number
  /** Si viene, lista las cuotas hijas de esa cabecera; si no, solo primer nivel. */
  idPadre?: number
  pagina?: number
  limite?: number
}

export interface RegistrarPagoPayload {
  idCuenta: number
  monto: number
  fechaPago?: string
  idMedioPago?: number
  /** Cuenta bancaria de la empresa afectada (nuevo). */
  idCuentaBancaria?: number
  /** N° de operación / cheque (nuevo). */
  numeroOperacion?: string
  referencia?: string
  observacion?: string
  idUsuarioAuditoria?: number
  /** Si true, ignora el chequeo de duplicados (backend valida permiso). */
  forzarDuplicado?: boolean
  idSucursal?: number
}

export interface CrearCuentaPayload {
  /** Cliente/proveedor de cli_clientes. Puede omitirse si viene `terceroNombre`. */
  idTercero?: number
  /** Nombre libre del tercero (alternativa a idTercero). */
  terceroNombre?: string
  fechaEmision: string
  fechaVencimiento?: string
  monto: number
  descripcion?: string
  observacion?: string
  numeroComprobante?: string
  /** Solo para préstamos bancarios. */
  idBanco?: number
  tasaInteres?: number
  idUsuarioAuditoria?: number
}

export interface ActualizarCuentaPayload {
  idTercero?: number
  terceroNombre?: string
  fechaEmision?: string
  fechaVencimiento?: string
  monto?: number
  descripcion?: string
  observacion?: string
  numeroComprobante?: string
  idUsuarioAuditoria?: number
}

/** Payload para crear una cuenta con plan de cuotas (cabecera + N hijas).
 *  La cuota 1 usa `fechaPrimeraCuota` tal cual; las siguientes se agendan al
 *  día `diaMesPago` de cada mes (acotado al último día si el mes no tiene ese día). */
export interface CrearCuentaCuotasPayload {
  idTercero?: number
  terceroNombre?: string
  fechaEmision: string
  montoTotal: number
  numeroCuotas: number
  fechaPrimeraCuota: string
  diaMesPago: number
  descripcion?: string
  observacion?: string
  numeroComprobante?: string
  idBanco?: number
  tasaInteres?: number
  idUsuarioAuditoria?: number
}
