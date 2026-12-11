import { finanzasService } from '@/modules/finanzas/services/finanzas.service'
import type { CuentaFinanciera, TipoCuenta } from '@/modules/finanzas/interfaces/cuenta.interface'
import type { Garantia, GarantiaListFilters } from '@/modules/finanzas/interfaces/garantia.interface'
import { hoyIsoLima } from '@/shared/utils/date'
import { diasHasta, seccionCruzada, seccionPorGrupo, sumar } from '@/shared/utils/excelResumen'
import { downloadExcelWorkbook, fetchAllPages, FORMATOS_EXCEL, type ExcelTono } from '@/shared/utils/exportExcel'
import { fechaExcel, textoLista } from '@/shared/utils/exportarListadoExcel'

interface RangoFechas {
  desde?: string
  hasta?: string
}

const IMPORTE = FORMATOS_EXCEL.importe
const n = (v: unknown) => Number(v ?? 0) || 0

function notaRango(rango: RangoFechas, extra?: string): string {
  const f = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')
  const partes = [
    rango.desde || rango.hasta
      ? `Emitidas ${rango.desde ? `desde ${f(rango.desde)}` : ''}${rango.hasta ? ` hasta ${f(rango.hasta)}` : ''}`
      : 'Todas las fechas',
    extra,
  ]
  return partes.filter(Boolean).join('  ·  ')
}

/* ==================== Cuentas por Cobrar / Pagar ==================== */

const TRAMOS = ['Por vencer', 'Vencido 1-30 días', 'Vencido 31-60 días', 'Vencido 61-90 días', 'Vencido más de 90 días']

function diasVencido(c: CuentaFinanciera, fechaCorte: string): number {
  const dias = diasHasta(c.fecha_vencimiento, fechaCorte)
  return dias == null ? 0 : Math.max(0, -dias)
}

function tramo(c: CuentaFinanciera, fechaCorte: string): string {
  const d = diasVencido(c, fechaCorte)
  if (d <= 0) return 'Por vencer'
  if (d <= 30) return 'Vencido 1-30 días'
  if (d <= 60) return 'Vencido 31-60 días'
  if (d <= 90) return 'Vencido 61-90 días'
  return 'Vencido más de 90 días'
}

function tonoEstado(estado: string): ExcelTono | undefined {
  if (estado === 'VENCIDO') return 'alerta'
  if (estado === 'PAGADO') return 'exito'
  if (estado === 'PARCIAL' || estado === 'PENDIENTE') return 'aviso'
  return undefined
}

export async function exportarCuentasExcel(tipo: TipoCuenta, rango: RangoFechas) {
  const fechaCorte = rango.hasta || hoyIsoLima()
  const terceroLabel = tipo === 'COBRAR' ? 'Cliente' : 'Proveedor'
  const titulo = tipo === 'COBRAR' ? 'Cuentas por cobrar' : 'Cuentas por pagar'

  const [saldos, cuentas] = await Promise.all([
    fetchAllPages((f) => finanzasService.listarSaldosPorTercero(tipo, { ...f, fechaCorte, soloPendientes: 0 }), {}),
    fetchAllPages((f) => finanzasService.listarCuentas(tipo, f), {}),
  ])

  const filtradas = cuentas.filter((c) => {
    if (!c.fecha_emision) return !rango.desde && !rango.hasta
    if (rango.desde && c.fecha_emision < rango.desde) return false
    if (rango.hasta && c.fecha_emision > rango.hasta) return false
    return true
  })
  const conSaldo = filtradas.filter((c) => n(c.saldo) > 0)
  const vencidas = conSaldo.filter((c) => diasVencido(c, fechaCorte) > 0)
  const nota = notaRango(rango, `Corte al ${fechaCorte.split('-').reverse().join('/')}`)
  const saldosOrdenados = [...saldos].sort((a, b) => n(b.saldo) - n(a.saldo))

  await downloadExcelWorkbook({
    filename: `${titulo.replace(/ /g, '_')}_${fechaCorte}`,
    sheets: [
      {
        tipo: 'resumen',
        name: 'Resumen',
        titulo: `${titulo} — Resumen`,
        nota,
        kpis: [
          { label: 'Saldo pendiente', value: sumar(conSaldo, (c) => c.saldo), numFmt: IMPORTE, tono: 'aviso', detalle: `${conSaldo.length} documentos con saldo` },
          { label: 'Saldo vencido', value: sumar(vencidas, (c) => c.saldo), numFmt: IMPORTE, tono: 'alerta', detalle: `${vencidas.length} documentos vencidos` },
          { label: 'Total emitido', value: sumar(filtradas, (c) => c.monto_pendiente), numFmt: IMPORTE, tono: 'info' },
          { label: tipo === 'COBRAR' ? 'Total cobrado' : 'Total pagado', value: sumar(filtradas, (c) => c.monto_abonado), numFmt: IMPORTE, tono: 'exito' },
          {
            label: tipo === 'COBRAR' ? 'Clientes con deuda' : 'Proveedores por pagar',
            value: new Set(conSaldo.map((c) => c.documento_tercero || c.tercero)).size,
            tono: 'info',
          },
        ],
        secciones: [
          seccionPorGrupo(conSaldo, {
            titulo: 'Antigüedad de la deuda',
            nota: 'Saldo pendiente agrupado por días de vencimiento a la fecha de corte.',
            columna: 'Tramo',
            clave: (c) => tramo(c, fechaCorte),
            conteo: 'Documentos',
            medidas: [{ header: 'Saldo', numFmt: IMPORTE, valor: (c) => n(c.saldo) }],
            ordenarPor: 'nombre',
          }),
          seccionCruzada(conSaldo, {
            titulo: `Saldo por ${terceroLabel.toLowerCase()} y antigüedad`,
            columna: terceroLabel,
            fila: (c) => c.tercero,
            columnaClave: (c) => tramo(c, fechaCorte),
            ordenColumnas: TRAMOS,
            valor: (c) => n(c.saldo),
            numFmt: IMPORTE,
            limite: 40,
          }),
          seccionPorGrupo(filtradas, {
            titulo: 'Documentos por estado',
            columna: 'Estado',
            clave: (c) => textoLista(c.estado_calculado),
            conteo: 'Documentos',
            medidas: [
              { header: 'Monto', numFmt: IMPORTE, valor: (c) => n(c.monto_pendiente) },
              { header: 'Saldo', numFmt: IMPORTE, valor: (c) => n(c.saldo) },
            ],
          }),
        ],
      },
      {
        name: `Saldos por ${terceroLabel.toLowerCase()}`,
        titulo: `Saldos por ${terceroLabel.toLowerCase()}`,
        nota,
        rows: saldosOrdenados,
        columns: [
          { key: 'tercero', header: terceroLabel, value: (r) => r.tercero },
          { key: 'documento', header: 'Documento', value: (r) => r.documento_tercero },
          { key: 'cantidad', header: 'Cuentas', numFmt: FORMATOS_EXCEL.cantidad, total: 'suma', value: (r) => n(r.cantidad_cuentas) },
          { key: 'debe', header: 'Monto total', numFmt: IMPORTE, total: 'suma', value: (r) => n(r.debe) },
          { key: 'abonado', header: tipo === 'COBRAR' ? 'Cobrado' : 'Pagado', numFmt: IMPORTE, total: 'suma', value: (r) => n(r.abonado) },
          {
            key: 'saldo',
            header: 'Saldo',
            numFmt: IMPORTE,
            total: 'suma',
            tono: (r) => (n(r.saldo) > 0 ? 'aviso' : undefined),
            value: (r) => n(r.saldo),
          },
        ],
      },
      {
        name: 'Detalle',
        titulo: `${titulo} — Detalle de documentos`,
        nota,
        rows: filtradas,
        columns: [
          { key: 'tercero', header: terceroLabel, value: (c) => c.tercero },
          { key: 'documento', header: 'Documento', value: (c) => c.documento_tercero },
          { key: 'comprobante', header: 'Comprobante', value: (c) => c.comprobante || c.numero_comprobante },
          { key: 'descripcion', header: 'Descripción', value: (c) => c.descripcion },
          { key: 'emision', header: 'Emisión', value: (c) => fechaExcel(c.fecha_emision) },
          { key: 'vencimiento', header: 'Vencimiento', value: (c) => fechaExcel(c.fecha_vencimiento) },
          {
            key: 'dias',
            header: 'Días vencido',
            numFmt: FORMATOS_EXCEL.cantidad,
            value: (c) => (n(c.saldo) > 0 && diasVencido(c, fechaCorte) > 0 ? diasVencido(c, fechaCorte) : null),
          },
          { key: 'monto', header: 'Monto', numFmt: IMPORTE, total: 'suma', value: (c) => n(c.monto_pendiente) },
          { key: 'abonado', header: tipo === 'COBRAR' ? 'Cobrado' : 'Pagado', numFmt: IMPORTE, total: 'suma', value: (c) => n(c.monto_abonado) },
          { key: 'saldo', header: 'Saldo', numFmt: IMPORTE, total: 'suma', value: (c) => n(c.saldo) },
          { key: 'estado', header: 'Estado', tono: (c) => tonoEstado(c.estado_calculado), value: (c) => textoLista(c.estado_calculado) },
          {
            key: 'cuotas',
            header: 'Cuotas',
            align: 'center',
            value: (c) => (c.es_plan && c.numero_cuotas_total ? `Plan de ${c.numero_cuotas_total} cuotas` : ''),
          },
        ],
      },
    ],
  })
}

/* ==================== Garantías ==================== */

function vinculo(g: Garantia): string {
  if (g.numero_prestamo) return `Préstamo ${g.numero_prestamo}`
  if (g.numero_alquiler) return `Alquiler ${g.numero_alquiler}`
  if (g.comprobante_cobro) return `Comprobante ${g.comprobante_cobro}`
  return g.nombre_producto || ''
}

export async function exportarGarantiasExcel(rango: RangoFechas) {
  const filtros: GarantiaListFilters = { desde: rango.desde, hasta: rango.hasta }
  const data = await fetchAllPages(finanzasService.listarGarantias, filtros)
  const nota = notaRango(rango)
  const conSaldo = data.filter((g) => n(g.monto_saldo) > 0)

  await downloadExcelWorkbook({
    filename: `garantias_${hoyIsoLima()}`,
    sheets: [
      {
        tipo: 'resumen',
        name: 'Resumen',
        titulo: 'Garantías — Resumen',
        nota,
        kpis: [
          { label: 'Garantías', value: data.length, tono: 'info' },
          { label: 'Cobrado', value: sumar(data, (g) => g.monto_cobrado), numFmt: IMPORTE, tono: 'exito' },
          { label: 'Devuelto', value: sumar(data, (g) => g.monto_devuelto), numFmt: IMPORTE, tono: 'info' },
          {
            label: 'Saldo en custodia',
            value: sumar(data, (g) => g.monto_saldo),
            numFmt: IMPORTE,
            tono: 'aviso',
            detalle: `${conSaldo.length} garantías por devolver`,
          },
        ],
        secciones: [
          seccionPorGrupo(data, {
            titulo: 'Por estado',
            columna: 'Estado',
            clave: (g) => textoLista(g.nombre_estado),
            conteo: 'Garantías',
            medidas: [
              { header: 'Cobrado', numFmt: IMPORTE, valor: (g) => n(g.monto_cobrado) },
              { header: 'Saldo', numFmt: IMPORTE, valor: (g) => n(g.monto_saldo) },
            ],
          }),
          seccionPorGrupo(data, {
            titulo: 'Por origen',
            columna: 'Origen',
            clave: (g) => textoLista(g.origen),
            conteo: 'Garantías',
            medidas: [{ header: 'Saldo', numFmt: IMPORTE, valor: (g) => n(g.monto_saldo) }],
          }),
          seccionPorGrupo(conSaldo, {
            titulo: 'Clientes con garantía por devolver',
            columna: 'Cliente',
            clave: (g) => g.nombre_cliente,
            conteo: 'Garantías',
            medidas: [{ header: 'Saldo', numFmt: IMPORTE, valor: (g) => n(g.monto_saldo) }],
            ordenarPor: 'medida',
            limite: 40,
          }),
          seccionPorGrupo(data, {
            titulo: 'Por medio de pago del cobro',
            columna: 'Medio de pago',
            clave: (g) => textoLista(g.cobro_medio_pago || g.medio_pago),
            conteo: 'Garantías',
            medidas: [{ header: 'Cobrado', numFmt: IMPORTE, valor: (g) => n(g.monto_cobrado) }],
          }),
        ],
      },
      {
        name: 'Detalle',
        titulo: 'Garantías — Detalle',
        nota,
        rows: data,
        columns: [
          { key: 'fecha', header: 'Fecha', value: (g) => fechaExcel(g.cobro_fecha || g.fecha_registro) },
          { key: 'cliente', header: 'Cliente', value: (g) => g.nombre_cliente },
          { key: 'documento', header: 'Documento', value: (g) => g.documento_cliente },
          { key: 'origen', header: 'Origen', value: (g) => textoLista(g.origen) },
          { key: 'vinculo', header: 'Vínculo', value: vinculo },
          { key: 'medioPago', header: 'Medio de pago', value: (g) => textoLista(g.cobro_medio_pago || g.medio_pago) },
          { key: 'cobrado', header: 'Cobrado', numFmt: IMPORTE, total: 'suma', value: (g) => n(g.monto_cobrado) },
          { key: 'devuelto', header: 'Devuelto', numFmt: IMPORTE, total: 'suma', value: (g) => n(g.monto_devuelto) },
          { key: 'saldo', header: 'Saldo', numFmt: IMPORTE, total: 'suma', value: (g) => n(g.monto_saldo) },
          { key: 'estado', header: 'Estado', tono: 'auto', value: (g) => textoLista(g.nombre_estado) },
          { key: 'fechaReembolso', header: 'Fecha de devolución', value: (g) => fechaExcel(g.fecha_reembolso) },
          { key: 'medioReembolso', header: 'Medio de devolución', value: (g) => textoLista(g.medio_reembolso) },
          { key: 'obs', header: 'Observaciones', width: 40, value: (g) => g.observacion },
        ],
      },
    ],
  })
}
