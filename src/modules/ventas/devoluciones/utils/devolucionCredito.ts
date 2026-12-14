import type { CreditoComprobante } from '../interfaces/devolucion.interface'

/** Lo que el modal necesita del comprobante para el dinero de la devolución. */
export interface MontosComprobante {
  montoDevolvibleMax: number
  saldoPendiente: number
  credito?: CreditoComprobante | null
}

export interface AlertaCredito {
  tono: 'aviso' | 'info'
  titulo: string
  texto: string
  montoCredito: number
  montoAbonado: number
  saldoPendiente: number
}

const soles = (valor: number) => `S/ ${valor.toFixed(2)}`
const redondear = (valor: number) => Math.round(valor * 100) / 100

/** Dinero que se puede entregar al cliente: lo que aún debe de la venta no se le devuelve. */
export function dineroMaximo(c: MontosComprobante): number {
  return Math.max(redondear(Number(c.montoDevolvibleMax) - Number(c.saldoPendiente || 0)), 0)
}

/** Parte del valor de lo que regresa que se descuenta de la cuenta por cobrar (hasta su saldo). */
export function deudaDescontada(c: MontosComprobante, importeLineas: number): number {
  if (!c.credito?.esCredito) return 0
  return Math.max(redondear(Math.min(Number(importeLineas) || 0, Number(c.saldoPendiente || 0))), 0)
}

/** Monto propuesto: lo que regresa menos lo que se descuenta de la deuda, hasta el máximo. */
export function montoSugerido(c: MontosComprobante, importeLineas: number): number {
  const excedente = redondear((Number(importeLineas) || 0) - deudaDescontada(c, importeLineas))
  return Math.max(Math.min(excedente, dineroMaximo(c)), 0)
}

/** Cómo queda la cuenta por cobrar con lo que regresa; vacío si no se descuenta nada. */
export function textoDeuda(c: MontosComprobante, importeLineas: number): string {
  const descontado = deudaDescontada(c, importeLineas)
  if (descontado <= 0) return ''
  const queda = Math.max(redondear(Number(c.saldoPendiente) - descontado), 0)
  return queda > 0
    ? `Se descuentan ${soles(descontado)} de la cuenta por cobrar; quedan ${soles(queda)} pendientes.`
    : `Se descuentan ${soles(descontado)} de la cuenta por cobrar; queda en ${soles(0)}.`
}

/** Aviso para una venta a crédito; null si fue al contado. Nunca bloquea la devolución. */
export function alertaCredito(c: MontosComprobante): AlertaCredito | null {
  const credito = c.credito
  if (!credito?.esCredito) return null
  const montos = {
    montoCredito: Number(credito.montoCredito),
    montoAbonado: Number(credito.montoAbonado),
    saldoPendiente: Number(credito.saldoPendiente),
  }
  const descuenta = `de la cuenta por cobrar (${soles(montos.saldoPendiente)}), con el motivo de la devolución.`
  const devuelveAbonado = 'se le devuelve como dinero, si corresponde.'
  if (montos.saldoPendiente <= 0 && montos.montoAbonado <= 0) {
    return {
      tono: 'info',
      titulo: 'Venta a crédito sin saldo',
      texto:
        'La cuenta por cobrar ya no tiene saldo (se canceló con una nota de crédito o devolución): no hay nada que cancelar.',
      ...montos,
    }
  }
  if (montos.saldoPendiente <= 0) {
    return {
      tono: 'aviso',
      titulo: 'Venta a crédito ya pagada',
      texto: `El cliente pagó todo el crédito: no hay cuenta por cobrar que cancelar. Lo abonado ${devuelveAbonado}`,
      ...montos,
    }
  }
  if (montos.montoAbonado > 0) {
    return {
      tono: 'aviso',
      titulo: 'Venta a crédito con pagos del cliente',
      texto: `Lo que regresa se descuenta primero ${descuenta} Si su valor supera ese saldo, la diferencia se le devuelve como dinero, hasta lo que ya abonó.`,
      ...montos,
    }
  }
  return { tono: 'info', titulo: 'Venta a crédito sin pagos', texto: `Lo que regresa se descuenta ${descuenta}`, ...montos }
}

/** Por qué no hay dinero que devolverle al cliente; vacío si sí lo hay. */
export function sinDineroQueDevolver(c: MontosComprobante): string {
  if (dineroMaximo(c) > 0) return ''
  if (c.credito?.esCredito && Number(c.credito.montoAbonado) <= 0) {
    return (
      'El cliente no ha pagado nada de esta venta a crédito: lo que regresa solo se descuenta de su deuda y no hay ' +
      'dinero que devolverle. Si pagó algo que no está registrado, primero regístralo como cobro en Cuentas por cobrar ' +
      'y luego registra la devolución.'
    )
  }
  return 'Ya se devolvió todo el dinero de esta venta: no queda nada por devolverle.'
}
