import type { SituacionBalon } from '@/modules/ventas/devoluciones/interfaces/devolucion.interface'
import type { DevolucionLineaUi } from '@/modules/ventas/devoluciones/utils/devolucionLineas'

/** Lo que el usuario marca por producto: una fila aunque se haya vendido en varios balones. */
export interface EstadoGrupo {
  seleccionada: boolean
  cantidadTexto: string
}

export interface GrupoBalon {
  idComprobanteDetalle: number
  codigoBalon: string
  situacionBalon: SituacionBalon | null
  puedeDevolverBalon: boolean
}

export interface GrupoProducto {
  clave: string
  descripcion: string
  unidad: string
  precioUnitario: number
  cantidadVendida: number
  cantidadPrevia: number
  cantidadMax: number
  idsDetalle: number[]
  balones: GrupoBalon[]
}

const redondear4 = (valor: number) => Math.round(valor * 10000) / 10000

/** El mismo producto al mismo precio es una sola fila (el gas no se controla por balón). */
export function claveGrupo(l: Pick<DevolucionLineaUi, 'idProducto' | 'precioUnitario'>) {
  return `${l.idProducto}|${Number(l.precioUnitario)}`
}

export function agruparPorProducto(lineas: DevolucionLineaUi[]): GrupoProducto[] {
  const grupos = new Map<string, GrupoProducto>()
  for (const l of lineas) {
    const clave = claveGrupo(l)
    let grupo = grupos.get(clave)
    if (!grupo) {
      grupo = {
        clave,
        descripcion: l.descripcion,
        unidad: l.unidad,
        precioUnitario: l.precioUnitario,
        cantidadVendida: 0,
        cantidadPrevia: 0,
        cantidadMax: 0,
        idsDetalle: [],
        balones: [],
      }
      grupos.set(clave, grupo)
    }
    grupo.cantidadVendida = redondear4(grupo.cantidadVendida + l.cantidadVendida)
    grupo.cantidadPrevia = redondear4(grupo.cantidadPrevia + l.cantidadPrevia)
    grupo.cantidadMax = redondear4(grupo.cantidadMax + Math.max(l.cantidadMax, 0))
    grupo.idsDetalle.push(l.idComprobanteDetalle)
    if (l.codigoBalon) {
      grupo.balones.push({
        idComprobanteDetalle: l.idComprobanteDetalle,
        codigoBalon: l.codigoBalon,
        situacionBalon: l.situacionBalon,
        puedeDevolverBalon: l.puedeDevolverBalon,
      })
    }
  }
  return [...grupos.values()]
}

/**
 * Reparte la cantidad de un producto entre sus líneas: primero las de los balones que
 * el cliente devuelve, luego el resto en el orden de la venta, sin pasar el máximo de cada una.
 */
export function repartirCantidad(lineas: DevolucionLineaUi[], cantidad: number): Map<number, number> {
  const orden = [...lineas.filter((l) => l.devolverBalon), ...lineas.filter((l) => !l.devolverBalon)]
  const reparto = new Map<number, number>()
  let resto = Math.max(Number(cantidad) || 0, 0)
  for (const l of orden) {
    if (resto <= 0) break
    const parte = redondear4(Math.min(resto, Math.max(l.cantidadMax, 0)))
    if (parte <= 0) continue
    reparto.set(l.idComprobanteDetalle, parte)
    resto = redondear4(resto - parte)
  }
  return reparto
}

/** Pasa lo marcado por producto a las líneas del comprobante, que es lo que se envía al API. */
export function aplicarGrupos(lineas: DevolucionLineaUi[], estados: Record<string, EstadoGrupo>): DevolucionLineaUi[] {
  const repartos = new Map<string, Map<number, number>>()
  for (const [clave, estado] of Object.entries(estados)) {
    if (!estado.seleccionada) continue
    repartos.set(
      clave,
      repartirCantidad(
        lineas.filter((l) => claveGrupo(l) === clave),
        Number(estado.cantidadTexto || 0),
      ),
    )
  }
  return lineas.map((l) => {
    const parte = repartos.get(claveGrupo(l))?.get(l.idComprobanteDetalle) ?? 0
    return { ...l, seleccionada: parte > 0, cantidad: parte, cantidadTexto: parte > 0 ? String(parte) : '' }
  })
}

/** Por qué un producto no tiene gas para devolver. */
export function motivoSinGas(grupo: GrupoProducto): string {
  const situaciones = grupo.balones.map((b) => b.situacionBalon)
  if (situaciones.includes('NO_ENTREGADO')) {
    return 'Según el sistema los balones aún no se entregan al cliente: corrige con nota de crédito o anulando la salida.'
  }
  if (situaciones.length && situaciones.every((s) => s === 'RETORNADO' || s === 'DEVUELTO')) {
    return 'Los balones ya volvieron a la empresa: la venta cerró su ciclo y no corresponde devolución.'
  }
  return 'Ya se devolvió o acreditó todo.'
}

/** Por qué no se puede marcar un envase. */
export function motivoBalonNoDisponible(situacion: SituacionBalon | null): string {
  if (situacion === 'NO_ENTREGADO') return 'Aún no se entrega al cliente: corrige con nota de crédito o anulando la salida.'
  if (situacion === 'RETORNADO') return 'Ya volvió a la empresa: la venta cerró su ciclo.'
  if (situacion === 'DEVUELTO') return 'Ya regresó en otra devolución.'
  return 'No está con el cliente; no se puede recibir como devolución.'
}
