<template>
  <div
    class="w-full min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3"
  >
    <div
      v-if="$slots.toolbar"
      class="border-b border-gray-200 px-4 py-4 sm:px-6 dark:border-gray-800"
    >
      <slot name="toolbar" />
    </div>

    <!-- Vista móvil: tarjetas -->
    <div class="md:hidden">
      <div
        v-if="loading"
        class="flex min-h-[min(50dvh,22rem)] items-center justify-center px-4 py-12 text-center sm:px-6"
      >
        <slot name="loading">
          <p class="text-sm text-gray-500 dark:text-gray-400">Cargando registros...</p>
        </slot>
      </div>

      <div
        v-else-if="!rows.length"
        class="flex min-h-[min(50dvh,22rem)] items-center justify-center px-4 py-12 text-center sm:px-6"
      >
        <slot name="empty">
          <p class="text-sm text-gray-500 dark:text-gray-400">{{ emptyText }}</p>
        </slot>
      </div>

      <div v-else class="divide-y divide-gray-200 dark:divide-gray-700">
        <article
          v-for="(row, index) in rows"
          :key="resolveTableRowKey(row, index, rowKey)"
          class="p-4"
        >
          <header
            v-if="mobileLayout.primary || mobileLayout.badge"
            class="flex items-start justify-between gap-3 border-b border-gray-100 pb-3 dark:border-gray-800"
          >
            <div
              v-if="mobileLayout.primary"
              class="app-table__cell-content min-w-0 flex-1"
              :title="cellTitle(row, mobileLayout.primary)"
            >
              <slot
                :name="`cell-${mobileLayout.primary.key}`"
                :row="row"
                :value="getTableCellValue(row, mobileLayout.primary.key)"
                :index="index"
                :column="mobileLayout.primary"
              >
                <p
                  class="truncate font-medium text-brand-600 text-theme-sm dark:text-brand-400"
                  :title="formatTableCellValue(row, mobileLayout.primary)"
                >
                  {{ formatTableCellValue(row, mobileLayout.primary) }}
                </p>
              </slot>
            </div>

            <div v-if="mobileLayout.badge" class="shrink-0">
              <slot
                :name="`cell-${mobileLayout.badge.key}`"
                :row="row"
                :value="getTableCellValue(row, mobileLayout.badge.key)"
                :index="index"
                :column="mobileLayout.badge"
              >
                <p class="text-theme-xs text-gray-500 dark:text-gray-400">
                  {{ formatTableCellValue(row, mobileLayout.badge) }}
                </p>
              </slot>
            </div>
          </header>

          <div v-if="mobileLayout.fields.length" class="grid grid-cols-2 gap-x-4 gap-y-3 py-3">
            <div
              v-for="column in mobileLayout.fields"
              :key="column.key"
              class="min-w-0"
              :class="column.cellClass"
            >
              <p
                class="text-theme-xs font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500"
              >
                {{ column.label }}
              </p>
              <div
                class="app-table__cell-content mt-0.5 min-w-0 text-theme-sm text-gray-800 dark:text-white/90"
                :title="cellTitle(row, column)"
              >
                <slot
                  :name="`cell-${column.key}`"
                  :row="row"
                  :value="getTableCellValue(row, column.key)"
                  :index="index"
                  :column="column"
                >
                  <p
                    class="truncate text-gray-600 dark:text-gray-300"
                    :title="formatTableCellValue(row, column)"
                  >
                    {{ formatTableCellValue(row, column) }}
                  </p>
                </slot>
              </div>
            </div>
          </div>

          <footer
            v-if="showActions"
            class="flex flex-wrap items-center justify-evenly gap-1 border-t border-gray-100 pt-3 dark:border-gray-800 sm:gap-2"
          >
            <slot name="actions" :row="row" :index="index" />
          </footer>
        </article>
      </div>
    </div>

    <!-- Vista escritorio: tabla -->
    <div class="relative hidden w-full min-w-0 md:block">
      <div
        ref="scrollerRef"
        class="overflow-x-auto custom-scrollbar"
        :class="{ 'app-table__scroll-vertical overflow-y-auto': maxHeight }"
        :style="maxHeight ? { maxHeight } : undefined"
        @scroll="updateScrollOverflow"
      >
        <table class="w-full min-w-[56rem]">
          <thead>
            <tr class="border-b border-gray-200 dark:border-gray-700">
              <th
                v-for="column in visibleColumns"
                :key="column.key"
                class="px-5 py-3 sm:px-6"
                :class="[getTableAlignClass(column.align), column.headerClass]"
              >
                <slot :name="`header-${column.key}`" :column="column">
                  <p
                    class="font-medium text-gray-500 text-theme-xs dark:text-gray-400 whitespace-nowrap"
                  >
                    {{ column.label }}
                  </p>
                </slot>
              </th>

              <th
                v-if="showActions"
                class="px-5 py-3 text-right sm:px-6"
                :class="actionsHeaderClass"
              >
                <slot name="header-actions">
                  <p
                    class="font-medium text-gray-500 text-theme-xs dark:text-gray-400 whitespace-nowrap"
                  >
                    {{ actionsLabel }}
                  </p>
                </slot>
              </th>
            </tr>
          </thead>

          <tbody class="divide-y divide-gray-200 dark:divide-gray-700">
            <tr v-if="loading">
              <td :colspan="totalColumns" class="px-5 py-10 text-center sm:px-6">
                <slot name="loading">
                  <p class="text-sm text-gray-500 dark:text-gray-400">Cargando registros...</p>
                </slot>
              </td>
            </tr>

            <tr v-else-if="!rows.length">
              <td :colspan="totalColumns" class="px-5 py-10 text-center sm:px-6">
                <slot name="empty">
                  <p class="text-sm text-gray-500 dark:text-gray-400">{{ emptyText }}</p>
                </slot>
              </td>
            </tr>

            <tr
              v-else
              v-for="(row, index) in rows"
              :key="resolveTableRowKey(row, index, rowKey)"
              class="border-t border-gray-100 dark:border-gray-800"
            >
              <td
                v-for="column in visibleColumns"
                :key="column.key"
                class="px-5 py-4 sm:px-6"
                :class="[getTableAlignClass(column.align), column.cellClass]"
              >
                <div
                  class="app-table__cell-content min-w-0 max-w-sm"
                  :title="cellTitle(row, column)"
                >
                  <slot
                    :name="`cell-${column.key}`"
                    :row="row"
                    :value="getTableCellValue(row, column.key)"
                    :index="index"
                    :column="column"
                  >
                    <p
                      class="truncate text-gray-500 text-theme-sm dark:text-gray-400"
                      :title="formatTableCellValue(row, column)"
                    >
                      {{ formatTableCellValue(row, column) }}
                    </p>
                  </slot>
                </div>
              </td>

              <td v-if="showActions" class="px-5 py-4 text-right sm:px-6">
                <div class="flex flex-wrap items-center justify-end gap-1 sm:gap-2">
                  <slot name="actions" :row="row" :index="index" />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div
        v-if="canScrollRight"
        class="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-white to-transparent dark:from-gray-900"
        aria-hidden="true"
      />
    </div>

    <slot name="footer" />
  </div>
</template>

<script setup lang="ts" generic="T extends object">
import { computed, nextTick, onBeforeUnmount, onMounted, onUpdated, ref, watch } from 'vue'
import type { TableColumn, TableRowKey } from '@/shared/interfaces/table.interface'
import {
  formatTableCellValue,
  getTableAlignClass,
  getTableCellValue,
  resolveMobileLayout,
  resolveTableRowKey,
} from '@/shared/utils/table'

interface AppTableProps {
  columns: TableColumn<T>[]
  rows: T[]
  rowKey?: TableRowKey<T>
  loading?: boolean
  emptyText?: string
  showActions?: boolean
  actionsLabel?: string
  actionsHeaderClass?: string
  /** Sobrescribe la columna principal en vista móvil (por defecto: primera columna). */
  mobilePrimaryKey?: string
  /** Sobrescribe la columna de estado/badge en vista móvil (por defecto: detecta «estado»). */
  mobileBadgeKey?: string
  /** Alto máximo (CSS) de la tabla en escritorio: las filas se desplazan y el encabezado queda fijo. */
  maxHeight?: string
}

const props = withDefaults(defineProps<AppTableProps>(), {
  loading: false,
  emptyText: 'No hay registros para mostrar.',
  showActions: true,
  actionsLabel: 'Acciones',
  actionsHeaderClass: '',
})

const visibleColumns = computed(() => props.columns.filter((column) => !column.hidden))

function cellTitle(row: T, column: TableColumn<T>) {
  const value = getTableCellValue(row, column.key)
  return typeof value === 'string' ? formatTableCellValue(row, column) : undefined
}

const mobileLayout = computed(() =>
  resolveMobileLayout(visibleColumns.value, {
    primaryKey: props.mobilePrimaryKey,
    badgeKey: props.mobileBadgeKey,
  }),
)

const totalColumns = computed(() => visibleColumns.value.length + (props.showActions ? 1 : 0))

const scrollerRef = ref<HTMLElement | null>(null)
const canScrollRight = ref(false)
let resizeObserver: ResizeObserver | null = null

function updateScrollOverflow() {
  const el = scrollerRef.value
  if (!el) {
    canScrollRight.value = false
    return
  }
  canScrollRight.value = el.scrollWidth - el.clientWidth - el.scrollLeft > 8
}

// Con alto máximo, al cambiar de página las filas nuevas se leen desde arriba.
watch(
  () => {
    const primera = props.rows[0]
    return primera ? resolveTableRowKey(primera, 0, props.rowKey) : undefined
  },
  () => {
    if (props.maxHeight && scrollerRef.value) scrollerRef.value.scrollTop = 0
  },
)

onMounted(() => {
  updateScrollOverflow()
  if (scrollerRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => updateScrollOverflow())
    resizeObserver.observe(scrollerRef.value)
  }
  window.addEventListener('resize', updateScrollOverflow)
})

onUpdated(() => {
  void nextTick(updateScrollOverflow)
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  window.removeEventListener('resize', updateScrollOverflow)
})
</script>

<style scoped>
/* El contenido del slot también debe respetar el ancho de la columna. */
.app-table__cell-content :deep(p) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.app-table__scroll-vertical thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background-color: var(--color-white);
  /* El borde de la fila no acompaña al encabezado fijo; la sombra sí. */
  box-shadow: inset 0 -1px 0 var(--color-gray-200);
}

.dark .app-table__scroll-vertical thead th {
  background-color: var(--color-gray-900);
  box-shadow: inset 0 -1px 0 var(--color-gray-800);
}
</style>
