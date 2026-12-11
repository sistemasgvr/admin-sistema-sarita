import type { PaginatedResult } from '@/shared/api/interfaces/api.interface'
import { toastInfo } from '@/shared/composables/useToast'
import { hoyIsoLima } from '@/shared/utils/date'
import {
  downloadExcelWorkbook,
  FORMATOS_EXCEL,
  type ExcelColumn,
  type ExcelHoja,
  type ExcelKpi,
  type ExcelResumenSeccion,
  type ExcelValor,
} from '@/shared/utils/exportExcel'
import { seccionPorGrupo, sumar } from '@/shared/utils/excelResumen'
import { formatListaOpcionLabel } from '@/shared/utils/formatListaOpcion'

/**
 * Tipo de dato de una columna:
 * - importe: dinero, 2 decimales y suma en la fila TOTAL.
 * - precio: dinero unitario, 2 decimales, sin total.
 * - cantidad: entero con separador de miles y suma en la fila TOTAL.
 * - numero: número sin formato especial (capacidad, tasa, etc.).
 * - fecha / fechaHora: fecha real de Excel (ordenable y filtrable).
 * - estado: 1/true → Activo, 0/false → Inactivo. anulacion: 1 → Activo, 0 → Anulado.
 * - lista: código de catálogo (SALIDA_PRESTAMO → Salida préstamo).
 * - siNo: booleano → Sí / No.
 * - texto: se exporta tal cual (sin detección automática).
 */
export type TipoCampoExcel =
  | 'numero'
  | 'cantidad'
  | 'importe'
  | 'precio'
  | 'porcentaje'
  | 'estado'
  | 'anulacion'
  | 'fecha'
  | 'fechaHora'
  | 'lista'
  | 'siNo'
  | 'texto'

export type ValorCampo<T> = (keyof T & string) | ((row: T) => unknown)

export type CampoExcel<T> = readonly [ValorCampo<T>, string, TipoCampoExcel?]

/** Campos cuyo texto es un código de catálogo y debe mostrarse legible. */
const CLAVE_LISTA = /(estado|tipo|motivo|naturaleza|modalidad|ambito|regimen|origen|medio|prioridad|rango|propietario)/i
/** Campos de estado: se colorean (verde, ámbar, rojo) según su texto. */
const CLAVE_ESTADO = /(estado|vencid|alerta|situacion)/i

const FECHA_SOLA = /^(\d{4})-(\d{2})-(\d{2})(?:T00:00:00(?:\.0+)?Z?)?$/
const FECHA_HORA = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/

/** Fecha YYYY-MM-DD como fecha real de Excel (sin desfase horario). */
export function fechaExcel(value: unknown): Date | string {
  if (typeof value !== 'string' || !value) return ''
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!partes) return value
  const [anio, mes, dia] = partes.slice(1).map(Number)
  return new Date(Date.UTC(anio!, mes! - 1, dia!))
}

/** Fecha y hora como fecha real de Excel, expresada en hora de Lima. */
export function fechaHoraExcel(value: unknown): Date | string {
  if (typeof value !== 'string' || !value) return ''
  const partes = FECHA_HORA.exec(value)
  if (!partes) return FECHA_SOLA.test(value) ? fechaExcel(value) : value
  const [anio, mes, dia, hora, minuto] = partes.slice(1, 6).map(Number)
  if (!partes[7]) return new Date(Date.UTC(anio!, mes! - 1, dia!, hora!, minuto!))
  const instante = new Date(value)
  if (Number.isNaN(instante.getTime())) return value
  const lima = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instante)
  const p = (tipo: string) => Number(lima.find((x) => x.type === tipo)?.value)
  return new Date(Date.UTC(p('year'), p('month') - 1, p('day'), p('hour'), p('minute')))
}

/** SALIDA_PRESTAMO → "Salida préstamo"; deja intactos textos que no son códigos (B001, NIU). */
export function textoLista(value: unknown): string {
  if (value == null) return ''
  const texto = String(value).trim()
  if (/^[A-Z][A-Z0-9_]*$/.test(texto) && (texto.includes('_') || /^[A-Z]{5,}$/.test(texto))) {
    return formatListaOpcionLabel(texto)
  }
  return texto
}

function tipoEfectivo(clave: string, tipo: TipoCampoExcel | undefined, value: unknown): TipoCampoExcel | undefined {
  if (tipo) return tipo
  if (typeof value === 'string' && /fecha/i.test(clave)) {
    if (FECHA_SOLA.test(value)) return 'fecha'
    if (FECHA_HORA.test(value)) return 'fechaHora'
  }
  if (typeof value === 'string' && CLAVE_LISTA.test(clave)) return 'lista'
  return undefined
}

function aNumero(value: unknown): number | string {
  if (value === '') return ''
  const numero = Number(value)
  return Number.isFinite(numero) ? numero : String(value)
}

export function valorCampo<T>(row: T, campo: ValorCampo<T>): unknown {
  return typeof campo === 'function' ? campo(row) : row[campo]
}

function convertir(value: unknown, clave: string, tipo?: TipoCampoExcel): ExcelValor {
  if (value == null) return ''
  const efectivo = tipoEfectivo(clave, tipo, value)
  switch (efectivo) {
    case 'texto':
      return typeof value === 'number' ? value : String(value)
    case 'estado':
      return value === true || Number(value) === 1 ? 'Activo' : 'Inactivo'
    case 'anulacion':
      return Number(value) === 1 ? 'Activo' : 'Anulado'
    case 'siNo':
      return value === true || Number(value) === 1 || value === 'S' ? 'Sí' : 'No'
    case 'fecha':
      return fechaExcel(value)
    case 'fechaHora':
      return fechaHoraExcel(value)
    case 'lista':
      return textoLista(value)
    case 'numero':
    case 'cantidad':
    case 'importe':
    case 'precio':
      return aNumero(value)
    case 'porcentaje': {
      const n = aNumero(value)
      return typeof n === 'number' ? n / 100 : n
    }
  }
  if (typeof value === 'boolean') return value ? 'Sí' : 'No'
  if (typeof value === 'number') return value
  if (value instanceof Date) return value
  // Las únicas colecciones incluidas son campos expresamente seleccionados,
  // por ejemplo los nombres de roles. Nunca se vuelca el objeto de la API.
  if (Array.isArray(value)) {
    return value
      .map((item: unknown) => {
        if (item && typeof item === 'object' && 'nombre' in item) return String(item.nombre)
        return typeof item === 'string' || typeof item === 'number' ? String(item) : ''
      })
      .filter(Boolean)
      .join(', ')
  }
  return typeof value === 'string' ? value : ''
}

const FORMATO_POR_TIPO: Partial<Record<TipoCampoExcel, string>> = {
  importe: FORMATOS_EXCEL.importe,
  precio: FORMATOS_EXCEL.importe,
  cantidad: FORMATOS_EXCEL.cantidad,
  porcentaje: FORMATOS_EXCEL.porcentaje,
  fecha: FORMATOS_EXCEL.fecha,
  fechaHora: FORMATOS_EXCEL.fechaHora,
}

function claveCampo<T>(campo: ValorCampo<T>, header: string, index: number): string {
  if (typeof campo === 'string') return campo
  const base = header
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
  return `${base || 'campo'}_${index}`
}

export function columnasListadoExcel<T>(campos: readonly CampoExcel<T>[]): ExcelColumn<T>[] {
  return campos.map(([campo, header, tipo], index) => {
    const key = claveCampo(campo, header, index)
    // Para campos calculados el nombre de la columna orienta la detección (fecha, estado...).
    const pista = typeof campo === 'string' ? campo : header
    const esFecha = tipo === 'fecha' || tipo === 'fechaHora'
    const esEstado = tipo === 'estado' || tipo === 'anulacion' || (!tipo && CLAVE_ESTADO.test(pista))
    return {
      key,
      header,
      numFmt: tipo ? FORMATO_POR_TIPO[tipo] : undefined,
      width: tipo === 'fechaHora' ? 18 : undefined,
      align: esFecha ? 'center' : undefined,
      total: tipo === 'importe' || tipo === 'cantidad' ? 'suma' : undefined,
      tono: esEstado ? 'auto' : undefined,
      value: (row: T) => convertir(valorCampo(row, campo), pista, tipo),
    } satisfies ExcelColumn<T>
  })
}

/* ============================== Resumen automático ============================== */

export interface ResumenListado<T> {
  /** Desgloses: cuenta registros por cada valor y suma los importes del listado. */
  agrupar?: ReadonlyArray<readonly [ValorCampo<T>, string]>
  /** Indicadores adicionales (se agregan después de "Registros" y los totales). */
  kpis?: (rows: T[]) => ExcelKpi[]
  /** Secciones adicionales a medida del módulo. */
  secciones?: (rows: T[]) => ExcelResumenSeccion[]
  /** Por defecto se suman los campos de tipo importe. */
  sinTotalesAutomaticos?: boolean
}

export function construirResumenListado<T>(
  titulo: string,
  rows: T[],
  campos: readonly CampoExcel<T>[],
  resumen: ResumenListado<T>,
  nota?: string,
): ExcelHoja {
  const importes = campos.filter(([, , tipo]) => tipo === 'importe')
  const kpis: ExcelKpi[] = [{ label: 'Registros', value: rows.length, tono: 'info' }]
  if (!resumen.sinTotalesAutomaticos) {
    for (const [campo, header] of importes) {
      kpis.push({
        label: /total/i.test(header) ? header : `${header} (total)`,
        value: sumar(rows, (row) => valorCampo(row, campo)),
        numFmt: FORMATOS_EXCEL.importe,
        tono: 'exito',
      })
    }
  }
  kpis.push(...(resumen.kpis?.(rows) ?? []))

  const medidas = importes.map(([campo, header]) => ({
    header,
    numFmt: FORMATOS_EXCEL.importe,
    valor: (row: T) => Number(valorCampo(row, campo)) || 0,
  }))

  const secciones: ExcelResumenSeccion[] = (resumen.agrupar ?? []).map(([campo, header]) => {
    const pista = typeof campo === 'string' ? campo : header
    return seccionPorGrupo(rows, {
      titulo: `Por ${header.toLowerCase()}`,
      columna: header,
      clave: (row) => {
        const v = convertir(valorCampo(row, campo), pista)
        return v instanceof Date ? v.toISOString().slice(0, 10) : v
      },
      medidas,
      limite: 25,
    })
  })
  secciones.push(...(resumen.secciones?.(rows) ?? []))

  return { tipo: 'resumen', name: 'Resumen', titulo: `${titulo} — Resumen`, nota, kpis, secciones }
}

/* ============================== Exportación ============================== */

export async function obtenerFilasExcel<F extends object, T>(
  listar: (filters: F) => Promise<PaginatedResult<T[]>>,
  filters: F,
  paginacion: 'limite' | 'tamano' = 'limite',
): Promise<T[]> {
  // La copia evita que una búsqueda/cambio de página durante la descarga
  // mezcle registros correspondientes a distintos filtros.
  const snapshot = { ...filters }
  const primera = await listar({ ...snapshot, pagina: 1, [paginacion]: 500 })
  const rows = [...primera.data]
  const total = primera.meta.total || rows.length
  const limite = primera.meta.limite > 0 ? primera.meta.limite : rows.length || 500
  for (let pagina = 2; pagina <= Math.ceil(total / limite); pagina++) {
    const siguiente = await listar({ ...snapshot, pagina, [paginacion]: limite })
    rows.push(...siguiente.data)
  }
  if (rows.length < total)
    throw new Error('El servidor devolvió un listado incompleto. Vuelve a exportar el reporte.')
  return rows
}

export interface OpcionesExportacion<T> {
  /** Texto bajo el título (por ejemplo, filtros aplicados). */
  nota?: string
  /** Agrega la hoja "Resumen" al inicio del libro. */
  resumen?: ResumenListado<T>
  /** Hojas adicionales (detalle de relaciones, etc.). */
  hojasExtra?: (rows: T[]) => ExcelHoja[]
}

export async function exportarListadoExcel<F extends object, T>(
  options: {
    nombre: string
    listar: (filters: F) => Promise<PaginatedResult<T[]>>
    filtros: F
    campos: readonly CampoExcel<NoInfer<T>>[]
    paginacion?: 'limite' | 'tamano'
    seleccionar?: (row: T) => boolean
  } & OpcionesExportacion<NoInfer<T>>,
): Promise<void> {
  let rows = await obtenerFilasExcel(options.listar, options.filtros, options.paginacion)
  if (options.seleccionar) rows = rows.filter(options.seleccionar)
  await exportarFilasExcel(options.nombre, rows, options.campos, options)
}

function nombreArchivo(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
}

/** Para indicadores y colecciones sin paginación: exporta los datos del filtro cargado. */
export async function exportarFilasExcel<T>(
  nombre: string,
  rows: T[],
  campos: readonly CampoExcel<NoInfer<T>>[],
  opciones: OpcionesExportacion<NoInfer<T>> = {},
): Promise<void> {
  if (!rows.length) {
    toastInfo('No hay registros que coincidan con los filtros actuales')
    return
  }
  const hojaDetalle: ExcelHoja = {
    name: opciones.resumen ? 'Detalle' : nombre,
    titulo: nombre,
    nota: opciones.nota,
    rows,
    columns: columnasListadoExcel(campos),
  }
  const sheets: ExcelHoja[] = [
    ...(opciones.resumen
      ? [construirResumenListado(nombre, rows, campos, opciones.resumen, opciones.nota)]
      : []),
    hojaDetalle,
    ...(opciones.hojasExtra?.(rows) ?? []),
  ]
  await downloadExcelWorkbook({ filename: `${nombreArchivo(nombre)}_${hoyIsoLima()}`, sheets })
}
