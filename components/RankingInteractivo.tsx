'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  Search,
  Trophy,
  Users,
  Shield,
  Scale,
  ChevronLeft,
  ChevronRight,
  Info,
} from 'lucide-react'
import PerfilJugador from '@/components/PerfilJugador'
import ComparadorJugadores from '@/components/ComparadorJugadores'
import type { Equipo, HistorialCP, Jugador } from '@/types/database'

const TEMPORADAS = ['23/24', '24/25', '25/26', '26/27']
const TEMPORADA_ACTUAL = '26/27'

type ResumenHistorialPasado = Pick<
  HistorialCP,
  'jugador_id' | 'temporada' | 'fecha' | 'cp' | 'pp' | 'rank_es'
>

function ordenarJugadores(lista: Jugador[]) {
  return [...lista].sort((a, b) => {
    if (b.cp_oficiales !== a.cp_oficiales) return b.cp_oficiales - a.cp_oficiales
    if (b.puntos_regionales !== a.puntos_regionales) {
      return b.puntos_regionales - a.puntos_regionales
    }
    const rankA = a.rank_es && a.rank_es > 0 ? a.rank_es : Number.MAX_SAFE_INTEGER
    const rankB = b.rank_es && b.rank_es > 0 ? b.rank_es : Number.MAX_SAFE_INTEGER
    if (rankA !== rankB) return rankA - rankB
    return a.nombre.localeCompare(b.nombre, 'es')
  })
}

interface RankingInteractivoProps {
  jugadores: Jugador[]
  equipos?: Equipo[]
  perfilInicialId?: string | null
  compararInicialId?: string | null
  historialInicial?: HistorialCP[]
  historialPasadas?: ResumenHistorialPasado[]
}

export default function RankingInteractivo({
  jugadores,
  equipos = [],
  perfilInicialId = null,
  compararInicialId = null,
  historialInicial = [],
  historialPasadas = [],
}: RankingInteractivoProps) {
  const [temporadaIdx, setTemporadaIdx] = useState(TEMPORADAS.length - 1)
  const [busqueda, setBusqueda] = useState('')
  const [equipoFiltro, setEquipoFiltro] = useState<string | null>(null)
  const [perfilActivoId, setPerfilActivoId] = useState<string | null>(perfilInicialId)
  const [compararActivoId, setCompararActivoId] = useState<string | null>(
    compararInicialId
  )

  useEffect(() => {
    function manejarPopState() {
      const params = new URLSearchParams(window.location.search)
      setPerfilActivoId(params.get('perfil'))
      setCompararActivoId(params.get('comparar'))
    }
    window.addEventListener('popstate', manejarPopState)
    return () => window.removeEventListener('popstate', manejarPopState)
  }, [])

  const mapaEscudos = useMemo(() => {
    const mapa = new Map<string, string>()
    for (const eq of equipos) {
      if (eq.escudo_url) {
        mapa.set(eq.nombre.trim().toLowerCase(), eq.escudo_url)
      }
    }
    return mapa
  }, [equipos])

  function obtenerEscudo(nombreEquipo: string | null) {
    if (!nombreEquipo) return null
    return mapaEscudos.get(nombreEquipo.trim().toLowerCase()) || null
  }

  function elegirRivalPorDefecto(jugadorId: string) {
    const actualOrdenado = ordenarJugadores(
      jugadores.filter((j) => !j.temporada || j.temporada === TEMPORADA_ACTUAL)
    )
    const rival =
      actualOrdenado.find((j) => j.id !== jugadorId) ||
      jugadores.find((j) => j.id !== jugadorId)
    return rival ? rival.id : jugadorId
  }

  function abrirPerfil(jugadorId: string) {
    setPerfilActivoId(jugadorId)
    setCompararActivoId(null)
    if (typeof window !== 'undefined') {
      window.history.pushState(
        null,
        '',
        `/ranking?perfil=${encodeURIComponent(jugadorId)}`
      )
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function abrirComparador(idA: string, idB: string) {
    setPerfilActivoId(idA)
    setCompararActivoId(idB)
    if (typeof window !== 'undefined') {
      window.history.pushState(
        null,
        '',
        `/ranking?perfil=${encodeURIComponent(idA)}&comparar=${encodeURIComponent(idB)}`
      )
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  function cerrarTodo() {
    setPerfilActivoId(null)
    setCompararActivoId(null)
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/ranking')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const temporadaActual = TEMPORADAS[temporadaIdx]

  const jugadoresTemporada = useMemo(() => {
    if (temporadaActual === TEMPORADA_ACTUAL) {
      const filtradosTemp = jugadores.filter(
        (j) => !j.temporada || j.temporada === TEMPORADA_ACTUAL
      )
      return ordenarJugadores(filtradosTemp)
    }

    const cierrePorJugador = new Map<string, ResumenHistorialPasado>()
    for (const h of historialPasadas) {
      if (h.temporada !== temporadaActual) continue
      const prev = cierrePorJugador.get(h.jugador_id)
      if (!prev || h.fecha >= prev.fecha) {
        cierrePorJugador.set(h.jugador_id, h)
      }
    }

    const listaHistorica: Jugador[] = []
    for (const j of jugadores) {
      const snap = cierrePorJugador.get(j.id)
      if (snap) {
        listaHistorica.push({
          ...j,
          cp_oficiales: snap.cp,
          puntos_regionales: snap.pp,
          rank_es: snap.rank_es,
          ultimo_cambio_cp: 0,
          temporada: temporadaActual,
        })
      } else if (j.temporada === temporadaActual) {
        listaHistorica.push(j)
      }
    }

    return ordenarJugadores(listaHistorica)
  }, [jugadores, historialPasadas, temporadaActual])

  const jugadorActivo = useMemo(() => {
    if (!perfilActivoId) return null
    return jugadores.find((j) => j.id === perfilActivoId) ?? null
  }, [jugadores, perfilActivoId])

  // VISTA COMPARADOR
  if (jugadorActivo && compararActivoId && jugadores.length >= 2) {
    return (
      <ComparadorJugadores
        jugadores={jugadores}
        equipos={equipos}
        historialPasadas={historialPasadas}
        jugadorAId={jugadorActivo.id}
        jugadorBId={compararActivoId}
        onCambiarJugadores={(a, b) => abrirComparador(a, b)}
        onVolverPerfil={(id) => abrirPerfil(id)}
        onVolverRanking={cerrarTodo}
      />
    )
  }

  // VISTA PERFIL
  if (jugadorActivo) {
    const tempDelJugador = jugadorActivo.temporada || TEMPORADA_ACTUAL
    const listaSuTemporada = ordenarJugadores(
      jugadores.filter((j) => !j.temporada || j.temporada === tempDelJugador)
    )
    const posMurcia =
      listaSuTemporada.findIndex((j) => j.id === jugadorActivo.id) + 1 || 1

    return (
      <PerfilJugador
        key={jugadorActivo.id}
        jugador={jugadorActivo}
        escudoUrl={obtenerEscudo(jugadorActivo.equipo)}
        posMurcia={posMurcia}
        totalJugadoresMurcia={listaSuTemporada.length}
        historialInicial={
          jugadorActivo.id === perfilInicialId ? historialInicial : undefined
        }
        onVolver={cerrarTodo}
        onComparar={
          jugadores.length >= 2
            ? () =>
                abrirComparador(
                  jugadorActivo.id,
                  elegirRivalPorDefecto(jugadorActivo.id)
                )
            : undefined
        }
      />
    )
  }

  // Agrupación automática de Ranking de Equipos
  const rankingEquipos = (() => {
    const mapa: Record<string, { nombre: string; miembros: number; cpTotal: number }> = {}
    for (const j of jugadoresTemporada) {
      if (!j.equipo || !j.equipo.trim()) continue
      const eq = j.equipo.trim()
      if (!mapa[eq]) {
        mapa[eq] = { nombre: eq, miembros: 0, cpTotal: 0 }
      }
      mapa[eq].miembros += 1
      mapa[eq].cpTotal += j.cp_oficiales
    }
    return Object.values(mapa).sort((a, b) => b.cpTotal - a.cpTotal)
  })()

  const jugadoresVisibles = jugadoresTemporada.filter((j) => {
    if (equipoFiltro && j.equipo?.trim() !== equipoFiltro) return false
    const q = busqueda.toLowerCase().trim()
    if (!q) return true
    return (
      j.nombre.toLowerCase().includes(q) ||
      (j.nombre_pokemon && j.nombre_pokemon.toLowerCase().includes(q)) ||
      j.player_id.toLowerCase().includes(q) ||
      (j.municipio && j.municipio.toLowerCase().includes(q)) ||
      (j.equipo && j.equipo.toLowerCase().includes(q))
    )
  })

  return (
    <div className="space-y-6">
      {/* Cabecera Región + Selector de Temporada */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-4">
          <span className="border-b-2 border-amber-400 pb-1 text-sm font-extrabold text-white">
            Región de Murcia • Masters
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Temporada
          </span>
          <div className="inline-flex items-center rounded-xl border border-slate-800 bg-[#0F1522] p-1">
            <button
              type="button"
              onClick={() => setTemporadaIdx((i) => Math.max(0, i - 1))}
              disabled={temporadaIdx === 0}
              className="rounded-lg p-1 text-slate-400 hover:text-white disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2.5 text-xs font-extrabold text-white">
              {temporadaActual}
            </span>
            <button
              type="button"
              onClick={() =>
                setTemporadaIdx((i) => Math.min(TEMPORADAS.length - 1, i + 1))
              }
              disabled={temporadaIdx === TEMPORADAS.length - 1}
              className="rounded-lg p-1 text-slate-400 hover:text-white disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Aviso informativo superior */}
      <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200/90">
        <Info className="h-4 w-4 shrink-0 text-amber-400" />
        <span>
          {temporadaActual === TEMPORADA_ACTUAL
            ? 'Clasificación regional de jugadores Masters que compiten habitualmente en tiendas de la Región de Murcia. Pulsa sobre cualquier jugador para ver su perfil y evolución.'
            : `Histórico oficial de cierre de la temporada ${temporadaActual} para los jugadores actuales del ranking regional.`}
        </span>
      </div>

      {/* RANKING DE EQUIPOS */}
      {rankingEquipos.length > 0 && (
        <section className="rounded-2xl border border-slate-800/90 bg-[#0F1522] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
              <Trophy className="h-4 w-4 text-amber-400" />
              <span>Ranking de Equipos</span>
            </div>
            {equipoFiltro && (
              <button
                type="button"
                onClick={() => setEquipoFiltro(null)}
                className="text-xs font-semibold text-amber-400 hover:text-amber-300"
              >
                Quitar filtro ({equipoFiltro})
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {rankingEquipos.map((eq, idx) => {
              const pos = idx + 1
              const seleccionado = equipoFiltro === eq.nombre
              const escudoEq = obtenerEscudo(eq.nombre)
              const badgeColor =
                pos === 1
                  ? 'bg-amber-400 text-slate-950'
                  : pos === 2
                  ? 'bg-red-600 text-white'
                  : pos === 3
                  ? 'bg-amber-700 text-white'
                  : 'bg-slate-800 text-slate-300'

              return (
                <button
                  type="button"
                  key={eq.nombre}
                  onClick={() => setEquipoFiltro(seleccionado ? null : eq.nombre)}
                  className={`relative flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all ${
                    seleccionado
                      ? 'border-amber-400 bg-red-950/40'
                      : 'border-slate-800 bg-[#131B2E] hover:border-slate-700'
                  }`}
                >
                  <span
                    className={`absolute left-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded text-[10px] font-black ${badgeColor}`}
                  >
                    {pos}
                  </span>

                  {escudoEq ? (
                    <div className="ml-3 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-700/80 bg-[#0B1120] p-1.5 overflow-hidden">
                      <img
                        src={escudoEq}
                        alt={eq.nombre}
                        crossOrigin="anonymous"
                        className="h-full w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="ml-3 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-red-800/60 bg-gradient-to-br from-red-900/70 to-slate-900 text-sm font-black text-amber-400">
                      {eq.nombre.slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-white">{eq.nombre}</p>
                    <p className="text-[11px] text-slate-400">
                      {eq.miembros} {eq.miembros === 1 ? 'jugador' : 'jugadores'}
                    </p>
                    <p className="mt-0.5 text-xs font-extrabold text-amber-400">
                      {eq.cpTotal} CP
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* Buscador + Botón Comparar + Contador de jugadores */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar jugador, equipo o municipio..."
            className="w-full rounded-xl border border-slate-800 bg-[#0F1522] py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-amber-500/50 focus:outline-none"
          />
        </div>

        {jugadoresTemporada.length >= 2 && (
          <button
            type="button"
            onClick={() =>
              abrirComparador(jugadoresTemporada[0].id, jugadoresTemporada[1].id)
            }
            className="inline-flex items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3.5 py-2.5 text-xs font-bold text-sky-300 hover:bg-sky-500/25 transition-colors"
          >
            <Scale className="h-4 w-4" />
            <span>Comparar</span>
          </button>
        )}

        <div className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0F1522] px-4 py-2.5 text-xs font-bold text-slate-300">
          <Users className="h-4 w-4 text-amber-400" />
          <span>
            {jugadoresVisibles.length}{' '}
            {jugadoresVisibles.length === 1 ? 'jugador' : 'jugadores'}
          </span>
        </div>
      </div>

      {/* LISTA DE JUGADORES */}
      <div className="space-y-2">
        {jugadoresVisibles.length > 0 ? (
          jugadoresVisibles.map((jugador) => {
            const posReal =
              jugadoresTemporada.findIndex((x) => x.id === jugador.id) + 1
            const escudoJugador = obtenerEscudo(jugador.equipo)
            const rankStyle =
              posReal === 1
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                : posReal === 2
                ? 'border-slate-400/40 bg-slate-400/15 text-slate-200'
                : posReal === 3
                ? 'border-orange-500/40 bg-orange-500/15 text-orange-300'
                : 'border-slate-800 bg-slate-900 text-slate-400'

            return (
              <button
                type="button"
                key={jugador.id}
                onClick={() => abrirPerfil(jugador.id)}
                className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#0F1522] px-4 py-3 text-left hover:border-amber-500/40 hover:bg-[#131B2E] transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-xs font-extrabold ${rankStyle}`}
                  >
                    {posReal}
                  </span>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-bold text-white group-hover:text-amber-200 transition-colors sm:text-base">
                        {jugador.nombre}
                      </p>
                      {jugador.municipio && (
                        <span className="hidden sm:inline-block rounded bg-slate-800/90 px-2 py-0.5 text-[10px] font-semibold text-slate-400">
                          {jugador.municipio}
                        </span>
                      )}
                      {jugador.rank_es && jugador.rank_es > 0 && (
                        <span className="hidden sm:inline-block rounded border border-sky-500/30 bg-sky-950/50 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                          ES #{jugador.rank_es}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 sm:hidden">
                      {jugador.municipio && (
                        <span className="text-[11px] text-slate-500">
                          {jugador.municipio}
                        </span>
                      )}
                      {jugador.rank_es && jugador.rank_es > 0 && (
                        <span className="rounded border border-sky-500/30 bg-sky-950/50 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                          ES #{jugador.rank_es}
                        </span>
                      )}
                      {jugador.equipo && (
                        <span className="inline-flex items-center gap-1 rounded border border-red-900/50 bg-red-950/50 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
                          {escudoJugador ? (
                            <img
                              src={escudoJugador}
                              alt={jugador.equipo}
                              crossOrigin="anonymous"
                              className="h-3 w-3 rounded-xs object-contain"
                            />
                          ) : (
                            <Shield className="h-2.5 w-2.5 text-amber-400" />
                          )}
                          {jugador.equipo}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 sm:gap-4">
                  {jugador.equipo && (
                    <span className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-red-900/50 bg-red-950/50 px-2.5 py-1 text-xs font-bold text-red-300">
                      {escudoJugador ? (
                        <img
                          src={escudoJugador}
                          alt={jugador.equipo}
                          crossOrigin="anonymous"
                          className="h-4 w-4 rounded-xs object-contain"
                        />
                      ) : (
                        <Shield className="h-3.5 w-3.5 text-amber-400" />
                      )}
                      {jugador.equipo}
                    </span>
                  )}

                  <div className="text-right">
                    <div className="flex items-baseline justify-end gap-2">
                      <span className="text-lg font-black text-white">
                        {jugador.cp_oficiales}
                        <span className="ml-0.5 text-[10px] font-bold text-slate-400">
                          CP
                        </span>
                      </span>
                      {jugador.puntos_regionales > 0 && (
                        <span className="text-xs font-semibold text-slate-400">
                          {jugador.puntos_regionales}
                          <span className="ml-0.5 text-[10px] text-slate-500">
                            PP
                          </span>
                        </span>
                      )}
                    </div>
                    {jugador.ultimo_cambio_cp > 0 && (
                      <span className="block text-[11px] font-bold text-emerald-400">
                        +{jugador.ultimo_cambio_cp}
                      </span>
                    )}
                  </div>

                  <ChevronRight className="hidden h-4 w-4 text-slate-600 group-hover:text-amber-400 transition-colors sm:block" />
                </div>
              </button>
            )
          })
        ) : (
          <div className="rounded-2xl border border-slate-800 bg-[#0F1522]/60 py-12 text-center text-sm text-slate-400">
            No hay jugadores registrados todavía en la temporada {temporadaActual}.
          </div>
        )}
      </div>
    </div>
  )
}
