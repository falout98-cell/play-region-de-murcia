import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { createClient } from '@supabase/supabase-js'

const LATITUDE = '38.02789320000001'
const LONGITUDE = '-1.3861193'
const RANGE_KM = '100'
const FILTERS = 'prerelease,league_cup,league_challenge,tcg'

function capitalizar(texto: string) {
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

function extraerMunicipio(fullAddress: string | null) {
  if (!fullAddress) return 'Región de Murcia'
  const partes = fullAddress
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)

  for (let i = 0; i < partes.length; i++) {
    const segmento = partes[i]
    const matchCpAntes = segmento.match(/^\d{5}\s+(.+)$/)
    if (matchCpAntes) return capitalizar(matchCpAntes[1])
    if (/^[A-Z]{1,3}\s+\d{5}$/.test(segmento) && i > 0) {
      return capitalizar(partes[i - 1])
    }
  }

  return partes.length >= 2 ? capitalizar(partes[partes.length - 2]) : 'Región de Murcia'
}

function normalizarTipo(eventTypeName?: string, tags: string[] = []) {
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

function normalizarFormato(category?: string) {
  const cat = (category || '').toLowerCase()
  if (cat.includes('exp')) return 'Expandido'
  if (cat.includes('glc')) return 'GLC'
  return 'Estándar'
}

function normalizarPrecio(admission?: string | number | null) {
  if (admission === null || admission === undefined) return null
  const limpio = String(admission).trim()
  if (!limpio || limpio === '0') return 'Gratis'
  if (/^\d+([.,]\d+)?$/.test(limpio)) return `${limpio}€`
  return limpio
}

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseSecretKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !supabaseSecretKey) {
      return NextResponse.json(
        { error: 'Falta SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.' },
        { status: 500 }
      )
    }

    const body = await req.json()
    const rawJson = typeof body?.rawJson === 'string' ? body.rawJson.trim() : ''

    if (!rawJson) {
      return NextResponse.json(
        { error: 'Pega primero el contenido JSON de DataActionGetEventList.' },
        { status: 400 }
      )
    }

    let parsed: any
    try {
      parsed = JSON.parse(rawJson)
    } catch {
      return NextResponse.json(
        { error: 'El texto pegado no es un JSON válido. Asegúrate de copiar toda la respuesta.' },
        { status: 400 }
      )
    }

    const lista = Array.isArray(parsed)
      ? parsed
      : parsed?.data?.EventList?.List

    if (!Array.isArray(lista) || lista.length === 0) {
      return NextResponse.json(
        { error: 'No se encontraron eventos dentro del JSON pegado.' },
        { status: 400 }
      )
    }

    const supabase = createClient(supabaseUrl, supabaseSecretKey)
    let guardados = 0
    let primerError: string | null = null

    for (const item of lista) {
      const ev = item?.Events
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
        if (!primerError) primerError = error.message
      } else {
        guardados += 1
      }
    }

    if (guardados === 0 && primerError) {
      return NextResponse.json(
        { error: `Supabase rechazó el guardado: ${primerError}` },
        { status: 400 }
      )
    }

    await supabase.from('estado_sincronizacion').upsert({
      id: 1,
      ultima_sync: new Date().toISOString(),
      estado: 'ok',
      detalle: `Calendario actualizado (${guardados} eventos oficiales sincronizados)`,
    })

    try {
      revalidatePath('/')
    } catch {
      // Ignorar si no aplica
    }

    return NextResponse.json({ ok: true, guardados, total: lista.length })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Error interno importando eventos.' },
      { status: 500 }
    )
  }
}