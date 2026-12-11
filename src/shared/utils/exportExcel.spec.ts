import ExcelJS from 'exceljs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadExcel, downloadExcelWorkbook, REPORT_COLORS, type ExcelHoja } from './exportExcel'
import { columnasListadoExcel } from './exportarListadoExcel'
import { seccionCruzada } from './excelResumen'

/** Genera el libro real y lo vuelve a abrir, para validar lo que recibe Excel. */
async function generarLibro(generar: () => Promise<void>) {
  let contenido: ArrayBuffer | undefined
  vi.stubGlobal(
    'Blob',
    class {
      constructor(partes: ArrayBuffer[]) {
        contenido = partes[0]
      }
    },
  )
  vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined })
  vi.stubGlobal('document', { createElement: () => ({ click: () => undefined }) })

  await generar()

  const libro = new ExcelJS.Workbook()
  await libro.xlsx.load(contenido!)
  return libro
}

async function generarHoja<T>(rows: T[], columns: ReturnType<typeof columnasListadoExcel<T>>) {
  const libro = await generarLibro(() => downloadExcel({ filename: 'prueba', rows, columns }))
  return libro.worksheets[0]!
}

describe('downloadExcel', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('escribe título, encabezado con color, fecha real e importe numérico', async () => {
    const row = { fecha: '2026-11-04T09:08:00', total: '1250.5', vacio: null as number | null }
    const hoja = await generarHoja(
      [row],
      columnasListadoExcel<typeof row>([
        ['fecha', 'Fecha', 'fechaHora'],
        ['total', 'Total', 'importe'],
        ['vacio', 'Línea', 'importe'],
      ]),
    )

    expect(hoja.getCell('A1').value).toBe('Datos')
    // La fecha de generación y el conteo solo van en la hoja Resumen.
    expect(hoja.getCell('A2').value).toBeFalsy()

    const header = hoja.getCell('A4')
    expect(header.value).toBe('Fecha')
    expect((header.fill as ExcelJS.FillPattern).fgColor?.argb).toBe(REPORT_COLORS.acento)
    expect(hoja.autoFilter).toBeTruthy()

    const fecha = hoja.getCell('A5')
    expect(fecha.value).toBeInstanceOf(Date)
    expect((fecha.value as Date).toISOString()).toBe('2026-11-04T09:08:00.000Z')
    expect(fecha.numFmt).toBe('dd/mm/yyyy hh:mm')
    expect(fecha.font?.name).toBe('Segoe UI')

    expect(hoja.getCell('B5').value).toBe(1250.5)
    expect(hoja.getCell('B5').numFmt).toBe('#,##0.00')
    expect(hoja.getCell('C5').value).toBeFalsy()

    // Fila TOTAL con SUBTOTAL: se recalcula al filtrar en Excel.
    expect(hoja.getCell('A6').value).toBe('TOTAL')
    const total = hoja.getCell('B6').value as ExcelJS.CellFormulaValue
    expect(total.formula).toBe('SUBTOTAL(109,B5:B5)')
    expect(total.result).toBe(1250.5)
  })

  it('colorea estados y da formato de fecha a fechas detectadas', async () => {
    const rows = [
      { estado: 'ANULADO', fecha_emision: '2026-10-01' },
      { estado: 'ACTIVO', fecha_emision: '2026-10-02' },
    ]
    const hoja = await generarHoja(
      rows,
      columnasListadoExcel<(typeof rows)[number]>([
        ['estado', 'Estado'],
        ['fecha_emision', 'Emisión'],
      ]),
    )
    expect(hoja.getCell('A5').value).toBe('Anulado')
    expect(hoja.getCell('A5').font?.color?.argb).toBe(REPORT_COLORS.alerta)
    expect(hoja.getCell('A6').font?.color?.argb).toBe(REPORT_COLORS.exito)
    expect(hoja.getCell('B5').value).toBeInstanceOf(Date)
    expect(hoja.getCell('B5').numFmt).toBe('dd/mm/yyyy')
  })

  it('arma la hoja resumen con indicadores y tabla cruzada con totales', async () => {
    const cilindros = [
      { tipo: '10 m³', propietario: 'Empresa' },
      { tipo: '10 m³', propietario: 'Empresa' },
      { tipo: '10 m³', propietario: 'Cliente' },
      { tipo: '6 m³', propietario: 'Empresa' },
    ]
    const hojas: ExcelHoja[] = [
      {
        tipo: 'resumen',
        name: 'Resumen',
        titulo: 'Cilindros',
        kpis: [{ label: 'Total de cilindros', value: 4 }],
        secciones: [
          seccionCruzada(cilindros, {
            titulo: 'Por tipo y propietario',
            columna: 'Tipo',
            fila: (r) => r.tipo,
            columnaClave: (r) => r.propietario,
            ordenColumnas: ['Empresa', 'Planta', 'Cliente'],
          }),
        ],
      },
    ]
    const libro = await generarLibro(() => downloadExcelWorkbook({ filename: 'x', sheets: hojas }))
    const hoja = libro.getWorksheet('Resumen')!
    const filas: unknown[][] = []
    hoja.eachRow((row) => filas.push((row.values as unknown[]).slice(1)))
    expect(filas).toContainEqual(['Total de cilindros'])
    expect(filas).toContainEqual([4])
    expect(filas).toContainEqual(['Tipo', 'Empresa', 'Cliente', 'Total'])
    expect(filas).toContainEqual(['10 m³', 2, 1, 3])
    expect(filas).toContainEqual(['6 m³', 1, '', 1])
    expect(filas).toContainEqual(['TOTAL', 3, 1, 4])
  })
})
