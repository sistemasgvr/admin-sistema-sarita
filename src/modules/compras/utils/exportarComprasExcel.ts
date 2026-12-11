import { comprasService } from '@/modules/compras/services/compras.service'
import type { Compra, CompraListFilters } from '@/modules/compras/interfaces/compra.interface'
import { toastInfo } from '@/shared/composables/useToast'
import { hoyIsoLima } from '@/shared/utils/date'
import { contar, seccionCruzada, seccionPorGrupo, sumar } from '@/shared/utils/excelResumen'
import {
  downloadExcelWorkbook,
  fetchAllPages,
  FORMATOS_EXCEL,
  type ExcelHoja,
} from '@/shared/utils/exportExcel'
import { columnasListadoExcel, textoLista, type CampoExcel } from '@/shared/utils/exportarListadoExcel'

const comprobante = (c: { serie?: string | null; numero?: string | null }) =>
  [c.serie?.trim(), c.numero?.trim()].filter(Boolean).join('-')

export function crearHojasCompras(compras: Compra[]) {
  const cabeceras = compras.map(({ cabecera: c }) => ({
    ...c,
    comprobante: comprobante(c),
    tiene_comprobante: Boolean(c.serie?.trim() && c.numero?.trim() && c.fecha_emision),
  }))
  const relacionadas = compras.map(({ cabecera: c, ...compra }) => ({
    ...compra,
    origen: {
      comprobante: comprobante(c),
      fecha_gasto: c.fecha,
      fecha_emision: c.fecha_emision,
      proveedor: c.proveedor,
      proveedor_documento: c.proveedor_documento,
      moneda: c.moneda,
    },
  }))
  type Origen = (typeof relacionadas)[number]['origen']
  const origen: CampoExcel<Origen>[] = [
    ['comprobante', 'Comprobante', 'texto'],
    ['fecha_gasto', 'Fecha gasto', 'fecha'],
    ['fecha_emision', 'Fecha emisión', 'fecha'],
    ['proveedor', 'Proveedor'],
    ['proveedor_documento', 'RUC / documento', 'texto'],
    ['moneda', 'Moneda', 'lista'],
  ]
  const detalles = relacionadas.flatMap(({ origen, detalle }) =>
    detalle.map((d) => ({ ...origen, ...d })),
  )
  const cuentas = relacionadas.flatMap(({ origen, cuenta_por_pagar: c }) =>
    c ? [{ ...origen, ...c }] : [],
  )
  const cuotas = relacionadas.flatMap(({ origen, cuenta_por_pagar: c }) =>
    c ? c.cuotas.map((cuota) => ({ ...origen, ...cuota })) : [],
  )
  return [
    {
      name: 'Compras',
      titulo: 'Compras',
      rows: cabeceras,
      columns: columnasListadoExcel<(typeof cabeceras)[number]>([
        ['tipo_comprobante', 'Tipo de comprobante'],
        ['comprobante', 'Comprobante', 'texto'],
        ['tiene_comprobante', 'Tiene comprobante', 'siNo'],
        ['fecha', 'Fecha gasto', 'fecha'],
        ['fecha_emision', 'Fecha emisión', 'fecha'],
        ['proveedor', 'Proveedor'],
        ['proveedor_documento', 'RUC / documento', 'texto'],
        ['tipo_registro', 'Tipo de registro', 'lista'],
        ['categoria_gasto', 'Categoría de gasto', 'lista'],
        ['sucursal', 'Sucursal'],
        ['almacen', 'Almacén'],
        ['moneda', 'Moneda', 'lista'],
        ['condicion_pago', 'Condición de pago'],
        ['sub_total', 'Subtotal', 'importe'],
        ['igv', 'IGV', 'importe'],
        ['total_importe', 'Total', 'importe'],
        ['estado_pago', 'Estado de pago', 'lista'],
        ['afecta_inventario', 'Afecta inventario', 'siNo'],
        ['declarar_sunat', 'Declarar SUNAT', 'siNo'],
        ['numero_recarga_planta', 'Recarga de planta', 'texto'],
        ['glosa', 'Glosa'],
        ['estado', 'Estado', 'anulacion'],
      ]),
    },
    {
      name: 'Detalle',
      titulo: 'Detalle de compras (productos)',
      rows: detalles,
      columns: columnasListadoExcel<(typeof detalles)[number]>([
        ...origen,
        ['item', 'Ítem', 'numero'],
        ['codigo_producto', 'Código producto', 'texto'],
        ['nombre_producto', 'Producto'],
        ['descripcion', 'Descripción'],
        ['unidad_medida', 'Unidad'],
        ['almacen', 'Almacén'],
        ['cantidad', 'Cantidad', 'numero'],
        ['precio_unitario', 'Precio unitario', 'precio'],
        ['importe', 'Importe', 'importe'],
        ['clasificacion_gasto', 'Clasificación de gasto', 'lista'],
        ['afecta_stock', 'Afecta stock', 'siNo'],
        ['es_gas', 'Es gas', 'siNo'],
        ['fecha_pago', 'Fecha de pago', 'fecha'],
        ['estado', 'Estado', 'anulacion'],
      ]),
    },
    {
      name: 'Cuentas por pagar',
      titulo: 'Cuentas por pagar de las compras',
      rows: cuentas,
      columns: columnasListadoExcel<(typeof cuentas)[number]>([
        ...origen,
        ['descripcion', 'Descripción'],
        ['numero_cuotas_total', 'N° de cuotas', 'numero'],
        ['fecha_vencimiento', 'Vencimiento', 'fecha'],
        ['monto_pendiente', 'Monto de la cuenta', 'importe'],
        ['monto_abonado', 'Abonado', 'importe'],
        ['saldo', 'Saldo', 'importe'],
      ]),
    },
    {
      name: 'Cuotas',
      titulo: 'Cuotas por pagar',
      rows: cuotas,
      columns: columnasListadoExcel<(typeof cuotas)[number]>([
        ...origen,
        ['numero_cuota', 'N° cuota', 'numero'],
        ['fecha_vencimiento', 'Vencimiento', 'fecha'],
        ['monto_pendiente', 'Monto de la cuota', 'importe'],
        ['monto_abonado', 'Abonado', 'importe'],
        ['saldo', 'Saldo', 'importe'],
      ]),
    },
  ] as const
}

export function crearResumenCompras(compras: Compra[]): ExcelHoja {
  const IMPORTE = FORMATOS_EXCEL.importe
  const activas = compras.map((c) => c.cabecera).filter((c) => Number(c.estado) !== 0)
  const total = (c: (typeof activas)[number]) => Number(c.total_importe) || 0
  const moneda = (c: (typeof activas)[number]) => textoLista(c.moneda) || 'Sin moneda'
  const medidas = [{ header: 'Total', numFmt: IMPORTE, valor: total }]
  const detalles = compras
    .filter((c) => Number(c.cabecera.estado) !== 0)
    .flatMap((c) => c.detalle)
  const saldoPorPagar = sumar(compras, (c) => c.cuenta_por_pagar?.saldo)
  const monedas = new Set(activas.map(moneda))

  return {
    tipo: 'resumen',
    name: 'Resumen',
    titulo: 'Compras — Resumen',
    nota: monedas.size > 1 ? 'Hay compras en distintas monedas: revise los totales por moneda.' : undefined,
    kpis: [
      { label: 'Compras', value: activas.length, tono: 'info', detalle: `${compras.length - activas.length} anuladas (no se suman)` },
      { label: 'Total comprado', value: sumar(activas, (c) => c.total_importe), numFmt: IMPORTE, tono: 'exito' },
      { label: 'IGV', value: sumar(activas, (c) => c.igv), numFmt: IMPORTE, tono: 'info' },
      { label: 'Saldo por pagar', value: saldoPorPagar, numFmt: IMPORTE, tono: saldoPorPagar > 0 ? 'alerta' : 'exito' },
      {
        label: 'Sin comprobante',
        value: contar(activas, (c) => !(c.serie?.trim() && c.numero?.trim() && c.fecha_emision)),
        tono: 'aviso',
        detalle: 'Compras pendientes de registrar su comprobante',
      },
    ],
    secciones: [
      ...(monedas.size > 1
        ? [seccionPorGrupo(activas, { titulo: 'Por moneda', columna: 'Moneda', clave: moneda, conteo: 'Compras', medidas })]
        : []),
      seccionPorGrupo(activas, {
        titulo: 'Por proveedor',
        columna: 'Proveedor',
        clave: (c) => c.proveedor,
        conteo: 'Compras',
        medidas,
        ordenarPor: 'medida',
        limite: 30,
      }),
      seccionPorGrupo(activas, {
        titulo: 'Por categoría de gasto',
        columna: 'Categoría de gasto',
        clave: (c) => textoLista(c.categoria_gasto),
        conteo: 'Compras',
        medidas,
        ordenarPor: 'medida',
      }),
      seccionPorGrupo(activas, {
        titulo: 'Por estado de pago',
        columna: 'Estado de pago',
        clave: (c) => textoLista(c.estado_pago),
        conteo: 'Compras',
        medidas,
      }),
      seccionPorGrupo(activas, {
        titulo: 'Por tipo de registro',
        columna: 'Tipo de registro',
        clave: (c) => textoLista(c.tipo_registro),
        conteo: 'Compras',
        medidas,
      }),
      seccionCruzada(activas, {
        titulo: 'Total comprado por mes y sucursal',
        columna: 'Mes',
        fila: (c) => String(c.fecha ?? '').slice(0, 7),
        columnaClave: (c) => c.sucursal,
        valor: total,
        numFmt: IMPORTE,
      }),
      seccionPorGrupo(detalles, {
        titulo: 'Productos más comprados',
        columna: 'Producto',
        clave: (d) => [d.codigo_producto, d.nombre_producto].filter(Boolean).join(' — '),
        conteo: 'Líneas',
        medidas: [
          { header: 'Cantidad', numFmt: '#,##0.##', valor: (d) => Number(d.cantidad) || 0 },
          { header: 'Importe', numFmt: IMPORTE, valor: (d) => Number(d.importe) || 0 },
        ],
        limite: 30,
      }),
    ],
  }
}

export async function exportarComprasExcel(filters: CompraListFilters): Promise<void> {
  const rows = await fetchAllPages(comprasService.listar, { ...filters })
  if (!rows.length) {
    toastInfo('No hay compras que coincidan con los filtros actuales')
    return
  }
  // Limita la carga y conserva el orden. Cualquier error cancela la descarga
  // para evitar entregar un reporte incompleto.
  const compras: Compra[] = []
  for (let i = 0; i < rows.length; i += 5) {
    compras.push(
      ...(await Promise.all(rows.slice(i, i + 5).map((r) => comprasService.obtenerPorId(r.id)))),
    )
  }
  await downloadExcelWorkbook({
    filename: `compras_${hoyIsoLima()}`,
    sheets: [crearResumenCompras(compras), ...crearHojasCompras(compras)],
  })
}
