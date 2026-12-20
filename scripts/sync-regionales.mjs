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

const PARTICULAS_NOMBRE = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y'])
const SUFIJOS_CARTA = new Set(['ex', 'gx', 'v', 'vmax', 'vstar', 'break', 'tag', 'team'])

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

function tokenizarNombre(nombre) {
  return normalizarNombre(nombre)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !PARTICULAS_NOMBRE.has(t))
}

function normalizarTokensCarta(texto) {
  const limpio = decodificarHtml(String(texto || ''))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]s\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

  const crudos = limpio ? limpio.split(/\s+/).filter(Boolean) : []
  const esEspecial = crudos.some((t) => SUFIJOS_CARTA.has(t) || t === 'mega')
  const tokens = crudos.filter((t) => !SUFIJOS_CARTA.has(t))
  return { tokens, esEspecial }
}

function extraerSlugsIconos(sprites) {
  if (!Array.isArray(sprites)) return []
  return sprites
    .map((src) => {
      if (typeof src !== 'string') return ''
      const archivo = src.split('?')[0].split('/').pop() || ''
      return archivo.replace(/\.png$/i, '').trim().toLowerCase()
    })
    .filter(Boolean)
}

function obtenerCandidatosJugador(jugador) {
  const aliasesLabs = jugador.nombre_labs
    ? jugador.nombre_labs
        .split(/[,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : []
  return [...aliasesLabs, jugador.nombre_pokemon, jugador.nombre].filter(Boolean)
}

function buscarPosiblesCoincidencias(filasNoCruzadas, jugadoresNoCruzados) {
  const sugerencias = []

  for (const jugador of jugadoresNoCruzados) {
    const setsJugador = obtenerCandidatosJugador(jugador)
      .map((c) => tokenizarNombre(c))
      .filter((tokens) => tokens.length >= 2)

    if (setsJugador.length === 0) continue

    const encontradas = []
    for (const fila of filasNoCruzadas) {
      const tokensFila = tokenizarNombre(fila.nombre)
      if (tokensFila.length < 2) continue
      const setFila = new Set(tokensFila)

      let esCandidato = false
      for (const tokensJ of setsJugador) {
        const setJ = new Set(tokensJ)
        const comunes = tokensJ.filter((t) => setFila.has(t)).length
        const todosJEnFila = tokensJ.every((t) => setFila.has(t))
        const todosFilaEnJ = tokensFila.every((t) => setJ.has(t))

        if (
          todosJEnFila ||
          todosFilaEnJ ||
          comunes >= 3 ||
          (comunes === 2 && tokensJ[0] === tokensFila[0])
        ) {
          esCandidato = true
          break
        }
      }

      if (esCandidato) {
        encontradas.push(`"${fila.nombre}" (#${fila.posicion})`)
        if (encontradas.length >= 3) break
      }
    }

    if (encontradas.length > 0) {
      sugerencias.push({ jugador: jugador.nombre, encontradas })
    }
  }

  return sugerencias
}

function formatearISO(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function parsearRangoFecha(texto) {
  const limpio = decodificarHtml(texto).replace(/\s+/g, ' ').trim()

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

function spritesDesdeIcons(icons) {
  if (typeof icons !== 'string' || !icons.trim()) return []
  return icons
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((ic) => `https://r2.limitlesstcg.net/pokemon/gen9/${ic}.png`)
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

function leerTokenScript(src, pos, escapado) {
  if (escapado && src[pos] === '\\' && pos + 1 < src.length) {
    const n = src[pos + 1]
    if (n === '"') return { char: '"', nextPos: pos + 2 }
    if (n === "'") return { char: "'", nextPos: pos + 2 }
    if (n === '\\') return { char: '\\', nextPos: pos + 2 }
    if (n === '/') return { char: '/', nextPos: pos + 2 }
    if (n === 'n') return { char: '\n', nextPos: pos + 2 }
    if (n === 'r') return { char: '\r', nextPos: pos + 2 }
    if (n === 't') return { char: '\t', nextPos: pos + 2 }
    if (n === 'b') return { char: '\b', nextPos: pos + 2 }
    if (n === 'f') return { char: '\f', nextPos: pos + 2 }
    if (n === 'u' && /^[0-9a-fA-F]{4}$/.test(src.slice(pos + 2, pos + 6))) {
      return {
        char: String.fromCharCode(parseInt(src.slice(pos + 2, pos + 6), 16)),
        nextPos: pos + 6,
      }
    }
    return { char: n, nextPos: pos + 2 }
  }
  return { char: src[pos], nextPos: pos + 1 }
}

function extraerArrayJsonDesde(src, startIdx, escapado) {
  let pos = startIdx
  let profundidad = 0
  let enJsonString = false
  let jsonEscape = false
  let out = ''

  while (pos < src.length) {
    const { char, nextPos } = leerTokenScript(src, pos, escapado)
    pos = nextPos

    if (enJsonString) {
      if (jsonEscape) {
        if (char === '\n') out += '\\n'
        else if (char === '\r') out += '\\r'
        else if (char === '\t') out += '\\t'
        else out += char
        jsonEscape = false
        continue
      }
      if (char === '\\') {
        jsonEscape = true
        out += char
        continue
      }
      if (char === '"') {
        enJsonString = false
        out += char
        continue
      }
      if (char === '\n') out += '\\n'
      else if (char === '\r') out += '\\r'
      else if (char === '\t') out += '\\t'
      else if (char === '\b') out += '\\b'
      else if (char === '\f') out += '\\f'
      else out += char
      continue
    }

    if (char === '"') {
      enJsonString = true
      out += char
      continue
    }

    if (char === '[') {
      profundidad += 1
      out += char
      continue
    }

    if (char === ']') {
      profundidad -= 1
      out += char
      if (profundidad === 0) {
        return JSON.parse(out)
      }
      continue
    }

    out += char
  }

  return null
}

function extraerStandingsDesdeScripts(html) {
  const scriptRegex = /<script[^>]*>([\s\S]*?)<\/script>/gi
  let mejorArray = []
  let scriptMatch

  while ((scriptMatch = scriptRegex.exec(html)) !== null) {
    const contenido = scriptMatch[1] || ''
    if (!contenido.includes('player_id') || !contenido.includes('placement')) continue

    const patrones = [
      { regex: /\[\s*\{\s*"player_id"\s*:/g, escapado: false },
      { regex: /\[\s*\{\s*\\"player_id\\"\s*:/g, escapado: true },
    ]

    for (const { regex, escapado } of patrones) {
      let m
      while ((m = regex.exec(contenido)) !== null) {
        try {
          const parsed = extraerArrayJsonDesde(contenido, m.index, escapado)
          if (
            Array.isArray(parsed) &&
            parsed.length > mejorArray.length &&
            parsed[0] &&
            typeof parsed[0] === 'object' &&
            'player_id' in parsed[0] &&
            'placement' in parsed[0] &&
            typeof parsed[0].name === 'string'
          ) {
            mejorArray = parsed
          }
        } catch {
          // Seguir buscando si algún bloque no es JSON válido
        }
      }
    }
  }

  return mejorArray
}

function detectarPaddingPlayerId(ids, totalJugadores) {
  const validos = ids.filter((id) => typeof id === 'string' && /^\d+$/.test(id))
  if (validos.length > 0) {
    const longitudes = new Set(validos.map((id) => id.length))
    if (longitudes.size === 1) {
      const len = validos[0].length
      if (len >= 3) return len
    }
    const conCeroInicial = validos.find((id) => id.length >= 3 && id.startsWith('0'))
    if (conCeroInicial) return conCeroInicial.length
  }

  if (Number.isFinite(totalJugadores) && totalJugadores >= 1000) return 4
  if (Number.isFinite(totalJugadores) && totalJugadores >= 100) return 3
  return 0
}

function formatearLabsPlayerId(tpId, padLen) {
  if (tpId === null || tpId === undefined || tpId === '') return null
  const raw = String(tpId).trim()
  if (!raw) return null
  if (padLen > 0 && /^\d+$/.test(raw) && raw.length < padLen) {
    return raw.padStart(padLen, '0')
  }
  return raw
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

    const tituloMatch =
      inner.match(/<div[^>]*class="[^"]*font-bold[^"]*"[^>]*>([\s\S]*?)<\/div>/i)
    const nombre = limpiarTexto(tituloMatch ? tituloMatch[1] : inner)
    if (!nombre) continue

    const logoMatch = inner.match(
      /<img[^>]*src="([^"]*\/web\/tournaments\/[^"]+)"[^>]*>/i
    )
    const logoUrl = logoMatch ? decodificarHtml(logoMatch[1]) : null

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

  let totalJugadores = null
  const totalMatch = sinScripts.match(/\b(\d{1,3}(?:,\d{3})+|\d{2,4})\s+players?\b/i)
  if (totalMatch) {
    const n = Number(totalMatch[1].replace(/,/g, ''))
    if (Number.isFinite(n) && n > 0) totalJugadores = n
  }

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
    return { totalJugadores, filasHtml: 0, maxPosHtml: 0, filas: [] }
  }

  const filas = []
  let filasHtml = 0
  let maxPosHtml = 0
  const trRegex = /<tr([^>]*)>([\s\S]*?)<\/tr>/gi
  let trMatch

  while ((trMatch = trRegex.exec(tbodyMatch[1])) !== null) {
    const trAttrs = trMatch[1] || ''
    const trInner = trMatch[2] || ''

    const tds = Array.from(
      trInner.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)
    ).map((x) => x[1])

    if (tds.length < 4) continue

    const posTexto = limpiarTexto(tds[0])
    const posNum = Number.parseInt(posTexto.replace(/[^\d]/g, ''), 10)
    if (!Number.isFinite(posNum) || posNum <= 0) continue

    const playerMatch = trInner.match(
      new RegExp(`<a[^>]*href="\\/${labsId}\\/player\\/(\\d+)"[^>]*>([\\s\\S]*?)<\\/a>`, 'i')
    )
    if (!playerMatch) continue

    filasHtml += 1
    if (posNum > maxPosHtml) maxPosHtml = posNum

    const labsPlayerId = playerMatch[1]
    const nombre = limpiarTexto(playerMatch[2])
    if (!nombre) continue

    const flagMatch = trInner.match(/\/flags\/([A-Z]{2})\.png/i)
    if (flagMatch && flagMatch[1].toUpperCase() !== 'ES') continue

    let puntos = null
    if (idxPoints >= 0 && tds[idxPoints]) {
      const pTxt = limpiarTexto(tds[idxPoints])
      if (/^\d+$/.test(pTxt)) puntos = Number(pTxt)
    }

    let record = null
    for (const td of tds) {
      const txt = limpiarTexto(td)
      const recMatch = txt.match(/(\d+)\s*-\s*(\d+)\s*-\s*(\d+)/)
      if (recMatch) {
        record = `${recMatch[1]}-${recMatch[2]}-${recMatch[3]}`
        break
      }
    }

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

  return { totalJugadores, filasHtml, maxPosHtml, filas }
}

function parsearStandingsCompleto(html, labsId) {
  const htmlData = parsearStandingsHtml(html, labsId)
  const jsonStandings = extraerStandingsDesdeScripts(html)

  if (jsonStandings.length === 0) {
    return {
      fuente: 'HTML tbody',
      totalJugadores: htmlData.totalJugadores,
      maxPosLeida: htmlData.maxPosHtml,
      filas: htmlData.filas,
    }
  }

  const mapaHtmlPorPos = new Map()
  const mapaHtmlPorNombre = new Map()
  const idsHtml = []

  for (const h of htmlData.filas) {
    if (h.labs_player_id) idsHtml.push(h.labs_player_id)
    mapaHtmlPorPos.set(h.posicion, h)
    mapaHtmlPorNombre.set(normalizarNombre(h.nombre), h)
  }

  const totalJugadores = jsonStandings.length || htmlData.totalJugadores
  const padLen = detectarPaddingPlayerId(idsHtml, totalJugadores)

  let maxPosLeida = 0
  const filasEs = []

  for (const item of jsonStandings) {
    const posNum = Number(item.placement)
    if (Number.isFinite(posNum) && posNum > maxPosLeida) {
      maxPosLeida = posNum
    }

    const pais = String(item.country || '').trim().toUpperCase()
    if (pais !== 'ES') continue

    const nombre = decodificarHtml(String(item.name || '')).trim()
    if (!nombre || !Number.isFinite(posNum) || posNum <= 0) continue

    const htmlMatch =
      mapaHtmlPorPos.get(posNum) || mapaHtmlPorNombre.get(normalizarNombre(nombre))

    const rawTpId = item.tp_id ?? item.player_id
    const labsPlayerId =
      htmlMatch?.labs_player_id || formatearLabsPlayerId(rawTpId, padLen)

    const puntos = Number.isFinite(Number(item.points))
      ? Number(item.points)
      : htmlMatch?.puntos ?? null

    const w = Number(item.wins)
    const l = Number(item.losses)
    const t = Number(item.ties)
    const record =
      Number.isFinite(w) && Number.isFinite(l) && Number.isFinite(t)
        ? `${w}-${l}-${t}`
        : htmlMatch?.record ?? null

    const dia2 = Boolean(Number(item.day2)) || Boolean(htmlMatch?.dia2)

    const mazoSlug =
      typeof item.deck_id === 'string' && item.deck_id.trim()
        ? item.deck_id.trim()
        : htmlMatch?.mazo_slug ?? null

    const mazo =
      typeof item.deck_name === 'string' && item.deck_name.trim()
        ? decodificarHtml(item.deck_name.trim())
        : htmlMatch?.mazo || formatearNombreMazo(mazoSlug)

    const mazoSprites =
      htmlMatch?.mazo_sprites && htmlMatch.mazo_sprites.length > 0
        ? htmlMatch.mazo_sprites
        : spritesDesdeIcons(item.icons)

    const tieneDecklist = Boolean(Number(item.decklist))
    const decklistUrl =
      htmlMatch?.decklist_url ||
      (tieneDecklist && labsPlayerId
        ? `${LABS_BASE_URL}/${labsId}/player/${labsPlayerId}/decklist`
        : null)

    filasEs.push({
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

  return {
    fuente: 'JSON embebido',
    totalJugadores,
    maxPosLeida,
    filas: filasEs,
  }
}

// --- EXTRACCIÓN SEMIAUTOMÁTICA DE BANNERS DE MAZO ---
function parsearDecklistHtml(html) {
  let pokemonList = []
  let iconsStr = ''
  let deckName = null

  const scriptRegex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi
  let sm

  while ((sm = scriptRegex.exec(html)) !== null) {
    const attrs = sm[1] || ''
    if (!/data-sveltekit-fetched/i.test(attrs)) continue

    try {
      const outer = JSON.parse(sm[2] || '{}')
      const inner = typeof outer.body === 'string' ? JSON.parse(outer.body) : outer.body
      const msg = inner?.message
      if (!msg || typeof msg !== 'object') continue

      if (/\/decklist\?/i.test(attrs) && Array.isArray(msg.pokemon)) {
        pokemonList = msg.pokemon
      } else if (/\/player\?/i.test(attrs)) {
        if (typeof msg.icons === 'string' && msg.icons.trim()) {
          iconsStr = msg.icons.trim()
        }
        if (typeof msg.deck_name === 'string' && msg.deck_name.trim()) {
          deckName = decodificarHtml(msg.deck_name.trim())
        }
      }
    } catch {
      // Ignorar bloques fetched no JSON
    }
  }

  // Mapa exacto SET|NUM -> URL de imagen verificada desde el HTML de la lista
  const mapaImagenes = new Map()
  const cardAnchorRegex =
    /<a\b[^>]*href="https?:\/\/limitlesstcg\.com\/cards\/([^"/?#]+)\/([^"/?#]+)"[^>]*>([\s\S]*?)<\/a>/gi
  let am

  while ((am = cardAnchorRegex.exec(html)) !== null) {
    const setCode = decodificarHtml(am[1]).trim().toUpperCase()
    const numRaw = decodificarHtml(am[2]).trim().toUpperCase()
    const imgMatch = am[3].match(/<img\b[^>]*src="([^"]+)"[^>]*>/i)
    if (!imgMatch) continue

    const imgUrl = decodificarHtml(imgMatch[1]).trim()
    if (!imgUrl.includes('/tpci/')) continue

    mapaImagenes.set(`${setCode}|${numRaw}`, imgUrl)
    const sinCeros = numRaw.replace(/^0+/, '')
    if (sinCeros) {
      mapaImagenes.set(`${setCode}|${sinCeros}`, imgUrl)
    }
  }

  return { pokemonList, iconsStr, deckName, mapaImagenes }
}

function resolverUrlCarta(set, number, mapaImagenes) {
  const s = String(set || '').trim().toUpperCase()
  const n = String(number || '').trim().toUpperCase()
  if (!s || !n) return null

  const directa =
    mapaImagenes.get(`${s}|${n}`) ||
    mapaImagenes.get(`${s}|${n.replace(/^0+/, '')}`)
  if (directa) return directa

  if (/^\d+$/.test(n)) {
    return `https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/${s}/${s}_${n.padStart(
      3,
      '0'
    )}_R_EN_XS.png`
  }

  return null
}

function agruparCartasPokemon(pokemonList, mapaImagenes) {
  const porNombre = new Map()

  for (const p of pokemonList) {
    const nombre = decodificarHtml(String(p?.name || '')).trim()
    const count = Number(p?.count || 0)
    const imgUrl = resolverUrlCarta(p?.set, p?.number, mapaImagenes)
    if (!nombre || !imgUrl) continue

    const clave = normalizarTokensCarta(nombre).tokens.join(' ') || nombre.toLowerCase()
    const prev = porNombre.get(clave)

    if (!prev) {
      const norm = normalizarTokensCarta(nombre)
      porNombre.set(clave, {
        nombre,
        totalCount: count,
        mejorPrintCount: count,
        imgUrl,
        tokens: norm.tokens,
        esEspecial: norm.esEspecial,
      })
    } else {
      prev.totalCount += count
      if (count > prev.mejorPrintCount) {
        prev.mejorPrintCount = count
        prev.imgUrl = imgUrl
      }
    }
  }

  return Array.from(porNombre.values())
}

function elegirCartaParaIcono(iconSlug, cartas, yaUsadas) {
  const iconTokens = normalizarTokensCarta(iconSlug.replace(/-/g, ' ')).tokens
  if (iconTokens.length === 0) return null
  const iconKey = iconTokens.join(' ')

  let mejor = null
  let mejorScore = -1

  for (const c of cartas) {
    if (yaUsadas.has(c.imgUrl)) continue

    const setC = new Set(c.tokens)
    const cardKey = c.tokens.join(' ')
    const comunes = iconTokens.filter((t) => setC.has(t)).length
    if (comunes === 0) continue

    const todosIconEnCarta = iconTokens.every((t) => setC.has(t))
    let score = 0

    if (cardKey === iconKey) {
      score = 120
    } else if (todosIconEnCarta) {
      score = 90
    } else {
      score = comunes * 30
    }

    score += c.esEspecial ? 5 : 0
    score += Math.min(c.totalCount, 4) * 3

    if (score > mejorScore) {
      mejorScore = score
      mejor = c
    }
  }

  return mejorScore >= 30 ? mejor : null
}

function seleccionarCartasProtagonistas(pokemonList, icons, mapaImagenes) {
  const cartas = agruparCartasPokemon(pokemonList, mapaImagenes)
  if (cartas.length === 0) {
    return { imagenUrl1: null, imagenUrl2: null, nombres: [] }
  }

  const elegidas = []
  const yaUsadas = new Set()

  if (icons.length > 0) {
    const limite = Math.min(icons.length, 2)
    for (const ic of icons.slice(0, limite)) {
      const encontrada = elegirCartaParaIcono(ic, cartas, yaUsadas)
      if (encontrada) {
        yaUsadas.add(encontrada.imgUrl)
        elegidas.push(encontrada)
      }
    }
  }

  // Respaldo solo si los iconos no dieron ninguna coincidencia
  if (elegidas.length === 0) {
    const ordenadas = [...cartas].sort((a, b) => {
      if (b.esEspecial !== a.esEspecial) return Number(b.esEspecial) - Number(a.esEspecial)
      if (b.totalCount !== a.totalCount) return b.totalCount - a.totalCount
      return a.nombre.localeCompare(b.nombre, 'en')
    })

    for (const c of ordenadas.slice(0, icons.length === 1 ? 1 : 2)) {
      if (!yaUsadas.has(c.imgUrl)) {
        yaUsadas.add(c.imgUrl)
        elegidas.push(c)
      }
    }
  }

  return {
    imagenUrl1: elegidas[0]?.imgUrl || null,
    imagenUrl2: elegidas[1]?.imgUrl || null,
    nombres: elegidas.map((c) => c.nombre),
  }
}

async function rellenarArtesMazos() {
  console.log('\n=== Comprobando banners de arquetipo (mazos_arte) ===')

  const [{ data: artesPrevios, error: errArtes }, { data: resultados, error: errRes }] =
    await Promise.all([
      supabase.from('mazos_arte').select('*'),
      supabase
        .from('resultados_regionales')
        .select('mazo_slug, mazo, mazo_sprites, decklist_url')
        .not('mazo_slug', 'is', null)
        .not('decklist_url', 'is', null),
    ])

  if (errArtes) {
    console.warn(
      `[Aviso] No se pudo leer mazos_arte (¿ejecutaste el SQL?): ${errArtes.message}`
    )
    return
  }
  if (errRes || !resultados) {
    console.warn(
      `[Aviso] No se pudo leer resultados_regionales para banners: ${errRes?.message}`
    )
    return
  }

  const mapaArtes = new Map()
  for (const a of artesPrevios || []) {
    mapaArtes.set(a.mazo_slug, a)
  }

  // Elegir una muestra representativa por cada mazo_slug que falte
  const pendientes = new Map()
  for (const r of resultados) {
    const slug = String(r.mazo_slug || '').trim()
    if (!slug || !r.decklist_url) continue

    const existente = mapaArtes.get(slug)
    if (existente && (!existente.auto_generado || existente.imagen_url_1)) {
      continue
    }

    if (!pendientes.has(slug)) {
      pendientes.set(slug, {
        mazo_slug: slug,
        nombre: r.mazo || formatearNombreMazo(slug) || slug,
        mazo_sprites: Array.isArray(r.mazo_sprites) ? r.mazo_sprites : [],
        decklist_url: r.decklist_url,
      })
    }
  }

  if (pendientes.size === 0) {
    console.log('Todos los arquetipos con decklist ya tienen banner guardado en caché.')
    return
  }

  console.log(`Arquetipos nuevos por procesar: ${pendientes.size}`)

  let guardados = 0
  for (const item of pendientes.values()) {
    try {
      console.log(`  -> Extrayendo banner de "${item.nombre}" (${item.mazo_slug})...`)
      const html = await fetchHtml(item.decklist_url)
      const { pokemonList, iconsStr, deckName, mapaImagenes } = parsearDecklistHtml(html)

      const iconosDesdePlayer = iconsStr
        ? iconsStr.split(/\s+/).filter(Boolean).map((x) => x.toLowerCase())
        : []
      const iconosSprites = extraerSlugsIconos(item.mazo_sprites)
      const icons = iconosDesdePlayer.length > 0 ? iconosDesdePlayer : iconosSprites

      const { imagenUrl1, imagenUrl2, nombres } = seleccionarCartasProtagonistas(
        pokemonList,
        icons,
        mapaImagenes
      )

      if (!imagenUrl1) {
        console.warn(`     [Aviso] No se encontraron cartas Pokémon en ${item.decklist_url}`)
      } else {
        const { error: errUp } = await supabase.from('mazos_arte').upsert(
          {
            mazo_slug: item.mazo_slug,
            nombre: deckName || item.nombre,
            imagen_url_1: imagenUrl1,
            imagen_url_2: imagenUrl2,
            pos_1: '50% 28%',
            pos_2: '50% 28%',
            auto_generado: true,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'mazo_slug' }
        )

        if (errUp) throw new Error(errUp.message)
        guardados += 1
        console.log(`     ✓ Banner guardado: ${nombres.join(' + ')}`)
      }
    } catch (err) {
      console.warn(`     [Aviso] Falló decklist de ${item.mazo_slug}: ${err.message}`)
    }

    await esperar(1500)
  }

  console.log(`Banners nuevos guardados en mazos_arte: ${guardados}/${pendientes.size}`)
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

  const indiceJugadores = new Map()
  for (const j of jugadoresLocales) {
    for (const c of obtenerCandidatosJugador(j)) {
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
  let alertaCorte512 = false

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
      const { fuente, totalJugadores, maxPosLeida, filas } =
        parsearStandingsCompleto(standingsHtml, torneo.labs_id)

      if (maxPosLeida > 0 && maxPosLeida <= 512 && (!totalJugadores || totalJugadores > 512)) {
        alertaCorte512 = true
      }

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
      const filasNoCruzadas = []
      const jugadoresCruzadosIds = new Set()

      for (const f of filas) {
        const clave = normalizarNombre(f.nombre)
        const jugador = indiceJugadores.get(clave)
        if (!jugador) {
          filasNoCruzadas.push(f)
          continue
        }
        if (jugadoresCruzadosIds.has(jugador.id)) continue
        jugadoresCruzadosIds.add(jugador.id)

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
        `  -> Fuente: ${fuente} | Total en torneo: ${
          totalJugadores ?? '?'
        } | Posición máx.: #${maxPosLeida} | ES en Labs: ${
          filas.length
        } | Coincidencias Murcia: ${resultadosMurcia.length}`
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

      const jugadoresNoCruzados = jugadoresLocales.filter(
        (j) => !jugadoresCruzadosIds.has(j.id)
      )
      const sugerencias = buscarPosiblesCoincidencias(
        filasNoCruzadas,
        jugadoresNoCruzados
      )
      if (sugerencias.length > 0) {
        console.log('  [Posibles coincidencias sin cruzar - revisar para nombre_labs]:')
        for (const s of sugerencias) {
          console.log(`     ? ${s.jugador} -> ${s.encontradas.join(' | ')}`)
        }
      }
    } catch (err) {
      console.warn(
        `  [Aviso] Falló #${torneo.labs_id} ${torneo.nombre}: ${err.message}`
      )
    }

    await esperar(1500)
  }

  if (alertaCorte512) {
    console.warn('\n[ATENCIÓN] Algún torneo devolvió posición máxima <= 512.')
  }

  console.log(
    `\nTorneos procesados. Escaneados: ${escaneados} | Saltados: ${saltados} | Resultados guardados: ${totalCoincidencias}`
  )

  await rellenarArtesMazos()
  console.log('\nSincronización finalizada.')
}

sincronizarRegionales().catch((err) => {
  console.error('Error crítico en sync-regionales:', err.message)
  process.exit(1)
})
