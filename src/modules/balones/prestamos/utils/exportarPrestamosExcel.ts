import { prestamosService } from '@/modules/balones/prestamos/services/prestamos.service'
import { prestamosDetalleService } from '@/modules/balones/prestamos/services/prestamos-detalle.service'
import type { Prestamo, PrestamoListFilters } from '@/modules/balones/prestamos/interfaces/prestamo.interface'
import type { PrestamoDetalle } from '@/modules/balones/prestamos/interfaces/prestamo-detalle.interface'
import { finanzasService } from '@/modules/finanzas/services/finanzas.service'
import type { Garantia } from '@/modules/finanzas/interfaces/garantia.interface'
import { toastInfo } from '@/shared/composables/useToast'
import { hoyIsoLima } from '@/shared/utils/date'
import { diasHasta, seccionCruzada, seccionPorGrupo, sumar } from '@/shared/utils/excelResumen'
import { downloadExcelWorkbook, FORMATOS_EXCEL, type ExcelColumn } from '@/shared/utils/exportExcel'
import { fechaExcel, obtenerFilasExcel, textoLista } from '@/shared/utils/exportarListadoExcel'

/**
 * Reporte de préstamos de cilindros.
 *
 * Cada préstamo tiene dos clases de líneas de cilindro (columna `rol`):
 *  - ENTREGADO: cilindro de la empresa que se lleva el cliente ("cilindro prestado").
 *  - GARANTIA: cilindro propio que el cliente deja como respaldo ("cilindro en garantía").
 * Aparte, la garantía en dinero se registra en finanzas (ven_garantia) con su monto.
 */

const IMPORTE = FORMATOS_EXCEL.importe
const CANTIDAD = FORMATOS_EXCEL.cantidad

const esGarantia = (d: PrestamoDetalle) => (d.rol ?? '').toUpperCase() === 'GARANTIA'
const rolTexto = (d: PrestamoDetalle) => (esGarantia(d) ? 'Cilindro en garantía' : 'Cilindro prestado')

function situacion(d: PrestamoDetalle): string {
  if (d.fecha_devolucion) return 'Devuelto'
  const dias = diasHasta(d.fecha_vencimiento)
  if (dias != null && dias < 0) return 'Vencido sin devolver'
  return 'Pendiente de devolución'
}

const guia = (serie?: string | null, numero?: string | null) => [serie, numero].filter(Boolean).join('-')

function agruparPorCliente(prestamos: Prestamo[]): Map<string, Prestamo[]> {
  const grupos = new Map<string, Prestamo[]>()
  for (const p of prestamos) {
    const clave = p.nombre_cliente || 'Sin cliente'
    grupos.set(clave, [...(grupos.get(clave) ?? []), p])
  }
  return grupos
}

interface ResumenPrestamo {
  prestados: PrestamoDetalle[]
  enGarantia: PrestamoDetalle[]
  garantias: Garantia[]
}

export async function exportarPrestamosExcel(filtros: PrestamoListFilters): Promise<void> {
  const prestamos = await obtenerFilasExcel(prestamosService.listar, filtros)
  if (!prestamos.length) {
    toastInfo('No hay préstamos que coincidan con los filtros actuales')
    return
  }
  const ids = new Set(prestamos.map((p) => p.id))

  // Una sola consulta paginada por tabla (no una por préstamo); luego se cruzan por id.
  const [detalles, garantias] = await Promise.all([
    obtenerFilasExcel(prestamosDetalleService.listar, {}),
    obtenerFilasExcel(finanzasService.listarGarantias, { idCliente: filtros.idCliente }),
  ])
  const lineas = detalles.filter((d) => ids.has(d.id_prestamo))
  const garantiasPrestamo = garantias.filter((g) => g.id_prestamo != null && ids.has(g.id_prestamo))

  const porPrestamo = new Map<number, ResumenPrestamo>()
  const de = (id: number) => {
    let r = porPrestamo.get(id)
    if (!r) porPrestamo.set(id, (r = { prestados: [], enGarantia: [], garantias: [] }))
    return r
  }
  for (const d of lineas) (esGarantia(d) ? de(d.id_prestamo).enGarantia : de(d.id_prestamo).prestados).push(d)
  for (const g of garantiasPrestamo) de(g.id_prestamo!).garantias.push(g)

  const numeroPrestamo = new Map(prestamos.map((p) => [p.id, p.numero_prestamo ?? '']))
  const clientePrestamo = new Map(prestamos.map((p) => [p.id, p.nombre_cliente ?? '']))
  const info = (p: Prestamo) => porPrestamo.get(p.id) ?? { prestados: [], enGarantia: [], garantias: [] }
  const pendientes = (p: Prestamo) => info(p).prestados.filter((d) => !d.fecha_devolucion)
  const codigos = (lista: PrestamoDetalle[]) => lista.map((d) => d.codigo_balon || d.nombre_producto).filter(Boolean).join(', ')

  const columnasPrestamo: ExcelColumn<Prestamo>[] = [
    { key: 'numero', header: 'N° préstamo', value: (p) => p.numero_prestamo },
    { key: 'tipo', header: 'Tipo de préstamo', value: (p) => textoLista(p.nombre_tipo_prestamo) },
    { key: 'cliente', header: 'Cliente', value: (p) => p.nombre_cliente },
    { key: 'titulo', header: 'Título', value: (p) => p.titulo },
    { key: 'salida', header: 'Fecha de salida', value: (p) => fechaExcel(p.fecha_salida) },
    { key: 'pactado', header: 'Retorno pactado', value: (p) => fechaExcel(p.fecha_retorno_pactada) },
    { key: 'real', header: 'Retorno real', value: (p) => fechaExcel(p.fecha_retorno_real) },
    { key: 'estado', header: 'Estado', tono: 'auto', value: (p) => textoLista(p.nombre_estado) },
    { key: 'prestados', header: 'Cilindros prestados', numFmt: CANTIDAD, total: 'suma', value: (p) => info(p).prestados.length },
    {
      key: 'pendientes',
      header: 'Pendientes de devolver',
      numFmt: CANTIDAD,
      total: 'suma',
      tono: (p) => (pendientes(p).length ? 'aviso' : undefined),
      value: (p) => pendientes(p).length,
    },
    { key: 'codigos', header: 'Códigos prestados', width: 30, value: (p) => codigos(info(p).prestados) },
    { key: 'enGarantia', header: 'Cilindros en garantía', numFmt: CANTIDAD, total: 'suma', value: (p) => info(p).enGarantia.length },
    { key: 'codigosGarantia', header: 'Códigos en garantía', width: 26, value: (p) => codigos(info(p).enGarantia) },
    { key: 'cobrada', header: 'Garantía cobrada (S/)', numFmt: IMPORTE, total: 'suma', value: (p) => sumar(info(p).garantias, (g) => g.monto_cobrado) },
    { key: 'devuelta', header: 'Garantía devuelta (S/)', numFmt: IMPORTE, total: 'suma', value: (p) => sumar(info(p).garantias, (g) => g.monto_devuelto) },
    { key: 'saldo', header: 'Saldo de garantía (S/)', numFmt: IMPORTE, total: 'suma', value: (p) => sumar(info(p).garantias, (g) => g.monto_saldo) },
    { key: 'comprobante', header: 'Comprobante', value: (p) => p.comprobante_venta || p.comprobante_compra },
    { key: 'renueva', header: 'Renueva al préstamo', value: (p) => p.numero_prestamo_origen },
  ]

  const columnasCilindro: ExcelColumn<PrestamoDetalle>[] = [
    { key: 'prestamo', header: 'N° préstamo', value: (d) => numeroPrestamo.get(d.id_prestamo) || d.numero_prestamo },
    { key: 'cliente', header: 'Cliente', value: (d) => clientePrestamo.get(d.id_prestamo) || d.nombre_cliente },
    {
      key: 'rol',
      header: 'Tipo de línea',
      tono: (d) => (esGarantia(d) ? 'info' : undefined),
      value: rolTexto,
    },
    { key: 'codigo', header: 'Código cilindro', value: (d) => d.codigo_balon },
    { key: 'gas', header: 'Gas / producto', value: (d) => d.nombre_producto_gas || d.nombre_producto },
    { key: 'estadoBalon', header: 'Estado del cilindro', value: (d) => textoLista(d.nombre_estado_balon) },
    { key: 'fechaPrestamo', header: 'Fecha de préstamo', value: (d) => fechaExcel(d.fecha_prestamo || d.fecha_entregado) },
    { key: 'vencimiento', header: 'Vencimiento', value: (d) => fechaExcel(d.fecha_vencimiento) },
    { key: 'devolucion', header: 'Fecha de devolución', value: (d) => fechaExcel(d.fecha_devolucion) },
    {
      key: 'situacion',
      header: 'Situación',
      tono: (d) => (d.fecha_devolucion ? 'exito' : situacion(d) === 'Vencido sin devolver' ? 'alerta' : 'aviso'),
      value: situacion,
    },
    { key: 'guiaEntrega', header: 'Guía de entrega', value: (d) => guia(d.serie_guia_entrega, d.numero_guia_entrega) },
    { key: 'guiaDevolucion', header: 'Guía de devolución', value: (d) => guia(d.serie_guia_devolucion, d.numero_guia_devolucion) },
    { key: 'almacen', header: 'Almacén', value: (d) => d.nombre_almacen },
  ]

  const columnasGarantia: ExcelColumn<Garantia>[] = [
    { key: 'prestamo', header: 'N° préstamo', value: (g) => numeroPrestamo.get(g.id_prestamo!) || g.numero_prestamo },
    { key: 'cliente', header: 'Cliente', value: (g) => g.nombre_cliente },
    { key: 'fecha', header: 'Fecha de cobro', value: (g) => fechaExcel(g.cobro_fecha || g.fecha_registro) },
    { key: 'concepto', header: 'Concepto', value: (g) => g.nombre_producto },
    { key: 'comprobante', header: 'Comprobante', value: (g) => g.comprobante_cobro },
    { key: 'medio', header: 'Medio de pago', value: (g) => textoLista(g.cobro_medio_pago || g.medio_pago) },
    { key: 'cobrado', header: 'Cobrado (S/)', numFmt: IMPORTE, total: 'suma', value: (g) => Number(g.monto_cobrado) || 0 },
    { key: 'devuelto', header: 'Devuelto (S/)', numFmt: IMPORTE, total: 'suma', value: (g) => Number(g.monto_devuelto) || 0 },
    { key: 'saldo', header: 'Saldo (S/)', numFmt: IMPORTE, total: 'suma', value: (g) => Number(g.monto_saldo) || 0 },
    { key: 'estado', header: 'Estado', tono: 'auto', value: (g) => textoLista(g.nombre_estado) },
    { key: 'fechaDevolucion', header: 'Fecha de devolución', value: (g) => fechaExcel(g.fecha_reembolso) },
  ]

  const prestados = lineas.filter((d) => !esGarantia(d))
  const enGarantia = lineas.filter(esGarantia)
  const sinDevolver = prestados.filter((d) => !d.fecha_devolucion)
  const vencidos = sinDevolver.filter((d) => situacion(d) === 'Vencido sin devolver')

  await downloadExcelWorkbook({
    filename: `prestamos_${hoyIsoLima()}`,
    sheets: [
      {
        tipo: 'resumen',
        name: 'Resumen',
        titulo: 'Préstamos de cilindros — Resumen',
        kpis: [
          { label: 'Préstamos', value: prestamos.length, tono: 'info' },
          { label: 'Cilindros prestados', value: prestados.length, tono: 'info', detalle: 'Cilindros de la empresa entregados' },
          { label: 'Pendientes de devolver', value: sinDevolver.length, tono: 'aviso', detalle: `${vencidos.length} con fecha vencida` },
          { label: 'Cilindros en garantía', value: enGarantia.length, tono: 'info', detalle: 'Cilindros del cliente dejados como respaldo' },
          { label: 'Garantía cobrada (S/)', value: sumar(garantiasPrestamo, (g) => g.monto_cobrado), numFmt: IMPORTE, tono: 'exito' },
          { label: 'Garantía devuelta (S/)', value: sumar(garantiasPrestamo, (g) => g.monto_devuelto), numFmt: IMPORTE, tono: 'info' },
          {
            label: 'Saldo de garantía (S/)',
            value: sumar(garantiasPrestamo, (g) => g.monto_saldo),
            numFmt: IMPORTE,
            tono: 'aviso',
            detalle: 'Dinero en custodia por devolver',
          },
        ],
        secciones: [
          seccionPorGrupo(prestamos, { titulo: 'Préstamos por estado', columna: 'Estado', clave: (p) => textoLista(p.nombre_estado) }),
          seccionPorGrupo(prestamos, {
            titulo: 'Préstamos por tipo',
            columna: 'Tipo de préstamo',
            clave: (p) => textoLista(p.nombre_tipo_prestamo),
          }),
          seccionCruzada(prestados, {
            titulo: 'Cilindros prestados por gas y situación',
            columna: 'Gas / producto',
            fila: (d) => d.nombre_producto_gas || d.nombre_producto,
            columnaClave: situacion,
            ordenColumnas: ['Vencido sin devolver', 'Pendiente de devolución', 'Devuelto'],
          }),
          {
            titulo: 'Situación por cliente',
            nota: 'Cilindros que tiene cada cliente y garantía en dinero que se le debe devolver.',
            columnas: [
              { header: 'Cliente' },
              { header: 'Préstamos', numFmt: CANTIDAD },
              { header: 'Cilindros sin devolver', numFmt: CANTIDAD },
              { header: 'Cilindros en garantía', numFmt: CANTIDAD },
              { header: 'Saldo de garantía (S/)', numFmt: IMPORTE },
            ],
            filas: [...agruparPorCliente(prestamos).entries()]
              .map(([cliente, lista]) => [
                cliente,
                lista.length,
                lista.reduce((a, p) => a + pendientes(p).length, 0),
                lista.reduce((a, p) => a + info(p).enGarantia.length, 0),
                lista.reduce((a, p) => a + sumar(info(p).garantias, (g) => g.monto_saldo), 0),
              ])
              .sort((a, b) => (b[2] as number) - (a[2] as number) || (b[4] as number) - (a[4] as number)),
            total: true,
          },
        ],
      },
      { name: 'Préstamos', titulo: 'Préstamos', rows: prestamos, columns: columnasPrestamo },
      {
        name: 'Cilindros',
        titulo: 'Detalle de cilindros por préstamo',
        nota: '"Cilindro prestado": de la empresa, entregado al cliente. "Cilindro en garantía": del cliente, dejado como respaldo.',
        rows: lineas,
        columns: columnasCilindro,
      },
      {
        name: 'Garantías',
        titulo: 'Garantías en dinero por préstamo',
        rows: garantiasPrestamo,
        columns: columnasGarantia,
      },
    ],
  })
}
