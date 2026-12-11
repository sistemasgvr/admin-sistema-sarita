import { watch } from 'vue'

/**
 * Conserva el estado de una tabla (búsqueda, filtros, página) mientras dura la
 * pestaña del navegador. Al salir de la vista y volver, o al recargar, la tabla
 * se abre con los mismos filtros en vez de vacía.
 *
 * Se usa sessionStorage: cada pestaña tiene su propio estado y se olvida al
 * cerrarla, así no arrastra filtros viejos a la siguiente sesión.
 */
const PREFIJO = 'sarita:lista:'

export function usePersistedListState<T extends object>(clave: string, obtener: () => T) {
  const storageKey = `${PREFIJO}${clave}`

  const leer = (): Partial<T> | null => {
    try {
      const raw = sessionStorage.getItem(storageKey)
      if (!raw) return null
      const valor = JSON.parse(raw) as unknown
      return valor && typeof valor === 'object' ? (valor as Partial<T>) : null
    } catch {
      return null
    }
  }

  const guardar = (estado: T) => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(estado))
    } catch {
      // Storage lleno o bloqueado: la tabla sigue funcionando, solo sin recordar filtros.
    }
  }

  watch(obtener, guardar, { deep: true })

  return { leer }
}
