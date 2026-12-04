export interface Jugador {
  id: string
  player_id: string
  nombre: string
  municipio: string | null
  equipo: string | null
  cp_oficiales: number
  puntos_regionales: number
  temporada: string
  ultimo_cambio_cp: number
  created_at: string
}

export interface EventoCalendario {
  id: string
  pokemon_event_id?: string | null
  titulo: string
  tipo: string
  fecha: string
  hora: string | null
  tienda: string
  municipio: string
  formato: string
  precio: string | null
  enlace_inscripcion: string | null
  notas: string | null
  created_at: string
}

export interface Torneo {
  id: string
  tom_id: string | null
  nombre: string
  tipo: string
  fecha: string
  tienda: string
  municipio: string
  total_jugadores: number
  rondas: number
  created_at: string
}

export interface ResultadoTorneo {
  id: string
  torneo_id: string
  jugador_id: string
  posicion: number
  division: string
  victorias: number
  derrotas: number
  empates: number
  puntos_match: number
  arquetipo_mazo: string | null
  cp_ganados: number
  created_at: string
}