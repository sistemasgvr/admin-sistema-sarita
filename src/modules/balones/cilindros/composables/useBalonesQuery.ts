import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { balonesQueryKeys } from '@/modules/balones/cilindros/constants/balonesQueryKeys'
import { balonesService } from '@/modules/balones/cilindros/services/balones.service'
import type { BalonListFilters } from '@/modules/balones/cilindros/interfaces/balon.interface'

export function useBalonesQuery(filters: Ref<BalonListFilters>) {
  return useQuery({
    queryKey: computed(() => balonesQueryKeys.list(filters.value)),
    queryFn: () => balonesService.listar(filters.value),
    placeholderData: keepPreviousData,
  })
}

export function useBalonQuery(id: Ref<number | null | undefined>) {
  return useQuery({
    queryKey: computed(() => balonesQueryKeys.detail(id.value ?? 0)),
    queryFn: () => balonesService.obtenerPorId(id.value!),
    enabled: computed(() => id.value != null && id.value > 0),
  })
}

export function usePhHistorialQuery(id: Ref<number | null | undefined>) {
  return useQuery({
    queryKey: computed(() => balonesQueryKeys.phHistorial(id.value ?? 0)),
    queryFn: () => balonesService.listarPhHistorial(id.value!, { pagina: 1, limite: 50 }),
    enabled: computed(() => id.value != null && id.value > 0),
  })
}

/** Procesos abiertos del cilindro; se consulta al editar para advertir antes de cambiar el estado. */
export function useProcesosPendientesQuery(
  id: Ref<number | null | undefined>,
  enabled: Ref<boolean> = computed(() => true),
) {
  return useQuery({
    queryKey: computed(() => balonesQueryKeys.procesosPendientes(id.value ?? 0)),
    queryFn: () => balonesService.listarProcesosPendientes(id.value!),
    enabled: computed(() => enabled.value && id.value != null && id.value > 0),
  })
}

export function useEstadoHistorialQuery(id: Ref<number | null | undefined>) {
  return useQuery({
    queryKey: computed(() => balonesQueryKeys.estadoHistorial(id.value ?? 0)),
    queryFn: () => balonesService.listarEstadoHistorial(id.value!, { pagina: 1, limite: 50 }),
    enabled: computed(() => id.value != null && id.value > 0),
  })
}
