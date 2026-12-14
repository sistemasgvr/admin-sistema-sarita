import type { DevolucionListFilters } from '@/modules/ventas/devoluciones/interfaces/devolucion.interface'

export const devolucionesQueryKeys = {
  all: ['devoluciones'] as const,
  lists: () => [...devolucionesQueryKeys.all, 'list'] as const,
  list: (filters: DevolucionListFilters) => [...devolucionesQueryKeys.lists(), filters] as const,
  detail: (id: number) => [...devolucionesQueryKeys.all, 'detail', id] as const,
  comprobante: (idComprobante: number) =>
    [...devolucionesQueryKeys.all, 'comprobante', idComprobante] as const,
}
