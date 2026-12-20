import { createClient } from '@supabase/supabase-js'

try {
  process.loadEnvFile('.env.local')
} catch {
  // En GitHub Actions las variables vienen de los Secrets
}

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseSecretKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseSecretKey) {
  console.error('Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseSecretKey)

const LEADERBOARD_URL = 'https://api.play.pokemon.com/services/spar/leaderboards/'

const TEMPORADAS_PASADAS = [
  {
    temporada: '25/26',
    label: '2026 World Championships',
    periodId: 'a0a3bb4a4c7a75628526ebbc7eb61d26',
    fechaCierre: '2026-08-31',
  },
  {
    temporada: '24/25',
    label: '2025 World Championships',
    periodId: '0dd772a030d44bd9f628ab61ac1a59d2',
    fechaCierre: '2025-08-31',
  },
  {
    temporada: '23/24',
    label: '2024 World Championships',
    periodId: 'ad1a259965080360c681cbae251db1b9',
    fechaCierre: '2024-08-31',
  },
]

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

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

async function descargarRankingPeriodo(periodId, temporada) {
  const mapaJugadores = new Map()
  let pagina = 1
  const maxPaginas = 30
  let top1Info = null

  while (pagina <= maxPaginas) {
    const params = new URLSearchParams({
      product: 'tcg',
      region: 'ES',
      region_type: 'country',
      division: 'masters',
      period: periodId,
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
      throw new Error(
        `La API de Play! Pokémon devolvió HTTP ${res.status} en temporada ${temporada}, página ${pagina}`
      )
    }

    const data = await res.json()
    const resultados = data.results || []

    if (resultados.length === 0) break

    if (pagina === 1 && resultados[0]) {
      const primero = resultados[0]
      top1Info = `#1 ${primero.display_name} (${primero.primary_point_total ?? 0} CP / ${
        primero.secondary_point_total ?? 0
      } PP)`
    }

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

    console.log(`[${temporada}] Página ${pagina} descargada (${resultados.length} registros).`)

    if (resultados.length < 200) break
    pagina += 1
    await esperar(350)
  }

  return { mapaJugadores, top1Info }
}

async function guardarEnLotes(filas, tamanoLote = 200) {
  for (let i = 0; i < filas.length; i += tamanoLote) {
    const lote = filas.slice(i, i + tamanoLote)
    const { error } = await supabase
      .from('historial_cp')
      .upsert(lote, { onConflict: 'jugador_id,temporada,fecha' })

    if (error) {
      throw new Error(`Error guardando lote en historial_cp: ${error.message}`)
    }
  }
}

async function importarTemporadasPasadas() {
  const { data: jugadoresLocales, error } = await supabase
    .from('jugadores')
    .select('id, nombre, nombre_pokemon')
    .order('nombre', { ascending: true })

  if (error || !jugadoresLocales) {
    throw new Error(`Error leyendo jugadores de Supabase: ${error?.message}`)
  }

  console.log(`Jugadores en Play Región de Murcia a cruzar: ${jugadoresLocales.length}`)

  for (const temp of TEMPORADAS_PASADAS) {
    console.log(`\n=== Temporada ${temp.temporada} (${temp.label}) ===`)
    const { mapaJugadores, top1Info } = await descargarRankingPeriodo(
      temp.periodId,
      temp.temporada
    )

    console.log(
      `[${temp.temporada}] Total Masters ES: ${mapaJugadores.size} | Referencia: ${
        top1Info || 'sin datos'
      }`
    )

    const snapshots = []
    const noEncontrados = []

    for (const jugador of jugadoresLocales) {
      const nombreOficial = (jugador.nombre_pokemon || jugador.nombre || '').trim()
      const clave = normalizarNombre(nombreOficial)
      const datoOficial = mapaJugadores.get(clave)

      if (!datoOficial) {
        noEncontrados.push(jugador.nombre)
        continue
      }

      snapshots.push({
        jugador_id: jugador.id,
        temporada: temp.temporada,
        fecha: temp.fechaCierre,
        cp: datoOficial.cp,
        pp: datoOficial.pp,
        rank_es: datoOficial.rank_es,
      })
    }

    if (snapshots.length > 0) {
      await guardarEnLotes(snapshots)
    }

    console.log(
      `[${temp.temporada}] Guardados en historial_cp: ${snapshots.length} | Sin registro esa temporada: ${noEncontrados.length}`
    )

    await esperar(800)
  }

  console.log('\nImportación histórica completada correctamente.')
}

importarTemporadasPasadas().catch((err) => {
  console.error('Error crítico en sync-temporadas-pasadas:', err.message)
  process.exit(1)
})
