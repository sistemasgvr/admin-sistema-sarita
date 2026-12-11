import { computed, ref, toValue, watch, type MaybeRefOrGetter, type WatchSource } from 'vue'
import { getTotalPages } from '@/shared/utils/pagination'

/** Pagina en el navegador una lista que el API ya entrega completa. */
export function usePaginacionLocal<T>(
  filas: MaybeRefOrGetter<T[]>,
  opciones: {
    limite?: number
    /** Al cambiar (p. ej. los filtros) se vuelve a la primera página. */
    reiniciarAl?: WatchSource
  } = {},
) {
  const pagina = ref(1)
  const limite = ref(opciones.limite ?? 10)

  const total = computed(() => toValue(filas).length)

  const filasPagina = computed(() => {
    // Si la lista se acorta, se muestra la última página existente y no una vacía.
    const ultima = Math.max(getTotalPages(total.value, limite.value), 1)
    const inicio = (Math.min(pagina.value, ultima) - 1) * limite.value
    return toValue(filas).slice(inicio, inicio + limite.value)
  })

  if (opciones.reiniciarAl) {
    watch(opciones.reiniciarAl, () => {
      pagina.value = 1
    })
  }

  return { pagina, limite, total, filasPagina }
}
