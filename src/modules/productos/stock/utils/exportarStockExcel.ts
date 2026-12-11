import { stockService } from '@/modules/productos/stock/services/stock.service'
import type { StockListFilters } from '@/modules/productos/stock/interfaces/stock.interface'
import { toastInfo } from '@/shared/composables/useToast'
import { hoyIsoLima } from '@/shared/utils/date'
import { contar, seccionPorGrupo } from '@/shared/utils/excelResumen'
import { downloadExcelWorkbook, fetchAllPages, type ExcelColumn } from '@/shared/utils/exportExcel'

type StockRow = Awaited<ReturnType<typeof stockService.listar>>['data'][number]

const saldo = (r: StockRow) => Number(r.stock ?? 0)
const minimo = (r: StockRow) => Number(r.stock_minimo ?? 0)
const alerta = (r: StockRow) => (saldo(r) <= 0 ? 'Sin stock' : r.bajo_minimo ? 'Bajo mínimo' : 'Normal')

const columnas: ExcelColumn<StockRow>[] = [
  { key: 'almacen', header: 'Almacén', value: (r) => r.nombre_almacen },
  { key: 'sucursal', header: 'Sucursal', value: (r) => r.nombre_sucursal },
  { key: 'codigo', header: 'Código', value: (r) => r.codigo_producto },
  { key: 'producto', header: 'Producto', value: (r) => r.nombre_producto },
  { key: 'categoria', header: 'Categoría', value: (r) => r.nombre_categoria },
  { key: 'subcategoria', header: 'Subcategoría', value: (r) => r.nombre_sub_categoria },
  { key: 'um', header: 'Unidad', align: 'center', value: (r) => r.nombre_unidad_medida },
  { key: 'saldo', header: 'Stock actual', numFmt: '#,##0.##', total: 'suma', value: saldo },
  { key: 'minimo', header: 'Stock mínimo', numFmt: '#,##0.##', value: minimo },
  {
    key: 'faltante',
    header: 'Faltante para el mínimo',
    numFmt: '#,##0.##',
    total: 'suma',
    value: (r) => (minimo(r) > saldo(r) ? minimo(r) - saldo(r) : null),
  },
  {
    key: 'alerta',
    header: 'Alerta',
    tono: (r) => (alerta(r) === 'Normal' ? 'exito' : alerta(r) === 'Sin stock' ? 'alerta' : 'aviso'),
    value: alerta,
  },
  { key: 'estado', header: 'Estado', tono: 'auto', value: (r) => (r.estado === 1 ? 'Activo' : 'Inactivo') },
]

export async function exportarStockExcel(filters: StockListFilters): Promise<void> {
  const rows = await fetchAllPages(stockService.listar, filters)

  if (!rows.length) {
    toastInfo('No hay stock que coincida con los filtros actuales')
    return
  }

  const criticos = rows
    .filter((r) => alerta(r) !== 'Normal')
    .sort((a, b) => saldo(a) - minimo(a) - (saldo(b) - minimo(b)))
  const medidas = [{ header: 'Stock total', numFmt: '#,##0.##', valor: saldo }]

  await downloadExcelWorkbook({
    filename: `stock_accesorios_${hoyIsoLima()}`,
    sheets: [
      {
        tipo: 'resumen',
        name: 'Resumen',
        titulo: 'Stock de accesorios — Resumen',
        kpis: [
          { label: 'Productos en almacén', value: rows.length, tono: 'info' },
          { label: 'Unidades en stock', value: rows.reduce((a, r) => a + saldo(r), 0), tono: 'exito', numFmt: '#,##0.##' },
          { label: 'Bajo mínimo', value: contar(rows, (r) => alerta(r) === 'Bajo mínimo'), tono: 'aviso' },
          { label: 'Sin stock', value: contar(rows, (r) => alerta(r) === 'Sin stock'), tono: 'alerta' },
        ],
        secciones: [
          seccionPorGrupo(rows, {
            titulo: 'Stock por almacén',
            columna: 'Almacén',
            clave: (r) => r.nombre_almacen,
            conteo: 'Productos',
            medidas,
          }),
          seccionPorGrupo(rows, {
            titulo: 'Stock por categoría',
            columna: 'Categoría',
            clave: (r) => r.nombre_categoria,
            conteo: 'Productos',
            medidas,
          }),
          {
            titulo: 'Productos a reponer',
            nota: 'Productos sin stock o por debajo de su stock mínimo, del más crítico al menos crítico.',
            columnas: [
              { header: 'Producto' },
              { header: 'Almacén' },
              { header: 'Stock actual', numFmt: '#,##0.##' },
              { header: 'Stock mínimo', numFmt: '#,##0.##' },
              { header: 'Alerta' },
            ],
            filas: criticos.map((r) => [
              [r.codigo_producto, r.nombre_producto].filter(Boolean).join(' — '),
              r.nombre_almacen,
              saldo(r),
              minimo(r),
              alerta(r),
            ]),
            vacio: 'Ningún producto está por debajo de su mínimo.',
          },
        ],
      },
      { name: 'Stock', titulo: 'Stock de accesorios por almacén', rows, columns: columnas },
    ],
  })
}
