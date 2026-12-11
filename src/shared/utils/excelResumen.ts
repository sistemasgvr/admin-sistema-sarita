import type { ExcelResumenSeccion, ExcelValor } from '@/shared/utils/exportExcel'

/** Utilidades para armar secciones de la hoja "Resumen" a partir de las filas exportadas. */

export const SIN_DATO = 'Sin especificar'

export type ClaveGrupo<T> = (row: T) => unknown

function etiqueta(valor: unknown, vacio = SIN_DATO): string {
  if (valor == null) return vacio
  const texto = String(valor).trim()
  return texto || vacio
}

export function numero(valor: unknown): number {
  const n = Number(valor)
  return Number.isFinite(n) ? n : 0
}

interface Medida<T> {
  header: string
  valor: (row: T) => number
  numFmt?: string
}

/**
 * Agrupa por una clave y cuenta registros (y opcionalmente suma medidas).
 * Devuelve una sección ordenada por cantidad descendente, con total y porcentaje.
 */
export function seccionPorGrupo<T>(
  rows: T[],
  opciones: {
    titulo: string
    columna: string
    clave: ClaveGrupo<T>
    medidas?: Medida<T>[]
    conteo?: string | false
    nota?: string
    limite?: number
    ordenarPor?: 'cantidad' | 'nombre' | 'medida'
  },
): ExcelResumenSeccion {
  const medidas = opciones.medidas ?? []
  const grupos = new Map<string, { n: number; sumas: number[] }>()
  for (const row of rows) {
    const key = etiqueta(opciones.clave(row))
    const g = grupos.get(key) ?? { n: 0, sumas: medidas.map(() => 0) }
    g.n += 1
    medidas.forEach((m, i) => (g.sumas[i]! += m.valor(row)))
    grupos.set(key, g)
  }

  const orden = opciones.ordenarPor ?? 'cantidad'
  let filas = [...grupos.entries()].sort((a, b) => {
    if (orden === 'nombre') return a[0].localeCompare(b[0], 'es')
    if (orden === 'medida') return (b[1].sumas[0] ?? 0) - (a[1].sumas[0] ?? 0)
    return b[1].n - a[1].n || a[0].localeCompare(b[0], 'es')
  })

  let nota = opciones.nota
  if (opciones.limite && filas.length > opciones.limite) {
    const resto = filas.slice(opciones.limite)
    filas = filas.slice(0, opciones.limite)
    const otros = resto.reduce(
      (acc, [, g]) => ({ n: acc.n + g.n, sumas: acc.sumas.map((s, i) => s + (g.sumas[i] ?? 0)) }),
      { n: 0, sumas: medidas.map(() => 0) },
    )
    filas.push([`Otros (${resto.length})`, otros])
    nota = [nota, `Se muestran los ${opciones.limite} principales; el resto se agrupa en "Otros".`]
      .filter(Boolean)
      .join(' ')
  }

  const conConteo = opciones.conteo !== false
  return {
    titulo: opciones.titulo,
    nota,
    columnas: [
      { header: opciones.columna },
      ...(conConteo ? [{ header: opciones.conteo || 'Cantidad' }] : []),
      ...medidas.map((m) => ({ header: m.header, numFmt: m.numFmt })),
    ],
    filas: filas.map(([nombre, g]) => [nombre, ...(conConteo ? [g.n] : []), ...g.sumas]),
    total: true,
    porcentajeDe: conConteo ? 1 : medidas.length ? 1 : undefined,
  }
}

/**
 * Tabla cruzada (filas × columnas) con conteo o suma; agrega columna Total.
 * Útil, por ejemplo, para "tipo de cilindro × propietario".
 */
export function seccionCruzada<T>(
  rows: T[],
  opciones: {
    titulo: string
    columna: string
    fila: ClaveGrupo<T>
    columnaClave: ClaveGrupo<T>
    ordenColumnas?: string[]
    valor?: (row: T) => number
    nota?: string
    limite?: number
    numFmt?: string
  },
): ExcelResumenSeccion {
  const valor = opciones.valor ?? (() => 1)
  const columnasVistas = new Map<string, number>()
  const filas = new Map<string, Map<string, number>>()
  for (const row of rows) {
    const f = etiqueta(opciones.fila(row))
    const c = etiqueta(opciones.columnaClave(row))
    const v = valor(row)
    columnasVistas.set(c, (columnasVistas.get(c) ?? 0) + v)
    const celdas = filas.get(f) ?? new Map<string, number>()
    celdas.set(c, (celdas.get(c) ?? 0) + v)
    filas.set(f, celdas)
  }

  const preferidas = (opciones.ordenColumnas ?? []).filter((c) => columnasVistas.has(c))
  const restantes = [...columnasVistas.entries()]
    .filter(([c]) => !preferidas.includes(c))
    .sort((a, b) => b[1] - a[1])
    .map(([c]) => c)
  const columnas = [...preferidas, ...restantes]

  let lista = [...filas.entries()]
    .map(([nombre, celdas]) => {
      const valores = columnas.map((c) => celdas.get(c) ?? 0)
      return { nombre, valores, total: valores.reduce((a, b) => a + b, 0) }
    })
    .sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre, 'es'))

  let nota = opciones.nota
  if (opciones.limite && lista.length > opciones.limite) {
    const resto = lista.slice(opciones.limite)
    lista = lista.slice(0, opciones.limite)
    const valores = columnas.map((_, i) => resto.reduce((acc, r) => acc + r.valores[i]!, 0))
    lista.push({ nombre: `Otros (${resto.length})`, valores, total: valores.reduce((a, b) => a + b, 0) })
    nota = [nota, `Se muestran los ${opciones.limite} principales; el resto se agrupa en "Otros".`]
      .filter(Boolean)
      .join(' ')
  }

  return {
    titulo: opciones.titulo,
    nota,
    columnas: [
      { header: opciones.columna },
      ...columnas.map((c) => ({ header: c, numFmt: opciones.numFmt })),
      { header: 'Total', numFmt: opciones.numFmt },
    ],
    filas: lista.map((r): ExcelValor[] => [r.nombre, ...r.valores.map((v) => v || null), r.total]),
    total: true,
  }
}

export function contar<T>(rows: T[], predicado: (row: T) => boolean): number {
  return rows.reduce((acc, row) => acc + (predicado(row) ? 1 : 0), 0)
}

export function sumar<T>(rows: T[], valor: (row: T) => unknown): number {
  return Math.round(rows.reduce((acc, row) => acc + numero(valor(row)), 0) * 100) / 100
}

/** Días entre hoy (Lima) y una fecha YYYY-MM-DD; negativo si ya pasó. */
export function diasHasta(fecha?: string | null, hoy = hoyIso()): number | null {
  if (!fecha) return null
  const f = Date.parse(`${fecha.slice(0, 10)}T00:00:00Z`)
  const h = Date.parse(`${hoy}T00:00:00Z`)
  if (Number.isNaN(f) || Number.isNaN(h)) return null
  return Math.round((f - h) / 86_400_000)
}

function hoyIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}
