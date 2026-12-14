import { apiGet, apiGetPaginated, apiPost } from '@/shared/api/apiClient'
import type {
  ComprobanteParaDevolucion,
  CreateDevolucionPayload,
  Devolucion,
  DevolucionListFilters,
  DevolucionListItem,
} from '@/modules/ventas/devoluciones/interfaces/devolucion.interface'

export const devolucionesService = {
  listar(filters: DevolucionListFilters) {
    return apiGetPaginated<DevolucionListItem>('/devoluciones', { params: filters })
  },

  obtenerPorId(id: number) {
    return apiGet<Devolucion>(`/devoluciones/${id}`)
  },

  obtenerComprobante(idComprobante: number) {
    return apiGet<ComprobanteParaDevolucion>(`/devoluciones/comprobante/${idComprobante}`)
  },

  crear(payload: CreateDevolucionPayload) {
    return apiPost<Devolucion>('/devoluciones', payload)
  },

  anular(id: number, motivo: string) {
    return apiPost<Devolucion>(`/devoluciones/${id}/anular`, { motivo })
  },
}
