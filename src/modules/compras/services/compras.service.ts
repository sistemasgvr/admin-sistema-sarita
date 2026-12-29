import {
  apiDelete,
  apiGet,
  apiGetPaginated,
  apiPatch,
  apiPost,
} from '@/shared/api/apiClient'
import type {
  RegistrarBalonesCompraPayload,
  RegistrarBalonesCompraResult,
  ActualizarCompraCabeceraPayload,
  ActualizarCompraDetallePayload,
  Compra,
  CompraAdjunto,
  CompraListItem,
  CompraListFilters,
  CreateCompraDetalleLineaPayload,
  CreateCompraPayload,
  EliminarCompraResponse,
} from '@/modules/compras/interfaces/compra.interface'

export const comprasService = {
  listar(filters: CompraListFilters) {
    return apiGetPaginated<CompraListItem>('/compras', {
      params: filters,
    })
  },

  obtenerPorId(id: number) {
    return apiGet<Compra>(`/compras/${id}`)
  },

  crear(payload: CreateCompraPayload) {
    return apiPost<Compra>('/compras', payload)
  },

  actualizarCabecera(id: number, payload: ActualizarCompraCabeceraPayload) {
    return apiPatch<Compra>(`/compras/${id}`, payload)
  },

  registrarBalones(id: number, payload: RegistrarBalonesCompraPayload) {
    return apiPost<RegistrarBalonesCompraResult>(`/compras/${id}/balones`, payload)
  },

  asignarCilindros(id: number, balones: number[]) {
    return apiPatch<Compra>(`/compras/${id}/cilindros`, { balones })
  },

  crearDetalle(id: number, payload: CreateCompraDetalleLineaPayload) {
    return apiPost<Compra>(`/compras/${id}/detalle`, payload)
  },

  actualizarDetalle(idDetalle: number, payload: ActualizarCompraDetallePayload) {
    return apiPatch<Compra>(`/compras/detalle/${idDetalle}`, payload)
  },

  eliminarDetalle(idDetalle: number, idUsuarioAuditoria: number) {
    return apiDelete<EliminarCompraResponse>(`/compras/detalle/${idDetalle}`, {
      data: { idUsuarioAuditoria },
    })
  },

  anular(id: number, idUsuarioAuditoria: number) {
    return apiDelete<EliminarCompraResponse>(`/compras/${id}`, {
      data: { idUsuarioAuditoria },
    })
  },

  listarAdjuntos(id: number) {
    return apiGet<CompraAdjunto[]>(`/compras/${id}/adjuntos`)
  },

  agregarAdjunto(id: number, payload: { idArchivo: number; descripcion?: string }) {
    return apiPost<CompraAdjunto>(`/compras/${id}/adjuntos`, payload)
  },

  eliminarAdjunto(id: number, idAdjunto: number) {
    return apiDelete<{ eliminado: boolean }>(`/compras/${id}/adjuntos/${idAdjunto}`)
  },
}
