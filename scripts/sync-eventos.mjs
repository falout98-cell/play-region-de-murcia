import { chromium } from 'playwright'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.SUPABASE_URL
const supabaseSecretKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseSecretKey) {
  console.error('Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseSecretKey)

// Tus coordenadas y filtros exactos (radio 100 km desde Albudeite)
const LATITUDE = '38.02789320000001'
const LONGITUDE = '-1.3861193'
const RANGE_KM = '100'
const FILTERS = 'prerelease,league_cup,league_challenge,tcg'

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

// Extrae el municipio tanto de "30009 MURCIA, SPAIN" como de "SAN VICENTE DEL RASPEIG, VC 03690, ES"
function extraerMunicipio(fullAddress) {
  if (!fullAddress) return 'Región de Murcia'
  const partes = fullAddress
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)

  for (let i = 0; i < partes.length; i++) {
    const segmento = partes[i]

    // Formato "30009 MURCIA" o "03610 PETRER"
    const matchCpAntes = segmento.match(/^\d{5}\s+(.+)$/)
    if (matchCpAntes) {
      return capitalizar(matchCpAntes[1])
    }

    // Formato "VC 03690" (el municipio va justo en el segmento anterior)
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

  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({
    locale: 'es-ES',
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  })
  const page = await context.newPage()

  let payloadEventos = null

  try {
    const promesaRespuesta = page.waitForResponse(
      (res) =>
        res.url().includes('DataActionGetEventList') &&
        res.request().method() === 'POST' &&
        res.status() === 200,
      { timeout: 45000 }
    )

    await page.goto(urlBuscador, { waitUntil: 'domcontentloaded', timeout: 45000 })
    const respuesta = await promesaRespuesta
    payloadEventos = await respuesta.json()
  } finally {
    await browser.close()
  }

  const lista = payloadEventos?.data?.EventList?.List || []
  console.log(`Eventos recibidos desde Play! Pokémon: ${lista.length}`)

  let guardados = 0

  for (const item of lista) {
    const ev = item.Events
    if (!ev || !ev.Guid || !ev.Start_date) continue

    // Start_date viene en hora local del evento con formato YYYY-MM-DDTHH:mm:ssZ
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