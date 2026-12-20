export interface Equipo {
  id: string
  nombre: string
  escudo_url: string | null
  created_at: string
}

export interface Jugador {
  id: string
  player_id: string
  nombre: string
  nombre_pokemon?: string | null
  nombre_labs?: string | null
  municipio: string | null
  equipo: string | null
  division?: string | null
  cp_oficiales: number
  puntos_regionales: number
  rank_es?: number | null
  temporada: string
  ultimo_cambio_cp: number
  created_at: string
}

export interface HistorialCP {
  id: string
  jugador_id: string
  temporada: string
  fecha: string
  cp: number
  pp: number
  rank_es: number | null
  created_at: string
}

export interface Regional {
  id: string
  labs_id: string
  nombre: string
  tipo: string
  pais: string | null
  fecha: string
  fecha_fin: string | null
  temporada: string
  logo_url: string | null
  total_jugadores: number | null
  sincronizado_en: string | null
  created_at: string
}

export interface ResultadoRegional {
  id: string
  regional_id: string
  jugador_id: string
  labs_player_id: string | null
  posicion: number
  puntos: number | null
  record: string | null
  dia2: boolean
  mazo: string | null
  mazo_slug: string | null
  mazo_sprites: string[]
  decklist_url: string | null
  created_at: string
}

export interface MazoArte {
  mazo_slug: string
  nombre: string
  imagen_url_1: string | null
  imagen_url_2: string | null
  pos_1: string
  pos_2: string
  auto_generado: boolean
  updated_at: string
}

export interface SolicitudRanking {
  id: string
  created_at: string
  nombre_web: string
  nombre_pokemon: string
  equipo: string | null
  telefono: string
  estado: 'pendiente' | 'aprobado' | 'rechazado'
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
  direccion?: string | null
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
