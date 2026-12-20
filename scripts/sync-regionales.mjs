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

const LABS_BASE_URL = 'https://labs.limitlesstcg.com'
const TEMPORADAS_OBJETIVO = new Set(['26/27', '25/26'])
const FORZAR_REESCANEO = process.env.FORZAR_REESCANEO === 'true'

// Códigos ISO-2 / códigos habituales de banderas para torneos disputados en Europa
const PAISES_EUROPA = new Set([
  'AD', 'AL', 'AT', 'BA', 'BE', 'BG', 'BY', 'CH', 'CY', 'CZ',
  'DE', 'DK', 'EE', 'EN', 'ES', 'FI', 'FR', 'GB', 'GR', 'HR',
  'HU', 'IE', 'IS', 'IT', 'LI', 'LT', 'LU', 'LV', 'MC', 'MD',
  'ME', 'MK', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'RS', 'SC',
  'SE', 'SI', 'SK', 'SM', 'UA', 'UK', 'VA', 'WL',
])

const MESES_EN = {
  january: 1, jan: 1,
  february: 2, feb: 2,
  march: 3, mar: 3,
  april: 4, apr: 4,
  may: 5,
  june: 6, jun: 6,
  july: 7, jul: 7,
  august: 8, aug: 8,
  september: 9, sep: 9, sept: 9,
  october: 10, oct: 10,
  november: 11, nov: 11,
  december: 12, dec: 12,
}

const ENTIDADES_HTML = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú',
  agrave: 'à', egrave: 'è', igrave: 'ì', ograve: 'ò', ugrave: 'ù',
  Agrave: 'À', Egrave: 'È', Igrave: 'Ì', Ograve: 'Ò', Ugrave: 'Ù',
  auml: 'ä', euml: 'ë', iuml: 'ï', ouml: 'ö', uuml: 'ü',
  Auml: 'Ä', Euml: 'Ë', Iuml: 'Ï', Ouml: 'Ö', Uuml: 'Ü',
  acirc: 'â', ecirc: 'ê', icirc: 'î', ocirc: 'ô', ucirc: 'û',
  ntilde: 'ñ', Ntilde: 'Ñ', ccedil: 'ç', Ccedil: 'Ç',
  atilde: 'ã', otilde: 'õ',
}

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function obtenerFechaMadridISO() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function decodificarHtml(str) {
  if (!str) return ''
  return str
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&([a-zA-Z]+);/g, (match, name) => ENTIDADES_HTML[name] ?? match)
}

function limpiarTexto(html) {
  if (!html) return ''
  const sinComentarios = html.replace(/<!--[\s\S]*?-->/g, '')
  const sinTags = sinComentarios.replace(/<[^>]+>/g, ' ')
  return decodificarHtml(sinTags).replace(/\s+/g, ' ').trim()
}

function normalizarNombre(nombre) {
  if (!nombre) return ''
  return decodificarHtml(nombre)
    .replace(/\s*\([A-Z]{2,3}\)\s*$/i, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

function formatearISO(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function parsearRangoFecha(texto) {
  const limpio = decodificarHtml(texto).replace(/\s+/g, ' ').trim()

  // Ej: "December 30, 2026–January 1, 2027"
  let m = limpio.match(
    /([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})\s*[–—-]\s*([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})/
  )
  if (m) {
    const mes1 = MESES_EN[m[1].toLowerCase()]
    const mes2 = MESES_EN[m[4].toLowerCase()]
    if (mes1 && mes2) {
      return {
        fecha: formatearISO(Number(m[3]), mes1, Number(m[2])),
        fechaFin: formatearISO(Number(m[6]), mes2, Number(m[5])),
      }
    }
  }

  // Ej: "October 31–November 1, 2026"
  m = limpio.match(
    /([A-Za-z]+)\s+(\d{1,2})\s*[–—-]\s*([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})/
  )
  if (m) {
    const mes1 = MESES_EN[m[1].toLowerCase()]
    const mes2 = MESES_EN[m[3].toLowerCase()]
    const anio = Number(m[5])
    if (mes1 && mes2) {
      const anioInicio = mes1 > mes2 ? anio - 1 : anio
      return {
        fecha: formatearISO(anioInicio, mes1, Number(m[2])),
        fechaFin: formatearISO(anio, mes2, Number(m[4])),
      }
    }
  }

  // Ej: "May 16–17, 2026"
  m = limpio.match(/([A-Za-z]+)\s+(\d{1,2})\s*[–—-]\s*(\d{1,2}),\s*(\d{4})/)
  if (m) {
    const mes = MESES_EN[m[1].toLowerCase()]
    const anio = Number(m[4])
    if (mes) {
      return {
        fecha: formatearISO(anio, mes, Number(m[2])),
        fechaFin: formatearISO(anio, mes, Number(m[3])),
      }
    }
  }

  // Ej: "May 16, 2026"
  m = limpio.match(/([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})/)
  if (m) {
    const mes = MESES_EN[m[1].toLowerCase()]
    const anio = Number(m[3])
    if (mes) {
      const iso = formatearISO(anio, mes, Number(m[2]))
      return { fecha: iso, fechaFin: iso }
    }
  }

  return null
}

function temporadaDesdeFecha(fechaISO) {
  const [anioStr, mesStr] = fechaISO.split('-')
  const anio = Number(anioStr)
  const mes = Number(mesStr)
  if (!Number.isFinite(anio) || !Number.isFinite(mes)) return null
  if (mes >= 9) {
    return `${String(anio).slice(-2)}/${String(anio + 1).slice(-2)}`
  }
  return `${String(anio - 1).slice(-2)}/${String(anio).slice(-2)}`
}

function detectarTipoTorneo(nombre) {
  const n = nombre.toLowerCase()
  if (n.includes('world')) return 'Worlds'
  if (n.includes('international')) return 'International'
  if (n.includes('special')) return 'Special Event'
  return 'Regional'
}

function formatearNombreMazo(slug) {
  if (!slug) return null
  return slug
    .split('-')
    .filter(Boolean)
    .map((parte) => {
      if (['ex', 'gx', 'v', 'vmax', 'vstar', 'mega'].includes(parte.toLowerCase())) {
        return parte.toLowerCase() === 'mega' ? 'Mega' : parte.toLowerCase()
      }
      return parte.charAt(0).toUpperCase() + parte.slice(1)
    })
    .join(' ')
}

async function fetchHtml(url) {
  for (let intento = 1; intento <= 2; intento++) {
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; PlayRegionDeMurciaBot/1.0; +https://play-region-de-murcia.vercel.app)',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
      },
    })

    if (res.ok) {
      return await res.text()
    }

    if ((res.status === 429 || res.status >= 500) && intento === 1) {
      console.warn(`HTTP ${res.status} en ${url}, reintentando en 4 s...`)
      await esperar(4000)
      continue
    }

    throw new Error(`HTTP ${res.status} descargando ${url}`)
  }
}

function extraerTorneosPortada(html) {
  const limpio = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')

  const torneos = []
  const vistos = new Set()
  const anchorRegex = /<a\s+[^>]*href="\/(\d+)\/standings\/?"[^>]*>([\s\S]*?)<\/a>/gi
  let match

  while ((match = anchorRegex.exec(limpio)) !== null) {
    const labsId = match[1]
    if (vistos.has(labsId)) continue
    vistos.add(labsId)

    const inner = match[2]

    // Nombre del torneo
    const tituloMatch =
      inner.match(/<div[^>]*class="[^"]*font-bold[^"]*"[^>]*>([\s\S]*?)<\/div>/i)
    const nombre = limpiarTexto(tituloMatch ? tituloMatch[1] : inner)
    if (!nombre) continue

    // Logo oficial del tipo de evento
    const logoMatch = inner.match(
      /<img[^>]*src="([^"]*\/web\/tournaments\/[^"]+)"[^>]*>/i
    )
    const logoUrl = logoMatch ? decodificarHtml(logoMatch[1]) : null

    // Código de país desde bandera (flags/DE.png o alt="DE" / title="DE")
    const flagUrlMatch = inner.match(/\/flags\/([A-Z]{2})\.png/i)
    const altFlagMatch = inner.match(
      /<img[^>]*\b(?:alt|title)="([A-Z]{2})"[^>]*>/i
    )
    let pais = flagUrlMatch
      ? flagUrlMatch[1].toUpperCase()
      : altFlagMatch
      ? altFlagMatch[1].toUpperCase()
      : null

    const textoCompleto = limpiarTexto(inner)
    if (!pais) {
      const leadCountry = textoCompleto.match(
        /\b([A-Z]{2})\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/
      )
      if (leadCountry) pais = leadCountry[1].toUpperCase()
    }

    const rango = parsearRangoFecha(textoCompleto)
    if (!rango) continue

    const temporada = temporadaDesdeFecha(rango.fecha)
    if (!temporada) continue

    torneos.push({
      labs_id: labsId,
      nombre,
      tipo: detectarTipoTorneo(nombre),
      pais,
      fecha: rango.fecha,
      fecha_fin: rango.fechaFin,
      temporada,
      logo_url: logoUrl,
    })
  }

  return torneos
}

function parsearStandingsHtml(html, labsId) {
  const sinScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')

  // Total de jugadores (si aparece en la cabecera de la página)
  let totalJugadores = null
  const totalMatch = sinScripts.match(/\b(\d{1,3}(?:,\d{3})+|\d{2,4})\s+players?\b/i)
  if (totalMatch) {
    const n = Number(totalMatch[1].replace(/,/g, ''))
    if (Number.isFinite(n) && n > 0) totalJugadores = n
  }

  // Localizar índice de la columna "Points" leyendo <thead>
  let idxPoints = -1
  const theadMatch = sinScripts.match(/<thead[^>]*>([\s\S]*?)<\/thead>/i)
  if (theadMatch) {
    const ths = Array.from(
      theadMatch[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)
    ).map((x) => limpiarTexto(x[1]).toLowerCase())
    idxPoints = ths.findIndex((t) => t === 'points' || t === 'pts')
  }

  const tbodyMatch = sinScripts.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i)
  if (!tbodyMatch) {
    return { totalJugadores, filas: [] }
  }

  const filas = []
  const trRegex = /<tr([^>]*)>([\s\S]*?)<\/tr>/gi
  let trMatch

  while ((trMatch = trRegex.exec(tbodyMatch[1])) !== null) {
    const trAttrs = trMatch[1] || ''
    const trInner = trMatch[2] || ''

    const tds = Array.from(
      trInner.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)
    ).map((x) => x[1])

    if (tds.length < 4) continue

    // Posición
    const posTexto = limpiarTexto(tds[0])
    const posNum = Number.parseInt(posTexto.replace(/[^\d]/g, ''), 10)
    if (!Number.isFinite(posNum) || posNum <= 0) continue

    // Jugador y labs_player_id
    const playerMatch = trInner.match(
      new RegExp(`<a[^>]*href="\\/${labsId}\\/player\\/(\\d+)"[^>]*>([\\s\\S]*?)<\\/a>`, 'i')
    )
    if (!playerMatch) continue

    const labsPlayerId = playerMatch[1]
    const nombre = limpiarTexto(playerMatch[2])
    if (!nombre) continue

    // Confirmar país ES si viene la bandera
    const flagMatch = trInner.match(/\/flags\/([A-Z]{2})\.png/i)
    if (flagMatch && flagMatch[1].toUpperCase() !== 'ES') continue

    // Puntos
    let puntos = null
    if (idxPoints >= 0 && tds[idxPoints]) {
      const pTxt = limpiarTexto(tds[idxPoints])
      if (/^\d+$/.test(pTxt)) puntos = Number(pTxt)
    }

    // Balance W-L-T
    let record = null
    for (const td of tds) {
      const txt = limpiarTexto(td)
      const recMatch = txt.match(/(\d+)\s*-\s*(\d+)\s*-\s*(\d+)/)
      if (recMatch) {
        record = `${recMatch[1]}-${recMatch[2]}-${recMatch[3]}`
        break
      }
    }

    // Mazo y sprites PNG
    let mazoSlug = null
    let mazo = null
    let mazoSprites = []
    const deckMatch = trInner.match(
      new RegExp(`<a[^>]*href="\\/${labsId}\\/decks\\/([^"#?]+)"[^>]*>([\\s\\S]*?)<\\/a>`, 'i')
    )
    if (deckMatch) {
      mazoSlug = decodificarHtml(deckMatch[1]).trim()
      mazo = formatearNombreMazo(mazoSlug)
      const sprites = Array.from(
        deckMatch[2].matchAll(/<img[^>]*src="([^"]+)"[^>]*>/gi)
      ).map((img) => decodificarHtml(img[1]))
      mazoSprites = sprites.filter(Boolean)
    }

    // Enlace a la decklist oficial en Limitless Labs
    const listMatch = trInner.match(
      new RegExp(`<a[^>]*href="(\\/${labsId}\\/player\\/\\d+\\/decklist)"`, 'i')
    )
    const decklistUrl = listMatch ? `${LABS_BASE_URL}${listMatch[1]}` : null

    const dia2 = /\bday2\b/i.test(trAttrs)

    filas.push({
      labs_player_id: labsPlayerId,
      nombre,
      posicion: posNum,
      puntos,
      record,
      dia2,
      mazo,
      mazo_slug: mazoSlug,
      mazo_sprites: mazoSprites,
      decklist_url: decklistUrl,
    })
  }

  return { totalJugadores, filas }
}

async function sincronizarRegionales() {
  const hoyISO = obtenerFechaMadridISO()
  console.log(
    `Iniciando sincronización de regionales europeos (hoy: ${hoyISO}, temporadas: ${Array.from(
      TEMPORADAS_OBJETIVO
    ).join(', ')}, forzar: ${FORZAR_REESCANEO})`
  )

  const [{ data: jugadoresLocales, error: errJug }, { data: regionalesPrevios, error: errReg }] =
    await Promise.all([
      supabase
        .from('jugadores')
        .select('id, nombre, nombre_pokemon, nombre_labs')
        .order('nombre', { ascending: true }),
      supabase.from('regionales').select('id, labs_id, sincronizado_en'),
    ])

  if (errJug || !jugadoresLocales) {
    throw new Error(`Error leyendo jugadores de Supabase: ${errJug?.message}`)
  }
  if (errReg) {
    throw new Error(
      `Error leyendo tabla regionales (¿ejecutaste el SQL?): ${errReg.message}`
    )
  }

  // Índice de búsqueda normalizado (nombre_pokemon, nombre y nombre_labs)
  const indiceJugadores = new Map()
  for (const j of jugadoresLocales) {
    const candidatos = [j.nombre_labs, j.nombre_pokemon, j.nombre]
    for (const c of candidatos) {
      const clave = normalizarNombre(c)
      if (clave && !indiceJugadores.has(clave)) {
        indiceJugadores.set(clave, j)
      }
    }
  }

  const yaSincronizados = new Set(
    (regionalesPrevios || [])
      .filter((r) => r.sincronizado_en)
      .map((r) => r.labs_id)
  )

  console.log('Descargando índice de torneos de Limitless Labs...')
  const portadaHtml = await fetchHtml(`${LABS_BASE_URL}/`)
  const todosTorneos = extraerTorneosPortada(portadaHtml)
  console.log(`Torneos detectados en portada: ${todosTorneos.length}`)

  const torneosObjetivo = todosTorneos.filter((t) => {
    if (!TEMPORADAS_OBJETIVO.has(t.temporada)) return false
    if (!t.pais || !PAISES_EUROPA.has(t.pais)) return false
    if (t.fecha_fin >= hoyISO) return false
    return true
  })

  console.log(
    `Torneos europeos finalizados en 26/27 y 25/26: ${torneosObjetivo.length}`
  )

  let escaneados = 0
  let saltados = 0
  let totalCoincidencias = 0

  for (const torneo of torneosObjetivo) {
    if (!FORZAR_REESCANEO && yaSincronizados.has(torneo.labs_id)) {
      console.log(
        `[Saltado - ya sincronizado] #${torneo.labs_id} ${torneo.nombre} (${torneo.temporada})`
      )
      saltados += 1
      continue
    }

    console.log(
      `\n[${torneo.temporada}] Descargando #${torneo.labs_id} ${torneo.nombre} (${torneo.pais}, ${torneo.fecha})...`
    )

    try {
      const standingsUrl = `${LABS_BASE_URL}/${torneo.labs_id}/standings?c=ES`
      const standingsHtml = await fetchHtml(standingsUrl)
      const { totalJugadores, filas } = parsearStandingsHtml(
        standingsHtml,
        torneo.labs_id
      )

      const { data: regRow, error: errUpsertReg } = await supabase
        .from('regionales')
        .upsert(
          {
            labs_id: torneo.labs_id,
            nombre: torneo.nombre,
            tipo: torneo.tipo,
            pais: torneo.pais,
            fecha: torneo.fecha,
            fecha_fin: torneo.fecha_fin,
            temporada: torneo.temporada,
            logo_url: torneo.logo_url,
            total_jugadores: totalJugadores,
            sincronizado_en: new Date().toISOString(),
          },
          { onConflict: 'labs_id' }
        )
        .select('id')
        .single()

      if (errUpsertReg || !regRow) {
        throw new Error(errUpsertReg?.message || 'No se pudo guardar el torneo.')
      }

      const resultadosMurcia = []
      const nombresUnicos = new Set()

      for (const f of filas) {
        const clave = normalizarNombre(f.nombre)
        const jugador = indiceJugadores.get(clave)
        if (!jugador || nombresUnicos.has(jugador.id)) continue
        nombresUnicos.add(jugador.id)

        resultadosMurcia.push({
          regional_id: regRow.id,
          jugador_id: jugador.id,
          labs_player_id: f.labs_player_id,
          posicion: f.posicion,
          puntos: f.puntos,
          record: f.record,
          dia2: f.dia2,
          mazo: f.mazo,
          mazo_slug: f.mazo_slug,
          mazo_sprites: f.mazo_sprites,
          decklist_url: f.decklist_url,
        })
      }

      if (resultadosMurcia.length > 0) {
        const { error: errRes } = await supabase
          .from('resultados_regionales')
          .upsert(resultadosMurcia, { onConflict: 'regional_id,jugador_id' })

        if (errRes) throw new Error(errRes.message)
      }

      escaneados += 1
      totalCoincidencias += resultadosMurcia.length
      console.log(
        `  -> Jugadores ES en Labs: ${filas.length} | Coincidencias Murcia: ${resultadosMurcia.length}`
      )

      if (resultadosMurcia.length > 0) {
        for (const r of resultadosMurcia) {
          const j = jugadoresLocales.find((x) => x.id === r.jugador_id)
          console.log(
            `     • #${r.posicion} ${j?.nombre || r.jugador_id} | ${
              r.record || '—'
            } | ${r.mazo || 'Sin mazo'}`
          )
        }
      }
    } catch (err) {
      console.warn(
        `  [Aviso] Falló #${torneo.labs_id} ${torneo.nombre}: ${err.message}`
      )
    }

    await esperar(1500)
  }

  console.log(
    `\nSincronización finalizada. Escaneados: ${escaneados} | Saltados: ${saltados} | Resultados guardados: ${totalCoincidencias}`
  )
}

sincronizarRegionales().catch((err) => {
  console.error('Error crítico en sync-regionales:', err.message)
  process.exit(1)
})
