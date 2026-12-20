'use client'

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { parsearArchivoTDF, type TorneoTDF } from '@/lib/tdfParser'
import ImportarEventosJson from '@/components/ImportarEventosJson'
import type {
  Equipo,
  HistorialCP,
  Jugador,
  EventoCalendario,
  SolicitudRanking,
} from '@/types/database'
import {
  ShieldCheck,
  Shield,
  LogOut,
  Users,
  Calendar,
  FileUp,
  UserPlus,
  Trash2,
  Pencil,
  CheckCircle2,
  AlertCircle,
  Search,
  RefreshCw,
  Inbox,
  Check,
  X,
  Phone,
  Upload,
  Image as ImageIcon,
  Plus,
  UserMinus,
  History,
} from 'lucide-react'

interface EdicionSolicitud {
  nombre_web: string
  nombre_pokemon: string
  equipo: string
  municipio: string
  player_id: string
}

const MAX_ESCUDO_BYTES = 2 * 1024 * 1024 // 2 MB
const TIPOS_EVENTO_BASE = ['Copa de Liga', 'Desafío de Liga', 'Liga', 'Prelanzamiento']
const TEMPORADAS_HISTORIAL = ['26/27', '25/26', '24/25', '23/24']

const ATAJOS_MES_2627 = [
  { label: 'Sep 26', fecha: '2026-09-30', temporada: '26/27' },
  { label: 'Oct 26', fecha: '2026-10-31', temporada: '26/27' },
  { label: 'Nov 26', fecha: '2026-11-30', temporada: '26/27' },
  { label: 'Dic 26', fecha: '2026-12-31', temporada: '26/27' },
]

function esArchivoPngValido(file: File): string | null {
  const esPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png')
  if (!esPng) return 'El escudo debe ser una imagen PNG (.png).'
  if (file.size > MAX_ESCUDO_BYTES) {
    return 'El PNG supera los 2 MB. Recomiendo 512×512 px con fondo transparente.'
  }
  return null
}

function extraerPathEscudo(url: string | null): string | null {
  if (!url) return null
  const marcador = '/storage/v1/object/public/escudos/'
  const idx = url.indexOf(marcador)
  if (idx === -1) return null
  const sinQuery = url.slice(idx + marcador.length).split('?')[0]
  return decodeURIComponent(sinQuery) || null
}

export default function AdminPanel() {
  const supabase = useMemo(() => createClient(), [])

  // Estado de sesión
  const [cargandoSesion, setCargandoSesion] = useState(true)
  const [usuarioEmail, setUsuarioEmail] = useState<string | null>(null)
  const [emailInput, setEmailInput] = useState('')
  const [passwordInput, setPasswordInput] = useState('')
  const [errorLogin, setErrorLogin] = useState<string | null>(null)
  const [enviandoLogin, setEnviandoLogin] = useState(false)

  // Pestaña activa y avisos
  const [tab, setTab] = useState<'solicitudes' | 'jugadores' | 'equipos' | 'calendario'>(
    'solicitudes'
  )
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(
    null
  )

  // Datos cargados
  const [solicitudes, setSolicitudes] = useState<SolicitudRanking[]>([])
  const [edicionesSol, setEdicionesSol] = useState<Record<string, EdicionSolicitud>>({})
  const [procesandoSolId, setProcesandoSolId] = useState<string | null>(null)
  const [jugadores, setJugadores] = useState<Jugador[]>([])
  const [equipos, setEquipos] = useState<Equipo[]>([])
  const [eventos, setEventos] = useState<EventoCalendario[]>([])
  const [filtroJugador, setFiltroJugador] = useState('')

  // Formulario Jugador
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [playerId, setPlayerId] = useState('')
  const [nombreJugador, setNombreJugador] = useState('')
  const [nombrePokemonJugador, setNombrePokemonJugador] = useState('')
  const [municipioJugador, setMunicipioJugador] = useState('Cartagena')
  const [equipoJugador, setEquipoJugador] = useState('')
  const [temporadaJugador, setTemporadaJugador] = useState('26/27')

  // Importador TDF
  const [tdfPreview, setTdfPreview] = useState<TorneoTDF | null>(null)
  const [tdfTienda, setTdfTienda] = useState('')
  const [tdfMunicipio, setTdfMunicipio] = useState('Cartagena')
  const [tdfTipo, setTdfTipo] = useState('Copa de Liga')
  const [importandoTdf, setImportandoTdf] = useState(false)

  // Histórico mensual manual (historial_cp)
  const [histJugadorId, setHistJugadorId] = useState('')
  const [histFilas, setHistFilas] = useState<HistorialCP[]>([])
  const [cargandoHist, setCargandoHist] = useState(false)
  const [histTemporada, setHistTemporada] = useState('26/27')
  const [histFecha, setHistFecha] = useState('2026-11-30')
  const [histCp, setHistCp] = useState('')
  const [histPp, setHistPp] = useState('0')
  const [histRankEs, setHistRankEs] = useState('')
  const [guardandoHist, setGuardandoHist] = useState(false)

  // Gestión de Equipos y Escudos
  const [nuevoEquipoNombre, setNuevoEquipoNombre] = useState('')
  const [nuevoEquipoArchivo, setNuevoEquipoArchivo] = useState<File | null>(null)
  const [nuevoEquipoPreview, setNuevoEquipoPreview] = useState<string | null>(null)
  const [creandoEquipo, setCreandoEquipo] = useState(false)
  const [equipoSeleccionadoId, setEquipoSeleccionadoId] = useState<string | null>(null)
  const [nombreEditEquipo, setNombreEditEquipo] = useState('')
  const [subiendoEscudo, setSubiendoEscudo] = useState(false)
  const [filtroAgregarJugador, setFiltroAgregarJugador] = useState('')
  const [actualizandoMiembroId, setActualizandoMiembroId] = useState<string | null>(null)

  // Formulario Evento Calendario (Crear / Editar)
  const [editandoEventoId, setEditandoEventoId] = useState<string | null>(null)
  const [evTitulo, setEvTitulo] = useState('')
  const [evTipo, setEvTipo] = useState('Copa de Liga')
  const [evFecha, setEvFecha] = useState('')
  const [evHora, setEvHora] = useState('10:30')
  const [evTienda, setEvTienda] = useState('')
  const [evMunicipio, setEvMunicipio] = useState('Cartagena')
  const [evFormato, setEvFormato] = useState('Estándar')
  const [evPrecio, setEvPrecio] = useState('')
  const [evEnlace, setEvEnlace] = useState('')
  const [evNotas, setEvNotas] = useState('')

  useEffect(() => {
    comprobarSesion()
  }, [])

  // Limpiar URL temporal de vista previa al cambiar/desmontar
  useEffect(() => {
    return () => {
      if (nuevoEquipoPreview) URL.revokeObjectURL(nuevoEquipoPreview)
    }
  }, [nuevoEquipoPreview])

  // Sincronizar campo de renombrar al cambiar de equipo seleccionado
  useEffect(() => {
    const activo = equipos.find((eq) => eq.id === equipoSeleccionadoId)
    setNombreEditEquipo(activo ? activo.nombre : '')
  }, [equipoSeleccionadoId, equipos])

  // Cargar histórico manual al seleccionar un jugador
  useEffect(() => {
    if (!usuarioEmail || !histJugadorId) {
      setHistFilas([])
      return
    }
    let cancelado = false
    async function cargar() {
      setCargandoHist(true)
      const { data, error } = await supabase
        .from('historial_cp')
        .select('*')
        .eq('jugador_id', histJugadorId)
        .order('fecha', { ascending: false })

      if (!cancelado) {
        if (error) {
          setMensaje({ tipo: 'error', texto: `Error leyendo historial_cp: ${error.message}` })
        } else if (data) {
          setHistFilas(data as HistorialCP[])
        }
        setCargandoHist(false)
      }
    }
    cargar()
    return () => {
      cancelado = true
    }
  }, [histJugadorId, usuarioEmail, supabase])

  async function comprobarSesion() {
    const { data } = await supabase.auth.getUser()
    if (data.user) {
      setUsuarioEmail(data.user.email || 'Administrador')
      await cargarDatos()
    }
    setCargandoSesion(false)
  }

  async function cargarDatos() {
    const [
      { data: sols },
      { data: jugs },
      { data: evs },
      { data: eqs, error: errEqs },
    ] = await Promise.all([
      supabase
        .from('solicitudes_ranking')
        .select('*')
        .eq('estado', 'pendiente')
        .order('created_at', { ascending: true }),
      supabase.from('jugadores').select('*').order('cp_oficiales', { ascending: false }),
      supabase.from('eventos_calendario').select('*').order('fecha', { ascending: false }),
      supabase.from('equipos').select('*').order('nombre', { ascending: true }),
    ])

    if (sols) {
      const listaSols = sols as SolicitudRanking[]
      setSolicitudes(listaSols)
      setEdicionesSol((prev) => {
        const next: Record<string, EdicionSolicitud> = { ...prev }
        for (const s of listaSols) {
          if (!next[s.id]) {
            next[s.id] = {
              nombre_web: s.nombre_web,
              nombre_pokemon: s.nombre_pokemon,
              equipo: s.equipo || '',
              municipio: 'Región de Murcia',
              player_id: '',
            }
          }
        }
        return next
      })
    }

    if (jugs) setJugadores(jugs as Jugador[])
    if (evs) setEventos(evs as EventoCalendario[])

    if (errEqs) {
      setMensaje({
        tipo: 'error',
        texto: `Error cargando la tabla equipos (verifica que ejecutaste el SQL del Paso 1): ${errEqs.message}`,
      })
    } else if (eqs) {
      const listaEqs = eqs as Equipo[]
      setEquipos(listaEqs)
      setEquipoSeleccionadoId((prev) => {
        if (prev && listaEqs.some((e) => e.id === prev)) return prev
        return listaEqs.length > 0 ? listaEqs[0].id : null
      })
    }
  }

  async function recargarHistorialJugador(jugadorId: string) {
    const { data, error } = await supabase
      .from('historial_cp')
      .select('*')
      .eq('jugador_id', jugadorId)
      .order('fecha', { ascending: false })

    if (!error && data) {
      setHistFilas(data as HistorialCP[])
    }
  }

  function nombreCanonicoEquipo(nombreEquipo: string | null): string | null {
    const limpio = (nombreEquipo || '').trim()
    if (!limpio) return null
    const encontrado = equipos.find(
      (eq) => eq.nombre.trim().toLowerCase() === limpio.toLowerCase()
    )
    return encontrado ? encontrado.nombre : limpio
  }

  async function asegurarEquipoExiste(nombreEquipo: string | null) {
    const limpio = (nombreEquipo || '').trim()
    if (!limpio) return
    const yaExiste = equipos.some(
      (eq) => eq.nombre.trim().toLowerCase() === limpio.toLowerCase()
    )
    if (yaExiste) return

    const { error } = await supabase.from('equipos').insert({ nombre: limpio })
    if (error && error.code !== '23505') {
      throw new Error(`No se pudo crear el equipo "${limpio}": ${error.message}`)
    }
  }

  async function subirArchivoEscudo(equipoId: string, file: File): Promise<string> {
    const filePath = `${equipoId}-${Date.now()}.png`
    const { error: errUp } = await supabase.storage
      .from('escudos')
      .upload(filePath, file, {
        contentType: 'image/png',
        upsert: true,
      })

    if (errUp) throw new Error(`Error subiendo escudo PNG: ${errUp.message}`)

    const { data } = supabase.storage.from('escudos').getPublicUrl(filePath)
    return data.publicUrl
  }

  async function iniciarSesion(e: React.FormEvent) {
    e.preventDefault()
    setErrorLogin(null)
    setEnviandoLogin(true)

    const { data, error } = await supabase.auth.signInWithPassword({
      email: emailInput.trim(),
      password: passwordInput,
    })

    if (error) {
      setErrorLogin('Credenciales incorrectas. Revisa tu correo y contraseña.')
    } else if (data.user) {
      setUsuarioEmail(data.user.email || 'Administrador')
      await cargarDatos()
    }
    setEnviandoLogin(false)
  }

  async function cerrarSesion() {
    await supabase.auth.signOut()
    setUsuarioEmail(null)
  }

  // --- SOLICITUDES ---
  function actualizarEdicionSol(id: string, campo: keyof EdicionSolicitud, valor: string) {
    setEdicionesSol((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [campo]: valor,
      },
    }))
  }

  async function aprobarSolicitud(sol: SolicitudRanking) {
    const datos = edicionesSol[sol.id] || {
      nombre_web: sol.nombre_web,
      nombre_pokemon: sol.nombre_pokemon,
      equipo: sol.equipo || '',
      municipio: 'Región de Murcia',
      player_id: '',
    }

    if (!datos.nombre_web.trim() || !datos.nombre_pokemon.trim()) {
      setMensaje({
        tipo: 'error',
        texto: 'El nombre en la web y el nombre oficial de Pokémon son obligatorios.',
      })
      return
    }

    setProcesandoSolId(sol.id)
    setMensaje(null)

    try {
      const equipoFinal = nombreCanonicoEquipo(datos.equipo)
      await asegurarEquipoExiste(equipoFinal)

      const { data: existente } = await supabase
        .from('jugadores')
        .select('id')
        .ilike('nombre_pokemon', datos.nombre_pokemon.trim())
        .maybeSingle()

      if (existente) {
        const { error: errUpd } = await supabase
          .from('jugadores')
          .update({
            nombre: datos.nombre_web.trim(),
            nombre_pokemon: datos.nombre_pokemon.trim(),
            equipo: equipoFinal,
            municipio: datos.municipio.trim() || null,
            division: 'Masters',
          })
          .eq('id', existente.id)

        if (errUpd) throw new Error(errUpd.message)
      } else {
        const pidFinal =
          datos.player_id.trim() || `SOL-${sol.id.slice(0, 8).toUpperCase()}`

        const { error: errIns } = await supabase.from('jugadores').insert({
          player_id: pidFinal,
          nombre: datos.nombre_web.trim(),
          nombre_pokemon: datos.nombre_pokemon.trim(),
          equipo: equipoFinal,
          municipio: datos.municipio.trim() || null,
          temporada: '26/27',
          division: 'Masters',
        })

        if (errIns) throw new Error(errIns.message)
      }

      const { error: errSol } = await supabase
        .from('solicitudes_ranking')
        .update({ estado: 'aprobado' })
        .eq('id', sol.id)

      if (errSol) throw new Error(errSol.message)

      setMensaje({
        tipo: 'ok',
        texto: `Solicitud aprobada: ${datos.nombre_web} añadido al ranking (vinculado a "${datos.nombre_pokemon}").`,
      })
      await cargarDatos()
    } catch (err) {
      setMensaje({
        tipo: 'error',
        texto: err instanceof Error ? err.message : 'Error al aprobar la solicitud.',
      })
    } finally {
      setProcesandoSolId(null)
    }
  }

  async function rechazarSolicitud(sol: SolicitudRanking) {
    if (!confirm(`¿Rechazar la solicitud de ${sol.nombre_web}?`)) return
    setProcesandoSolId(sol.id)
    setMensaje(null)

    const { error } = await supabase
      .from('solicitudes_ranking')
      .update({ estado: 'rechazado' })
      .eq('id', sol.id)

    if (error) {
      setMensaje({ tipo: 'error', texto: error.message })
    } else {
      setMensaje({ tipo: 'ok', texto: `Solicitud de ${sol.nombre_web} rechazada.` })
      await cargarDatos()
    }
    setProcesandoSolId(null)
  }

  // --- JUGADORES ---
  function limpiarFormJugador() {
    setEditandoId(null)
    setPlayerId('')
    setNombreJugador('')
    setNombrePokemonJugador('')
    setMunicipioJugador('Cartagena')
    setEquipoJugador('')
    setTemporadaJugador('26/27')
  }

  function cargarJugadorEnForm(j: Jugador) {
    setEditandoId(j.id)
    setPlayerId(j.player_id)
    setNombreJugador(j.nombre)
    setNombrePokemonJugador(j.nombre_pokemon || j.nombre)
    setMunicipioJugador(j.municipio || '')
    setEquipoJugador(j.equipo || '')
    setTemporadaJugador(j.temporada || '26/27')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function guardarJugador(e: React.FormEvent) {
    e.preventDefault()
    setMensaje(null)

    try {
      const pidFinal = playerId.trim() || `MAN-${Date.now().toString().slice(-6)}`
      const equipoFinal = nombreCanonicoEquipo(equipoJugador)
      await asegurarEquipoExiste(equipoFinal)

      const payload = {
        player_id: pidFinal,
        nombre: nombreJugador.trim(),
        nombre_pokemon: nombrePokemonJugador.trim() || nombreJugador.trim(),
        municipio: municipioJugador.trim() || null,
        equipo: equipoFinal,
        temporada: temporadaJugador,
        division: 'Masters',
      }

      if (editandoId) {
        const { error } = await supabase
          .from('jugadores')
          .update(payload)
          .eq('id', editandoId)
        if (error) throw new Error(`Error al actualizar: ${error.message}`)
        setMensaje({ tipo: 'ok', texto: `Ficha de ${payload.nombre} actualizada.` })
      } else {
        const { error } = await supabase.from('jugadores').insert(payload)
        if (error) throw new Error(`Error al crear jugador: ${error.message}`)
        setMensaje({
          tipo: 'ok',
          texto: `Jugador ${payload.nombre} añadido. Sus CP se cargarán en la próxima sincronización.`,
        })
      }

      limpiarFormJugador()
      await cargarDatos()
    } catch (err) {
      setMensaje({
        tipo: 'error',
        texto: err instanceof Error ? err.message : 'Error al guardar jugador.',
      })
    }
  }

  async function eliminarJugador(id: string, nombre: string) {
    if (!confirm(`¿Eliminar a ${nombre} del ranking?`)) return
    const { error } = await supabase.from('jugadores').delete().eq('id', id)
    if (!error) {
      if (histJugadorId === id) setHistJugadorId('')
      setMensaje({ tipo: 'ok', texto: `Jugador ${nombre} eliminado.` })
      await cargarDatos()
    } else {
      setMensaje({ tipo: 'error', texto: `Error al eliminar: ${error.message}` })
    }
  }

  // --- HISTÓRICO MANUAL ---
  async function guardarHistorialManual(e: React.FormEvent) {
    e.preventDefault()
    if (!histJugadorId) {
      setMensaje({ tipo: 'error', texto: 'Selecciona primero un jugador.' })
      return
    }
    if (!histFecha) {
      setMensaje({ tipo: 'error', texto: 'Indica una fecha válida.' })
      return
    }

    const cpNum = Number(histCp)
    const ppNum = histPp.trim() === '' ? 0 : Number(histPp)
    const rankNum = histRankEs.trim() === '' ? null : Number(histRankEs)

    if (!Number.isFinite(cpNum) || cpNum < 0) {
      setMensaje({ tipo: 'error', texto: 'Los CP deben ser un número válido (0 o más).' })
      return
    }
    if (!Number.isFinite(ppNum) || ppNum < 0) {
      setMensaje({ tipo: 'error', texto: 'Los PP deben ser un número válido (0 o más).' })
      return
    }
    if (rankNum !== null && (!Number.isFinite(rankNum) || rankNum <= 0)) {
      setMensaje({
        tipo: 'error',
        texto: 'El puesto nacional ES debe ser un número positivo o dejarse vacío.',
      })
      return
    }

    setGuardandoHist(true)
    setMensaje(null)

    const { error } = await supabase.from('historial_cp').upsert(
      {
        jugador_id: histJugadorId,
        temporada: histTemporada,
        fecha: histFecha,
        cp: Math.round(cpNum),
        pp: Math.round(ppNum),
        rank_es: rankNum !== null ? Math.round(rankNum) : null,
      },
      { onConflict: 'jugador_id,temporada,fecha' }
    )

    if (error) {
      setMensaje({ tipo: 'error', texto: `Error guardando histórico: ${error.message}` })
    } else {
      setMensaje({
        tipo: 'ok',
        texto: `Registro guardado (${histTemporada} • ${histFecha}: ${Math.round(cpNum)} CP).`,
      })
      await recargarHistorialJugador(histJugadorId)
    }

    setGuardandoHist(false)
  }

  function cargarHistorialEnForm(h: HistorialCP) {
    setHistTemporada(h.temporada)
    setHistFecha(h.fecha)
    setHistCp(String(h.cp))
    setHistPp(String(h.pp))
    setHistRankEs(h.rank_es ? String(h.rank_es) : '')
  }

  async function eliminarHistorial(h: HistorialCP) {
    if (!confirm(`¿Eliminar el registro del ${h.fecha} (${h.cp} CP)?`)) return
    setMensaje(null)

    const { error } = await supabase.from('historial_cp').delete().eq('id', h.id)
    if (error) {
      setMensaje({ tipo: 'error', texto: `Error al eliminar registro: ${error.message}` })
    } else {
      setMensaje({ tipo: 'ok', texto: `Registro del ${h.fecha} eliminado.` })
      await recargarHistorialJugador(histJugadorId)
    }
  }

  // --- IMPORTADOR TDF ---
  async function manejarSeleccionTDF(e: React.ChangeEvent<HTMLInputElement>) {
    setMensaje(null)
    const archivo = e.target.files?.[0]
    if (!archivo) return

    try {
      const texto = await archivo.text()
      const parsed = parsearArchivoTDF(texto)
      setTdfPreview(parsed)
      setTdfMunicipio(parsed.ciudad || 'Cartagena')
    } catch (err) {
      setTdfPreview(null)
      setMensaje({
        tipo: 'error',
        texto: err instanceof Error ? err.message : 'No se pudo leer el archivo .tdf',
      })
    }
  }

  async function confirmarImportacionTDF() {
    if (!tdfPreview) return
    setImportandoTdf(true)
    setMensaje(null)

    try {
      const idsArchivo = tdfPreview.jugadores.map((j) => j.player_id)
      const { data: existentes } = await supabase
        .from('jugadores')
        .select('id, player_id')
        .in('player_id', idsArchivo)

      const mapaExistentes = new Map<string, string>()
      existentes?.forEach((row) => mapaExistentes.set(row.player_id, row.id))

      const nuevos = tdfPreview.jugadores
        .filter((j) => !mapaExistentes.has(j.player_id))
        .map((j) => ({
          player_id: j.player_id,
          nombre: j.nombre,
          nombre_pokemon: j.nombre,
          municipio: tdfMunicipio.trim() || null,
          temporada: '26/27',
          division: 'Masters',
        }))

      if (nuevos.length > 0) {
        const { error: errInsert } = await supabase.from('jugadores').insert(nuevos)
        if (errInsert) throw new Error(errInsert.message)
      }

      const { data: torneoCreado, error: errTorneo } = await supabase
        .from('torneos')
        .upsert(
          {
            tom_id: tdfPreview.tom_id,
            nombre: tdfPreview.nombre,
            tipo: tdfTipo,
            fecha: tdfPreview.fecha,
            tienda: tdfTienda.trim() || 'Tienda Regional',
            municipio: tdfMunicipio.trim() || 'Región de Murcia',
            total_jugadores: tdfPreview.jugadores.length,
            rondas: tdfPreview.rondas,
          },
          { onConflict: 'tom_id' }
        )
        .select('id')
        .single()

      if (errTorneo) throw new Error(errTorneo.message)

      if (torneoCreado) {
        const { data: todosJugadores } = await supabase
          .from('jugadores')
          .select('id, player_id')
          .in('player_id', idsArchivo)

        const idPorPlayerId = new Map<string, string>()
        todosJugadores?.forEach((j) => idPorPlayerId.set(j.player_id, j.id))

        const filasResultados = tdfPreview.jugadores
          .map((j) => {
            const uuid = idPorPlayerId.get(j.player_id)
            if (!uuid) return null
            return {
              torneo_id: torneoCreado.id,
              jugador_id: uuid,
              posicion: j.posicion,
              division: j.division,
              victorias: j.victorias,
              derrotas: j.derrotas,
              empates: j.empates,
              puntos_match: j.victorias * 3 + j.empates,
            }
          })
          .filter((fila): fila is NonNullable<typeof fila> => fila !== null)

        if (filasResultados.length > 0) {
          await supabase
            .from('resultados_torneo')
            .upsert(filasResultados, { onConflict: 'torneo_id,jugador_id' })
        }
      }

      setMensaje({
        tipo: 'ok',
        texto: `Importación completada: ${tdfPreview.jugadores.length} jugadores procesados (${nuevos.length} nuevos añadidos).`,
      })
      setTdfPreview(null)
      await cargarDatos()
    } catch (err) {
      setMensaje({
        tipo: 'error',
        texto: err instanceof Error ? err.message : 'Error durante la importación del TDF.',
      })
    } finally {
      setImportandoTdf(false)
    }
  }

  // --- EQUIPOS Y ESCUDOS ---
  function manejarPreviewNuevoEscudo(e: React.ChangeEvent<HTMLInputElement>) {
    setMensaje(null)
    const file = e.target.files?.[0]
    if (!file) {
      setNuevoEquipoArchivo(null)
      if (nuevoEquipoPreview) URL.revokeObjectURL(nuevoEquipoPreview)
      setNuevoEquipoPreview(null)
      return
    }

    const errVal = esArchivoPngValido(file)
    if (errVal) {
      e.target.value = ''
      setMensaje({ tipo: 'error', texto: errVal })
      return
    }

    if (nuevoEquipoPreview) URL.revokeObjectURL(nuevoEquipoPreview)
    setNuevoEquipoArchivo(file)
    setNuevoEquipoPreview(URL.createObjectURL(file))
  }

  async function crearEquipo(e: React.FormEvent) {
    e.preventDefault()
    setMensaje(null)
    const nombreLimpio = nuevoEquipoNombre.trim()
    if (!nombreLimpio) return

    const duplicado = equipos.some(
      (eq) => eq.nombre.trim().toLowerCase() === nombreLimpio.toLowerCase()
    )
    if (duplicado) {
      setMensaje({ tipo: 'error', texto: `Ya existe un equipo llamado "${nombreLimpio}".` })
      return
    }

    setCreandoEquipo(true)
    try {
      const { data: creado, error: errIns } = await supabase
        .from('equipos')
        .insert({ nombre: nombreLimpio })
        .select('*')
        .single()

      if (errIns || !creado) throw new Error(errIns?.message || 'Error creando equipo.')

      if (nuevoEquipoArchivo) {
        const publicUrl = await subirArchivoEscudo(creado.id, nuevoEquipoArchivo)
        const { error: errUpd } = await supabase
          .from('equipos')
          .update({ escudo_url: publicUrl })
          .eq('id', creado.id)
        if (errUpd) throw new Error(errUpd.message)
      }

      setNuevoEquipoNombre('')
      setNuevoEquipoArchivo(null)
      if (nuevoEquipoPreview) URL.revokeObjectURL(nuevoEquipoPreview)
      setNuevoEquipoPreview(null)
      setEquipoSeleccionadoId(creado.id)
      setMensaje({ tipo: 'ok', texto: `Equipo "${nombreLimpio}" creado correctamente.` })
      await cargarDatos()
    } catch (err) {
      setMensaje({
        tipo: 'error',
        texto: err instanceof Error ? err.message : 'Error al crear el equipo.',
      })
    } finally {
      setCreandoEquipo(false)
    }
  }

  async function renombrarEquipo(eq: Equipo) {
    const nuevoNombre = nombreEditEquipo.trim()
    if (!nuevoNombre) {
      setMensaje({ tipo: 'error', texto: 'El nombre del equipo no puede estar vacío.' })
      return
    }
    if (nuevoNombre === eq.nombre) return

    const duplicado = equipos.some(
      (other) =>
        other.id !== eq.id &&
        other.nombre.trim().toLowerCase() === nuevoNombre.toLowerCase()
    )
    if (duplicado) {
      setMensaje({ tipo: 'error', texto: `Ya existe otro equipo llamado "${nuevoNombre}".` })
      return
    }

    setMensaje(null)
    try {
      const { error: errEq } = await supabase
        .from('equipos')
        .update({ nombre: nuevoNombre })
        .eq('id', eq.id)

      if (errEq) throw new Error(errEq.message)

      const { error: errJugs } = await supabase
        .from('jugadores')
        .update({ equipo: nuevoNombre })
        .eq('equipo', eq.nombre)

      if (errJugs) throw new Error(errJugs.message)

      setMensaje({
        tipo: 'ok',
        texto: `Equipo renombrado de "${eq.nombre}" a "${nuevoNombre}".`,
      })
      await cargarDatos()
    } catch (err) {
      setMensaje({
        tipo: 'error',
        texto: err instanceof Error ? err.message : 'Error renombrando el equipo.',
      })
    }
  }

  async function reemplazarEscudoEquipo(
    eq: Equipo,
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    const errVal = esArchivoPngValido(file)
    if (errVal) {
      setMensaje({ tipo: 'error', texto: errVal })
      return
    }

    setSubiendoEscudo(true)
    setMensaje(null)
    try {
      const pathAnterior = extraerPathEscudo(eq.escudo_url)
      const publicUrl = await subirArchivoEscudo(eq.id, file)

      const { error: errUpd } = await supabase
        .from('equipos')
        .update({ escudo_url: publicUrl })
        .eq('id', eq.id)

      if (errUpd) throw new Error(errUpd.message)

      if (pathAnterior) {
        await supabase.storage.from('escudos').remove([pathAnterior]).catch(() => {})
      }

      setMensaje({ tipo: 'ok', texto: `Escudo PNG de "${eq.nombre}" actualizado.` })
      await cargarDatos()
    } catch (err) {
      setMensaje({
        tipo: 'error',
        texto: err instanceof Error ? err.message : 'Error al subir el escudo.',
      })
    } finally {
      setSubiendoEscudo(false)
    }
  }

  async function quitarEscudoEquipo(eq: Equipo) {
    if (!confirm(`¿Quitar el escudo PNG de "${eq.nombre}"?`)) return
    setSubiendoEscudo(true)
    setMensaje(null)

    try {
      const pathAnterior = extraerPathEscudo(eq.escudo_url)
      const { error } = await supabase
        .from('equipos')
        .update({ escudo_url: null })
        .eq('id', eq.id)

      if (error) throw new Error(error.message)

      if (pathAnterior) {
        await supabase.storage.from('escudos').remove([pathAnterior]).catch(() => {})
      }

      setMensaje({ tipo: 'ok', texto: `Escudo de "${eq.nombre}" eliminado.` })
      await cargarDatos()
    } catch (err) {
      setMensaje({
        tipo: 'error',
        texto: err instanceof Error ? err.message : 'Error al quitar el escudo.',
      })
    } finally {
      setSubiendoEscudo(false)
    }
  }

  async function asignarJugadorAEquipo(jugador: Jugador, nombreEquipo: string | null) {
    setActualizandoMiembroId(jugador.id)
    setMensaje(null)

    const { error } = await supabase
      .from('jugadores')
      .update({ equipo: nombreEquipo })
      .eq('id', jugador.id)

    if (error) {
      setMensaje({ tipo: 'error', texto: `Error actualizando jugador: ${error.message}` })
    } else {
      setMensaje({
        tipo: 'ok',
        texto: nombreEquipo
          ? `${jugador.nombre} ahora pertenece a "${nombreEquipo}".`
          : `${jugador.nombre} ha salido del equipo.`,
      })
      await cargarDatos()
    }
    setActualizandoMiembroId(null)
  }

  async function eliminarEquipo(eq: Equipo) {
    const confirmMsg = `¿Eliminar el equipo "${eq.nombre}"?\n\nSus jugadores seguirán en el ranking, pero quedarán sin equipo.`
    if (!confirm(confirmMsg)) return

    setMensaje(null)
    try {
      const pathAnterior = extraerPathEscudo(eq.escudo_url)

      const { error: errJugs } = await supabase
        .from('jugadores')
        .update({ equipo: null })
        .eq('equipo', eq.nombre)

      if (errJugs) throw new Error(errJugs.message)

      const { error: errDel } = await supabase.from('equipos').delete().eq('id', eq.id)
      if (errDel) throw new Error(errDel.message)

      if (pathAnterior) {
        await supabase.storage.from('escudos').remove([pathAnterior]).catch(() => {})
      }

      setMensaje({ tipo: 'ok', texto: `Equipo "${eq.nombre}" eliminado.` })
      await cargarDatos()
    } catch (err) {
      setMensaje({
        tipo: 'error',
        texto: err instanceof Error ? err.message : 'Error eliminando el equipo.',
      })
    }
  }

  // --- EVENTOS CALENDARIO (CREAR / EDITAR / ELIMINAR) ---
  function limpiarFormEvento() {
    setEditandoEventoId(null)
    setEvTitulo('')
    setEvTipo('Copa de Liga')
    setEvFecha('')
    setEvHora('10:30')
    setEvTienda('')
    setEvMunicipio('Cartagena')
    setEvFormato('Estándar')
    setEvPrecio('')
    setEvEnlace('')
    setEvNotas('')
  }

  function cargarEventoEnForm(ev: EventoCalendario) {
    setEditandoEventoId(ev.id)
    setEvTitulo(ev.titulo)
    setEvTipo(ev.tipo || 'Copa de Liga')
    setEvFecha(ev.fecha)
    setEvHora(ev.hora || '')
    setEvTienda(ev.tienda)
    setEvMunicipio(ev.municipio)
    setEvFormato(ev.formato || 'Estándar')
    setEvPrecio(ev.precio || '')
    setEvEnlace(ev.enlace_inscripcion || '')
    setEvNotas(ev.notas || '')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function guardarEvento(e: React.FormEvent) {
    e.preventDefault()
    setMensaje(null)

    const payload = {
      titulo: evTitulo.trim(),
      tipo: evTipo,
      fecha: evFecha,
      hora: evHora.trim() || null,
      tienda: evTienda.trim(),
      municipio: evMunicipio.trim(),
      formato: evFormato.trim() || 'Estándar',
      precio: evPrecio.trim() || null,
      enlace_inscripcion: evEnlace.trim() || null,
      notas: evNotas.trim() || null,
    }

    if (editandoEventoId) {
      const { error } = await supabase
        .from('eventos_calendario')
        .update(payload)
        .eq('id', editandoEventoId)

      if (error) {
        setMensaje({ tipo: 'error', texto: `Error al actualizar evento: ${error.message}` })
        return
      }
      setMensaje({ tipo: 'ok', texto: `Evento "${payload.titulo}" actualizado.` })
      limpiarFormEvento()
    } else {
      const { error } = await supabase.from('eventos_calendario').insert(payload)

      if (error) {
        setMensaje({ tipo: 'error', texto: `Error al crear evento: ${error.message}` })
        return
      }
      setEvTitulo('')
      setEvPrecio('')
      setEvEnlace('')
      setEvNotas('')
      setMensaje({
        tipo: 'ok',
        texto: 'Evento publicado en el calendario de la Región de Murcia.',
      })
    }

    await cargarDatos()
  }

  async function eliminarEvento(id: string, titulo: string) {
    if (!confirm(`¿Eliminar el evento "${titulo}"?`)) return
    const { error } = await supabase.from('eventos_calendario').delete().eq('id', id)
    if (!error) {
      if (editandoEventoId === id) limpiarFormEvento()
      setMensaje({ tipo: 'ok', texto: 'Evento eliminado.' })
      await cargarDatos()
    } else {
      setMensaje({ tipo: 'error', texto: `Error al eliminar: ${error.message}` })
    }
  }

  if (cargandoSesion) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-400">
        Verificando acceso de administración...
      </div>
    )
  }

  // PANTALLA DE LOGIN
  if (!usuarioEmail) {
    return (
      <div className="mx-auto mt-10 max-w-md rounded-2xl border border-slate-800 bg-[#0F1522] p-7 shadow-2xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-900/70 border border-amber-500/40">
            <ShieldCheck className="h-5 w-5 text-amber-400" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-white">Administración</h1>
            <p className="text-xs text-slate-400">
              Play Región de Murcia • Acceso restringido
            </p>
          </div>
        </div>

        <form onSubmit={iniciarSesion} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Correo electrónico
            </label>
            <input
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500/60 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Contraseña
            </label>
            <input
              type="password"
              required
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-500/60 focus:outline-none"
            />
          </div>

          {errorLogin && (
            <p className="rounded-lg border border-red-800 bg-red-950/60 px-3 py-2 text-xs text-red-300">
              {errorLogin}
            </p>
          )}

          <button
            type="submit"
            disabled={enviandoLogin}
            className="w-full rounded-xl bg-red-700 py-2.5 text-sm font-bold text-white hover:bg-red-600 disabled:opacity-50 transition-colors"
          >
            {enviandoLogin ? 'Entrando...' : 'Iniciar sesión'}
          </button>
        </form>
      </div>
    )
  }

  // Derivados
  const mapaEscudos = new Map<string, string>()
  for (const eq of equipos) {
    if (eq.escudo_url) {
      mapaEscudos.set(eq.nombre.trim().toLowerCase(), eq.escudo_url)
    }
  }

  const jugadoresFiltrados = jugadores.filter((j) => {
    const q = filtroJugador.toLowerCase().trim()
    if (!q) return true
    return (
      j.nombre.toLowerCase().includes(q) ||
      (j.nombre_pokemon && j.nombre_pokemon.toLowerCase().includes(q)) ||
      j.player_id.toLowerCase().includes(q) ||
      (j.equipo && j.equipo.toLowerCase().includes(q))
    )
  })

  const equipoActivo = equipos.find((eq) => eq.id === equipoSeleccionadoId) || null
  const miembrosEquipoActivo = equipoActivo
    ? jugadores.filter(
        (j) => j.equipo?.trim().toLowerCase() === equipoActivo.nombre.trim().toLowerCase()
      )
    : []
  const disponiblesParaEquipo = equipoActivo
    ? jugadores.filter((j) => {
        const mismoEquipo =
          j.equipo?.trim().toLowerCase() === equipoActivo.nombre.trim().toLowerCase()
        if (mismoEquipo) return false
        const q = filtroAgregarJugador.toLowerCase().trim()
        if (!q) return true
        return (
          j.nombre.toLowerCase().includes(q) ||
          (j.equipo && j.equipo.toLowerCase().includes(q)) ||
          (j.municipio && j.municipio.toLowerCase().includes(q))
        )
      })
    : []

  const opcionesTipoEvento = TIPOS_EVENTO_BASE.includes(evTipo)
    ? TIPOS_EVENTO_BASE
    : [evTipo, ...TIPOS_EVENTO_BASE]

  // PANEL PRIVADO AUTENTICADO
  return (
    <div className="space-y-6">
      {/* Datalist global de equipos existentes */}
      <datalist id="lista-equipos-admin">
        {equipos.map((eq) => (
          <option key={eq.id} value={eq.nombre} />
        ))}
      </datalist>

      {/* Cabecera Admin */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Panel de Administración</h1>
          <p className="text-xs text-slate-400">Conectado como {usuarioEmail}</p>
        </div>

        <button
          type="button"
          onClick={cerrarSesion}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0F1522] px-3.5 py-2 text-xs font-semibold text-slate-300 hover:border-red-700 hover:text-red-300"
        >
          <LogOut className="h-4 w-4" />
          Cerrar sesión
        </button>
      </div>

      {/* Notificación */}
      {mensaje && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold ${
            mensaje.tipo === 'ok'
              ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300'
              : 'border-red-500/40 bg-red-950/60 text-red-300'
          }`}
        >
          {mensaje.tipo === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{mensaje.texto}</span>
        </div>
      )}

      {/* Selector de pestañas */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('solicitudes')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
            tab === 'solicitudes'
              ? 'bg-red-800 text-white border border-amber-500/40'
              : 'bg-[#0F1522] text-slate-400 border border-slate-800 hover:text-white'
          }`}
        >
          <Inbox className="h-4 w-4" />
          <span>Solicitudes</span>
          {solicitudes.length > 0 && (
            <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-black text-slate-950">
              {solicitudes.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setTab('jugadores')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
            tab === 'jugadores'
              ? 'bg-red-800 text-white border border-amber-500/40'
              : 'bg-[#0F1522] text-slate-400 border border-slate-800 hover:text-white'
          }`}
        >
          <Users className="h-4 w-4" />
          Jugadores y TOM (.tdf)
        </button>

        <button
          type="button"
          onClick={() => setTab('equipos')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
            tab === 'equipos'
              ? 'bg-red-800 text-white border border-amber-500/40'
              : 'bg-[#0F1522] text-slate-400 border border-slate-800 hover:text-white'
          }`}
        >
          <Shield className="h-4 w-4" />
          Equipos ({equipos.length})
        </button>

        <button
          type="button"
          onClick={() => setTab('calendario')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
            tab === 'calendario'
              ? 'bg-red-800 text-white border border-amber-500/40'
              : 'bg-[#0F1522] text-slate-400 border border-slate-800 hover:text-white'
          }`}
        >
          <Calendar className="h-4 w-4" />
          Eventos del Calendario
        </button>
      </div>

      {/* PESTAÑA 0: SOLICITUDES PENDIENTES */}
      {tab === 'solicitudes' && (
        <div className="rounded-2xl border border-slate-800 bg-[#0F1522] p-5 space-y-4">
          <div>
            <h2 className="text-base font-extrabold text-white">
              Solicitudes pendientes de alta ({solicitudes.length})
            </h2>
            <p className="text-xs text-slate-400">
              Verifica que el nombre oficial coincide con Play! Pokémon (Masters España) y pulsa Aprobar para incorporarlo al ranking.
            </p>
          </div>

          {solicitudes.length === 0 ? (
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 py-10 text-center text-xs text-slate-400">
              No hay solicitudes pendientes en este momento.
            </div>
          ) : (
            <div className="space-y-4">
              {solicitudes.map((sol) => {
                const ed = edicionesSol[sol.id] || {
                  nombre_web: sol.nombre_web,
                  nombre_pokemon: sol.nombre_pokemon,
                  equipo: sol.equipo || '',
                  municipio: 'Región de Murcia',
                  player_id: '',
                }
                const cargando = procesandoSolId === sol.id

                return (
                  <div
                    key={sol.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
                      <div className="flex items-center gap-3 text-xs">
                        <span className="font-bold text-amber-400">
                          {new Date(sol.created_at).toLocaleDateString('es-ES')}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-0.5 font-mono text-slate-200">
                          <Phone className="h-3 w-3 text-emerald-400" />
                          {sol.telefono}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={cargando}
                          onClick={() => aprobarSolicitud(sol)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          {cargando ? 'Aprobando...' : 'Aprobar'}
                        </button>
                        <button
                          type="button"
                          disabled={cargando}
                          onClick={() => rechazarSolicitud(sol)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-red-700 hover:text-red-300 disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" />
                          Rechazar
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                          Nombre en PlayMurcia
                        </label>
                        <input
                          type="text"
                          value={ed.nombre_web}
                          onChange={(e) =>
                            actualizarEdicionSol(sol.id, 'nombre_web', e.target.value)
                          }
                          className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                          Nombre en Pokémon.com (Sync CP)
                        </label>
                        <input
                          type="text"
                          value={ed.nombre_pokemon}
                          onChange={(e) =>
                            actualizarEdicionSol(sol.id, 'nombre_pokemon', e.target.value)
                          }
                          className="w-full rounded-lg border border-amber-500/40 bg-slate-900 px-2.5 py-1.5 text-xs text-amber-200"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                          Equipo
                        </label>
                        <input
                          type="text"
                          list="lista-equipos-admin"
                          placeholder="Sin equipo"
                          value={ed.equipo}
                          onChange={(e) =>
                            actualizarEdicionSol(sol.id, 'equipo', e.target.value)
                          }
                          className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                          Municipio / Tienda habitual
                        </label>
                        <input
                          type="text"
                          value={ed.municipio}
                          onChange={(e) =>
                            actualizarEdicionSol(sol.id, 'municipio', e.target.value)
                          }
                          className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* PESTAÑA 1: JUGADORES, TDF E HISTÓRICO MANUAL */}
      {tab === 'jugadores' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* BLOQUE A: IMPORTADOR TOM (.tdf) */}
            <div className="rounded-2xl border border-slate-800 bg-[#0F1522] p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <FileUp className="h-4 w-4 text-amber-400" />
                <h2>Importar torneo desde TOM (.tdf)</h2>
              </div>
              <p className="text-xs text-slate-400">
                Sube el archivo <code className="text-amber-300">.tdf</code> generado por TOM. Extraerá automáticamente los <strong>Player IDs</strong> y nombres de todos los participantes sin duplicar los que ya estén registrados.
              </p>

              <input
                type="file"
                accept=".tdf,.xml"
                onChange={manejarSeleccionTDF}
                className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-red-800 file:px-3.5 file:py-2 file:text-xs file:font-bold file:text-white hover:file:bg-red-700"
              />

              {tdfPreview && (
                <div className="space-y-3 rounded-xl border border-amber-500/30 bg-slate-950/80 p-4">
                  <div className="text-xs">
                    <p className="font-bold text-amber-300">{tdfPreview.nombre}</p>
                    <p className="text-slate-400">
                      Fecha: {tdfPreview.fecha} • {tdfPreview.jugadores.length} jugadores detectados
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input
                      type="text"
                      placeholder="Tienda (ej. Santana Friki)"
                      value={tdfTienda}
                      onChange={(e) => setTdfTienda(e.target.value)}
                      className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      type="text"
                      placeholder="Municipio (ej. Cartagena)"
                      value={tdfMunicipio}
                      onChange={(e) => setTdfMunicipio(e.target.value)}
                      className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    />
                    <select
                      value={tdfTipo}
                      onChange={(e) => setTdfTipo(e.target.value)}
                      className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option>Copa de Liga</option>
                      <option>Desafío de Liga</option>
                      <option>Liga</option>
                      <option>Prelanzamiento</option>
                    </select>
                  </div>

                  <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-800 bg-slate-900/60 p-2 text-[11px] space-y-1">
                    {tdfPreview.jugadores.map((j) => (
                      <div key={j.player_id} className="flex justify-between text-slate-300">
                        <span>
                          #{j.posicion < 999 ? j.posicion : '-'} {j.nombre}
                        </span>
                        <span className="font-mono text-amber-400">ID: {j.player_id}</span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={confirmarImportacionTDF}
                    disabled={importandoTdf}
                    className="w-full rounded-xl bg-amber-500 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                  >
                    {importandoTdf ? 'Importando...' : 'Confirmar e importar jugadores'}
                  </button>
                </div>
              )}
            </div>

            {/* BLOQUE B: AÑADIR / EDITAR FICHA DE JUGADOR */}
            <form
              onSubmit={guardarJugador}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0F1522] p-5 space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                    <UserPlus className="h-4 w-4 text-red-400" />
                    <h2>{editandoId ? 'Editar ficha del jugador' : 'Añadir jugador manualmente'}</h2>
                  </div>
                  {editandoId && (
                    <button
                      type="button"
                      onClick={limpiarFormJugador}
                      className="text-xs text-slate-400 hover:text-white"
                    >
                      Cancelar edición
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Nombre en la web *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Nombre visible en el ranking"
                      value={nombreJugador}
                      onChange={(e) => setNombreJugador(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Nombre en Pokémon.com (Sync CP) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Nombre exacto en leaderboard"
                      value={nombrePokemonJugador}
                      onChange={(e) => setNombrePokemonJugador(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-amber-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Equipo
                    </label>
                    <input
                      type="text"
                      list="lista-equipos-admin"
                      placeholder="Ej. Alto Mando"
                      value={equipoJugador}
                      onChange={(e) => setEquipoJugador(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Municipio
                    </label>
                    <input
                      type="text"
                      placeholder="Cartagena, Murcia, Lorca..."
                      value={municipioJugador}
                      onChange={(e) => setMunicipioJugador(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Player ID oficial (opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="Se rellena solo con TOM o si lo conoces"
                      value={playerId}
                      onChange={(e) => setPlayerId(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-[11px] text-slate-400">
                  <RefreshCw className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span>
                    Los <strong>Championship Points (CP)</strong> se actualizan automáticamente cruzando el <em>Nombre en Pokémon.com</em>.
                  </span>
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-red-700 py-2.5 text-xs font-extrabold text-white hover:bg-red-600 transition-colors"
              >
                {editandoId ? 'Guardar cambios de ficha' : 'Añadir jugador al ranking'}
              </button>
            </form>
          </div>

          {/* LISTADO DE JUGADORES */}
          <div className="rounded-2xl border border-slate-800 bg-[#0F1522] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-extrabold text-white">
                Jugadores registrados ({jugadores.length})
              </h3>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={filtroJugador}
                  onChange={(e) => setFiltroJugador(e.target.value)}
                  placeholder="Filtrar por nombre, ID o equipo..."
                  className="w-full rounded-lg border border-slate-800 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-white"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Nombre Web</th>
                    <th className="py-2 pr-3">Nombre Pokémon.com</th>
                    <th className="py-2 pr-3">Municipio</th>
                    <th className="py-2 pr-3">Equipo</th>
                    <th className="py-2 pr-3 text-right">ES #</th>
                    <th className="py-2 pr-3 text-right">CP (Sync)</th>
                    <th className="py-2 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {jugadoresFiltrados.map((j) => {
                    const escudo = j.equipo
                      ? mapaEscudos.get(j.equipo.trim().toLowerCase())
                      : null
                    return (
                      <tr key={j.id} className="hover:bg-slate-900/50">
                        <td className="py-2.5 pr-3 font-semibold text-white">{j.nombre}</td>
                        <td className="py-2.5 pr-3 text-amber-300/90">
                          {j.nombre_pokemon || j.nombre}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-400">{j.municipio || '—'}</td>
                        <td className="py-2.5 pr-3">
                          {j.equipo ? (
                            <span className="inline-flex items-center gap-1.5 text-red-300 font-semibold">
                              {escudo && (
                                <img
                                  src={escudo}
                                  alt={j.equipo}
                                  className="h-4 w-4 rounded object-contain"
                                />
                              )}
                              {j.equipo}
                            </span>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-semibold text-sky-300">
                          {j.rank_es ? `#${j.rank_es}` : '—'}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-bold text-white">
                          {j.cp_oficiales}
                        </td>
                        <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => cargarJugadorEnForm(j)}
                            className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-amber-500/20 hover:text-amber-300"
                          >
                            <Pencil className="h-3 w-3" /> Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => eliminarJugador(j.id, j.nombre)}
                            className="inline-flex items-center rounded bg-slate-800 p-1 text-slate-400 hover:bg-red-950 hover:text-red-400"
                            title="Eliminar"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* BLOQUE C: HISTÓRICO MENSUAL MANUAL (historial_cp) */}
          <div className="rounded-2xl border border-slate-800 bg-[#0F1522] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-amber-400" />
                <h3 className="text-sm font-extrabold text-white">
                  Histórico mensual manual (historial_cp)
                </h3>
              </div>
              <span className="text-[11px] text-slate-400">
                Útil para añadir cierres de Sep–Nov 2026 o corregir un registro puntual
              </span>
            </div>

            <div className="grid gap-4 lg:grid-cols-12">
              <form
                onSubmit={guardarHistorialManual}
                className="lg:col-span-5 space-y-3 rounded-xl border border-slate-800 bg-slate-950/70 p-4"
              >
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Jugador *
                  </label>
                  <select
                    value={histJugadorId}
                    onChange={(e) => setHistJugadorId(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
                  >
                    <option value="">Selecciona un jugador...</option>
                    {[...jugadores]
                      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
                      .map((j) => (
                        <option key={j.id} value={j.id}>
                          {j.nombre} ({j.cp_oficiales} CP)
                        </option>
                      ))}
                  </select>
                </div>

                {/* Atajos rápidos de cierre de mes */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-500 mr-1">
                    Atajos:
                  </span>
                  {ATAJOS_MES_2627.map((a) => (
                    <button
                      key={a.fecha}
                      type="button"
                      onClick={() => {
                        setHistTemporada(a.temporada)
                        setHistFecha(a.fecha)
                      }}
                      className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold transition-colors ${
                        histFecha === a.fecha && histTemporada === a.temporada
                          ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                          : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Temporada *
                    </label>
                    <select
                      value={histTemporada}
                      onChange={(e) => setHistTemporada(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
                    >
                      {TEMPORADAS_HISTORIAL.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      Fecha *
                    </label>
                    <input
                      type="date"
                      required
                      value={histFecha}
                      onChange={(e) => setHistFecha(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      CP *
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={histCp}
                      onChange={(e) => setHistCp(e.target.value)}
                      placeholder="33"
                      className="w-full rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      PP
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={histPp}
                      onChange={(e) => setHistPp(e.target.value)}
                      className="w-full rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                      ES # (opc.)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={histRankEs}
                      onChange={(e) => setHistRankEs(e.target.value)}
                      placeholder="148"
                      className="w-full rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={guardandoHist || !histJugadorId}
                  className="w-full rounded-xl bg-amber-500 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {guardandoHist ? 'Guardando...' : 'Guardar registro mensual'}
                </button>
              </form>

              <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-3">
                  Registros guardados ({histFilas.length})
                </h4>

                {!histJugadorId ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    Elige un jugador a la izquierda para ver o editar su histórico.
                  </p>
                ) : cargandoHist ? (
                  <p className="py-8 text-center text-xs text-slate-400">
                    Cargando registros...
                  </p>
                ) : histFilas.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    Este jugador aún no tiene registros en historial_cp.
                  </p>
                ) : (
                  <div className="max-h-72 overflow-y-auto overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-800 text-slate-500">
                        <tr>
                          <th className="py-1.5 pr-2">Temp.</th>
                          <th className="py-1.5 pr-2">Fecha</th>
                          <th className="py-1.5 pr-2 text-right">CP</th>
                          <th className="py-1.5 pr-2 text-right">PP</th>
                          <th className="py-1.5 pr-2 text-right">ES #</th>
                          <th className="py-1.5 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {histFilas.map((h) => (
                          <tr key={h.id} className="hover:bg-slate-900/50">
                            <td className="py-2 pr-2 font-bold text-amber-300">
                              {h.temporada}
                            </td>
                            <td className="py-2 pr-2 font-mono text-slate-300">{h.fecha}</td>
                            <td className="py-2 pr-2 text-right font-bold text-white">
                              {h.cp}
                            </td>
                            <td className="py-2 pr-2 text-right text-slate-400">{h.pp}</td>
                            <td className="py-2 pr-2 text-right text-sky-300">
                              {h.rank_es ? `#${h.rank_es}` : '—'}
                            </td>
                            <td className="py-2 text-right space-x-1.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => cargarHistorialEnForm(h)}
                                className="inline-flex items-center rounded bg-slate-800 px-1.5 py-1 text-[10px] text-slate-200 hover:bg-amber-500/20 hover:text-amber-300"
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => eliminarHistorial(h)}
                                className="inline-flex items-center rounded bg-slate-800 p-1 text-slate-400 hover:bg-red-950 hover:text-red-400"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 2: EQUIPOS Y ESCUDOS */}
      {tab === 'equipos' && (
        <div className="space-y-6">
          {/* Crear nuevo equipo */}
          <form
            onSubmit={crearEquipo}
            className="rounded-2xl border border-slate-800 bg-[#0F1522] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <Plus className="h-4 w-4 text-amber-400" />
                <h2>Crear nuevo equipo</h2>
              </div>
              <span className="text-[11px] text-slate-400">
                Escudo recomendado: PNG transparente cuadrado (512×512 px, máx. 2 MB)
              </span>
            </div>

            <div className="flex flex-wrap items-end gap-4">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Nombre del equipo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Alto Mando"
                  value={nuevoEquipoNombre}
                  onChange={(e) => setNuevoEquipoNombre(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 p-1">
                  {nuevoEquipoPreview ? (
                    <img
                      src={nuevoEquipoPreview}
                      alt="Vista previa escudo"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <ImageIcon className="h-4 w-4 text-slate-600" />
                  )}
                </div>
                <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 hover:border-amber-500/50 hover:text-amber-300">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{nuevoEquipoArchivo ? 'Cambiar PNG' : 'Escudo PNG (opc.)'}</span>
                  <input
                    type="file"
                    accept="image/png,.png"
                    onChange={manejarPreviewNuevoEscudo}
                    className="sr-only"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={creandoEquipo}
                className="rounded-xl bg-red-700 px-5 py-2 text-xs font-extrabold text-white hover:bg-red-600 disabled:opacity-50"
              >
                {creandoEquipo ? 'Creando...' : 'Crear equipo'}
              </button>
            </div>
          </form>

          {/* Listado + Panel de gestión del equipo seleccionado */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Lista de equipos */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0F1522] p-4 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                Equipos registrados ({equipos.length})
              </h3>

              {equipos.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  No hay equipos creados todavía.
                </p>
              ) : (
                <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
                  {equipos.map((eq) => {
                    const miembros = jugadores.filter(
                      (j) =>
                        j.equipo?.trim().toLowerCase() === eq.nombre.trim().toLowerCase()
                    )
                    const cpTotal = miembros.reduce((acc, j) => acc + j.cp_oficiales, 0)
                    const activo = eq.id === equipoSeleccionadoId

                    return (
                      <button
                        type="button"
                        key={eq.id}
                        onClick={() => {
                          setEquipoSeleccionadoId(eq.id)
                          setFiltroAgregarJugador('')
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                          activo
                            ? 'border-amber-400 bg-red-950/35'
                            : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-[#0B1120] p-1">
                          {eq.escudo_url ? (
                            <img
                              src={eq.escudo_url}
                              alt={eq.nombre}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <span className="text-sm font-black text-amber-400">
                              {eq.nombre.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-white">{eq.nombre}</p>
                          <p className="text-[11px] text-slate-400">
                            {miembros.length}{' '}
                            {miembros.length === 1 ? 'jugador' : 'jugadores'} •{' '}
                            <span className="font-bold text-amber-400">{cpTotal} CP</span>
                          </p>
                        </div>
                        <span className="text-[10px] font-bold uppercase text-slate-500">
                          {eq.escudo_url ? 'PNG' : 'Sin logo'}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Editor del equipo seleccionado */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0F1522] p-5 space-y-5">
              {!equipoActivo ? (
                <div className="py-16 text-center text-xs text-slate-500">
                  Selecciona un equipo de la izquierda para gestionar su escudo y plantilla.
                </div>
              ) : (
                <>
                  {/* Escudo + Renombrar */}
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center border-b border-slate-800 pb-5">
                    <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-500/40 bg-[#0B1120] p-2">
                      {equipoActivo.escudo_url ? (
                        <img
                          src={equipoActivo.escudo_url}
                          alt={equipoActivo.nombre}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-2xl font-black text-amber-400">
                          {equipoActivo.nombre.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 space-y-3">
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={nombreEditEquipo}
                          onChange={(e) => setNombreEditEquipo(e.target.value)}
                          className="flex-1 min-w-[160px] rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 text-sm font-bold text-white"
                        />
                        <button
                          type="button"
                          onClick={() => renombrarEquipo(equipoActivo)}
                          disabled={
                            !nombreEditEquipo.trim() ||
                            nombreEditEquipo.trim() === equipoActivo.nombre
                          }
                          className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300 hover:bg-amber-500/25 disabled:opacity-40"
                        >
                          Renombrar
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <label
                          className={`cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-600 ${
                            subiendoEscudo ? 'opacity-50 pointer-events-none' : ''
                          }`}
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>
                            {subiendoEscudo
                              ? 'Subiendo...'
                              : equipoActivo.escudo_url
                              ? 'Cambiar escudo PNG'
                              : 'Subir escudo PNG'}
                          </span>
                          <input
                            type="file"
                            accept="image/png,.png"
                            disabled={subiendoEscudo}
                            onChange={(e) => reemplazarEscudoEquipo(equipoActivo, e)}
                            className="sr-only"
                          />
                        </label>

                        {equipoActivo.escudo_url && (
                          <button
                            type="button"
                            disabled={subiendoEscudo}
                            onClick={() => quitarEscudoEquipo(equipoActivo)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-red-700 hover:text-red-300 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Quitar escudo
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Plantilla actual */}
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                      Miembros actuales ({miembrosEquipoActivo.length})
                    </h4>

                    {miembrosEquipoActivo.length === 0 ? (
                      <p className="rounded-xl border border-slate-800/80 bg-slate-950/60 py-4 text-center text-xs text-slate-500">
                        Este equipo aún no tiene jugadores asignados.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {miembrosEquipoActivo.map((j) => (
                          <div
                            key={j.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-bold text-white">{j.nombre}</span>
                              <span className="ml-2 text-slate-500">
                                {j.municipio || 'Sin municipio'} • {j.cp_oficiales} CP
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={actualizandoMiembroId === j.id}
                              onClick={() => asignarJugadorAEquipo(j, null)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-300 hover:border-red-700 hover:text-red-300 disabled:opacity-50 shrink-0"
                            >
                              <UserMinus className="h-3 w-3" />
                              Sacar
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Añadir / mover jugadores */}
                  <div className="space-y-2.5 border-t border-slate-800 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                        Añadir jugador a {equipoActivo.nombre}
                      </h4>
                      <div className="relative w-full sm:w-52">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                        <input
                          type="text"
                          value={filtroAgregarJugador}
                          onChange={(e) => setFiltroAgregarJugador(e.target.value)}
                          placeholder="Buscar jugador..."
                          className="w-full rounded-lg border border-slate-800 bg-slate-950 py-1 pl-8 pr-2.5 text-xs text-white"
                        />
                      </div>
                    </div>

                    <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                      {disponiblesParaEquipo.length === 0 ? (
                        <p className="py-4 text-center text-xs text-slate-500">
                          No hay más jugadores disponibles con ese filtro.
                        </p>
                      ) : (
                        disponiblesParaEquipo.map((j) => (
                          <div
                            key={j.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-white">{j.nombre}</span>
                              <span className="ml-2 text-slate-500">
                                {j.cp_oficiales} CP
                                {j.equipo ? ` • en ${j.equipo}` : ' • Sin equipo'}
                              </span>
                            </div>
                            <button
                              type="button"
                              disabled={actualizandoMiembroId === j.id}
                              onClick={() => asignarJugadorAEquipo(j, equipoActivo.nombre)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-600 disabled:opacity-50 shrink-0"
                            >
                              <UserPlus className="h-3 w-3" />
                              {j.equipo ? 'Mover aquí' : 'Meter'}
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Eliminar equipo */}
                  <div className="flex justify-end border-t border-slate-800 pt-4">
                    <button
                      type="button"
                      onClick={() => eliminarEquipo(equipoActivo)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-900/60 bg-red-950/40 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-red-900/60"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Eliminar equipo
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 3: CALENDARIO */}
      {tab === 'calendario' && (
        <div className="space-y-6">
          <ImportarEventosJson />

          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={guardarEvento}
              className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0F1522] p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-white">
                  {editandoEventoId ? 'Editar evento publicado' : 'Publicar nuevo evento'}
                </h2>
                {editandoEventoId && (
                  <button
                    type="button"
                    onClick={limpiarFormEvento}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Cancelar edición
                  </button>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Título del torneo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. League Cup Diciembre - Santana Friki"
                  value={evTitulo}
                  onChange={(e) => setEvTitulo(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Tipo *
                  </label>
                  <select
                    value={evTipo}
                    onChange={(e) => setEvTipo(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {opcionesTipoEvento.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Fecha *
                  </label>
                  <input
                    type="date"
                    required
                    value={evFecha}
                    onChange={(e) => setEvFecha(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Tienda *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Santana Friki"
                    value={evTienda}
                    onChange={(e) => setEvTienda(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Municipio *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Cartagena, Murcia..."
                    value={evMunicipio}
                    onChange={(e) => setEvMunicipio(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Hora
                  </label>
                  <input
                    type="text"
                    value={evHora}
                    onChange={(e) => setEvHora(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Formato
                  </label>
                  <input
                    type="text"
                    value={evFormato}
                    onChange={(e) => setEvFormato(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Precio
                  </label>
                  <input
                    type="text"
                    placeholder="10€"
                    value={evPrecio}
                    onChange={(e) => setEvPrecio(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Enlace oficial / inscripción
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={evEnlace}
                  onChange={(e) => setEvEnlace(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                  Notas (opcional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Ej. Check-in 10:00, traer decklist..."
                  value={evNotas}
                  onChange={(e) => setEvNotas(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-xl bg-red-700 py-2.5 text-xs font-extrabold text-white hover:bg-red-600 transition-colors"
              >
                {editandoEventoId ? 'Guardar cambios del evento' : 'Publicar en Calendario'}
              </button>
            </form>

            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0F1522] p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-white">
                Eventos publicados ({eventos.length})
              </h2>
              <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
                {eventos.map((ev) => {
                  const enEdicion = editandoEventoId === ev.id
                  return (
                    <div
                      key={ev.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition-colors ${
                        enEdicion
                          ? 'border-amber-400 bg-amber-950/20'
                          : 'border-slate-800 bg-slate-950/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-amber-400 mr-2">{ev.fecha}</span>
                        <span className="font-semibold text-white">{ev.titulo}</span>
                        <p className="text-[11px] text-slate-400">
                          {ev.tipo} • {ev.tienda} ({ev.municipio})
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => cargarEventoEnForm(ev)}
                          className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:bg-amber-500/20 hover:text-amber-300"
                          title="Editar evento"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => eliminarEvento(ev.id, ev.titulo)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-950 hover:text-red-400"
                          title="Eliminar evento"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
