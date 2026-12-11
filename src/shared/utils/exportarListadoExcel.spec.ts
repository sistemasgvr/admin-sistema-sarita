import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PaginatedResult } from '@/shared/api/interfaces/api.interface'
vi.mock('@/shared/utils/exportExcel', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/utils/exportExcel')>()),
  downloadExcelWorkbook: vi.fn(),
}))
vi.mock('@/shared/composables/useToast', () => ({ toastInfo: vi.fn() }))
import {
  columnasListadoExcel,
  exportarFilasExcel,
  exportarListadoExcel,
  obtenerFilasExcel,
} from './exportarListadoExcel'
import { downloadExcelWorkbook } from './exportExcel'
import { toastInfo } from '@/shared/composables/useToast'

function page<T>(data: T[], total: number, limite: number): PaginatedResult<T[]> {
  return { data, meta: { pagina: 1, total, limite } }
}

/** Filas de la hoja de detalle del libro descargado. */
function filasDescargadas() {
  const [opciones] = vi.mocked(downloadExcelWorkbook).mock.calls.at(-1)!
  const detalle = opciones.sheets.find((h) => h.tipo !== 'resumen')
  return detalle && 'rows' in detalle ? detalle.rows : undefined
}

const mockList = <T>() =>
  vi.fn<(filters: Record<string, unknown>) => Promise<PaginatedResult<T[]>>>()

describe('reportes simples de listados', () => {
  beforeEach(() => vi.clearAllMocks())

  it('recorre todas las páginas y respeta un límite reducido por el servidor', async () => {
    const listar = mockList<{ id: number }>()
      .mockResolvedValueOnce(page([{ id: 1 }, { id: 2 }], 5, 2))
      .mockResolvedValueOnce(page([{ id: 3 }, { id: 4 }], 5, 2))
      .mockResolvedValueOnce(page([{ id: 5 }], 5, 2))
    const rows = await obtenerFilasExcel(listar, {
      buscar: 'gastos',
      fechaDesde: '2026-10-01',
      pagina: 8,
      limite: 10,
    })
    expect(rows.map((r) => r.id)).toEqual([1, 2, 3, 4, 5])
    expect(listar.mock.calls.map(([f]) => f)).toEqual([
      { buscar: 'gastos', fechaDesde: '2026-10-01', pagina: 1, limite: 500 },
      { buscar: 'gastos', fechaDesde: '2026-10-01', pagina: 2, limite: 2 },
      { buscar: 'gastos', fechaDesde: '2026-10-01', pagina: 3, limite: 2 },
    ])
  })

  it('usa tamano en retenciones y conserva empresa, proveedor y fechas', async () => {
    const listar = mockList<{ numero: string }>()
      .mockResolvedValueOnce(page([{ numero: '000001' }], 2, 1))
      .mockResolvedValueOnce(page([{ numero: '000002' }], 2, 1))
    await exportarListadoExcel({
      nombre: 'Retenciones',
      listar,
      filtros: { idEmpresa: 9, idProveedor: 7, fechaHasta: '2026-10-16', pagina: 4, tamano: 20 },
      paginacion: 'tamano',
      campos: [['numero', 'Número']],
    })
    expect(listar).toHaveBeenNthCalledWith(2, {
      idEmpresa: 9,
      idProveedor: 7,
      fechaHasta: '2026-10-16',
      pagina: 2,
      tamano: 1,
    })
    expect(listar.mock.calls.every(([f]) => !('limite' in f))).toBe(true)
    expect(filasDescargadas()).toEqual([{ numero: '000001' }, { numero: '000002' }])
  })

  it('no mezcla filtros si el usuario cambia la pantalla durante la descarga', async () => {
    const filters = { buscar: 'oxígeno', pagina: 5, limite: 10 }
    const listar = mockList<{ id: number }>()
      .mockImplementationOnce(async () => {
        filters.buscar = 'combustible'
        return page([{ id: 1 }], 2, 1)
      })
      .mockResolvedValueOnce(page([{ id: 2 }], 2, 1))
    await obtenerFilasExcel(listar, filters)
    expect(listar.mock.calls[1]![0].buscar).toBe('oxígeno')
    expect(filters.pagina).toBe(5)
  })

  it('cancela la descarga ante una página fallida', async () => {
    const listar = mockList<{ id: number }>()
      .mockResolvedValueOnce(page([{ id: 1 }], 2, 1))
      .mockRejectedValueOnce(new Error('Sin conexión'))
    await expect(
      exportarListadoExcel({
        nombre: 'Gastos de caja',
        listar,
        filtros: {},
        campos: [['id', 'ID']],
      }),
    ).rejects.toThrow('Sin conexión')
    expect(downloadExcelWorkbook).not.toHaveBeenCalled()
  })

  it('rechaza resultados parciales aunque todas las solicitudes respondan', async () => {
    const listar = mockList<{ id: number }>()
      .mockResolvedValueOnce(page([{ id: 1 }], 2, 1))
      .mockResolvedValueOnce(page([], 2, 1))
    await expect(
      exportarListadoExcel({ nombre: 'Usuarios', listar, filtros: {}, campos: [['id', 'ID']] }),
    ).rejects.toThrow('incompleto')
    expect(downloadExcelWorkbook).not.toHaveBeenCalled()
  })

  it('respeta los filtros locales de la vista sobre todas las páginas', async () => {
    const listar = mockList<{ tipo: string }>().mockResolvedValue(
      page([{ tipo: '01' }, { tipo: 'NV' }], 2, 500),
    )
    await exportarListadoExcel({
      nombre: 'Comprobantes',
      listar,
      filtros: {},
      campos: [['tipo', 'Tipo']],
      seleccionar: (r) => r.tipo !== 'NV',
    })
    expect(filasDescargadas()).toEqual([{ tipo: '01' }])
  })

  it('formatea fecha y hora, códigos de catálogo e importes de un movimiento', () => {
    const row = {
      fecha: '2026-11-04T09:08:00.123456',
      fechaConZona: '2026-11-04T14:08:00.000Z',
      tipo: 'SALIDA_PRESTAMO',
      importe: '125.40',
      sinImporte: null as number | null,
    }
    const [fecha, fechaConZona, tipo, importe, sinImporte] = columnasListadoExcel<typeof row>([
      ['fecha', 'Fecha', 'fechaHora'],
      ['fechaConZona', 'Fecha con zona', 'fechaHora'],
      ['tipo', 'Tipo movimiento', 'lista'],
      ['importe', 'Importe', 'importe'],
      ['sinImporte', 'Sin importe', 'importe'],
    ])
    expect(fecha!.value(row)).toEqual(new Date(Date.UTC(2026, 10, 4, 9, 8)))
    expect(fecha!.numFmt).toBe('dd/mm/yyyy hh:mm')
    expect(fecha!.width).toBeGreaterThanOrEqual(18)
    // 14:08 UTC = 09:08 en Lima.
    expect(fechaConZona!.value(row)).toEqual(new Date(Date.UTC(2026, 10, 4, 9, 8)))
    expect(tipo!.value(row)).toBe('Salida préstamo')
    expect(tipo!.numFmt).toBeUndefined()
    expect(importe!.value(row)).toBe(125.4)
    expect(importe!.numFmt).toBe('#,##0.00')
    expect(sinImporte!.value(row)).toBe('')
  })

  it('no descarga un libro vacío', async () => {
    await exportarFilasExcel('Vacío', [], [])
    expect(toastInfo).toHaveBeenCalledOnce()
    expect(downloadExcelWorkbook).not.toHaveBeenCalled()
  })

  it('conserva documentos/códigos, convierte montos y no incluye campos sin seleccionar', () => {
    const row = {
      numero: '000042',
      documento: '00123456789',
      monto: '125.40',
      estado: false,
      aprobado: true,
      roles: [{ nombre: 'Operador', interno: 'no exportar' }],
      secreto: 'no exportar',
    }
    const columns = columnasListadoExcel<typeof row>([
      ['numero', 'Número'],
      ['documento', 'Documento'],
      ['monto', 'Monto', 'numero'],
      ['estado', 'Estado', 'estado'],
      ['aprobado', 'Aprobado'],
      ['roles', 'Roles'],
    ])
    expect(Object.fromEntries(columns.map((c) => [c.key, c.value(row)]))).toEqual({
      numero: '000042',
      documento: '00123456789',
      monto: 125.4,
      estado: 'Inactivo',
      aprobado: 'Sí',
      roles: 'Operador',
    })
  })

  it('deja vacíos los nulos y no convierte texto inválido en NaN', () => {
    const columns = columnasListadoExcel<{ monto: string | null }>([['monto', 'Monto', 'numero']])
    expect(columns[0]!.value({ monto: null })).toBe('')
    expect(columns[0]!.value({ monto: 'Sin dato' })).toBe('Sin dato')
  })

  it('arma la hoja Resumen con totales de importes y desgloses por grupo', async () => {
    const listar = mockList<{ cliente: string; estado: string; total: number }>().mockResolvedValue(
      page(
        [
          { cliente: 'Ana', estado: 'PAGADO', total: 10 },
          { cliente: 'Ana', estado: 'PENDIENTE_PAGO', total: 5 },
          { cliente: 'Luis', estado: 'PAGADO', total: 20 },
        ],
        3,
        500,
      ),
    )
    await exportarListadoExcel({
      nombre: 'Ventas',
      listar,
      filtros: {},
      campos: [
        ['cliente', 'Cliente'],
        ['estado', 'Estado'],
        ['total', 'Total', 'importe'],
      ],
      resumen: { agrupar: [['estado', 'Estado']] },
    })
    const [opciones] = vi.mocked(downloadExcelWorkbook).mock.calls[0]!
    const resumen = opciones.sheets[0]!
    expect(resumen.tipo).toBe('resumen')
    if (resumen.tipo !== 'resumen') return
    expect(resumen.kpis).toEqual([
      expect.objectContaining({ label: 'Registros', value: 3 }),
      expect.objectContaining({ label: 'Total', value: 35 }),
    ])
    expect(resumen.secciones[0]!.filas).toEqual([
      ['Pagado', 2, 30],
      ['Pendiente pago', 1, 5],
    ])
    expect(opciones.sheets[1]!.name).toBe('Detalle')
  })

  it('admite columnas calculadas y formatea códigos de catálogo sin tocar series o códigos cortos', () => {
    const row = { serie: 'F001', numero: '000042', tipo_recarga: 'RECARGA_PLANTA', unidad: 'NIU' }
    const columns = columnasListadoExcel<typeof row>([
      [(r) => `${r.serie}-${r.numero}`, 'Comprobante'],
      ['tipo_recarga', 'Tipo de recarga'],
      ['unidad', 'Unidad', 'lista'],
    ])
    expect(columns.map((c) => c.value(row))).toEqual(['F001-000042', 'Recarga planta', 'NIU'])
  })
})
