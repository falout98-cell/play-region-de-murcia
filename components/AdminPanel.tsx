'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { parsearArchivoTDF, type TorneoTDF } from '@/lib/tdfParser'
import ImportarEventosJson from '@/components/ImportarEventosJson'
import type { Jugador, EventoCalendario, SolicitudRanking } from '@/types/database'
import {
  ShieldCheck,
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
} from 'lucide-react'

interface EdicionSolicitud {
  nombre_web: string
  nombre_pokemon: string
  equipo: string
  municipio: string
  player_id: string
}

export default function AdminPanel() {
  const supabase = createClient()

  // Estado de sesión
  const [cargandoSesion, setCargandoSesion] = useState(true)
  const [usuarioEmail, setUsuarioEmail] = useState<string | null>(null)
  const [emailInput, setEmailInput] = useState('')
  const [passwordInput, setPasswordInput] = useState('')
  const [errorLogin, setErrorLogin] = useState<string | null>(null)
  const [enviandoLogin, setEnviandoLogin] = useState(false)

  // Pestaña activa y avisos
  const [tab, setTab] = useState<'solicitudes' | 'jugadores' | 'calendario'>('solicitudes')
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

  // Datos cargados
  const [solicitudes, setSolicitudes] = useState<SolicitudRanking[]>([])
  const [edicionesSol, setEdicionesSol] = useState<Record<string, EdicionSolicitud>>({})
  const [procesandoSolId, setProcesandoSolId] = useState<string | null>(null)
  const [jugadores, setJugadores] = useState<Jugador[]>([])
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

  // Formulario Evento Calendario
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

  async function comprobarSesion() {
    const { data } = await supabase.auth.getUser()
    if (data.user) {
      setUsuarioEmail(data.user.email || 'Administrador')
      await cargarDatos()
    }
    setCargandoSesion(false)
  }

  async function cargarDatos() {
    const [{ data: sols }, { data: jugs }, { data: evs }] = await Promise.all([
      supabase
        .from('solicitudes_ranking')
        .select('*')
        .eq('estado', 'pendiente')
        .order('created_at', { ascending: true }),
      supabase.from('jugadores').select('*').order('cp_oficiales', { ascending: false }),
      supabase.from('eventos_calendario').select('*').order('fecha', { ascending: false }),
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
      // Comprobar si ya existe el jugador por nombre_pokemon o player_id para actualizarlo en vez de duplicar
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
            equipo: datos.equipo.trim() || null,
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
          equipo: datos.equipo.trim() || null,
          municipio: datos.municipio.trim() || null,
          temporada: '26/27',
          division: 'Masters',
        })

        if (errIns) throw new Error(errIns.message)
      }

      await supabase
        .from('solicitudes_ranking')
        .update({ estado: 'aprobado' })
        .eq('id', sol.id)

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

    const pidFinal =
      playerId.trim() || `MAN-${Date.now().toString().slice(-6)}`

    const payload = {
      player_id: pidFinal,
      nombre: nombreJugador.trim(),
      nombre_pokemon: nombrePokemonJugador.trim() || nombreJugador.trim(),
      municipio: municipioJugador.trim() || null,
      equipo: equipoJugador.trim() || null,
      temporada: temporadaJugador,
      division: 'Masters',
    }

    if (editandoId) {
      const { error } = await supabase.from('jugadores').update(payload).eq('id', editandoId)
      if (error) {
        setMensaje({ tipo: 'error', texto: `Error al actualizar: ${error.message}` })
        return
      }
      setMensaje({ tipo: 'ok', texto: `Ficha de ${payload.nombre} actualizada.` })
    } else {
      const { error } = await supabase.from('jugadores').insert(payload)
      if (error) {
        setMensaje({ tipo: 'error', texto: `Error al crear jugador: ${error.message}` })
        return
      }
      setMensaje({
        tipo: 'ok',
        texto: `Jugador ${payload.nombre} añadido. Sus CP se cargarán en la próxima sincronización.`,
      })
    }

    limpiarFormJugador()
    await cargarDatos()
  }

  async function eliminarJugador(id: string, nombre: string) {
    if (!confirm(`¿Eliminar a ${nombre} del ranking?`)) return
    const { error } = await supabase.from('jugadores').delete().eq('id', id)
    if (!error) {
      setMensaje({ tipo: 'ok', texto: `Jugador ${nombre} eliminado.` })
      await cargarDatos()
    }
  }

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

  async function crearEvento(e: React.FormEvent) {
    e.preventDefault()
    setMensaje(null)

    const { error } = await supabase.from('eventos_calendario').insert({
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
    })

    if (error) {
      setMensaje({ tipo: 'error', texto: `Error al crear evento: ${error.message}` })
      return
    }

    setEvTitulo('')
    setEvPrecio('')
    setEvEnlace('')
    setEvNotas('')
    setMensaje({ tipo: 'ok', texto: 'Evento publicado en el calendario de la Región de Murcia.' })
    await cargarDatos()
  }

  async function eliminarEvento(id: string, titulo: string) {
    if (!confirm(`¿Eliminar el evento "${titulo}"?`)) return
    const { error } = await supabase.from('eventos_calendario').delete().eq('id', id)
    if (!error) {
      setMensaje({ tipo: 'ok', texto: 'Evento eliminado.' })
      await cargarDatos()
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
            <p className="text-xs text-slate-400">Play Región de Murcia • Acceso restringido</p>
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

  // PANEL PRIVADO AUTENTICADO
  return (
    <div className="space-y-6">
      {/* Cabecera Admin */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Panel de Administración</h1>
          <p className="text-xs text-slate-400">Conectado como {usuarioEmail}</p>
        </div>

        <button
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

      {/* PESTAÑA 1: JUGADORES Y TDF */}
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

          {/* LISTADO RÁPIDO PARA EDITAR EQUIPOS / MUNICIPIOS */}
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
                    <th className="py-2 pr-3 text-right">CP (Sync)</th>
                    <th className="py-2 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {jugadoresFiltrados.map((j) => (
                    <tr key={j.id} className="hover:bg-slate-900/50">
                      <td className="py-2.5 pr-3 font-semibold text-white">{j.nombre}</td>
                      <td className="py-2.5 pr-3 text-amber-300/90">
                        {j.nombre_pokemon || j.nombre}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-400">{j.municipio || '—'}</td>
                      <td className="py-2.5 pr-3 text-red-300 font-semibold">{j.equipo || '—'}</td>
                      <td className="py-2.5 pr-3 text-right font-bold text-white">
                        {j.cp_oficiales}
                      </td>
                      <td className="py-2.5 text-right space-x-2">
                        <button
                          onClick={() => cargarJugadorEnForm(j)}
                          className="inline-flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-amber-500/20 hover:text-amber-300"
                        >
                          <Pencil className="h-3 w-3" /> Editar
                        </button>
                        <button
                          onClick={() => eliminarJugador(j.id, j.nombre)}
                          className="inline-flex items-center rounded bg-slate-800 p-1 text-slate-400 hover:bg-red-950 hover:text-red-400"
                          title="Eliminar"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 2: CALENDARIO */}
      {tab === 'calendario' && (
        <div className="space-y-6">
          <ImportarEventosJson />

          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={crearEvento}
              className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0F1522] p-5 space-y-3"
            >
              <h2 className="text-sm font-extrabold text-white">Publicar nuevo evento</h2>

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
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Tipo *</label>
                  <select
                    value={evTipo}
                    onChange={(e) => setEvTipo(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    <option>Copa de Liga</option>
                    <option>Desafío de Liga</option>
                    <option>Liga</option>
                    <option>Prelanzamiento</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Fecha *</label>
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
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Hora</label>
                  <input
                    type="text"
                    value={evHora}
                    onChange={(e) => setEvHora(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Formato</label>
                  <input
                    type="text"
                    value={evFormato}
                    onChange={(e) => setEvFormato(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Precio</label>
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

              <button
                type="submit"
                className="w-full rounded-xl bg-red-700 py-2.5 text-xs font-extrabold text-white hover:bg-red-600"
              >
                Publicar en Calendario
              </button>
            </form>

            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0F1522] p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-white">
                Eventos publicados ({eventos.length})
              </h2>
              <div className="space-y-2 max-h-[520px] overflow-y-auto">
                {eventos.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-bold text-amber-400 mr-2">{ev.fecha}</span>
                      <span className="font-semibold text-white">{ev.titulo}</span>
                      <p className="text-[11px] text-slate-400">
                        {ev.tipo} • {ev.tienda} ({ev.municipio})
                      </p>
                    </div>
                    <button
                      onClick={() => eliminarEvento(ev.id, ev.titulo)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-950 hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}