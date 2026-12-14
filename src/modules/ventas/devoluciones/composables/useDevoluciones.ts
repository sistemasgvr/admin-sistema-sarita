import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { devolucionesQueryKeys } from '@/modules/ventas/devoluciones/constants/devolucionesQueryKeys'
import type {
  CreateDevolucionPayload,
  DevolucionListFilters,
} from '@/modules/ventas/devoluciones/interfaces/devolucion.interface'
import { devolucionesService } from '@/modules/ventas/devoluciones/services/devoluciones.service'
import { comprobantesQueryKeys } from '@/modules/ventas/comprobantes/constants/comprobantesQueryKeys'
import { balonesQueryKeys } from '@/modules/balones/cilindros/constants/balonesQueryKeys'
import { prestamosQueryKeys } from '@/modules/balones/prestamos/constants/prestamosQueryKeys'
import { productosQueryKeys } from '@/modules/productos/articulos/constants/productosQueryKeys'
import { stockQueryKeys } from '@/modules/productos/stock/constants/stockQueryKeys'
import { finanzasQueryKeys } from '@/modules/finanzas/constants/finanzasQueryKeys'
import { dashboardQueryKeys } from '@/modules/dashboard/constants/dashboardQueryKeys'
import { invalidateCajaQueries } from '@/modules/caja/composables/useCajaQuery'
import { toastApiError, toastSuccess } from '@/shared/composables/useToast'

export function useDevolucionesQuery(filters: Ref<DevolucionListFilters>) {
  return useQuery({
    queryKey: computed(() => devolucionesQueryKeys.list(filters.value)),
    queryFn: () => devolucionesService.listar(filters.value),
    placeholderData: keepPreviousData,
  })
}

export function useDevolucionQuery(id: Ref<number | null>) {
  return useQuery({
    queryKey: computed(() => devolucionesQueryKeys.detail(id.value ?? 0)),
    queryFn: () => devolucionesService.obtenerPorId(id.value as number),
    enabled: computed(() => id.value != null),
  })
}

export function useComprobanteParaDevolucionQuery(idComprobante: Ref<number | null>) {
  return useQuery({
    queryKey: computed(() => devolucionesQueryKeys.comprobante(idComprobante.value ?? 0)),
    queryFn: () => devolucionesService.obtenerComprobante(idComprobante.value as number),
    enabled: computed(() => idComprobante.value != null),
    staleTime: 0,
  })
}

/** Una devolución mueve inventario, balones, deuda, caja y el dashboard. */
function invalidarAfectados(queryClient: ReturnType<typeof useQueryClient>) {
  for (const queryKey of [
    devolucionesQueryKeys.all,
    comprobantesQueryKeys.all,
    stockQueryKeys.all,
    productosQueryKeys.all,
    balonesQueryKeys.all,
    prestamosQueryKeys.all,
    finanzasQueryKeys.all,
    dashboardQueryKeys.all,
  ]) {
    void queryClient.invalidateQueries({ queryKey })
  }
  void invalidateCajaQueries(queryClient)
}

export function useCrearDevolucionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateDevolucionPayload) => devolucionesService.crear(payload),
    onSuccess: (devolucion) => {
      invalidarAfectados(queryClient)
      toastSuccess(`Devolución ${devolucion.codigo} registrada`)
    },
    onError: (error) => toastApiError(error, 'No se pudo registrar la devolución'),
  })
}

export function useAnularDevolucionMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo: string }) =>
      devolucionesService.anular(id, motivo),
    onSuccess: (devolucion) => {
      invalidarAfectados(queryClient)
      toastSuccess(`Devolución ${devolucion.codigo} anulada`)
    },
    onError: (error) => toastApiError(error, 'No se pudo anular la devolución'),
  })
}
