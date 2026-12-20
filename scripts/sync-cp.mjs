import { createClient } from '@supabase/supabase-js'

try {
  process.loadEnvFile('.env.local')
} catch {
  // En GitHub Actions las variables vienen del entorno
}

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseSecretKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseSecretKey) {
  console.error('Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseSecretKey)

const LEADERBOARD_URL = 'https://api.play.pokemon.com/services/spar/leaderboards/'
const PERIOD_ID = '1c13d02f09f3f0713f7e41986bef2f36'
const TEMPORADA_ACTIVA = '26/27'

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// Fecha actual en formato YYYY-MM-DD según horario de España
function obtenerFechaMadridISO() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

// Elimina etiquetas de país como (ESP), tildes, espacios duplicados y pasa a minúsculas
function normalizarNombre(nombre) {
  if (!nombre) return ''
  return nombre
    .replace(/\s*\([A-Z]{2,3}\)\s*$/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

// Descarga todas las páginas del ranking Masters de España (ES)
async function descargarRankingEspanaMasters() {
  const mapaJugadores = new Map()
  let pagina = 1
  const maxPaginas = 25

  while (pagina <= maxPaginas) {
    const params = new URLSearchParams({
      product: 'tcg',
      region: 'ES',
      region_type: 'country',
      division: 'masters',
      period: PERIOD_ID,
      page_size: '200',
      page: String(pagina),
      point_type: 'championship',
      sort_by: 'ranking_order:asc',
    })

    const res = await fetch(`${LEADERBOARD_URL}?${params.toString()}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'application/json',
        Origin: 'https://championships.pokemon.com',
        Referer: 'https://championships.pokemon.com/',
      },
    })

    if (!res.ok) {
      throw new Error(`La API de Play! Pokémon devolvió HTTP ${res.status} en la página ${pagina}`)
    }

    const data = await res.json()
    const resultados = data.results || []

    if (resultados.length === 0) break

    for (const fila of resultados) {
      const clave = normalizarNombre(fila.display_name)
      if (!clave) continue

      if (!mapaJugadores.has(clave)) {
        const rawRank = Number(fila.rank)
        mapaJugadores.set(clave, {
          display_name: fila.display_name,
          cp: Number(fila.primary_point_total ?? 0),
          pp: Number(fila.secondary_point_total ?? 0),
          rank_es: Number.isFinite(rawRank) && rawRank > 0 ? rawRank : null,
        })
      }
    }

    console.log(`Página ${pagina} descargada (${resultados.length} registros).`)

    if (resultados.length < 200) break
    pagina += 1
    await esperar(350)
  }

  return mapaJugadores
}

async function sincronizarCP() {
  const fechaHoy = obtenerFechaMadridISO()
  console.log(`Iniciando sincronización (${fechaHoy}, temporada ${TEMPORADA_ACTIVA})...`)
  const rankingEspana = await descargarRankingEspanaMasters()
  console.log(`Total de jugadores Masters obtenidos en España: ${rankingEspana.size}`)

  const { data: jugadoresLocales, error } = await supabase
    .from('jugadores')
    .select(
      'id, player_id, nombre, nombre_pokemon, temporada, cp_oficiales, puntos_regionales, rank_es'
    )
    .order('nombre', { ascending: true })

  if (error || !jugadoresLocales) {
    throw new Error(`Error leyendo jugadores de Supabase: ${error?.message}`)
  }

  const jugadoresActivos = jugadoresLocales.filter(
    (j) => !j.temporada || j.temporada === TEMPORADA_ACTIVA
  )

  let encontrados = 0
  let actualizados = 0
  const noEncontrados = []
  const snapshots = []

  for (const jugador of jugadoresActivos) {
    const nombreOficial = (jugador.nombre_pokemon || jugador.nombre || '').trim()
    const clave = normalizarNombre(nombreOficial)
    const datoOficial = rankingEspana.get(clave)

    if (!datoOficial) {
      noEncontrados.push(`${jugador.nombre} [buscado: "${nombreOficial}"]`)
      continue
    }

    encontrados += 1

    snapshots.push({
      jugador_id: jugador.id,
      temporada: TEMPORADA_ACTIVA,
      fecha: fechaHoy,
      cp: datoOficial.cp,
      pp: datoOficial.pp,
      rank_es: datoOficial.rank_es,
    })

    const diferenciaCp = datoOficial.cp - (jugador.cp_oficiales ?? 0)
    const cambioPp = datoOficial.pp !== (jugador.puntos_regionales ?? 0)
    const cambioRank = datoOficial.rank_es !== (jugador.rank_es ?? null)

    if (diferenciaCp !== 0 || cambioPp || cambioRank) {
      const payload = {
        cp_oficiales: datoOficial.cp,
        puntos_regionales: datoOficial.pp,
        rank_es: datoOficial.rank_es,
        ...(diferenciaCp > 0 ? { ultimo_cambio_cp: diferenciaCp } : {}),
      }

      const { error: errUpdate } = await supabase
        .from('jugadores')
        .update(payload)
        .eq('id', jugador.id)

      if (errUpdate) {
        console.warn(`Error actualizando a ${jugador.nombre}:`, errUpdate.message)
      } else {
        actualizados += 1
        const textoRank = datoOficial.rank_es ? `ES #${datoOficial.rank_es}` : 'ES —'
        console.log(
          `Actualizado: ${jugador.nombre} -> ${datoOficial.cp} CP / ${datoOficial.pp} PP / ${textoRank} (${
            diferenciaCp >= 0 ? `+${diferenciaCp}` : diferenciaCp
          } CP)`
        )
      }
    }
  }

  if (snapshots.length > 0) {
    const { error: errHist } = await supabase
      .from('historial_cp')
      .upsert(snapshots, { onConflict: 'jugador_id,temporada,fecha' })

    if (errHist) {
      throw new Error(`Error guardando historial_cp: ${errHist.message}`)
    }
  }

  if (noEncontrados.length > 0) {
    console.log(
      `Jugadores sin coincidencia en el ranking Masters ES (${noEncontrados.length}): ${noEncontrados.join(', ')}`
    )
  }

  const detalle = `Revisados: ${jugadoresActivos.length} | Encontrados: ${encontrados} | Actualizados: ${actualizados} | Histórico: ${snapshots.length}`

  await supabase.from('estado_sincronizacion').upsert({
    id: 1,
    ultima_sync: new Date().toISOString(),
    jugadores_procesados: jugadoresActivos.length,
    estado: 'ok',
    detalle,
  })

  console.log(`Sincronización completada. ${detalle}`)
}

sincronizarCP().catch(async (err) => {
  console.error('Error crítico en sync-cp:', err.message)
  await supabase.from('estado_sincronizacion').upsert({
    id: 1,
    ultima_sync: new Date().toISOString(),
    estado: 'error',
    detalle: err.message,
  })
  process.exit(1)
})
