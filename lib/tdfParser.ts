export interface JugadorTDF {
    player_id: string
    nombre: string
    posicion: number
    division: string
    victorias: number
    derrotas: number
    empates: number
  }
  
  export interface TorneoTDF {
    tom_id: string
    nombre: string
    fecha: string
    ciudad: string
    rondas: number
    jugadores: JugadorTDF[]
  }
  
  export function parsearArchivoTDF(xmlTexto: string): TorneoTDF {
    const parser = new DOMParser()
    const doc = parser.parseFromString(xmlTexto, 'text/xml')
  
    const errorNodo = doc.querySelector('parsererror')
    if (errorNodo) {
      throw new Error('El archivo seleccionado no tiene un formato XML/TDF válido.')
    }
  
    const nombre = doc.querySelector('data > name')?.textContent?.trim() || 'Torneo TOM'
    const tom_id = doc.querySelector('data > id')?.textContent?.trim() || `tom-${Date.now()}`
    const ciudad = doc.querySelector('data > city')?.textContent?.trim() || 'Región de Murcia'
    const fechaRaw = doc.querySelector('data > startdate')?.textContent?.trim() || ''
  
    // Convertir fecha MM/DD/YYYY de TOM a YYYY-MM-DD
    let fecha = new Date().toISOString().split('T')[0]
    if (fechaRaw.includes('/')) {
      const [mes, dia, anio] = fechaRaw.split('/')
      if (anio && mes && dia) {
        fecha = `${anio.padStart(4, '20')}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`
      }
    }
  
    // 1. Extraer jugadores y sus Player IDs oficiales
    const mapaJugadores: Record<string, JugadorTDF> = {}
    doc.querySelectorAll('players > player').forEach((el) => {
      const userid = el.getAttribute('userid')?.trim()
      if (!userid) return
      const first = el.querySelector('firstname')?.textContent?.trim() || ''
      const last = el.querySelector('lastname')?.textContent?.trim() || ''
      mapaJugadores[userid] = {
        player_id: userid,
        nombre: `${first} ${last}`.trim() || `Jugador ${userid}`,
        posicion: 999,
        division: 'Master',
        victorias: 0,
        derrotas: 0,
        empates: 0,
      }
    })
  
    // 2. Extraer clasificaciones finales por categoría
    const nombresDivision: Record<string, string> = {
      '0': 'Junior',
      '1': 'Senior',
      '2': 'Master',
    }
  
    doc.querySelectorAll('standings > pod').forEach((pod) => {
      const cat = pod.getAttribute('category') || '2'
      const division = nombresDivision[cat] || 'Master'
      pod.querySelectorAll('player').forEach((pl) => {
        const id = pl.getAttribute('id')?.trim()
        const place = parseInt(pl.getAttribute('place') || '999', 10)
        if (id && mapaJugadores[id]) {
          mapaJugadores[id].posicion = place
          mapaJugadores[id].division = division
        }
      })
    })
  
    // 3. Contar victorias, derrotas y empates de las rondas
    let maxRonda = 0
    doc.querySelectorAll('rounds > round').forEach((round) => {
      const num = parseInt(round.getAttribute('number') || '0', 10)
      if (num > maxRonda) maxRonda = num
  
      round.querySelectorAll('matches > match').forEach((match) => {
        const outcome = match.getAttribute('outcome')
        const p1 = match.querySelector('player1')?.getAttribute('userid')?.trim()
        const p2 = match.querySelector('player2')?.getAttribute('userid')?.trim()
        const byePlayer = match.querySelector('player')?.getAttribute('userid')?.trim()
  
        if (outcome === '5' && byePlayer && mapaJugadores[byePlayer]) {
          mapaJugadores[byePlayer].victorias += 1
          return
        }
        if (!p1 || !p2) return
  
        if (outcome === '1') {
          if (mapaJugadores[p1]) mapaJugadores[p1].victorias += 1
          if (mapaJugadores[p2]) mapaJugadores[p2].derrotas += 1
        } else if (outcome === '2') {
          if (mapaJugadores[p2]) mapaJugadores[p2].victorias += 1
          if (mapaJugadores[p1]) mapaJugadores[p1].derrotas += 1
        } else if (outcome === '3') {
          if (mapaJugadores[p1]) mapaJugadores[p1].empates += 1
          if (mapaJugadores[p2]) mapaJugadores[p2].empates += 1
        }
      })
    })
  
    const jugadores = Object.values(mapaJugadores).sort((a, b) => a.posicion - b.posicion)
  
    return {
      tom_id,
      nombre,
      fecha,
      ciudad,
      rondas: maxRonda,
      jugadores,
    }
  }