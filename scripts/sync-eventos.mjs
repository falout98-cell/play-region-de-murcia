import os from 'node:os'
import path from 'node:path'
import { chromium } from 'playwright'
import { createClient } from '@supabase/supabase-js'

try {
  process.loadEnvFile('.env.local')
} catch {
  // Ignorar si las variables ya están cargadas en el entorno
}

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseSecretKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseSecretKey) {
  console.error(
    'Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en el archivo .env.local'
  )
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

  console.log(`Consultando Play! Pokémon para fecha ${hoy}...`)

  const perfilDir = path.join(os.homedir(), '.play-murcia-pw-profile')
  const context = await chromium.launchPersistentContext(perfilDir, {
    headless: false,
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    viewport: { width: 1280, height: 800 },
    args: ['--disable-blink-features=AutomationControlled'],
  })

  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined })
  })

  const page = context.pages()[0] || (await context.newPage())
  let payloadEventos = null

  try {
    page.on('response', async (res) => {
      if (
        res.url().includes('DataActionGetEventList') &&
        res.request().method() === 'POST' &&
        res.status() === 200
      ) {
        try {
          const json = await res.json()
          const listaActual = json?.data?.EventList?.List
          if (Array.isArray(listaActual) && (!payloadEventos || listaActual.length > 0)) {
            payloadEventos = json
          }
        } catch {
          // Ignorar respuestas parciales
        }
      }
    })

    await page.goto(urlBuscador, { waitUntil: 'domcontentloaded', timeout: 45000 })
    console.log('Navegador abierto, esperando respuesta de eventos...')

    for (let i = 0; i < 12 && !payloadEventos; i++) {
      const btnCookies = page.locator('#onetrust-accept-btn-handler')
      if (await btnCookies.isVisible().catch(() => false)) {
        await btnCookies.click().catch(() => {})
        console.log('Cookies aceptadas.')
      }
      await esperar(1000)
    }

    if (!payloadEventos) {
      console.log('Recargando página con la sesión ya validada...')
      await page.goto(urlBuscador, { waitUntil: 'domcontentloaded', timeout: 45000 })
      for (let i = 0; i < 30 && !payloadEventos; i++) {
        await esperar(1000)
      }
    }

    if (!payloadEventos) {
      throw new Error('No se recibió respuesta de DataActionGetEventList tras 42 segundos.')
    }
  } finally {
    await context.close()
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
      console.warn(`Error guardando "${registro.titulo}":`, error.message)
    } else {
      guardados += 1
    }
  }

  console.log(`Calendario actualizado: ${guardados} de ${lista.length} eventos guardados en Supabase.`)

  await supabase.from('estado_sincronizacion').upsert({
    id: 1,
    ultima_sync: new Date().toISOString(),
    estado: 'ok',
    detalle: `Calendario actualizado (${guardados} eventos oficiales sincronizados)`,
  })
}

sincronizarEventos().catch((err) => {
  console.error('Error en sync-eventos:', err.message)
  process.exit(1)
})