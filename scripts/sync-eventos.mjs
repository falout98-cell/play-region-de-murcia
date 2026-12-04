import { chromium } from 'playwright'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.SUPABASE_URL
const supabaseSecretKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseSecretKey) {
  console.error('Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseSecretKey)

const LATITUDE = '38.02789320000001'
const LONGITUDE = '-1.3861193'
const RANGE_KM = '100'
const FILTERS = 'prerelease,league_cup,league_challenge,tcg'

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function capitalizar(texto) {
  if (!texto) return ''
  const minusculas = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y'])
  return texto
    .toLowerCase()
    .split(/\s+/)
    .map((palabra, idx) => {
      if (idx > 0 && minusculas.has(palabra)) return palabra
      return palabra.charAt(0).toUpperCase() + palabra.slice(1)
    })
    .join(' ')
    .trim()
}

function extraerMunicipio(fullAddress) {
  if (!fullAddress) return 'Región de Murcia'
  const partes = fullAddress
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)

  for (let i = 0; i < partes.length; i++) {
    const segmento = partes[i]

    const matchCpAntes = segmento.match(/^\d{5}\s+(.+)$/)
    if (matchCpAntes) {
      return capitalizar(matchCpAntes[1])
    }

    if (/^[A-Z]{1,3}\s+\d{5}$/.test(segmento) && i > 0) {
      return capitalizar(partes[i - 1])
    }
  }

  return partes.length >= 2 ? capitalizar(partes[partes.length - 2]) : 'Región de Murcia'
}

function normalizarTipo(eventTypeName, tags = []) {
  const raw = `${eventTypeName || ''} ${tags.join(' ')}`.toLowerCase()
  if (raw.includes('copa') || raw.includes('league_cup') || raw.includes('cup')) {
    return 'Copa de Liga'
  }
  if (raw.includes('desaf') || raw.includes('league_challenge') || raw.includes('challenge')) {
    return 'Desafío de Liga'
  }
  if (raw.includes('prelanzamiento') || raw.includes('prerelease')) {
    return 'Prelanzamiento'
  }
  return eventTypeName?.trim() || 'Liga'
}

function normalizarFormato(category) {
  const cat = (category || '').toLowerCase()
  if (cat.includes('exp')) return 'Expandido'
  if (cat.includes('glc')) return 'GLC'
  return 'Estándar'
}

function normalizarPrecio(admission) {
  if (!admission) return null
  const limpio = String(admission).trim()
  if (!limpio || limpio === '0') return 'Gratis'
  if (/^\d+([.,]\d+)?$/.test(limpio)) return `${limpio}€`
  return limpio
}

async function sincronizarEventos() {
  const hoy = new Date().toISOString().split('T')[0]
  const urlBuscador =
    `https://events.pokemon.com/EventLocator/?locale=es-419` +
    `&range=${RANGE_KM}&startdate=${hoy}&iskm=true` +
    `&latitude=${LATITUDE}&longitude=${LONGITUDE}&filters=${FILTERS}`

  console.log(`Abriendo Event Locator para fecha ${hoy}...`)

  const browser = await chromium.launch({
    headless: true,
    args: [
      '--disable-blink-features=AutomationControlled',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--use-gl=angle',
      '--use-angle=swiftshader',
    ],
  })

  const tempContext = await browser.newContext()
  const tempPage = await tempContext.newPage()
  const nativeUa = await tempPage.evaluate(() => navigator.userAgent)
  await tempContext.close()

  const cleanUa = nativeUa.replace('HeadlessChrome', 'Chrome')

  const context = await browser.newContext({
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    viewport: { width: 1366, height: 768 },
    userAgent: cleanUa,
    extraHTTPHeaders: {
      'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
    },
  })

  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined })
  })

  const page = await context.newPage()
  let payloadEventos = null
  const peticionesDetectadas = []

  try {
    page.on('response', async (res) => {
      const url = res.url()
      if (url.includes('screenservices')) {
        const nombreAccion = url.split('/').pop()?.split('?')[0] || url
        peticionesDetectadas.push(`${nombreAccion} (${res.status()})`)
      }

      if (
        url.includes('DataActionGetEventList') &&
        res.request().method() === 'POST' &&
        res.status() === 200
      ) {
        try {
          const json = await res.json()
          const listaActual = json?.data?.EventList?.List
          if (Array.isArray(listaActual)) {
            if (!payloadEventos || listaActual.length > 0) {
              payloadEventos = json
            }
          }
        } catch (e) {
          console.warn('Error leyendo JSON parcial de eventos:', e.message)
        }
      }
    })

    const navResponse = await page.goto(urlBuscador, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    })
    console.log(`Página cargada con HTTP ${navResponse?.status() ?? 'desconocido'}`)

    // Esperamos hasta 6 segundos a que aparezca el banner de cookies o arranque la búsqueda
    const btnCookies = page.locator('#onetrust-accept-btn-handler')
    await btnCookies.waitFor({ state: 'visible', timeout: 6000 }).catch(() => {})

    if (await btnCookies.isVisible().catch(() => false)) {
      await btnCookies.click().catch(() => {})
      console.log('Banner de cookies aceptado. Recargando con consentimiento activo...')
      await esperar(1200)

      // Recargamos la URL para que Google Maps y OutSystems arranquen sin bloqueo de cookies
      await page.goto(urlBuscador, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      })
    }

    // Esperamos hasta 12 segundos a que se dispare DataActionGetEventList tras cargar el mapa
    for (let i = 0; i < 12 && !payloadEventos; i++) {
      await esperar(1000)
    }

    // Respaldo: si aún no ha disparado, pulsamos cualquier elemento clicable "Buscar eventos"
    if (!payloadEventos) {
      const btnBuscar = page
        .locator('button, a, [role="button"], input[type="button"], input[type="submit"]')
        .filter({ hasText: /buscar eventos/i })
        .first()

      if (await btnBuscar.isVisible().catch(() => false)) {
        await btnBuscar.click({ force: true }).catch(() => {})
        console.log('Botón "Buscar eventos" pulsado manualmente.')
      }
    }

    // Esperamos hasta 35 segundos más a que llegue DataActionGetEventList
    for (let i = 0; i < 35 && !payloadEventos; i++) {
      await esperar(1000)
    }

    if (!payloadEventos) {
      throw new Error(
        `No se recibió DataActionGetEventList. Peticiones vistas: ${peticionesDetectadas.join(', ') || 'ninguna'}`
      )
    }
  } finally {
    await browser.close()
  }

  const lista = payloadEventos?.data?.EventList?.List || []
  console.log(`Eventos recibidos desde Play! Pokémon: ${lista.length}`)

  let guardados = 0

  for (const item of lista) {
    const ev = item.Events
    if (!ev || !ev.Guid || !ev.Start_date) continue

    const fecha = ev.Start_date.slice(0, 10)
    const hora = ev.Start_date.length >= 16 ? ev.Start_date.slice(11, 16) : null

    const tags = ev.Series?.Tags?.List || []
    const tienda = (ev.Address?.Name || ev.ActivityGroup?.Display_name || 'Tienda Oficial').trim()
    const direccion = (ev.Address?.Full_address || '').trim() || null
    const municipio = extraerMunicipio(direccion)

    const enlace =
      (ev.Third_party_registration_website || ev.Event_website || '').trim() ||
      `https://events.pokemon.com/EventLocator/?locale=es-419&range=${RANGE_KM}&startdate=${fecha}&iskm=true&latitude=${LATITUDE}&longitude=${LONGITUDE}&filters=${FILTERS}`

    const registro = {
      pokemon_event_id: ev.Guid,
      titulo: (ev.Name || `${normalizarTipo(item.EventTypeName, tags)} - ${tienda}`).trim(),
      tipo: normalizarTipo(item.EventTypeName, tags),
      fecha,
      hora,
      tienda,
      municipio,
      direccion,
      formato: normalizarFormato(ev.Category),
      precio: normalizarPrecio(ev.Admission),
      enlace_inscripcion: enlace,
      notas: (ev.Details || '').trim() || null,
    }

    const { error } = await supabase
      .from('eventos_calendario')
      .upsert(registro, { onConflict: 'pokemon_event_id' })

    if (error) {
      console.warn(`Error guardando "${registro.titulo}" (${ev.Guid}):`, error.message)
    } else {
      guardados += 1
    }
  }

  console.log(`Sincronización de calendario completada: ${guardados} de ${lista.length} eventos guardados.`)

  await supabase.from('estado_sincronizacion').upsert({
    id: 1,
    ultima_sync: new Date().toISOString(),
    estado: 'ok',
    detalle: `Calendario actualizado (${guardados} eventos oficiales sincronizados)`,
  })
}

sincronizarEventos().catch(async (err) => {
  console.error('Error crítico en sync-eventos:', err.message)
  await supabase.from('estado_sincronizacion').upsert({
    id: 1,
    ultima_sync: new Date().toISOString(),
    estado: 'error',
    detalle: `Error calendario: ${err.message}`,
  })
  process.exit(1)
})