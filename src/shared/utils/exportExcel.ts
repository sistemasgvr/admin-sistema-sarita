import type { PaginatedResult } from '@/shared/api/interfaces/api.interface'

/**
 * Motor común de reportes Excel.
 *
 * Todas las hojas comparten el mismo formato:
 *   fila 1  título del reporte
 *   fila 2  fecha de generación, cantidad de registros y nota (filtros)
 *   fila 4  encabezados con color de acento, autofiltro y paneles congelados
 *   datos   filas en cebra, estados coloreados y fila TOTAL opcional (SUBTOTAL, respeta filtros)
 *
 * Las hojas de tipo `resumen` muestran indicadores (tarjetas) y secciones con tablas agrupadas.
 */

export type ExcelValor = string | number | Date | null | undefined
export type ExcelTono = 'exito' | 'alerta' | 'aviso' | 'info' | 'neutro'

export type ExcelColumn<T> = {
  key: string
  header: string
  width?: number
  numFmt?: string
  align?: 'left' | 'center' | 'right'
  /** Agrega el valor a la fila TOTAL de la hoja. */
  total?: 'suma' | 'conteo'
  /** Color del texto/fondo de la celda. 'auto' lo deduce del texto (Activo, Anulado, Vencido...). */
  tono?: 'auto' | ((row: T) => ExcelTono | undefined)
  value: (row: T) => ExcelValor
}

export interface ExcelSheetSpec<T> {
  tipo?: 'tabla'
  name: string
  columns: ExcelColumn<T>[]
  rows: T[]
  /** Título visible en la hoja. Por defecto, el nombre de la hoja. */
  titulo?: string
  /** Texto adicional bajo el título (filtros aplicados, alcance, etc.). */
  nota?: string
  outlineLevel?: (row: T) => number
  bold?: (row: T) => boolean
  /** Por defecto se omiten las columnas sin ningún dato. */
  conservarColumnasVacias?: boolean
}

export interface ExcelKpi {
  label: string
  value: number | string
  numFmt?: string
  tono?: ExcelTono
  detalle?: string
}

export interface ExcelResumenSeccion {
  titulo: string
  nota?: string
  /** La primera columna es la etiqueta; el resto suelen ser números. */
  columnas: { header: string; numFmt?: string }[]
  filas: ExcelValor[][]
  /** Agrega una fila TOTAL sumando las columnas numéricas. */
  total?: boolean
  /** Agrega columna "% del total" calculada sobre la columna indicada (por defecto la última). */
  porcentajeDe?: number
  vacio?: string
}

export interface ExcelResumenSpec {
  tipo: 'resumen'
  name: string
  titulo: string
  nota?: string
  kpis?: ExcelKpi[]
  secciones: ExcelResumenSeccion[]
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- cada hoja puede tener su propio tipo de fila
export type ExcelHoja = ExcelSheetSpec<any> | ExcelResumenSpec

export const REPORT_FONT = 'Segoe UI'
export const REPORT_COLORS = {
  acento: 'FF0D47A1',
  acentoOscuro: 'FF0A3A84',
  acentoSuave: 'FFE3F2FD',
  encabezadoFondo: 'FFFFFFFF',
  encabezadoTexto: 'FF374151', // gray-800
  textoClaro: 'FFFFFFFF',
  bordeClaro: 'FFD1D5DB', // gray-300
  cebra: 'FFF8FAFC',
  exito: 'FF087A38', // success-600
  exitoSuave: 'FFE8F5E9', // success-50
  alerta: 'FFC62828', // sarita-600
  alertaSuave: 'FFFDECEA',
  aviso: 'FF92400E',
  avisoSuave: 'FFFEF3C7',
  gris400: 'FF9CA3AF',
  gris500: 'FF6B7280',
} as const

export const FORMATOS_EXCEL = {
  importe: '#,##0.00',
  cantidad: '#,##0',
  decimal: '#,##0.##########',
  porcentaje: '0.0%',
  fecha: 'dd/mm/yyyy',
  fechaHora: 'dd/mm/yyyy hh:mm',
} as const

const TONOS: Record<ExcelTono, { texto: string; fondo?: string }> = {
  exito: { texto: REPORT_COLORS.exito, fondo: REPORT_COLORS.exitoSuave },
  alerta: { texto: REPORT_COLORS.alerta, fondo: REPORT_COLORS.alertaSuave },
  aviso: { texto: REPORT_COLORS.aviso, fondo: REPORT_COLORS.avisoSuave },
  info: { texto: REPORT_COLORS.acento, fondo: REPORT_COLORS.acentoSuave },
  neutro: { texto: REPORT_COLORS.gris500 },
}

const TONO_ALERTA = /anulad|inactiv|rechaz|vencid|baja|bajo m[ií]nimo|atrasad|observad|error|no enviado|perdid|descuadr|morosa|deuda/i
const TONO_AVISO = /pendiente|por vencer|parcial|proceso|program|tr[aá]nsito|prestad|alquilad|abiert|mantenimiento|reparaci|en cliente|enviado|borrador/i
const TONO_EXITO = /^(activo|activa|vigente|pagad|aceptad|aprobad|completad|cerrad|devuelt|cancelad|finalizad|atendid|ok|lleno|disponible|cobrad|realizad|s[ií]$)/i

/** Deduce el color de un estado a partir de su texto. */
export function tonoPorTexto(texto: unknown): ExcelTono | undefined {
  if (typeof texto !== 'string' || !texto.trim()) return undefined
  const t = texto.trim()
  if (TONO_ALERTA.test(t)) return 'alerta'
  if (TONO_EXITO.test(t)) return 'exito'
  if (TONO_AVISO.test(t)) return 'aviso'
  return undefined
}

const BORDER_COLOR = { argb: 'FFE5E7EB' } // gray-200
const THIN_BORDER = {
  top: { style: 'thin' as const, color: BORDER_COLOR },
  left: { style: 'thin' as const, color: BORDER_COLOR },
  bottom: { style: 'thin' as const, color: BORDER_COLOR },
  right: { style: 'thin' as const, color: BORDER_COLOR },
}

type Worksheet = import('exceljs').Worksheet
type Cell = import('exceljs').Cell

const FILA_ENCABEZADO = 4

function relleno(argb: string) {
  return { type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb } }
}

function fechaGeneracion(): string {
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Lima',
  }).format(new Date())
}

function nombreHojaValido(nombre: string, usados: Set<string>): string {
  const base = nombre.replace(/[\\/*?:[\]]/g, ' ').trim().slice(0, 31) || 'Hoja'
  let candidato = base
  let n = 2
  while (usados.has(candidato.toLowerCase())) {
    const sufijo = ` (${n++})`
    candidato = `${base.slice(0, 31 - sufijo.length)}${sufijo}`
  }
  usados.add(candidato.toLowerCase())
  return candidato
}

function letraColumna(indice: number): string {
  let n = indice
  let s = ''
  while (n > 0) {
    const m = (n - 1) % 26
    s = String.fromCharCode(65 + m) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

function anchoTexto(valor: ExcelValor, numFmt?: string): number {
  if (valor == null || valor === '') return 0
  if (valor instanceof Date) {
    return numFmt === FORMATOS_EXCEL.fechaHora || valor.getUTCHours() || valor.getUTCMinutes() ? 17 : 11
  }
  if (typeof valor === 'number') {
    const texto = numFmt?.includes('0.00') ? valor.toFixed(2) : String(valor)
    return texto.length + Math.floor(texto.length / 3) + 1
  }
  return Math.max(...String(valor).split('\n').map((linea) => linea.length))
}

function escribirTitulo(sheet: Worksheet, titulo: string, detalle: string) {
  const tituloCell = sheet.getCell(1, 1)
  tituloCell.value = titulo
  tituloCell.font = { name: REPORT_FONT, bold: true, size: 15, color: { argb: REPORT_COLORS.acento } }
  sheet.getRow(1).height = 24

  if (detalle) {
    const detalleCell = sheet.getCell(2, 1)
    detalleCell.value = detalle
    detalleCell.font = { name: REPORT_FONT, size: 9, color: { argb: REPORT_COLORS.gris500 } }
  } else {
    sheet.getRow(2).height = 4
  }
  sheet.getRow(3).height = 6
}

function aplicarTono(cell: Cell, tono: ExcelTono | undefined, negrita = false) {
  if (!tono) return
  const estilo = TONOS[tono]
  cell.font = { name: REPORT_FONT, size: 10, bold: negrita || tono !== 'neutro', color: { argb: estilo.texto } }
  if (estilo.fondo) cell.fill = relleno(estilo.fondo)
}

function configurarImpresion(sheet: Worksheet, filaTitulos?: number) {
  sheet.pageSetup = {
    ...sheet.pageSetup,
    orientation: 'landscape',
    paperSize: 9, // A4
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
    ...(filaTitulos ? { printTitlesRow: `${filaTitulos}:${filaTitulos}` } : {}),
  }
}

function addTablaSheet<T>(
  workbook: import('exceljs').Workbook,
  nombre: string,
  specOriginal: ExcelSheetSpec<T>,
) {
  // Valores calculados una sola vez (también sirven para medir el ancho de cada columna).
  const todos = specOriginal.rows.map((row) => specOriginal.columns.map((column) => column.value(row)))
  // Una columna sin ningún dato no aporta al lector: se omite (salvo que se pida conservarla).
  const conDato = specOriginal.columns.map(
    (_, c) =>
      specOriginal.conservarColumnasVacias ||
      todos.length === 0 ||
      todos.some((fila) => fila[c] != null && fila[c] !== ''),
  )
  const spec = { ...specOriginal, columns: specOriginal.columns.filter((_, c) => conDato[c]) }
  const valores = todos.map((fila) => fila.filter((_, c) => conDato[c]))

  const nCols = Math.max(spec.columns.length, 1)
  const sheet = workbook.addWorksheet(nombre, {
    views: [{ state: 'frozen', ySplit: FILA_ENCABEZADO, showGridLines: false }],
  })

  if (spec.outlineLevel) {
    sheet.properties.outlineProperties = { summaryBelow: false, summaryRight: false }
  }

  // La fecha de generación solo va en la hoja Resumen; aquí solo la nota (filtros, aclaraciones).
  escribirTitulo(sheet, spec.titulo ?? spec.name, spec.nota ?? '')

  const anchos = spec.columns.map((column, c) =>
    Math.max(column.header.length * 0.9 + 3, ...valores.map((fila) => anchoTexto(fila[c], column.numFmt) + 2)),
  )
  sheet.columns = spec.columns.map((column, c) => ({
    key: column.key,
    width: column.width ?? Math.min(48, Math.max(9, Math.ceil(anchos[c]!))),
  }))

  const headerRow = sheet.getRow(FILA_ENCABEZADO)
  headerRow.height = 30
  spec.columns.forEach((column, index) => {
    const cell = headerRow.getCell(index + 1)
    cell.value = column.header
    cell.font = { name: REPORT_FONT, bold: true, size: 10, color: { argb: REPORT_COLORS.textoClaro } }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.fill = relleno(REPORT_COLORS.acento)
    cell.border = {
      top: { style: 'thin', color: { argb: REPORT_COLORS.acentoOscuro } },
      left: { style: 'thin', color: { argb: REPORT_COLORS.acentoOscuro } },
      bottom: { style: 'thin', color: { argb: REPORT_COLORS.acentoOscuro } },
      right: { style: 'thin', color: { argb: REPORT_COLORS.acentoOscuro } },
    }
  })

  const primeraFila = FILA_ENCABEZADO + 1
  spec.rows.forEach((row, r) => {
    const excelRow = sheet.getRow(primeraFila + r)
    const negrita = spec.bold?.(row) ?? false
    spec.columns.forEach((column, c) => {
      const value = valores[r]![c]
      const cell = excelRow.getCell(c + 1)
      cell.value = value == null ? '' : value
      cell.border = THIN_BORDER
      cell.font = { name: REPORT_FONT, size: 10, bold: negrita }
      cell.alignment = { vertical: 'top', horizontal: column.align, wrapText: false }
      if (column.numFmt) cell.numFmt = column.numFmt
      else if (value instanceof Date) {
        // Fechas detectadas automáticamente: con hora solo si la tienen.
        cell.numFmt = value.getUTCHours() || value.getUTCMinutes() ? FORMATOS_EXCEL.fechaHora : FORMATOS_EXCEL.fecha
        cell.alignment = { ...cell.alignment, horizontal: column.align ?? 'center' }
      }
      if (r % 2 === 1) cell.fill = relleno(REPORT_COLORS.cebra)
      if (column.tono) {
        const tono = column.tono === 'auto' ? tonoPorTexto(value) : column.tono(row)
        aplicarTono(cell, tono, negrita)
      }
    })

    if (spec.outlineLevel) {
      excelRow.outlineLevel = spec.outlineLevel(row)
    }
  })

  const ultimaFila = primeraFila + spec.rows.length - 1
  const conTotales = spec.columns.some((column) => column.total)
  if (conTotales && spec.rows.length > 0) {
    const totalRow = sheet.getRow(ultimaFila + 1)
    totalRow.height = 20
    spec.columns.forEach((column, c) => {
      const cell = totalRow.getCell(c + 1)
      const letra = letraColumna(c + 1)
      if (column.total) {
        const suma = column.total === 'suma'
        const resultado = valores.reduce((acc, fila) => {
          const v = fila[c]
          if (suma) return acc + (typeof v === 'number' ? v : 0)
          return acc + (v == null || v === '' ? 0 : 1)
        }, 0)
        cell.value = {
          formula: `SUBTOTAL(${suma ? 109 : 103},${letra}${primeraFila}:${letra}${ultimaFila})`,
          result: resultado,
        }
        cell.numFmt = suma ? (column.numFmt ?? FORMATOS_EXCEL.decimal) : FORMATOS_EXCEL.cantidad
      } else if (c === 0) {
        cell.value = 'TOTAL'
      }
      cell.font = { name: REPORT_FONT, size: 10, bold: true, color: { argb: REPORT_COLORS.acentoOscuro } }
      cell.fill = relleno(REPORT_COLORS.acentoSuave)
      cell.border = {
        ...THIN_BORDER,
        top: { style: 'medium', color: { argb: REPORT_COLORS.acento } },
      }
    })
  }

  if (spec.rows.length > 0) {
    sheet.autoFilter = {
      from: { row: FILA_ENCABEZADO, column: 1 },
      to: { row: ultimaFila, column: nCols },
    }
  } else {
    const vacio = sheet.getCell(primeraFila, 1)
    vacio.value = 'Sin registros para los filtros seleccionados'
    vacio.font = { name: REPORT_FONT, italic: true, size: 10, color: { argb: REPORT_COLORS.gris400 } }
  }

  configurarImpresion(sheet, FILA_ENCABEZADO)
}

/* ============================== Hoja de resumen ============================== */

const KPIS_POR_FILA = 4

function addResumenSheet(workbook: import('exceljs').Workbook, nombre: string, spec: ExcelResumenSpec) {
  const sheet = workbook.addWorksheet(nombre, { views: [{ showGridLines: false }] })
  escribirTitulo(
    sheet,
    spec.titulo,
    [`Generado el ${fechaGeneracion()}`, spec.nota].filter(Boolean).join('  ·  '),
  )

  const maxColumnasSeccion = Math.max(
    2,
    ...spec.secciones.map((s) => s.columnas.length + (s.porcentajeDe != null ? 1 : 0)),
  )
  const nColumnas = Math.max(maxColumnasSeccion, Math.min(KPIS_POR_FILA, spec.kpis?.length ?? 0))

  // Ancho: la primera columna lleva las etiquetas de las secciones.
  const etiquetas = spec.secciones.flatMap((s) => s.filas.map((f) => anchoTexto(f[0])))
  const anchoEtiqueta = Math.min(46, Math.max(28, ...etiquetas.map((n) => n + 2)))
  const columnas = [{ width: anchoEtiqueta }]
  for (let c = 2; c <= nColumnas; c++) {
    const enc = spec.secciones.map((s) => s.columnas[c - 1]?.header.length ?? 0)
    const kpi = (spec.kpis ?? []).map((k, i) => (i % KPIS_POR_FILA === c - 1 ? k.label.length : 0))
    columnas.push({ width: Math.min(30, Math.max(16, ...enc.map((n) => n + 3), ...kpi.map((n) => n + 2))) })
  }
  sheet.columns = columnas

  let fila = 4

  // Tarjetas de indicadores: etiqueta arriba, valor grande abajo.
  const kpis = spec.kpis ?? []
  for (let i = 0; i < kpis.length; i += KPIS_POR_FILA) {
    const grupo = kpis.slice(i, i + KPIS_POR_FILA)
    const filaLabel = sheet.getRow(fila)
    const filaValor = sheet.getRow(fila + 1)
    const filaDetalle = sheet.getRow(fila + 2)
    filaValor.height = 26
    const hayDetalle = grupo.some((k) => k.detalle)
    grupo.forEach((kpi, j) => {
      const tono = TONOS[kpi.tono ?? 'info']
      const fondo = tono.fondo ?? REPORT_COLORS.cebra
      const borde = { style: 'thin' as const, color: { argb: REPORT_COLORS.bordeClaro } }
      const label = filaLabel.getCell(j + 1)
      label.value = kpi.label
      label.font = { name: REPORT_FONT, size: 9, bold: true, color: { argb: REPORT_COLORS.gris500 } }
      label.fill = relleno(fondo)
      label.border = { top: { style: 'medium', color: { argb: tono.texto } }, left: borde, right: borde }
      label.alignment = { wrapText: true, vertical: 'top' }

      const valor = filaValor.getCell(j + 1)
      valor.value = kpi.value
      valor.font = { name: REPORT_FONT, size: 16, bold: true, color: { argb: tono.texto } }
      valor.fill = relleno(fondo)
      valor.alignment = { horizontal: 'left', vertical: 'middle' }
      valor.border = { left: borde, right: borde, bottom: hayDetalle ? undefined : borde }
      if (typeof kpi.value === 'number') {
        valor.numFmt = kpi.numFmt ?? (Number.isInteger(kpi.value) ? FORMATOS_EXCEL.cantidad : FORMATOS_EXCEL.importe)
      }

      if (hayDetalle) {
        const detalle = filaDetalle.getCell(j + 1)
        detalle.value = kpi.detalle ?? ''
        detalle.font = { name: REPORT_FONT, size: 8.5, color: { argb: REPORT_COLORS.gris500 } }
        detalle.fill = relleno(fondo)
        detalle.alignment = { wrapText: true, vertical: 'top' }
        detalle.border = { left: borde, right: borde, bottom: borde }
      }
    })
    fila += hayDetalle ? 4 : 3
  }

  for (const seccion of spec.secciones) {
    fila += 1
    const conPorcentaje = seccion.porcentajeDe != null
    const columnasSeccion = conPorcentaje
      ? [...seccion.columnas, { header: '% del total', numFmt: FORMATOS_EXCEL.porcentaje }]
      : seccion.columnas
    const ancho = columnasSeccion.length

    const tituloCell = sheet.getCell(fila, 1)
    tituloCell.value = seccion.titulo.toUpperCase()
    tituloCell.font = { name: REPORT_FONT, bold: true, size: 10.5, color: { argb: REPORT_COLORS.acento } }
    for (let c = 1; c <= ancho; c++) {
      sheet.getCell(fila, c).border = { bottom: { style: 'medium', color: { argb: REPORT_COLORS.acento } } }
    }
    fila += 1
    if (seccion.nota) {
      const notaCell = sheet.getCell(fila, 1)
      notaCell.value = seccion.nota
      notaCell.font = { name: REPORT_FONT, italic: true, size: 9, color: { argb: REPORT_COLORS.gris500 } }
      fila += 1
    }

    const header = sheet.getRow(fila)
    columnasSeccion.forEach((col, c) => {
      const cell = header.getCell(c + 1)
      cell.value = col.header
      cell.font = { name: REPORT_FONT, bold: true, size: 9.5, color: { argb: REPORT_COLORS.acentoOscuro } }
      cell.fill = relleno(REPORT_COLORS.acentoSuave)
      cell.alignment = { horizontal: c === 0 ? 'left' : 'center', vertical: 'middle', wrapText: true }
      cell.border = THIN_BORDER
    })
    fila += 1

    if (!seccion.filas.length) {
      const cell = sheet.getCell(fila, 1)
      cell.value = seccion.vacio ?? 'Sin datos'
      cell.font = { name: REPORT_FONT, italic: true, size: 9.5, color: { argb: REPORT_COLORS.gris400 } }
      fila += 2
      continue
    }

    const indicePct = seccion.porcentajeDe ?? seccion.columnas.length - 1
    const totalPct = seccion.filas.reduce((acc, f) => acc + (typeof f[indicePct] === 'number' ? (f[indicePct] as number) : 0), 0)

    seccion.filas.forEach((datos, r) => {
      const excelRow = sheet.getRow(fila)
      const valoresFila: ExcelValor[] = conPorcentaje
        ? [...datos, totalPct > 0 && typeof datos[indicePct] === 'number' ? (datos[indicePct] as number) / totalPct : '']
        : datos
      valoresFila.forEach((valor, c) => {
        const cell = excelRow.getCell(c + 1)
        cell.value = valor == null ? '' : valor
        cell.font = { name: REPORT_FONT, size: 10 }
        cell.border = THIN_BORDER
        const fmt = columnasSeccion[c]?.numFmt
        if (fmt) cell.numFmt = fmt
        else if (typeof valor === 'number') cell.numFmt = Number.isInteger(valor) ? FORMATOS_EXCEL.cantidad : FORMATOS_EXCEL.importe
        if (r % 2 === 1) cell.fill = relleno(REPORT_COLORS.cebra)
        if (c > 0 && typeof valor === 'string') {
          const tono = tonoPorTexto(valor)
          if (tono) aplicarTono(cell, tono)
        }
      })
      fila += 1
    })

    if (seccion.total) {
      const totalRow = sheet.getRow(fila)
      columnasSeccion.forEach((col, c) => {
        const cell = totalRow.getCell(c + 1)
        if (c === 0) {
          cell.value = 'TOTAL'
        } else if (conPorcentaje && c === columnasSeccion.length - 1) {
          cell.value = totalPct > 0 ? 1 : ''
          cell.numFmt = FORMATOS_EXCEL.porcentaje
        } else {
          const numeros = seccion.filas.map((f) => f[c]).filter((v): v is number => typeof v === 'number')
          if (numeros.length) {
            const suma = numeros.reduce((a, b) => a + b, 0)
            cell.value = suma
            cell.numFmt = col.numFmt ?? (numeros.every(Number.isInteger) ? FORMATOS_EXCEL.cantidad : FORMATOS_EXCEL.importe)
          }
        }
        cell.font = { name: REPORT_FONT, size: 10, bold: true, color: { argb: REPORT_COLORS.acentoOscuro } }
        cell.fill = relleno(REPORT_COLORS.acentoSuave)
        cell.border = { ...THIN_BORDER, top: { style: 'medium', color: { argb: REPORT_COLORS.acento } } }
      })
      fila += 1
    }
    fila += 1
  }

  configurarImpresion(sheet)
  sheet.pageSetup.orientation = 'portrait'
}

/* ============================== Descarga ============================== */

export async function construirLibroExcel(options: { sheets: ExcelHoja[] }) {
  const ExcelJS = (await import('exceljs')).default
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Sistema Sarita'
  workbook.created = new Date()

  const usados = new Set<string>()
  for (const sheetSpec of options.sheets) {
    const nombre = nombreHojaValido(sheetSpec.name, usados)
    if (sheetSpec.tipo === 'resumen') addResumenSheet(workbook, nombre, sheetSpec)
    else addTablaSheet(workbook, nombre, sheetSpec)
  }
  return workbook
}

export async function downloadExcelWorkbook(options: { filename: string; sheets: ExcelHoja[] }) {
  const workbook = await construirLibroExcel(options)
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = options.filename.endsWith('.xlsx') ? options.filename : `${options.filename}.xlsx`
  link.click()
  URL.revokeObjectURL(url)
}

/** Recorre todas las páginas de un listado paginado con los filtros indicados. */
export async function fetchAllPages<F extends { pagina?: number; limite?: number }, X>(
  listar: (filters: F) => Promise<PaginatedResult<X[]>>,
  baseFilters: F,
  pageSize = 500,
): Promise<X[]> {
  const primera = await listar({ ...baseFilters, pagina: 1, limite: pageSize })
  const registros = [...primera.data]
  const totalPaginas = Math.ceil((primera.meta.total || registros.length) / pageSize)

  for (let pagina = 2; pagina <= totalPaginas; pagina++) {
    const siguiente = await listar({ ...baseFilters, pagina, limite: pageSize })
    registros.push(...siguiente.data)
  }

  return registros
}

/** Atajo para exportar una sola hoja. */
export async function downloadExcel<T>(options: {
  filename: string
  sheetName?: string
  titulo?: string
  nota?: string
  columns: ExcelColumn<T>[]
  rows: T[]
  resumen?: ExcelResumenSpec
  outlineLevel?: (row: T) => number
  bold?: (row: T) => boolean
}) {
  const tabla: ExcelSheetSpec<T> = {
    name: options.sheetName || 'Datos',
    titulo: options.titulo,
    nota: options.nota,
    columns: options.columns,
    rows: options.rows,
    outlineLevel: options.outlineLevel,
    bold: options.bold,
  }
  return downloadExcelWorkbook({
    filename: options.filename,
    sheets: options.resumen ? [options.resumen, tabla] : [tabla],
  })
}
