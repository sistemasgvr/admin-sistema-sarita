import { productosService } from '@/modules/productos/articulos/services/productos.service'
import type {
  Producto,
  ProductoListFilters,
} from '@/modules/productos/articulos/interfaces/producto.interface'
import { toastInfo } from '@/shared/composables/useToast'
import { hoyIsoLima } from '@/shared/utils/date'
import { contar, seccionCruzada, seccionPorGrupo } from '@/shared/utils/excelResumen'
import { downloadExcelWorkbook, fetchAllPages, FORMATOS_EXCEL } from '@/shared/utils/exportExcel'

function tipoItem(producto: Producto) {
  if (producto.es_mantenimiento) return 'Taller'
  if (producto.es_servicio) return 'Servicio'
  if (producto.es_gas) return 'Gas'
  return 'Accesorio'
}

const precio = (valor: unknown) => {
  const n = Number(valor)
  return Number.isFinite(n) && n > 0 ? n : null
}

const estado = (p: Producto) => (p.estado === 1 ? 'Activo' : 'Inactivo')

export async function exportarProductosExcel(filters: ProductoListFilters): Promise<void> {
  const rows = await fetchAllPages(productosService.listar, {
    ...filters,
    incluirImagenes: false,
  })

  if (!rows.length) {
    toastInfo('No hay productos que coincidan con los filtros actuales')
    return
  }

  await downloadExcelWorkbook({
    filename: `catalogo_productos_${hoyIsoLima()}`,
    sheets: [
      {
        tipo: 'resumen',
        name: 'Resumen',
        titulo: 'Catálogo de productos — Resumen',
        kpis: [
          { label: 'Productos', value: rows.length, tono: 'info' },
          { label: 'Activos', value: contar(rows, (r) => r.estado === 1), tono: 'exito' },
          { label: 'Inactivos', value: contar(rows, (r) => r.estado !== 1), tono: 'neutro' },
          {
            label: 'Sin precio de venta',
            value: contar(rows, (r) => r.estado === 1 && !precio(r.precio)),
            tono: 'alerta',
            detalle: 'Productos activos con precio 0 o vacío',
          },
        ],
        secciones: [
          seccionCruzada(rows, {
            titulo: 'Productos por categoría y tipo',
            columna: 'Categoría',
            fila: (r) => r.nombre_categoria,
            columnaClave: tipoItem,
            ordenColumnas: ['Gas', 'Accesorio', 'Servicio', 'Taller'],
          }),
          seccionPorGrupo(rows, {
            titulo: 'Productos por subcategoría',
            columna: 'Subcategoría',
            clave: (r) => [r.nombre_categoria, r.nombre_sub_categoria].filter(Boolean).join(' › '),
            ordenarPor: 'nombre',
          }),
          seccionPorGrupo(rows, { titulo: 'Productos por marca', columna: 'Marca', clave: (r) => r.marca, limite: 25 }),
        ],
      },
      {
        name: 'Catálogo',
        titulo: 'Catálogo de productos',
        rows,
        columns: [
          { key: 'codigo', header: 'Código', value: (r) => r.codigo },
          { key: 'nombre', header: 'Producto', value: (r) => r.nombre },
          { key: 'marca', header: 'Marca', value: (r) => r.marca },
          { key: 'presentacion', header: 'Presentación', width: 36, value: (r) => r.presentacion },
          { key: 'categoria', header: 'Categoría', value: (r) => r.nombre_categoria },
          { key: 'subcategoria', header: 'Subcategoría', value: (r) => r.nombre_sub_categoria },
          { key: 'tipo', header: 'Tipo', value: tipoItem },
          { key: 'um', header: 'Unidad', align: 'center', value: (r) => r.nombre_unidad_medida },
          { key: 'ubicacion', header: 'Ubicación', value: (r) => r.codigo_ubicacion },
          { key: 'pc', header: 'Precio compra', numFmt: FORMATOS_EXCEL.importe, value: (r) => precio(r.precio_compra) },
          { key: 'pv', header: 'Precio venta', numFmt: FORMATOS_EXCEL.importe, value: (r) => precio(r.precio) },
          {
            key: 'margen',
            header: 'Margen',
            numFmt: FORMATOS_EXCEL.porcentaje,
            value: (r) => {
              const pv = precio(r.precio)
              const pc = precio(r.precio_compra)
              return pv && pc ? (pv - pc) / pv : null
            },
          },
          { key: 'pg', header: 'Precio garantía', numFmt: FORMATOS_EXCEL.importe, value: (r) => precio(r.precio_garantia) },
          { key: 'estado', header: 'Estado', tono: 'auto', value: estado },
        ],
      },
    ],
  })
}
