import { esVentaSinDocumentoTipo } from '@/modules/ventas/comprobantes/constants/tipoComprobante'
import type { ComprobanteListItem } from '@/modules/ventas/comprobantes/interfaces/comprobante.interface'

const ESTADOS_SUNAT_NO_VIGENTES = new Set(['RECHAZADO', 'BAJA', 'ANULADO'])

export function esBoletaOFactura(row: ComprobanteListItem) {
  const codigo = String(row.codigo_tipo_comprobante ?? '')
  const nombre = String(row.nombre_tipo_comprobante ?? '').toUpperCase()
  if (codigo === '01' || codigo === '03') return true
  return (nombre.includes('FACTURA') || nombre.includes('BOLETA')) && !nombre.includes('NOTA')
}

function esVsd(row: ComprobanteListItem) {
  return esVentaSinDocumentoTipo({ codigo: row.codigo_tipo_comprobante, nombre: row.nombre_tipo_comprobante })
}

/** La nota de crédito solo corrige boletas o facturas ya aceptadas por SUNAT. */
export function esOrigenNotaCredito(row: ComprobanteListItem) {
  return esBoletaOFactura(row) && row.nombre_estado_sunat === 'ACEPTADO'
}

/**
 * La devolución solo pide que la venta esté vigente: boleta o factura aunque SUNAT aún no la
 * acepte (no rechazada ni dada de baja), o venta sin documento.
 */
export function esOrigenDevolucion(row: ComprobanteListItem) {
  if (row.estado === 0 || String(row.nombre_estado ?? '').toUpperCase() === 'ANULADO') return false
  if (esVsd(row)) return true
  return esBoletaOFactura(row) && !ESTADOS_SUNAT_NO_VIGENTES.has(String(row.nombre_estado_sunat ?? '').toUpperCase())
}
