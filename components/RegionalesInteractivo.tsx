'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  Shield,
  Trophy,
  Users,
} from 'lucide-react'
import BannerMazo from '@/components/BannerMazo'
import type {
  Equipo,
  Jugador,
  MazoArte,
  Regional,
  ResultadoRegional,
} from '@/types/database'

const TEMPORADAS_FILTRO = ['Todos', '26/27', '25/26']

function formatearFechaLarga(fechaISO: string) {
  const fecha = new Date(`${fechaISO}T12:00:00Z`)
  if (Number.isNaN(fecha.getTime())) return fechaISO
  return fecha.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function estiloBadgeTipo(tipo: string) {
  const t = tipo.toLowerCase()
  if (t.includes('international')) {
    return 'border-sky-500/40 bg-sky-500/15 text-sky-300'
  }
  if (t.includes('special')) {
    return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
  }
  if (t.includes('world')) {
    return 'border-amber-400/50 bg-amber-400/15 text-amber-300'
  }
  return 'border-red-800/60 bg-red-950/60 text-red-200'
}

interface RegionalesInteractivoProps {
  regionales: Regional[]
  resultados: ResultadoRegional[]
  jugadores: Jugador[]
  equipos: Equipo[]
  mazosArte?: MazoArte[]
}

export default function RegionalesInteractivo({
  regionales,
  resultados,
  jugadores,
  equipos,
  mazosArte = [],
}: RegionalesInteractivoProps) {
  const [temporada, setTemporada] = useState<string>('Todos')

  const mapaJugadores = useMemo(() => {
    const mapa = new Map<string, Jugador>()
    for (const j of jugadores) mapa.set(j.id, j)
    return mapa
  }, [jugadores])

  const mapaEscudos = useMemo(() => {
    const mapa = new Map<string, string>()
    for (const eq of equipos) {
      if (eq.escudo_url) {
        mapa.set(eq.nombre.trim().toLowerCase(), eq.escudo_url)
      }
    }
    return mapa
  }, [equipos])

  const mapaArtes = useMemo(() => {
    const mapa = new Map<string, MazoArte>()
    for (const a of mazosArte) {
      if (a.mazo_slug) mapa.set(a.mazo_slug, a)
    }
    return mapa
  }, [mazosArte])

  const resultadosPorRegional = useMemo(() => {
    const mapa = new Map<string, ResultadoRegional[]>()
    for (const r of resultados) {
      if (!mapaJugadores.has(r.jugador_id)) continue
      if (!mapa.has(r.regional_id)) mapa.set(r.regional_id, [])
      mapa.get(r.regional_id)!.push(r)
    }
    for (const lista of mapa.values()) {
      lista.sort((a, b) => a.posicion - b.posicion)
    }
    return mapa
  }, [resultados, mapaJugadores])

  const regionalesConParticipacion = useMemo(() => {
    return regionales
      .filter((reg) => (resultadosPorRegional.get(reg.id)?.length || 0) > 0)
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
  }, [regionales, resultadosPorRegional])

  const regionalesVisibles = useMemo(() => {
    if (temporada === 'Todos') return regionalesConParticipacion
    return regionalesConParticipacion.filter((r) => r.temporada === temporada)
  }, [regionalesConParticipacion, temporada])

  const [abiertosIds, setAbiertosIds] = useState<string[]>(() =>
    regionalesConParticipacion.length > 0
      ? [regionalesConParticipacion[0].id]
      : []
  )

  const jugadoresUnicosVisibles = useMemo(() => {
    const set = new Set<string>()
    for (const reg of regionalesVisibles) {
      const lista = resultadosPorRegional.get(reg.id) || []
      for (const r of lista) set.add(r.jugador_id)
    }
    return set.size
  }, [regionalesVisibles, resultadosPorRegional])

  function alternarRegional(id: string) {
    setAbiertosIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Cabecera */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-1.5">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-amber-400">
            Historial • Pokémon TCG Europa
          </p>
          <h1 className="text-3xl font-black tracking-tight text-white">
            Regionales
          </h1>
          <p className="text-xs text-slate-400">
            Actuaciones europeas (Regionals, Special Events e IC) de jugadores del ranking de la Región de Murcia.
          </p>
        </div>

        <div className="flex items-center gap-5">
          <div className="text-right">
            <p className="text-2xl font-black text-white">
              {regionalesVisibles.length}
            </p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {regionalesVisibles.length === 1 ? 'Evento' : 'Eventos'}
            </p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-black text-amber-400">
              {jugadoresUnicosVisibles}
            </p>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              {jugadoresUnicosVisibles === 1 ? 'Jugador' : 'Jugadores'}
            </p>
          </div>
        </div>
      </div>

      {/* Selector de Temporada */}
      <div className="flex flex-wrap items-center gap-2">
        {TEMPORADAS_FILTRO.map((t) => {
          const activa = temporada === t
          return (
            <button
              key={t}
              type="button"
              onClick={() => setTemporada(t)}
              className={`rounded-full px-4 py-1.5 text-xs font-extrabold transition-colors ${
                activa
                  ? 'bg-red-700 text-white border border-amber-400/50'
                  : 'border border-slate-800 bg-[#0F1522] text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              {t}
            </button>
          )
        })}
      </div>

      {/* Lista de eventos */}
      {regionalesVisibles.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0F1522]/70 py-14 px-6 text-center space-y-2">
          <Globe className="mx-auto h-8 w-8 text-slate-600" />
          <p className="text-sm font-bold text-slate-300">
            No hay participaciones registradas todavía
            {temporada === 'Todos' ? '.' : ` en la temporada ${temporada}.`}
          </p>
          <p className="text-xs text-slate-500">
            En cuanto se ejecute la sincronización desde GitHub Actions aparecerán aquí los resultados europeos.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {regionalesVisibles.map((reg) => {
            const lista = resultadosPorRegional.get(reg.id) || []
            const abierto = abiertosIds.includes(reg.id)

            return (
              <section
                key={reg.id}
                className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0F1522] transition-colors hover:border-slate-700"
              >
                <button
                  type="button"
                  onClick={() => alternarRegional(reg.id)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    {reg.logo_url ? (
                      <div className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-[#0B1120] p-1.5">
                        <img
                          src={reg.logo_url}
                          alt={reg.tipo}
                          className="h-full w-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-red-900/50 bg-red-950/40">
                        <Trophy className="h-5 w-5 text-amber-400" />
                      </div>
                    )}

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${estiloBadgeTipo(
                            reg.tipo
                          )}`}
                        >
                          {reg.tipo}
                        </span>
                        {reg.pais && (
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                            {reg.pais}
                          </span>
                        )}
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          {formatearFechaLarga(reg.fecha)}
                        </span>
                      </div>
                      <h2 className="truncate text-base font-extrabold text-white sm:text-lg">
                        {reg.nombre}
                      </h2>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <p className="text-xl font-black text-sky-300 leading-none">
                        {lista.length}
                      </p>
                      <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-slate-500">
                        {lista.length === 1 ? 'Asistente' : 'Asistentes'}
                      </p>
                    </div>
                    {abierto ? (
                      <ChevronUp className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {abierto && (
                  <div className="border-t border-slate-800/80 bg-[#0B101B] px-4 py-3.5 sm:px-5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 px-1">
                      <span>Clasificación Región de Murcia</span>
                      <a
                        href={`https://labs.limitlesstcg.com/${reg.labs_id}/standings?c=ES`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-slate-400 hover:text-amber-300 transition-colors"
                      >
                        Ver en Limitless Labs
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>

                    {lista.map((r) => {
                      const j = mapaJugadores.get(r.jugador_id)
                      if (!j) return null
                      const escudo = j.equipo
                        ? mapaEscudos.get(j.equipo.trim().toLowerCase()) || null
                        : null
                      const arte = r.mazo_slug
                        ? mapaArtes.get(r.mazo_slug) || null
                        : null

                      return (
                        <div
                          key={r.id}
                          className="flex flex-col gap-3 rounded-xl border border-slate-800/90 bg-[#0F1522] px-4 py-3 lg:flex-row lg:items-center lg:justify-between"
                        >
                          {/* Puesto + Jugador */}
                          <div className="flex items-center gap-3.5 min-w-0 lg:flex-1">
                            <div className="w-16 shrink-0 text-center">
                              <p className="text-base font-black text-sky-300 leading-none">
                                #{r.posicion}
                              </p>
                              <p className="mt-1 text-[9px] font-bold uppercase text-slate-500">
                                {r.dia2 ? (
                                  <span className="text-amber-400">Día 2</span>
                                ) : (
                                  'Puesto'
                                )}
                              </p>
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-white">
                                {j.nombre}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                                {j.equipo && (
                                  <span className="inline-flex items-center gap-1 font-semibold text-red-300">
                                    {escudo ? (
                                      <img
                                        src={escudo}
                                        alt={j.equipo}
                                        className="h-3.5 w-3.5 rounded-xs object-contain"
                                      />
                                    ) : (
                                      <Shield className="h-3 w-3 text-amber-400" />
                                    )}
                                    {j.equipo}
                                  </span>
                                )}
                                {j.municipio && (
                                  <span className="inline-flex items-center gap-1 text-slate-500">
                                    <Users className="h-3 w-3" />
                                    {j.municipio}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Banner del Mazo + Nombre / Enlace a Decklist */}
                          <div className="flex items-center gap-3 lg:w-80 shrink-0 min-w-0">
                            {r.decklist_url ? (
                              <a
                                href={r.decklist_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="shrink-0 transition-transform hover:scale-[1.03]"
                                title={`Ver lista de ${r.mazo || 'este mazo'} en Limitless Labs`}
                              >
                                <BannerMazo
                                  nombre={r.mazo}
                                  arte={arte}
                                  sprites={r.mazo_sprites}
                                />
                              </a>
                            ) : (
                              <BannerMazo
                                nombre={r.mazo}
                                arte={arte}
                                sprites={r.mazo_sprites}
                              />
                            )}

                            <div className="min-w-0 flex-1">
                              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                                Mazo
                              </p>
                              {r.decklist_url ? (
                                <a
                                  href={r.decklist_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex max-w-full items-center gap-1 text-xs font-bold text-amber-300 hover:underline"
                                >
                                  <span className="truncate">
                                    {r.mazo || 'Ver lista'}
                                  </span>
                                  <ExternalLink className="h-3 w-3 shrink-0" />
                                </a>
                              ) : (
                                <p className="truncate text-xs font-bold text-slate-300">
                                  {r.mazo || 'Desconocido'}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Resultado + Ver perfil */}
                          <div className="flex items-center justify-between gap-4 lg:justify-end shrink-0 border-t border-slate-800/70 pt-2 lg:border-t-0 lg:pt-0">
                            <div className="text-left lg:text-right">
                              <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                                Resultado
                              </p>
                              <p className="font-mono text-sm font-black text-white">
                                {r.record || '—'}
                              </p>
                            </div>

                            <Link
                              href={`/ranking?perfil=${encodeURIComponent(j.id)}`}
                              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-slate-200 hover:border-amber-500/50 hover:text-amber-300 transition-colors whitespace-nowrap"
                            >
                              Ver perfil →
                            </Link>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}

      {/* Atribución */}
      <p className="pb-6 text-center text-[11px] text-slate-500">
        Datos de clasificaciones, listas e imágenes de cartas obtenidos de{' '}
        <a
          href="https://labs.limitlesstcg.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-slate-400 underline hover:text-amber-300"
        >
          Limitless Labs
        </a>
        . Los resultados pueden sufrir pequeñas variaciones respecto a las clasificaciones oficiales.
      </p>
    </div>
  )
}
