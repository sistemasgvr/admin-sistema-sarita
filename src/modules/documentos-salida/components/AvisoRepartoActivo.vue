<template>
  <div
    v-if="idReparto"
    role="alert"
    class="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
  >
    <AppIcon :name="ICONS.alertTriangle" :size="14" class="mt-0.5 shrink-0" />
    <span>
      Esta guía de recarga tiene el reparto #{{ idReparto }} activo ({{ estadoTexto }}).
      <strong class="font-semibold">Termínalo para poder {{ accion }}.</strong>
      <RouterLink
        :to="{ name: 'admin-operativa-actividades-detalle', params: { id: idReparto } }"
        target="_blank"
        class="ml-1 font-semibold underline"
        >Abrir reparto</RouterLink
      >
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/shared/components/AppIcon.vue'
import { ICONS } from '@/shared/constants/icons'

const props = defineProps<{
  idReparto?: number | null
  estado?: string | null
  /** Qué queda en espera, p. ej. «guardar la compra». */
  accion: string
}>()

const estadoTexto = computed(() =>
  (props.estado || 'PENDIENTE').replace(/_/g, ' ').toLowerCase(),
)
</script>
