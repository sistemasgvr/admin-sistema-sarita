import { downloadExcelWorkbook, type ExcelColumn, type ExcelKpi } from '@/shared/utils/exportExcel'
import { contar, diasHasta, seccionCruzada, seccionPorGrupo } from '@/shared/utils/excelResumen'
import { fechaExcel, textoLista } from '@/shared/utils/exportarListadoExcel'
import { hoyIsoLima } from '@/shared/utils/date'
import type {
  BalonPropietarioItem,
  BalonPropietarioResumen,
} from '@/modules/balones/propietario/interfaces/balon-propietario.interface'

/** Días de anticipación para considerar una prueba hidrostática "por vencer". */
const DIAS_PH_POR_VENCER = 90

const PROPIETARIOS = ['Empresa', 'Planta / proveedor', 'Cliente']

function propietario(row: BalonPropietarioItem): string {
  switch ((row.nombre_propietario ?? '').trim().toUpperCase()) {
    case 'EMPRESA':
      return 'Empresa'
    case 'PLANTA':
      return 'Planta / proveedor'
    case 'CLIENTE':
      return 'Cliente'
    default:
      return textoLista(row.nombre_propietario) || 'Sin propietario'
  }
}

function capacidad(row: BalonPropietarioItem): string {
  if (row.capacidad == null) return ''
  return row.nombre_unidad_medida ? `${row.capacidad} ${row.nombre_unidad_medida}` : String(row.capacidad)
}

/** "Tipo — capacidad": así se distingue un 10 m³ de un 6 m³ del mismo gas. */
function tipoCilindro(row: BalonPropietarioItem): string {
  const tipo = row.nombre_tipo_balon?.trim()
  const cap = capacidad(row)
  if (tipo && cap && !tipo.includes(String(row.capacidad))) return `${tipo} (${cap})`
  return tipo || cap || 'Sin tipo'
}

function situacionPh(row: BalonPropietarioItem): string {
  const dias = diasHasta(row.fecha_proxima_prueba_hidrostatica)
  if (dias == null) return 'Sin fecha'
  if (dias < 0) return 'Vencida'
  if (dias <= DIAS_PH_POR_VENCER) return 'Por vencer'
  return 'Vigente'
}

function ubicacion(row: BalonPropietarioItem): string {
  if (row.nombre_cliente_ubicacion) return 'En cliente'
  return row.nombre_almacen ? 'En almacén' : 'Sin ubicación'
}

const detalleColumns: ExcelColumn<BalonPropietarioItem>[] = [
  { key: 'codigo', header: 'Código', value: (row) => row.codigo_balon },
  { key: 'serie', header: 'N° de serie', value: (row) => row.numero_serie },
  { key: 'tipo', header: 'Tipo de cilindro', value: (row) => row.nombre_tipo_balon },
  { key: 'gas', header: 'Gas', value: (row) => row.nombre_producto_gas },
  { key: 'capacidad', header: 'Capacidad', align: 'center', value: capacidad },
  { key: 'propietario', header: 'Propietario', value: propietario },
  { key: 'titular', header: 'Titular (planta / cliente)', value: (row) => row.nombre_titular },
  {
    key: 'estado',
    header: 'Estado',
    tono: 'auto',
    value: (row) => textoLista(row.nombre_estado_balon),
  },
  { key: 'ubicacion', header: 'Ubicación', value: ubicacion },
  { key: 'almacen', header: 'Almacén', value: (row) => row.nombre_almacen },
  { key: 'tenedor', header: 'En poder de (cliente)', value: (row) => row.nombre_cliente_ubicacion },
  {
    key: 'ph',
    header: 'Próxima P.H.',
    align: 'center',
    value: (row) => fechaExcel(row.fecha_proxima_prueba_hidrostatica),
  },
  {
    key: 'situacionPh',
    header: 'Situación P.H.',
    tono: (row) => {
      const s = situacionPh(row)
      return s === 'Vencida' ? 'alerta' : s === 'Por vencer' ? 'aviso' : s === 'Vigente' ? 'exito' : 'neutro'
    },
    value: situacionPh,
  },
]

function construirKpis(rows: BalonPropietarioItem[], resumen: BalonPropietarioResumen): ExcelKpi[] {
  const total = rows.length || resumen.total || 0
  const empresa = contar(rows, (r) => propietario(r) === 'Empresa')
  const planta = contar(rows, (r) => propietario(r) === 'Planta / proveedor')
  const cliente = contar(rows, (r) => propietario(r) === 'Cliente')
  const enCliente = contar(rows, (r) => Boolean(r.nombre_cliente_ubicacion))
  const vencida = contar(rows, (r) => situacionPh(r) === 'Vencida')
  const porVencer = contar(rows, (r) => situacionPh(r) === 'Por vencer')
  const tipos = new Set(rows.map(tipoCilindro)).size

  return [
    { label: 'Total de cilindros', value: total, tono: 'info', detalle: `${tipos} tipos distintos` },
    { label: 'De la empresa', value: empresa, tono: 'exito', detalle: 'Envases propios' },
    { label: 'De planta / proveedor', value: planta, tono: 'info', detalle: 'Envases de planta externa' },
    { label: 'De clientes', value: cliente, tono: 'info', detalle: 'Envases propios del cliente' },
    {
      label: 'En poder de clientes',
      value: enCliente,
      tono: 'aviso',
      detalle: `${total ? Math.round((enCliente / total) * 100) : 0}% del total, fuera de almacén`,
    },
    {
      label: 'En almacén',
      value: total - enCliente,
      tono: 'exito',
      detalle: 'Disponibles o en proceso interno',
    },
    { label: 'P.H. vencida', value: vencida, tono: vencida ? 'alerta' : 'exito', detalle: 'Requieren prueba hidrostática' },
    {
      label: 'P.H. por vencer',
      value: porVencer,
      tono: porVencer ? 'aviso' : 'exito',
      detalle: `En los próximos ${DIAS_PH_POR_VENCER} días`,
    },
  ]
}

export async function exportarBalonesPropietarioExcel(opts: {
  detalle: BalonPropietarioItem[]
  resumen: BalonPropietarioResumen
  filename?: string
  nota?: string
}) {
  const rows = opts.detalle
  const empresa = rows.filter((r) => propietario(r) === 'Empresa')
  const planta = rows.filter((r) => propietario(r) === 'Planta / proveedor')
  const cliente = rows.filter((r) => propietario(r) === 'Cliente')
  const enCliente = rows.filter((r) => r.nombre_cliente_ubicacion)

  await downloadExcelWorkbook({
    filename: opts.filename ?? `cilindros_por_propietario_${hoyIsoLima()}`,
    sheets: [
      {
        tipo: 'resumen',
        name: 'Resumen',
        titulo: 'Cilindros — Resumen general',
        nota: opts.nota,
        kpis: construirKpis(rows, opts.resumen),
        secciones: [
          seccionCruzada(rows, {
            titulo: 'Cilindros por tipo y propietario',
            nota: 'Cantidad de cilindros de cada tipo según a quién pertenecen.',
            columna: 'Tipo de cilindro',
            fila: tipoCilindro,
            columnaClave: propietario,
            ordenColumnas: PROPIETARIOS,
          }),
          seccionCruzada(empresa, {
            titulo: 'Cilindros de la empresa por tipo y estado',
            columna: 'Tipo de cilindro',
            fila: tipoCilindro,
            columnaClave: (r) => textoLista(r.nombre_estado_balon),
          }),
          seccionCruzada(rows, {
            titulo: 'Cilindros por gas y propietario',
            columna: 'Gas',
            fila: (r) => r.nombre_producto_gas,
            columnaClave: propietario,
            ordenColumnas: PROPIETARIOS,
          }),
          seccionCruzada(rows, {
            titulo: 'Cilindros por estado y propietario',
            columna: 'Estado',
            fila: (r) => textoLista(r.nombre_estado_balon),
            columnaClave: propietario,
            ordenColumnas: PROPIETARIOS,
          }),
          seccionCruzada(rows.filter((r) => !r.nombre_cliente_ubicacion), {
            titulo: 'Cilindros en almacén por tipo',
            columna: 'Almacén',
            fila: (r) => r.nombre_almacen,
            columnaClave: tipoCilindro,
          }),
          seccionCruzada(enCliente, {
            titulo: 'Cilindros en poder de clientes por tipo',
            nota: 'Clientes que tienen cilindros (préstamo, alquiler o entrega), ordenados de mayor a menor.',
            columna: 'Cliente',
            fila: (r) => r.nombre_cliente_ubicacion,
            columnaClave: tipoCilindro,
            limite: 40,
          }),
          seccionCruzada(planta, {
            titulo: 'Envases de planta / proveedor por tipo',
            columna: 'Planta / proveedor',
            fila: (r) => r.nombre_planta || r.nombre_titular,
            columnaClave: tipoCilindro,
          }),
          seccionCruzada(cliente, {
            titulo: 'Envases propios de clientes por tipo',
            columna: 'Cliente propietario',
            fila: (r) => r.nombre_cliente_propietario || r.nombre_titular,
            columnaClave: tipoCilindro,
            limite: 40,
          }),
          seccionCruzada(rows, {
            titulo: 'Prueba hidrostática por tipo',
            nota: `"Por vencer": vence en los próximos ${DIAS_PH_POR_VENCER} días.`,
            columna: 'Tipo de cilindro',
            fila: tipoCilindro,
            columnaClave: situacionPh,
            ordenColumnas: ['Vencida', 'Por vencer', 'Vigente', 'Sin fecha'],
          }),
          seccionPorGrupo(
            rows.filter((r) => situacionPh(r) === 'Vencida'),
            {
              titulo: 'P.H. vencida por ubicación',
              columna: 'Ubicación (almacén o cliente)',
              clave: (r) => r.nombre_cliente_ubicacion || r.nombre_almacen,
              conteo: 'Cilindros',
            },
          ),
        ],
      },
      {
        name: 'Detalle',
        titulo: 'Cilindros — Detalle',
        nota: opts.nota,
        columns: detalleColumns,
        rows,
      },
    ],
  })
}
