import {
  downloadExcelWorkbook,
  FORMATOS_EXCEL,
  type ExcelResumenSeccion,
  type ExcelSheetSpec,
} from '@/shared/utils/exportExcel'
import { seccionPorGrupo } from '@/shared/utils/excelResumen'
import { fechaExcel, textoLista } from '@/shared/utils/exportarListadoExcel'
import type { LibroDiario, LibroDiarioGarantia } from '@/modules/caja/interfaces/caja.interface'

const IMPORTE = FORMATOS_EXCEL.importe

function money(value: number | null | undefined): number {
  return Number(value ?? 0)
}

const fecha = (value?: string | null) => fechaExcel(value ?? '')

function periodo(libro: LibroDiario): string {
  const f = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')
  return libro.fechaHasta && libro.fechaHasta !== libro.fechaDesde
    ? `Del ${f(libro.fechaDesde)} al ${f(libro.fechaHasta)}`
    : `Día ${f(libro.fechaDesde)}`
}

function seccionPorMedio(libro: LibroDiario): ExcelResumenSeccion | null {
  const medios = libro.totales.porMedio ?? []
  if (!medios.length) return null
  return {
    titulo: 'Movimiento por medio de pago',
    nota: 'Ingresos (ventas, cobranzas, garantías) y egresos (gastos, pagos a proveedores, devoluciones, depósitos).',
    columnas: [
      { header: 'Medio de pago' },
      { header: 'Ventas', numFmt: IMPORTE },
      { header: 'Cobranzas', numFmt: IMPORTE },
      { header: 'Gastos', numFmt: IMPORTE },
      { header: 'Pagos a proveedores', numFmt: IMPORTE },
      { header: 'Depósitos', numFmt: IMPORTE },
      { header: 'Ingresos', numFmt: IMPORTE },
      { header: 'Egresos', numFmt: IMPORTE },
      { header: 'Neto', numFmt: IMPORTE },
    ],
    filas: medios.map((m) => [
      textoLista(m.medioPago) + (m.afectaCaja ? '' : ' (no afecta caja)'),
      money(m.ventas),
      money(m.cobranzas),
      money(m.gastos),
      money(m.pagosProveedor),
      money(m.depositos),
      money(m.ingresos),
      money(m.egresos),
      money(m.neto),
    ]),
    total: true,
  }
}

function hojaGarantias(garantias: LibroDiarioGarantia[], nota: string): ExcelSheetSpec<LibroDiarioGarantia> {
  return {
    name: 'Garantías',
    titulo: 'Garantías cobradas y devueltas',
    nota,
    columns: [
      { key: 'fecha', header: 'Fecha', value: (r) => fecha(r.fecha) },
      {
        key: 'tipo',
        header: 'Movimiento',
        tono: (r) => (r.tipo === 'COBRO' ? 'exito' : 'aviso'),
        value: (r) => (r.tipo === 'COBRO' ? 'Cobro' : 'Devolución'),
      },
      { key: 'cliente', header: 'Cliente', value: (r) => r.cliente },
      { key: 'medio', header: 'Medio de pago', value: (r) => textoLista(r.medioPago) },
      { key: 'operacion', header: 'N° de operación', value: (r) => r.numeroOperacion },
      {
        key: 'monto',
        header: 'Monto',
        numFmt: IMPORTE,
        total: 'suma',
        value: (r) => (r.tipo === 'COBRO' ? 1 : -1) * money(r.monto),
      },
      { key: 'obs', header: 'Observación', value: (r) => r.observacion },
    ],
    rows: garantias,
  }
}

export async function exportarLibroDiarioExcel(libro: LibroDiario) {
  const t = libro.totales
  const ventas = libro.ventas.filter((v) => !v.esConversionVsd)
  const nota = periodo(libro)
  const totalVentas = money(t.ventasContado) + money(t.ventasCredito)
  const ingresos = money(t.ventasContado) + money(t.cobranzas) + money(t.garantiasCobro)
  const egresos =
    money(t.gastos) + money(t.pagosProveedor) + money(t.garantiasDevolucion) + money(t.depositos)

  const secciones: ExcelResumenSeccion[] = [
    {
      titulo: 'Resumen de caja',
      columnas: [{ header: 'Concepto' }, { header: 'Monto', numFmt: IMPORTE }],
      filas: [
        ['Ventas al contado', money(t.ventasContado)],
        ['Ventas al crédito (no ingresan a caja)', money(t.ventasCredito)],
        ['Cobranzas de cuentas por cobrar', money(t.cobranzas)],
        ['Garantías cobradas', money(t.garantiasCobro)],
        ['Garantías devueltas', -money(t.garantiasDevolucion)],
        ['Gastos de caja', -money(t.gastosCaja)],
        ['Gastos por compras', -money(t.gastosCompra)],
        ['Pagos a proveedores (contado y CxP)', -money(t.pagosProveedor)],
        ['Depósitos bancarios', -money(t.depositos)],
      ],
    },
  ]
  const porMedio = seccionPorMedio(libro)
  if (porMedio) secciones.push(porMedio)
  secciones.push(
    seccionPorGrupo(ventas, {
      titulo: 'Ventas por tipo de comprobante',
      columna: 'Tipo de comprobante',
      clave: (v) => v.tipoComprobante,
      conteo: 'Comprobantes',
      medidas: [{ header: 'Total', numFmt: IMPORTE, valor: (v) => money(v.totalImporte) }],
    }),
    seccionPorGrupo(ventas, {
      titulo: 'Ventas por cliente',
      columna: 'Cliente',
      clave: (v) => v.cliente,
      conteo: 'Comprobantes',
      medidas: [{ header: 'Total', numFmt: IMPORTE, valor: (v) => money(v.totalImporte) }],
      ordenarPor: 'medida',
      limite: 25,
    }),
    seccionPorGrupo(libro.gastos, {
      titulo: 'Gastos por concepto',
      columna: 'Concepto',
      clave: (g) => g.concepto,
      medidas: [{ header: 'Monto', numFmt: IMPORTE, valor: (g) => money(g.monto) }],
      ordenarPor: 'medida',
      limite: 25,
    }),
  )
  if ((libro.dias?.length ?? 0) > 1) {
    secciones.push({
      titulo: 'Movimiento por día',
      columnas: [
        { header: 'Fecha' },
        { header: 'Ventas contado', numFmt: IMPORTE },
        { header: 'Ventas crédito', numFmt: IMPORTE },
        { header: 'Cobranzas', numFmt: IMPORTE },
        { header: 'Gastos', numFmt: IMPORTE },
        { header: 'Pagos a proveedores', numFmt: IMPORTE },
        { header: 'Depósitos', numFmt: IMPORTE },
      ],
      filas: (libro.dias ?? []).map((d) => [
        d.fecha.slice(0, 10).split('-').reverse().join('/'),
        money(d.totales.ventasContado),
        money(d.totales.ventasCredito),
        money(d.totales.cobranzas),
        money(d.totales.gastos),
        money(d.totales.pagosProveedor),
        money(d.totales.depositos),
      ]),
      total: true,
    })
  }

  await downloadExcelWorkbook({
    filename: `libro_diario_${libro.fechaDesde}${libro.fechaHasta && libro.fechaHasta !== libro.fechaDesde ? `_a_${libro.fechaHasta}` : ''}`,
    sheets: [
      {
        tipo: 'resumen',
        name: 'Resumen',
        titulo: 'Libro diario — Resumen',
        nota,
        kpis: [
          { label: 'Ventas del periodo', value: totalVentas, numFmt: IMPORTE, tono: 'info', detalle: `${ventas.length} comprobantes` },
          { label: 'Ingresos a caja', value: ingresos, numFmt: IMPORTE, tono: 'exito', detalle: 'Contado + cobranzas + garantías' },
          { label: 'Egresos de caja', value: egresos, numFmt: IMPORTE, tono: 'alerta', detalle: 'Gastos, proveedores, devoluciones y depósitos' },
          {
            label: 'Efectivo neto',
            value: money(t.efectivoNeto ?? ingresos - egresos),
            numFmt: IMPORTE,
            tono: money(t.efectivoNeto ?? ingresos - egresos) < 0 ? 'alerta' : 'exito',
          },
        ],
        secciones,
      },
      {
        name: 'Ventas',
        titulo: 'Ventas',
        nota,
        columns: [
          { key: 'fecha', header: 'Fecha', value: (r) => fecha(r.fecha) },
          { key: 'tipo', header: 'Tipo', value: (r) => r.tipoComprobante },
          { key: 'comprobante', header: 'Comprobante', value: (r) => r.serieNumero },
          { key: 'cliente', header: 'Cliente', value: (r) => r.cliente },
          { key: 'detalle', header: 'Detalle / m³', width: 40, value: (r) => r.detalleProductos },
          { key: 'medio', header: 'Medio de pago', value: (r) => textoLista(r.medioPago) },
          {
            key: 'credito',
            header: 'Condición',
            tono: (r) => (r.esCredito ? 'aviso' : undefined),
            value: (r) => (r.esCredito ? 'Crédito' : 'Contado'),
          },
          {
            key: 'total',
            header: 'Total',
            numFmt: IMPORTE,
            total: 'suma',
            // La conversión de VSD ya se cobró en la VSD origen: 0 para no sumarla dos veces.
            value: (r) => (r.esConversionVsd ? 0 : money(r.totalImporte)),
          },
          {
            key: 'nota',
            header: 'Nota',
            tono: (r) => (r.esConversionVsd ? 'neutro' : undefined),
            value: (r) => (r.esConversionVsd ? 'Conversión de VSD - No suma a caja' : ''),
          },
        ],
        rows: libro.ventas,
      },
      {
        name: 'Cobranzas',
        titulo: 'Cobranzas',
        nota,
        columns: [
          { key: 'fecha', header: 'Fecha', value: (r) => fecha(r.fechaPago) },
          { key: 'cliente', header: 'Cliente', value: (r) => r.cliente },
          { key: 'medio', header: 'Medio de pago', value: (r) => textoLista(r.medioPago) },
          { key: 'cuenta', header: 'Cuenta bancaria', value: (r) => r.cuentaBancaria },
          { key: 'operacion', header: 'N° de operación', value: (r) => r.numeroOperacion },
          { key: 'monto', header: 'Monto', numFmt: IMPORTE, total: 'suma', value: (r) => money(r.monto) },
          { key: 'obs', header: 'Observación', value: (r) => r.observacion },
        ],
        rows: libro.cobranzas,
      },
      {
        name: 'Pagos proveedores',
        titulo: 'Pagos a proveedores',
        nota,
        columns: [
          { key: 'fecha', header: 'Fecha', value: (r) => fecha(r.fechaPago) },
          { key: 'proveedor', header: 'Proveedor', value: (r) => r.proveedor },
          { key: 'compra', header: 'Compra', value: (r) => r.compraSerieNumero },
          {
            key: 'origen',
            header: 'Origen',
            value: (r) => (r.origen === 'CONTADO' ? 'Compra al contado' : 'Pago de cuenta por pagar'),
          },
          { key: 'medio', header: 'Medio de pago', value: (r) => textoLista(r.medioPago) },
          { key: 'operacion', header: 'N° de operación', value: (r) => r.numeroOperacion },
          { key: 'monto', header: 'Monto', numFmt: IMPORTE, total: 'suma', value: (r) => money(r.monto) },
          { key: 'obs', header: 'Observación', value: (r) => r.observacion },
        ],
        rows: libro.pagosProveedor ?? [],
      },
      {
        name: 'Gastos',
        titulo: 'Gastos',
        nota,
        columns: [
          { key: 'fecha', header: 'Fecha', value: (r) => fecha(r.fecha) },
          { key: 'origen', header: 'Origen', value: (r) => textoLista(r.origen) },
          { key: 'concepto', header: 'Concepto', value: (r) => r.concepto },
          { key: 'medio', header: 'Medio de pago', value: (r) => textoLista(r.medioPago) },
          { key: 'monto', header: 'Monto', numFmt: IMPORTE, total: 'suma', value: (r) => money(r.monto) },
          { key: 'obs', header: 'Observación', value: (r) => r.observacion },
        ],
        rows: libro.gastos,
      },
      {
        name: 'Depósitos',
        titulo: 'Depósitos bancarios',
        nota,
        columns: [
          { key: 'fecha', header: 'Fecha', value: (r) => fecha(r.fecha) },
          { key: 'cuenta', header: 'Cuenta bancaria', value: (r) => r.cuentaBancaria },
          { key: 'medio', header: 'Medio de pago', value: (r) => textoLista(r.medioPago) },
          { key: 'operacion', header: 'N° de operación', value: (r) => r.numeroOperacion },
          { key: 'monto', header: 'Monto', numFmt: IMPORTE, total: 'suma', value: (r) => money(r.monto) },
          { key: 'obs', header: 'Observación', value: (r) => r.observacion },
        ],
        rows: libro.depositos,
      },
      ...(libro.garantias?.length ? [hojaGarantias(libro.garantias, nota)] : []),
      {
        name: 'Observaciones',
        titulo: 'Observaciones del día',
        nota,
        columns: [
          { key: 'fecha', header: 'Fecha', value: (r) => fecha(r.fecha) },
          { key: 'texto', header: 'Observación', width: 60, value: (r) => r.texto },
          { key: 'usuario', header: 'Usuario', value: (r) => r.usuario },
        ],
        rows: libro.observaciones,
      },
    ],
  })
}
