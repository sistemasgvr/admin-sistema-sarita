import { describe, expect, it } from 'vitest'
import {
  alertaCredito,
  deudaDescontada,
  dineroMaximo,
  montoSugerido,
  sinDineroQueDevolver,
  textoDeuda,
} from './devolucionCredito'

const contado = { montoDevolvibleMax: 350, saldoPendiente: 0 }
const credito = (montoAbonado: number, saldoPendiente: number, montoDevolvibleMax = 350) => ({
  montoDevolvibleMax,
  saldoPendiente,
  credito: { esCredito: true, montoCredito: montoAbonado + saldoPendiente, montoAbonado, saldoPendiente },
})

describe('dineroMaximo', () => {
  it('al contado es lo que aún se puede devolver', () => {
    expect(dineroMaximo(contado)).toBe(350)
  })

  it('a crédito descuenta el saldo que se cancela: queda lo abonado', () => {
    expect(dineroMaximo(credito(100, 250))).toBe(100)
  })

  it('nunca es negativo', () => {
    expect(dineroMaximo(credito(0, 350, 200))).toBe(0)
  })
})

describe('montoSugerido', () => {
  it('al contado sigue al importe de lo que regresa, hasta el máximo', () => {
    expect(montoSugerido(contado, 80)).toBe(80)
    expect(montoSugerido(contado, 500)).toBe(350)
  })

  it('a crédito, si lo que regresa no supera la deuda, no sugiere dinero', () => {
    expect(montoSugerido(credito(150, 250, 400), 200)).toBe(0)
  })

  it('a crédito sugiere solo lo que excede la deuda', () => {
    expect(montoSugerido(credito(150, 250, 400), 300)).toBe(50)
  })

  it('a crédito el excedente no supera lo abonado', () => {
    expect(montoSugerido(credito(150, 250, 400), 400)).toBe(150)
  })
})

describe('deudaDescontada y textoDeuda', () => {
  it('al contado no descuenta deuda', () => {
    expect(deudaDescontada(contado, 100)).toBe(0)
    expect(textoDeuda(contado, 100)).toBe('')
  })

  it('parcial: descuenta lo que regresa y dice cuánto queda', () => {
    expect(deudaDescontada(credito(150, 250, 400), 200)).toBe(200)
    expect(textoDeuda(credito(150, 250, 400), 200)).toBe(
      'Se descuentan S/ 200.00 de la cuenta por cobrar; quedan S/ 50.00 pendientes.',
    )
  })

  it('si supera el saldo descuenta hasta el saldo y la cuenta queda en cero', () => {
    expect(deudaDescontada(credito(150, 250, 400), 300)).toBe(250)
    expect(textoDeuda(credito(150, 250, 400), 300)).toBe(
      'Se descuentan S/ 250.00 de la cuenta por cobrar; queda en S/ 0.00.',
    )
  })

  it('sin nada que regrese no descuenta', () => {
    expect(textoDeuda(credito(150, 250, 400), 0)).toBe('')
  })
})

describe('alertaCredito', () => {
  it('al contado no hay alerta', () => {
    expect(alertaCredito(contado)).toBeNull()
  })

  it('con pagos avisa sin bloquear y muestra abonado y por cobrar', () => {
    expect(alertaCredito(credito(100, 250))).toEqual({
      tono: 'aviso',
      titulo: 'Venta a crédito con pagos del cliente',
      texto:
        'Lo que regresa se descuenta primero de la cuenta por cobrar (S/ 250.00), con el motivo de la devolución. Si su valor supera ese saldo, la diferencia se le devuelve como dinero, hasta lo que ya abonó.',
      montoCredito: 350,
      montoAbonado: 100,
      saldoPendiente: 250,
    })
  })

  it('sin pagos solo informa que la cuenta se cancela', () => {
    expect(alertaCredito(credito(0, 350))).toMatchObject({
      tono: 'info',
      titulo: 'Venta a crédito sin pagos',
      texto: 'Lo que regresa se descuenta de la cuenta por cobrar (S/ 350.00), con el motivo de la devolución.',
    })
  })

  it('crédito sin saldo ni pagos (cancelado por nota de crédito): no habla de pagos', () => {
    expect(alertaCredito(credito(0, 0))).toMatchObject({
      tono: 'info',
      titulo: 'Venta a crédito sin saldo',
      texto: 'La cuenta por cobrar ya no tiene saldo (se canceló con una nota de crédito o devolución): no hay nada que cancelar.',
    })
  })

  it('crédito ya pagado: no queda nada por cancelar', () => {
    expect(alertaCredito(credito(350, 0))).toMatchObject({
      tono: 'aviso',
      titulo: 'Venta a crédito ya pagada',
      texto: 'El cliente pagó todo el crédito: no hay cuenta por cobrar que cancelar. Lo abonado se le devuelve como dinero, si corresponde.',
    })
  })
})

describe('sinDineroQueDevolver', () => {
  it('vacío si hay dinero que devolver', () => {
    expect(sinDineroQueDevolver(contado)).toBe('')
    expect(sinDineroQueDevolver(credito(100, 250))).toBe('')
  })

  it('a crédito sin pagos explica que solo se descuenta la deuda y cómo registrar un pago no registrado', () => {
    const texto = sinDineroQueDevolver(credito(0, 140, 140))
    expect(texto).toContain('no ha pagado nada')
    expect(texto).toContain('Cuentas por cobrar')
  })

  it('si ya se devolvió todo el dinero lo dice', () => {
    expect(sinDineroQueDevolver({ montoDevolvibleMax: 0, saldoPendiente: 0 })).toContain('Ya se devolvió todo')
  })
})
