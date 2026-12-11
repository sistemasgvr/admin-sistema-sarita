<template>
  <div>
    <PageBreadcrumb
      page-title="Mapa de clientes"
      :items="[{ label: 'Clientes', to: '/admin/clientes' }, { label: 'Mapa' }]"
    />

    <div
      class="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4"
    >
      <div class="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-end">
        <div data-tutorial="mapa-buscador" class="min-w-0 flex-1 sm:max-w-sm">
          <AppInput
            v-model="buscar"
            type="search"
            placeholder="Buscar cliente por nombre o documento..."
          />
        </div>

        <div data-tutorial="mapa-filtros" class="grid grid-cols-2 gap-2 sm:flex sm:shrink-0 sm:gap-2">
          <div class="min-w-0 sm:w-36">
            <AppSelect
              v-model="mostrarClientes"
              label="Estado"
              :options="estadoFiltroOptions"
            />
          </div>
          <div class="min-w-0 sm:w-48">
            <AppSelect
              v-model="filtroBalones"
              label="Balones"
              :options="balonesFiltroOptions"
            />
          </div>
        </div>
      </div>

      <AppExportExcelButton :on-export="exportarMapa" />
      <p class="shrink-0 text-sm text-gray-500 sm:pb-2.5 dark:text-gray-400">
        {{ clientesConCoordenadas }} cliente{{ clientesConCoordenadas !== 1 ? 's' : '' }}
        <span v-if="clientesConBalones > 0"> · {{ clientesConBalones }} con balones</span>
      </p>
    </div>

    <div
      data-tutorial="mapa-leyenda"
      class="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400"
    >
      <span class="inline-flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-full bg-gray-400"></span>
        Sin balones
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-full bg-brand-500"></span>
        Con balones
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-full bg-amber-500"></span>
        Atención / vencido
      </span>
      <span class="inline-flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 rounded-full bg-error-500"></span>
        Crítico (180+ días)
      </span>
    </div>

    <div
      data-tutorial="mapa-contenedor"
      class="relative overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700"
    >
      <div ref="mapContainer" class="z-0 h-[520px] w-full sm:h-[600px]"></div>

      <div class="absolute right-3 top-3 z-[1000] flex flex-col gap-2">
        <button
          type="button"
          class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 shadow-theme-md transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
          title="Mi ubicación actual"
          :disabled="isLocating"
          @click="goToCurrentLocation"
        >
          <AppIcon
            :name="ICONS.locateFixed"
            :size="18"
            :class="isLocating ? 'animate-pulse text-brand-500' : ''"
          />
        </button>
        <button
          type="button"
          class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 shadow-theme-md transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
          title="Ver todos los clientes en el mapa"
          :disabled="clientesConCoordenadas === 0"
          @click="fitAllMarkers"
        >
          <AppIcon :name="ICONS.expand" :size="18" />
        </button>
        <button
          type="button"
          class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 shadow-theme-md transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
          title="Recargar / ajustar tamaño del mapa"
          @click="refreshMapView"
        >
          <AppIcon :name="ICONS.refreshCw" :size="18" />
        </button>
      </div>

      <div
        v-if="clientesQuery.isFetching.value"
        class="pointer-events-none absolute inset-x-0 top-0 z-[500] bg-white/70 px-3 py-1.5 text-center text-xs text-gray-600 dark:bg-gray-900/70 dark:text-gray-300"
      >
        Actualizando mapa...
      </div>
      <p
        v-if="locationError"
        class="absolute inset-x-3 bottom-3 z-[1000] rounded-lg border border-error-200 bg-white/95 px-3 py-2 text-xs text-error-600 shadow-theme-md dark:border-error-500/30 dark:bg-gray-900/95 dark:text-error-400"
      >
        {{ locationError }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import AppExportExcelButton from '@/shared/components/ui/AppExportExcelButton.vue'
import { exportarListadoExcel } from '@/shared/utils/exportarListadoExcel'
import { clientesService } from '@/modules/clientes/services/clientes.service'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import PageBreadcrumb from '@/modules/admin/components/PageBreadcrumb.vue'
import { useClientesMapaQuery } from '@/modules/clientes/composables/useClientesMapaQuery'
import { getClienteNombrePrincipal } from '@/modules/clientes/utils/clienteNombre'
import type {
  ClienteBalonMapa,
  ClienteEstadoFiltro,
  ClienteMapa,
  ClienteMapaFiltroBalones,
  ClienteMapaFilters,
} from '@/modules/clientes/interfaces/cliente.interface'
import AppIcon from '@/shared/components/AppIcon.vue'
import { AppInput, AppSelect } from '@/shared/components'
import { ICONS } from '@/shared/constants/icons'
import { toastSuccess, toastWarning } from '@/shared/composables/useToast'
import type { SelectOption } from '@/shared/interfaces/form.interface'
import { createClienteMapaTutorial } from '@/modules/soporte/tutorials/cliente-mapa.tutorial'
import { useSidebar } from '@/modules/admin/composables/useSidebar'

const route = useRoute()
const { setExpanded: setSidebarExpanded } = useSidebar()

let destroyTutorial: (() => void) | undefined

const initialBuscar =
  typeof route.query.buscar === 'string'
    ? route.query.buscar
    : typeof route.query.idCliente === 'string'
      ? ''
      : ''

const buscar = ref(initialBuscar)
const mostrarClientes = ref<ClienteEstadoFiltro>('activos')
const filtroBalones = ref<ClienteMapaFiltroBalones | 'TODOS'>('TODOS')
const pagina = ref(1)
const focusClienteId = ref<number | null>(
  typeof route.query.idCliente === 'string' && Number(route.query.idCliente) > 0
    ? Number(route.query.idCliente)
    : null,
)

const estadoFiltroOptions: SelectOption[] = [
  { label: 'Todos', value: 'todos' },
  { label: 'Activos', value: 'activos' },
  { label: 'Inactivos', value: 'inactivos' },
]

const balonesFiltroOptions: SelectOption[] = [
  { label: 'Todos con ubicación', value: 'TODOS' },
  { label: 'Con balones', value: 'CON_BALONES' },
  { label: 'Solo préstamo', value: 'PRESTADO_CLIENTE' },
  { label: 'Solo alquiler', value: 'ALQUILADO' },
  { label: 'Solo propio cliente', value: 'EN_PODER_CLIENTE' },
]

const buildSoloActivos = (value: ClienteEstadoFiltro): number | undefined => {
  switch (value) {
    case 'activos':
      return 1
    case 'inactivos':
      return 0
    case 'todos':
    default:
      return undefined
  }
}

const filters = ref<ClienteMapaFilters>({
  buscar: buscar.value.trim(),
  pagina: 1,
  limite: 500,
  soloActivos: 1,
  filtroBalones: null,
})

const clientesQuery = useClientesMapaQuery(filters)

const clientesConUbicacion = computed(() => {
  const data = clientesQuery.data.value?.data ?? []
  if (focusClienteId.value == null) return data
  const focused = data.filter((c) => c.id === focusClienteId.value)
  return focused.length ? focused : data
})

const clientesConCoordenadas = computed(() => clientesConUbicacion.value.length)
const clientesConBalones = computed(
  () => clientesConUbicacion.value.filter((c) => (c.total_balones ?? 0) > 0).length,
)

const mapContainer = ref<HTMLDivElement>()
const isLocating = ref(false)
const locationError = ref<string | null>(null)
let map: L.Map | null = null
let markersLayer: L.LayerGroup | null = null
let userLocationMarker: L.CircleMarker | null = null
let userLocationAccuracy: L.Circle | null = null
/** Solo recentrar al cargar o al cambiar filtros; no al hacer clic en un marcador. */
let pendingFitBounds = true
let lastMarkersBounds: L.LatLngBounds | null = null

type MarkerTone = 'empty' | 'ok' | 'warn' | 'crit'

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function labelRelacion(tipo?: string | null): string {
  switch (tipo) {
    case 'PRESTAMO':
      return 'Préstamo'
    case 'ALQUILER':
      return 'Alquiler'
    case 'PROPIO':
      return 'Propio'
    default:
      return tipo ?? 'Balón'
  }
}

function formatFechaCorta(value?: string | null): string {
  if (!value) return ''
  const raw = value.slice(0, 10)
  const [y, m, d] = raw.split('-')
  if (!y || !m || !d) return raw
  return `${d}/${m}/${y}`
}

function textoDias(balon: ClienteBalonMapa): string {
  if (balon.tipo_relacion === 'PROPIO') return 'Propio del cliente'
  if (balon.dias_en_cliente == null) return 'Sin fecha de inicio'
  const n = balon.dias_en_cliente
  return n === 1 ? '1 día' : `${n} días`
}

function textoEstadoBalon(balon: ClienteBalonMapa): { label: string; color: string } {
  if (balon.vencido) {
    return {
      label:
        balon.tipo_relacion === 'ALQUILER' ? 'Alquiler vencido' : 'Plazo vencido',
      color: '#dc2626',
    }
  }
  switch (balon.alerta_antiguedad) {
    case 'CRITICO':
      return { label: 'Crítico 180+', color: '#dc2626' }
    case 'SEGUIMIENTO':
      return { label: 'Seguimiento 90+', color: '#d97706' }
    case 'ATENCION':
      return { label: 'Atención 30+', color: '#ca8a04' }
    case 'RECIENTE':
      return { label: 'Reciente', color: '#059669' }
    default:
      return { label: labelRelacion(balon.tipo_relacion), color: '#1565c0' }
  }
}

function markerTone(cliente: ClienteMapa): MarkerTone {
  const total = cliente.total_balones ?? 0
  if (total <= 0) return 'empty'
  if (cliente.tiene_vencidos) return 'crit'
  const maxDias = cliente.max_dias_en_cliente ?? 0
  if (maxDias >= 180) return 'crit'
  if (maxDias >= 90) return 'warn'
  return 'ok'
}

function abrirRuta(lat: number, lng: number) {
  const destino = `${lat},${lng}`
  const fallback = `https://www.google.com/maps/dir/?api=1&destination=${destino}&travelmode=driving`

  if (!navigator.geolocation) {
    window.open(fallback, '_blank', 'noopener,noreferrer')
    return
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const origin = `${pos.coords.latitude},${pos.coords.longitude}`
      window.open(
        `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destino}&travelmode=driving`,
        '_blank',
        'noopener,noreferrer',
      )
    },
    () => {
      window.open(fallback, '_blank', 'noopener,noreferrer')
    },
    { enableHighAccuracy: true, timeout: 8000 },
  )
}

function buildPopup(cliente: ClienteMapa): HTMLElement {
  const nombre = escapeHtml(getClienteNombrePrincipal(cliente))
  const documento = escapeHtml(cliente.numero_documento ?? '')
  const tipoPersona = escapeHtml(cliente.nombre_tipo_persona ?? '')
  const direccion = escapeHtml(cliente.direccion ?? '')
  const referencia = escapeHtml(cliente.referencia ?? '')
  const telefono = escapeHtml(cliente.telefono ?? '')
  const balones = cliente.balones ?? []
  const total = cliente.total_balones ?? balones.length

  const root = document.createElement('div')
  const isNarrow = typeof window !== 'undefined' && window.innerWidth < 640
  root.className = 'cliente-mapa-popup'
  root.style.fontFamily = 'Outfit, sans-serif'
  root.style.minWidth = isNarrow ? '0' : '240px'
  root.style.width = isNarrow ? 'min(86vw, 300px)' : 'auto'
  root.style.maxWidth = isNarrow ? 'min(86vw, 300px)' : '300px'

  const balonesHtml =
    balones.length > 0
      ? `<div class="popup-balones">
          <div class="popup-balones-head">
            <span>Balones</span>
            <strong>${total}</strong>
          </div>
          <ul>
            ${balones
              .slice(0, 8)
              .map((b) => {
                const codigo = escapeHtml(b.codigo_balon ?? '')
                const tipo = escapeHtml(b.nombre_tipo_balon ?? '')
                const rel = escapeHtml(labelRelacion(b.tipo_relacion))
                const dias = escapeHtml(textoDias(b))
                const estado = textoEstadoBalon(b)
                const limite = b.fecha_limite
                  ? ` · límite ${escapeHtml(formatFechaCorta(b.fecha_limite))}`
                  : ''
                const inicio = b.fecha_inicio
                  ? `desde ${escapeHtml(formatFechaCorta(b.fecha_inicio))}`
                  : ''
                return `<li>
                  <div class="balon-top">
                    <strong>${codigo}</strong>
                    <span class="chip" style="background:${estado.color}1a;color:${estado.color};">${escapeHtml(estado.label)}</span>
                  </div>
                  <p class="balon-meta">${tipo ? `${tipo} · ` : ''}${rel}</p>
                  <p class="balon-dias">${dias}${inicio ? ` · ${inicio}` : ''}${limite}</p>
                </li>`
              })
              .join('')}
            ${
              balones.length > 8
                ? `<li class="balon-more">+${balones.length - 8} más</li>`
                : ''
            }
          </ul>
        </div>`
      : `<div class="popup-empty">Sin balones en préstamo, alquiler o en poder del cliente.</div>`

  // Una sola línea secundaria: doc · tipo · tel · dir · ref (ahorra alto vs filas sueltas).
  const metaLine = [
    documento,
    tipoPersona,
    telefono ? `Tel ${telefono}` : '',
    direccion,
    referencia ? `Ref: ${referencia}` : '',
  ]
    .filter(Boolean)
    .join(' · ')

  // La cantidad va solo en la sección Balones (evita choque con la X de Leaflet).
  root.innerHTML = `
    <div class="popup-body">
      <div class="popup-head">
        <p class="popup-name" title="${nombre}">${nombre}</p>
        ${metaLine ? `<p class="popup-meta" title="${metaLine}">${metaLine}</p>` : ''}
      </div>
      ${balonesHtml}
    </div>
    <div class="popup-footer">
      <div class="popup-actions"></div>
    </div>
  `

  const actions = root.querySelector('.popup-actions') as HTMLDivElement
  if (cliente.latitud != null && cliente.longitud != null) {
    const mapsLink = document.createElement('a')
    mapsLink.href = `https://www.google.com/maps/search/?api=1&query=${cliente.latitud},${cliente.longitud}`
    mapsLink.target = '_blank'
    mapsLink.rel = 'noopener noreferrer'
    mapsLink.textContent = 'Ver en Maps'
    mapsLink.className = 'popup-link'

    const routeBtn = document.createElement('button')
    routeBtn.type = 'button'
    routeBtn.textContent = 'Iniciar ruta'
    routeBtn.className = 'popup-route'
    routeBtn.addEventListener('click', (e) => {
      e.preventDefault()
      abrirRuta(cliente.latitud!, cliente.longitud!)
    })

    actions.append(mapsLink, routeBtn)
  }

  return root
}

function markerIcon(cliente: ClienteMapa): L.DivIcon {
  const total = cliente.total_balones ?? 0
  const tone = markerTone(cliente)
  const badge =
    total > 0
      ? `<span class="cliente-mapa-badge">${total > 99 ? '99+' : total}</span>`
      : ''

  return L.divIcon({
    className: `cliente-mapa-marker tone-${tone}`,
    html: `
      <div class="cliente-mapa-marker-inner">
        ${badge}
        <img src="/images/marcador-mapa.png" alt="" draggable="false" />
      </div>
    `,
    iconSize: [48, 72],
    iconAnchor: [24, 68],
    popupAnchor: [0, -58],
  })
}

function initMap() {
  if (!mapContainer.value || map) return

  map = L.map(mapContainer.value, {
    center: [-12.0464, -77.0428],
    zoom: 6,
    zoomControl: true,
  })

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    maxZoom: 19,
  }).addTo(map)

  markersLayer = L.layerGroup().addTo(map)

  // Esperar layout real del contenedor (evita mapa en blanco tras HMR/altura).
  requestAnimationFrame(() => {
    map?.invalidateSize()
    updateMarkers()
    setTimeout(() => map?.invalidateSize(), 250)
  })
}

function updateMarkers(options?: { fit?: boolean }) {
  if (!markersLayer || !map) return

  markersLayer.clearLayers()
  const clientes = clientesConUbicacion.value
  lastMarkersBounds = null

  if (clientes.length === 0) return

  const bounds = L.latLngBounds([])
  const isNarrow = window.innerWidth < 640

  for (const cliente of clientes) {
    if (cliente.latitud == null || cliente.longitud == null) continue

    const total = cliente.total_balones ?? 0
    const marker = L.marker([cliente.latitud, cliente.longitud], {
      icon: markerIcon(cliente),
      title:
        total > 0
          ? `${getClienteNombrePrincipal(cliente)} · ${total} balón${total === 1 ? '' : 'es'}`
          : getClienteNombrePrincipal(cliente),
    })
    marker.bindPopup(buildPopup(cliente), {
      closeButton: true,
      // Leaflet pan mínimo para ver el popup; no cambiamos zoom al abrir.
      autoPan: true,
      keepInView: true,
      maxWidth: isNarrow ? Math.min(window.innerWidth - 32, 300) : 320,
      autoPanPaddingTopLeft: L.point(isNarrow ? 16 : 40, isNarrow ? 80 : 56),
      autoPanPaddingBottomRight: L.point(isNarrow ? 16 : 40, isNarrow ? 24 : 40),
      className: 'cliente-mapa-popup-wrap',
    })
    marker.on('popupopen', () => {
      requestAnimationFrame(() => {
        if (!map) return
        // Solo asegura que el punto quede visible; no aleja ni cambia zoom.
        if (typeof map.panInside === 'function') {
          map.panInside(marker.getLatLng(), {
            paddingTopLeft: [isNarrow ? 16 : 40, isNarrow ? 88 : 64],
            paddingBottomRight: [isNarrow ? 16 : 40, isNarrow ? 28 : 48],
            animate: true,
          })
        }
      })
    })
    markersLayer.addLayer(marker)
    bounds.extend([cliente.latitud, cliente.longitud])
  }

  if (bounds.isValid()) {
    lastMarkersBounds = bounds
  }

  const shouldFit = options?.fit ?? pendingFitBounds
  if (shouldFit && bounds.isValid()) {
    fitBoundsInternal(bounds, clientes.length === 1 ? 15 : 14)
    pendingFitBounds = false
  }
}

function fitBoundsInternal(bounds: L.LatLngBounds, maxZoom = 14) {
  if (!map || !bounds.isValid()) return
  if (bounds.getNorthEast().equals(bounds.getSouthWest())) {
    map.setView(bounds.getCenter(), Math.min(15, maxZoom))
    return
  }
  map.fitBounds(bounds, { padding: [48, 48], maxZoom })
}

function fitAllMarkers() {
  locationError.value = null
  if (!lastMarkersBounds?.isValid()) {
    toastWarning('No hay clientes con ubicación para mostrar')
    return
  }
  fitBoundsInternal(lastMarkersBounds, clientesConUbicacion.value.length === 1 ? 15 : 14)
}

async function goToCurrentLocation() {
  if (!map || !navigator.geolocation) {
    locationError.value = 'Geolocalización no disponible en este navegador'
    toastWarning(locationError.value)
    return
  }

  isLocating.value = true
  locationError.value = null
  try {
    const position = await new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 10000,
      })
    })

    const lat = position.coords.latitude
    const lng = position.coords.longitude
    const accuracy = position.coords.accuracy || 40

    userLocationMarker?.remove()
    userLocationAccuracy?.remove()

    userLocationAccuracy = L.circle([lat, lng], {
      radius: Math.min(accuracy, 200),
      color: '#1565c0',
      weight: 1,
      fillColor: '#42a5f5',
      fillOpacity: 0.12,
      interactive: false,
    }).addTo(map)

    userLocationMarker = L.circleMarker([lat, lng], {
      radius: 8,
      color: '#1565c0',
      weight: 2,
      fillColor: '#42a5f5',
      fillOpacity: 0.85,
    })
      .bindTooltip('Tu ubicación', { direction: 'top', offset: [0, -8] })
      .addTo(map)

    map.setView([lat, lng], Math.max(map.getZoom(), 15))
    toastSuccess('Ubicación actual centrada en el mapa')
  } catch (error) {
    const code =
      error && typeof error === 'object' && 'code' in error
        ? Number((error as GeolocationPositionError).code)
        : 0
    if (code === 1) locationError.value = 'Permiso de ubicación denegado'
    else if (code === 2) locationError.value = 'No se pudo obtener la ubicación'
    else if (code === 3) locationError.value = 'Tiempo de espera al obtener ubicación'
    else locationError.value = 'No se pudo obtener tu ubicación actual'
    toastWarning(locationError.value)
  } finally {
    isLocating.value = false
  }
}

function refreshMapView() {
  if (!map) return
  map.invalidateSize()
  locationError.value = null
  if (lastMarkersBounds?.isValid()) {
    fitBoundsInternal(lastMarkersBounds, clientesConUbicacion.value.length === 1 ? 15 : 14)
  }
}

let buscarTimeout: ReturnType<typeof setTimeout> | undefined

watch(buscar, (value) => {
  clearTimeout(buscarTimeout)
  buscarTimeout = setTimeout(() => {
    pagina.value = 1
    pendingFitBounds = true
    filters.value = {
      ...filters.value,
      buscar: value.trim(),
      pagina: 1,
    }
  }, 350)
})

watch(mostrarClientes, (value) => {
  pagina.value = 1
  pendingFitBounds = true
  filters.value = {
    ...filters.value,
    soloActivos: buildSoloActivos(value),
    pagina: 1,
  }
})

watch(filtroBalones, (value) => {
  pagina.value = 1
  pendingFitBounds = true
  filters.value = {
    ...filters.value,
    filtroBalones: value === 'TODOS' ? null : value,
    pagina: 1,
  }
})

watch(
  () => clientesQuery.data.value?.data,
  () => {
    updateMarkers()
  },
)

watch(focusClienteId, () => {
  pendingFitBounds = true
  updateMarkers({ fit: true })
})

watch(
  () => [route.query.idCliente, route.query.buscar] as const,
  ([idCliente, buscarQuery]) => {
    focusClienteId.value =
      typeof idCliente === 'string' && Number(idCliente) > 0 ? Number(idCliente) : null
    if (typeof buscarQuery === 'string' && buscarQuery.trim()) {
      buscar.value = buscarQuery
      filters.value = {
        ...filters.value,
        buscar: buscarQuery.trim(),
        pagina: 1,
      }
    }
  },
)

onMounted(async () => {
  initMap()
  if (
    typeof route.query.filtroBalones === 'string' &&
    route.query.filtroBalones &&
    route.query.filtroBalones !== 'TODOS'
  ) {
    filtroBalones.value = route.query.filtroBalones as ClienteMapaFiltroBalones
  }

  if (route.query.tutorial === 'mapa-clientes') {
    await nextTick()
    window.setTimeout(() => {
      destroyTutorial = createClienteMapaTutorial({ setSidebarExpanded })
    }, 350)
  }
})

onBeforeUnmount(() => {
  destroyTutorial?.()
  if (map) {
    map.remove()
    map = null
    markersLayer = null
    userLocationMarker = null
    userLocationAccuracy = null
    lastMarkersBounds = null
  }
})

const exportarMapa = () => exportarListadoExcel({
  nombre: 'Mapa de clientes', listar: clientesService.listarMapa, filtros: filters.value,
  campos: [
    [(r) => r.razon_social || [r.nombres, r.apellido_paterno, r.apellido_materno].filter(Boolean).join(' '), 'Cliente'],
    ['numero_documento', 'Documento', 'texto'],
    ['telefono', 'Teléfono', 'texto'],
    ['direccion', 'Dirección'],
    ['total_balones', 'Cilindros en su poder', 'cantidad'],
    [(r) => (r.tiene_vencidos ? 'Con P.H. vencida' : 'Al día'), 'Situación P.H.'],
    [(r) => (r.latitud != null && r.longitud != null ? `https://maps.google.com/?q=${r.latitud},${r.longitud}` : ''), 'Ubicación (mapa)', 'texto'],
  ],
  resumen: {
    agrupar: [[(r) => (r.tiene_vencidos ? 'Con P.H. vencida' : 'Al día'), 'Situación P.H.']],
    kpis: (rows) => [
      { label: 'Cilindros en clientes', value: rows.reduce((a, r) => a + (Number(r.total_balones) || 0), 0), tono: 'aviso' },
    ],
  },
})
</script>

<style scoped>
:deep(.leaflet-container) {
  font: inherit;
  background: #e5e7eb;
}

:deep(.leaflet-popup) {
  margin-bottom: 12px;
}

:deep(.cliente-mapa-popup-wrap .leaflet-popup-content-wrapper) {
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12);
  max-width: min(86vw, 320px);
  padding: 0;
  overflow: hidden;
}

:deep(.cliente-mapa-popup-wrap .leaflet-popup-content) {
  margin: 0;
  width: auto !important;
  /* Sin scroll en el contenedor Leaflet */
  max-height: none;
  overflow: visible;
}

:deep(.cliente-mapa-popup-wrap .leaflet-popup-close-button) {
  top: 8px !important;
  right: 8px !important;
  width: 24px !important;
  height: 24px !important;
  padding: 0 !important;
  display: inline-flex !important;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: #f3f4f6 !important;
  color: #4b5563 !important;
  font-size: 18px !important;
  font-weight: 600 !important;
  line-height: 1 !important;
  z-index: 5;
}

:deep(.cliente-mapa-marker) {
  background: transparent;
  border: 0;
}

:deep(.cliente-mapa-marker-inner) {
  position: relative;
  width: 48px;
  height: 72px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

:deep(.cliente-mapa-marker-inner img) {
  width: 40px;
  height: 60px;
  object-fit: contain;
  display: block;
  filter: grayscale(0.55) brightness(1.05);
  transition: filter 0.15s ease;
}

:deep(.cliente-mapa-marker.tone-ok .cliente-mapa-marker-inner img) {
  filter: none;
}

:deep(.cliente-mapa-marker.tone-warn .cliente-mapa-marker-inner img) {
  filter: hue-rotate(35deg) saturate(1.35) brightness(1.05);
}

:deep(.cliente-mapa-marker.tone-crit .cliente-mapa-marker-inner img) {
  filter: hue-rotate(-25deg) saturate(1.55) brightness(1.02);
}

:deep(.cliente-mapa-badge) {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border-radius: 999px;
  background: #1565c0;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  line-height: 20px;
  text-align: center;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25);
  border: 2px solid #fff;
}

:deep(.cliente-mapa-marker.tone-warn .cliente-mapa-badge) {
  background: #d97706;
}

:deep(.cliente-mapa-marker.tone-crit .cliente-mapa-badge) {
  background: #dc2626;
}

:deep(.cliente-mapa-popup) {
  display: flex;
  flex-direction: column;
  max-height: min(52vh, 360px);
}

:deep(.cliente-mapa-popup .popup-body) {
  flex: 1 1 auto;
  min-height: 0;
  padding: 8px 12px 4px 12px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

:deep(.cliente-mapa-popup .popup-head) {
  display: flex;
  flex-direction: column;
  gap: 1px;
  margin-bottom: 4px;
  flex-shrink: 0;
  /* Solo el título deja hueco a la X; la lista usa todo el ancho */
  padding-right: 26px;
}

:deep(.cliente-mapa-popup .popup-name) {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: #1565c0;
  line-height: 1.2;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

:deep(.cliente-mapa-popup .popup-meta) {
  margin: 0;
  font-size: 10.5px;
  color: #6b7280;
  line-height: 1.25;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

:deep(.cliente-mapa-popup .popup-empty) {
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid #e5e7eb;
  font-size: 12px;
  color: #9ca3af;
}

:deep(.cliente-mapa-popup .popup-balones) {
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid #e5e7eb;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

:deep(.cliente-mapa-popup .popup-balones-head) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: #374151;
  flex-shrink: 0;
}

:deep(.cliente-mapa-popup .popup-balones-head strong) {
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: #e3f2fd;
  color: #1565c0;
  font-size: 11px;
  font-weight: 700;
  line-height: 20px;
  text-align: center;
}

:deep(.cliente-mapa-popup .popup-balones ul) {
  margin: 0;
  padding: 0 2px 0 0;
  list-style: none;
  /* Único scroll del popup */
  flex: 1 1 auto;
  min-height: 0;
  max-height: none;
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  scrollbar-gutter: stable;
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 transparent;
}

:deep(.cliente-mapa-popup .popup-balones ul::-webkit-scrollbar) {
  width: 4px;
}

:deep(.cliente-mapa-popup .popup-balones ul::-webkit-scrollbar-track) {
  background: transparent;
  margin: 2px 0;
}

:deep(.cliente-mapa-popup .popup-balones ul::-webkit-scrollbar-thumb) {
  background: #cbd5e1;
  border-radius: 999px;
}

:deep(.cliente-mapa-popup .popup-balones ul::-webkit-scrollbar-button) {
  display: none;
  width: 0;
  height: 0;
}

:deep(.cliente-mapa-popup .popup-balones li) {
  margin: 0 0 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: #f9fafb;
}

:deep(.cliente-mapa-popup .popup-balones li:last-child) {
  margin-bottom: 0;
}

:deep(.cliente-mapa-popup .balon-top) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

:deep(.cliente-mapa-popup .balon-top strong) {
  font-size: 12px;
  color: #111827;
}

:deep(.cliente-mapa-popup .chip) {
  flex-shrink: 0;
  border-radius: 999px;
  padding: 2px 7px;
  font-size: 10px;
  font-weight: 600;
}

:deep(.cliente-mapa-popup .balon-meta),
:deep(.cliente-mapa-popup .balon-dias) {
  margin: 3px 0 0;
  font-size: 11px;
  color: #6b7280;
  line-height: 1.35;
}

:deep(.cliente-mapa-popup .balon-dias) {
  color: #374151;
  font-weight: 500;
}

:deep(.cliente-mapa-popup .balon-more) {
  background: transparent !important;
  padding: 0 !important;
  font-size: 11px;
  color: #9ca3af;
}

:deep(.cliente-mapa-popup .popup-footer) {
  flex-shrink: 0;
  border-top: 1px solid #e5e7eb;
  background: #fff;
  padding: 10px 14px 12px;
}

:deep(.cliente-mapa-popup .popup-actions) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  margin: 0;
}

:deep(.cliente-mapa-popup .popup-link) {
  font-size: 12px;
  color: #1565c0;
  text-decoration: none;
  white-space: nowrap;
}

:deep(.cliente-mapa-popup .popup-route) {
  margin-left: auto;
  font-size: 12px;
  color: #fff;
  background: #1565c0;
  border: 0;
  border-radius: 6px;
  padding: 6px 12px;
  cursor: pointer;
  white-space: nowrap;
}
</style>
