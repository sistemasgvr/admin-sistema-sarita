import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { usePaginacionLocal } from '@/shared/composables/usePaginacionLocal'

const lista = (n: number) => Array.from({ length: n }, (_, i) => i + 1)

describe('usePaginacionLocal', () => {
  it('muestra solo las filas de la página actual', () => {
    const { pagina, filasPagina, total } = usePaginacionLocal(ref(lista(25)))

    expect(total.value).toBe(25)
    expect(filasPagina.value).toEqual(lista(10))

    pagina.value = 3
    expect(filasPagina.value).toEqual([21, 22, 23, 24, 25])
  })

  it('respeta el tamaño de página elegido', () => {
    const { limite, filasPagina } = usePaginacionLocal(ref(lista(25)))
    limite.value = 20
    expect(filasPagina.value).toHaveLength(20)
  })

  it('no queda en una página vacía cuando la lista se acorta', () => {
    const filas = ref(lista(25))
    const { pagina, filasPagina } = usePaginacionLocal(filas)
    pagina.value = 3
    filas.value = lista(12)
    expect(filasPagina.value).toEqual([11, 12])
  })

  it('vuelve a la primera página cuando cambian los filtros', async () => {
    const filtro = ref('a')
    const { pagina } = usePaginacionLocal(ref(lista(25)), { reiniciarAl: filtro })
    pagina.value = 2
    filtro.value = 'b'
    await nextTick()
    expect(pagina.value).toBe(1)
  })

  it('conserva la página si los datos se refrescan sin cambiar filtros', async () => {
    const filas = ref(lista(25))
    const { pagina } = usePaginacionLocal(filas, { reiniciarAl: ref('a') })
    pagina.value = 2
    filas.value = lista(26)
    await nextTick()
    expect(pagina.value).toBe(2)
  })
})
