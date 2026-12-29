import { computed, type Ref } from 'vue'
import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { ICONS } from '@/shared/constants/icons'
import { PermisoBanderas } from '@/shared/constants/permissions'
import type { ActionMenuItem } from '@/shared/interfaces/action-menu.interface'

/** Lo mínimo que hace falta para decidir qué acciones aplican. */
export interface DocSalidaAccionesFuente {
  id: number
  nombre_estado_ciclo?: string | null
  nombre_tipo_orden?: string | null
  emitido_sunat?: boolean | null
  serie?: string | null
  ticket_sunat?: string | null
  nombre_estado_sunat?: string | null
  /** Estado del último intento de envío (doc_gre_intento). */
  gre_estado_envio?: string | null
  detalle_desde_venta?: boolean | null
  /**
   * Los envases ya entraron al almacén (ENTRADA_PLANTA_EXTERNA vigente). Es lo
   * único que prueba el retorno: `fecha_llegada_almacen` acompaña al retorno
   * pero por sí sola no mueve inventario.
   */
  retorno_fisico?: boolean | null
  fecha_llegada_almacen?: string | null
  id_comprobante_compra?: number | null
  /** Recarga en planta externa: puede volver y facturarse por partes. */
  total_cilindros?: number | null
  total_llegados?: number | null
  total_con_comprobante?: number | null
  /**
   * SUNAT exige número de documento de quien recibe. La API lo busca en este
   * orden (destinatario → cliente → proveedor, y el proveedor primero en
   * planta externa), así que aquí hacen falta los tres. El listado no los
   * envía: son opcionales y su ausencia no decide nada.
   */
  documento_destinatario?: string | null
  documento_cliente?: string | null
  documento_proveedor?: string | null
}

export type DocSalidaAccion =
  | 'ver'
  | 'generar'
  | 'retorno'
  | 'traslado'
  | 'direccion'
  | 'lote'
  | 'gre'
  | 'emitir'
  | 'consultar'
  | 'historial'
  | 'pdf'
  | 'pdfSunat'
  | 'xmlSunat'
  | 'anular'

/**
 * Reglas de negocio de las acciones de un documento de salida.
 *
 * Viven acá y no en cada vista porque el listado y el detalle tienen que
 * ofrecer exactamente lo mismo: si "Generar" aparece en una pantalla y no en la
 * otra para el mismo documento, una de las dos está mintiendo.
 */
export function useDocSalidaAcciones(documento: Ref<DocSalidaAccionesFuente | null | undefined>) {
  const authStore = useAuthStore()

  const puedeEditar = computed(() =>
    authStore.hasPermission(PermisoBanderas.DOCUMENTOS_SALIDA_EDITAR),
  )

  const estado = computed(() => documento.value?.nombre_estado_ciclo ?? '')
  const anulada = computed(() => estado.value === 'ANULADA')
  const emitido = computed(() => Boolean(documento.value?.emitido_sunat))

  /**
   * Con un envío en curso, ticket pendiente o resultado por confirmar, los
   * datos enviados quedan congelados: ni se reeditan ni se vuelve a emitir
   * hasta conocer el resultado (la API también lo bloquea).
   */
  const envioEnCurso = computed(() => {
    const doc = documento.value
    if (!doc) return false
    const estadoEnvio = doc.gre_estado_envio ?? null
    if (estadoEnvio && estadoEnvio !== 'RECHAZADO') return true
    return Boolean((doc.ticket_sunat ?? '').trim()) && doc.nombre_estado_sunat === 'PENDIENTE'
  })

  const esBorrador = computed(() => estado.value === 'BORRADOR')

  const esPlantaExterna = computed(
    () =>
      documento.value?.nombre_tipo_orden === 'RECARGA_PLANTA_EXTERNA',
  )

  const puedeGenerar = computed(() => esBorrador.value && puedeEditar.value)

  /** Mientras no se emita a SUNAT el contenido del documento aún se corrige. */
  const puedeEditarDatos = computed(
    () => !anulada.value && !emitido.value && puedeEditar.value,
  )

  /** Ya ingresaron todos los cilindros: no queda ninguno en planta. */
  const retornoRegistrado = computed(() => {
    const doc = documento.value
    if (doc?.total_llegados == null) return Boolean(doc?.retorno_fisico)
    return doc.total_llegados >= (doc.total_cilindros ?? 0)
  })

  /** Al menos una factura del proveedor está vinculada a la orden. */
  const tieneCompraVinculada = computed(
    () =>
      Boolean(documento.value?.id_comprobante_compra) ||
      (documento.value?.total_con_comprobante ?? 0) > 0,
  )

  /** Queda algún cilindro sin comprobante: la orden admite otra compra. */
  const puedeRegistrarCompra = computed(
    () =>
      esPlantaExterna.value &&
      (estado.value === 'GENERADA' || estado.value === 'EMITIDA_SUNAT') &&
      (documento.value?.total_con_comprobante ?? 0) < (documento.value?.total_cilindros ?? 0) &&
      authStore.hasPermission(PermisoBanderas.COMPRAS_CREAR),
  )

  /**
   * Solo hay retorno cuando hubo salida: en borrador el inventario no se movió
   * y los cilindros nunca fueron a planta (la API también lo rechaza). Se
   * repite mientras quede algún cilindro en planta: cada uno ingresa una vez.
   */
  const puedeRegistrarRetorno = computed(
    () =>
      esPlantaExterna.value &&
      (estado.value === 'GENERADA' || estado.value === 'EMITIDA_SUNAT') &&
      !retornoRegistrado.value &&
      puedeEditar.value,
  )

  const puedeConvertirGre = computed(
    () =>
      documento.value != null &&
      !esBorrador.value &&
      !anulada.value &&
      !emitido.value &&
      !envioEnCurso.value,
  )

  /**
   * La guía no se puede armar sin documento de quien recibe. En planta externa
   * el receptor es el proveedor (mismo criterio que el PDF y el mapper de la
   * API). Cuando la fuente es una fila del listado ninguno de los campos
   * viaja: ahí no hay nada que juzgar y la acción se ofrece igual, que la API
   * valida antes de llamar a SUNAT.
   */
  const destinatarioDocumentado = computed(() => {
    const candidatos = [
      documento.value?.documento_destinatario,
      documento.value?.documento_cliente,
      documento.value?.documento_proveedor,
    ]
    if (candidatos.every((doc) => doc === undefined)) return true
    return candidatos.some((doc) => Boolean(doc?.trim()))
  })

  /** Una orden anulada conserva su serie: sin este corte seguía siendo emitible. */
  const puedeEmitir = computed(
    () =>
      !anulada.value &&
      Boolean(documento.value?.serie) &&
      !emitido.value &&
      !envioEnCurso.value &&
      destinatarioDocumentado.value &&
      authStore.hasPermission(PermisoBanderas.DOCUMENTOS_SALIDA_EMITIR),
  )

  /**
   * Anular en API usa DOCUMENTOS_SALIDA_ELIMINAR. Con factura vinculada
   * doc_anular_salida rechaza la operación (hay que anular la compra primero):
   * ofrecer la acción solo llevaba al error.
   */
  const tieneTicketSunat = computed(
    () => Boolean(String(documento.value?.ticket_sunat ?? '').trim()),
  )

  /**
   * Anular en API usa DOCUMENTOS_SALIDA_ELIMINAR. Con factura vinculada
   * doc_anular_salida rechaza; con ticket_sunat (aunque aún PENDIENTE)
   * también — no ofrecer la acción.
   */
  const puedeAnular = computed(
    () =>
      !anulada.value &&
      !emitido.value &&
      !tieneTicketSunat.value &&
      !tieneCompraVinculada.value &&
      authStore.hasPermission(PermisoBanderas.DOCUMENTOS_SALIDA_ELIMINAR),
  )

  const puedeAsociarLote = computed(
    () =>
      !anulada.value && authStore.hasPermission(PermisoBanderas.LOTES_PROTOCOLO_EDITAR),
  )

  /**
   * Verificar el estado contra SUNAT solo tiene sentido con un envío en curso:
   * una guía ya aceptada (emitida) no vuelve a consultarse desde acá. Sin
   * ticket también se ofrece mientras el envío figure en curso: la API revisa
   * la respuesta del envío y, si SUNAT no lo recibió (p. ej. 401), lo libera
   * para volver a emitir.
   */
  const puedeConsultarEstadoSunat = computed(
    () =>
      !emitido.value &&
      !anulada.value &&
      (tieneTicketSunat.value || envioEnCurso.value) &&
      authStore.hasPermission(PermisoBanderas.DOCUMENTOS_SALIDA_EMITIR),
  )

  /** El historial reconstruye qué pasó con cada envío; aparece si hubo alguno. */
  const puedeVerHistorialSunat = computed(
    () =>
      !anulada.value &&
      Boolean(documento.value?.gre_estado_envio || tieneTicketSunat.value),
  )

  /**
   * El PDF y el XML oficiales solo existen una vez que SUNAT aceptó la guía
   * (emitido_sunat pasa a TRUE recién con la aceptación, no con el envío).
   */
  const puedeVerArchivosSunat = computed(() => emitido.value)

  /** Menú de la fila del listado; el detalle usa los mismos flags en sus botones. */
  const accionesMenu = computed<ActionMenuItem[]>(() => [
    { key: 'ver', label: 'Ver / editar', icon: ICONS.eye },
    { key: 'generar', label: 'Generar', icon: ICONS.check, hidden: !puedeGenerar.value },
    {
      key: 'retorno',
      label: 'Registrar ingreso de cilindros',
      icon: ICONS.arrowDownToLine,
      hidden: !puedeRegistrarRetorno.value,
    },
    {
      key: 'traslado',
      label: 'Datos de traslado',
      icon: ICONS.truck,
      hidden: !puedeEditarDatos.value,
    },
    {
      key: 'direccion',
      label: 'Dirección de entrega',
      icon: ICONS.mapPin,
      hidden: !puedeEditarDatos.value,
    },
    {
      key: 'lote',
      label: 'Registrar lote y protocolo',
      icon: ICONS.clipboardCheck,
      hidden: !puedeAsociarLote.value,
    },
    {
      key: 'gre',
      label: documento.value?.serie ? 'Editar datos GRE' : 'Convertir a guía de remisión',
      icon: ICONS.fileText,
      hidden: !puedeConvertirGre.value,
    },
    { key: 'emitir', label: 'Emitir a SUNAT', icon: ICONS.upload, hidden: !puedeEmitir.value },
    {
      key: 'consultar',
      label: 'Consultar estado SUNAT',
      icon: ICONS.refreshCw,
      hidden: !puedeConsultarEstadoSunat.value,
    },
    {
      key: 'historial',
      label: 'Historial SUNAT',
      icon: ICONS.history,
      hidden: !puedeVerHistorialSunat.value,
    },
    { key: 'pdf', label: 'Descargar PDF', icon: ICONS.download },
    {
      key: 'pdfSunat',
      label: 'Ver PDF SUNAT',
      icon: ICONS.fileText,
      hidden: !puedeVerArchivosSunat.value,
    },
    {
      key: 'xmlSunat',
      label: 'Ver XML SUNAT',
      icon: ICONS.fileText,
      hidden: !puedeVerArchivosSunat.value,
    },
    {
      key: 'anular',
      label: 'Anular',
      icon: ICONS.ban,
      danger: true,
      hidden: !puedeAnular.value,
    },
  ])

  return {
    esPlantaExterna,
    retornoRegistrado,
    tieneCompraVinculada,
    puedeGenerar,
    puedeEditarDatos,
    puedeRegistrarRetorno,
    puedeRegistrarCompra,
    puedeConvertirGre,
    envioEnCurso,
    destinatarioDocumentado,
    puedeEmitir,
    puedeConsultarEstadoSunat,
    puedeVerHistorialSunat,
    puedeVerArchivosSunat,
    puedeAnular,
    puedeAsociarLote,
    accionesMenu,
  }
}
