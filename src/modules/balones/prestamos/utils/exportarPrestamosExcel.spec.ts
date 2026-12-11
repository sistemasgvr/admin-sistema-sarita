import ExcelJS from 'exceljs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('@/modules/balones/prestamos/services/prestamos.service', () => ({
  prestamosService: { listar: vi.fn() },
}))
vi.mock('@/modules/balones/prestamos/services/prestamos-detalle.service', () => ({
  prestamosDetalleService: { listar: vi.fn() },
}))
vi.mock('@/modules/finanzas/services/finanzas.service', () => ({
  finanzasService: { listarGarantias: vi.fn() },
}))
vi.mock('@/shared/composables/useToast', () => ({ toastInfo: vi.fn() }))
import { exportarPrestamosExcel } from './exportarPrestamosExcel'
import { prestamosService } from '@/modules/balones/prestamos/services/prestamos.service'
import { prestamosDetalleService } from '@/modules/balones/prestamos/services/prestamos-detalle.service'
import { finanzasService } from '@/modules/finanzas/services/finanzas.service'

const pagina = <T>(data: T[]) => ({ data, meta: { pagina: 1, total: data.length, limite: 500 } })

async function generar() {
  let contenido: ArrayBuffer | undefined
  vi.stubGlobal('Blob', class { constructor(p: ArrayBuffer[]) { contenido = p[0] } })
  vi.stubGlobal('URL', { createObjectURL: () => 'x', revokeObjectURL: () => undefined })
  vi.stubGlobal('document', { createElement: () => ({ click: () => undefined }) })
  await exportarPrestamosExcel({ idCliente: 5 })
  const libro = new ExcelJS.Workbook()
  await libro.xlsx.load(contenido!)
  return libro
}

/** Filas de datos de una hoja (desde el encabezado en la fila 4), como objetos por encabezado. */
function filas(hoja: ExcelJS.Worksheet) {
  const headers = (hoja.getRow(4).values as unknown[]).slice(1) as string[]
  const out: Record<string, unknown>[] = []
  hoja.eachRow((row, n) => {
    if (n <= 4) return
    const v = (row.values as unknown[]).slice(1)
    out.push(Object.fromEntries(headers.map((h, i) => {
      const x = v[i] as { result?: unknown } | unknown
      return [h, x && typeof x === 'object' && 'result' in x ? x.result : x]
    })))
  })
  return { headers, out }
}

describe('Excel de préstamos', () => {
  beforeEach(() => {
    vi.mocked(prestamosService.listar).mockResolvedValue(
      pagina([
        { id: 1, numero_prestamo: 'P-001', nombre_cliente: 'Clínica Sol', nombre_estado: 'ACTIVO', estado: 1, fecha_creacion: '', total_detalles: 3, total_garantias: 1 },
        { id: 2, numero_prestamo: 'P-002', nombre_cliente: 'Taller Ríos', nombre_estado: 'DEVUELTO', estado: 1, fecha_creacion: '', total_detalles: 1, total_garantias: 0 },
      ]) as never,
    )
    vi.mocked(prestamosDetalleService.listar).mockResolvedValue(
      pagina([
        { id: 10, id_prestamo: 1, codigo_balon: 'C-01', rol: 'ENTREGADO', estado: 1, fecha_creacion: '' },
        { id: 11, id_prestamo: 1, codigo_balon: 'C-02', rol: 'ENTREGADO', fecha_devolucion: '2026-11-01', estado: 1, fecha_creacion: '' },
        { id: 12, id_prestamo: 1, codigo_balon: 'CLI-9', rol: 'GARANTIA', estado: 1, fecha_creacion: '' },
        { id: 13, id_prestamo: 2, codigo_balon: 'C-03', rol: 'ENTREGADO', fecha_devolucion: '2026-10-01', estado: 1, fecha_creacion: '' },
        { id: 99, id_prestamo: 77, codigo_balon: 'OTRO', rol: 'ENTREGADO', estado: 1, fecha_creacion: '' },
      ]) as never,
    )
    vi.mocked(finanzasService.listarGarantias).mockResolvedValue(
      pagina([
        { id: 5, id_cliente: 5, id_prestamo: 1, nombre_cliente: 'Clínica Sol', monto_cobrado: 300, monto_devuelto: 0, monto_saldo: 300, fecha_registro: '2026-10-05', estado: 1 },
        { id: 6, id_cliente: 5, id_prestamo: null, monto_cobrado: 50, monto_devuelto: 0, monto_saldo: 50, fecha_registro: '2026-10-05', estado: 1 },
      ]) as never,
    )
  })
  afterEach(() => vi.unstubAllGlobals())

  it('separa cilindros prestados y en garantía, y muestra el monto de la garantía', async () => {
    const libro = await generar()
    expect(libro.worksheets.map((h) => h.name)).toEqual(['Resumen', 'Préstamos', 'Cilindros', 'Garantías'])
    expect(finanzasService.listarGarantias).toHaveBeenCalledWith(expect.objectContaining({ idCliente: 5 }))

    const { headers, out } = filas(libro.getWorksheet('Préstamos')!)
    // Columnas sin datos en el listado (proveedor, almacén, observación) no se exportan.
    expect(headers).not.toContain('Proveedor')
    expect(headers).not.toContain('Almacén')
    expect(out[0]).toMatchObject({
      'N° préstamo': 'P-001',
      'Cilindros prestados': 2,
      'Pendientes de devolver': 1,
      'Códigos prestados': 'C-01, C-02',
      'Cilindros en garantía': 1,
      'Códigos en garantía': 'CLI-9',
      'Garantía cobrada (S/)': 300,
      'Saldo de garantía (S/)': 300,
    })
    expect(out[1]).toMatchObject({ 'Cilindros prestados': 1, 'Pendientes de devolver': 0 })

    const cilindros = filas(libro.getWorksheet('Cilindros')!).out
    expect(cilindros.filter((f) => f['N° préstamo'])).toHaveLength(4) // excluye el préstamo 77
    expect(cilindros.find((f) => f['Código cilindro'] === 'CLI-9')).toMatchObject({ 'Tipo de línea': 'Cilindro en garantía' })

    const garantias = filas(libro.getWorksheet('Garantías')!).out
    expect(garantias.filter((f) => f['N° préstamo'] && f['N° préstamo'] !== 'TOTAL')).toEqual([
      expect.objectContaining({ 'N° préstamo': 'P-001', 'Cobrado (S/)': 300, 'Saldo (S/)': 300 }),
    ])
  })
})
