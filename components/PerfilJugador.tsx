'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  Award,
  Check,
  Copy,
  Download,
  MapPin,
  Scale,
  Share2,
  Shield,
  TrendingUp,
  Trophy,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { generarTarjetaPerfilBlob } from '@/lib/tarjetaPerfil'
import type { HistorialCP, Jugador } from '@/types/database'

const MESES_CORTOS = [
  'ENE',
  'FEB',
  'MAR',
  'ABR',
  'MAY',
  'JUN',
  'JUL',
  'AGO',
  'SEPT',
  'OCT',
  'NOV',
  'DIC',
]

interface PuntoMensual {
  clave: string
  ym: string
  mesCorto: string
  anio: string
  etiqueta: string
  temporada: string
  cp: number
  pp: number
  rank_es: number | null
  delta: number | null
}

function parseMesEtiqueta(ym: string) {
  const [anioStr, mesStr] = ym.split('-')
  const mesIdx = Math.max(0, Math.min(11, Number(mesStr) - 1))
  const mesCorto = MESES_CORTOS[mesIdx] || ym
  const anioCorto = (anioStr || '').slice(-2)
  return { mesCorto, anio: anioStr || '', etiqueta: `${mesCorto} ${anioCorto}` }
}

function agruparPorMes(registros: HistorialCP[], modoTodos: boolean): PuntoMensual[] {
  if (registros.length === 0) return []

  const ordenados = [...registros].sort((a, b) => a.fecha.localeCompare(b.fecha))
  const mapa = new Map<string, HistorialCP>()

  for (const reg of ordenados) {
    const ym = reg.fecha.slice(0, 7)
    const clave = modoTodos ? `${reg.temporada}|${ym}` : ym
    mapa.set(clave, reg)
  }

  const entradas = Array.from(mapa.entries()).sort((a, b) =>
    a[1].fecha.localeCompare(b[1].fecha)
  )

  return entradas.map(([clave, reg], idx) => {
    const ym = reg.fecha.slice(0, 7)
    const { mesCorto, anio, etiqueta } = parseMesEtiqueta(ym)
    let delta: number | null = null

    if (idx > 0) {
      const anterior = entradas[idx - 1][1]
      if (!modoTodos || anterior.temporada === reg.temporada) {
        delta = reg.cp - anterior.cp
      }
    }

    return {
      clave,
      ym,
      mesCorto,
      anio,
      etiqueta,
      temporada: reg.temporada,
      cp: reg.cp,
      pp: reg.pp,
      rank_es: reg.rank_es,
      delta,
    }
  })
}

interface PerfilJugadorProps {
  jugador: Jugador
  escudoUrl?: string | null
  posMurcia: number
  totalJugadoresMurcia: number
  historialInicial?: HistorialCP[]
  onVolver: () => void
  onComparar?: () => void
}

export default function PerfilJugador({
  jugador,
  escudoUrl = null,
  posMurcia,
  totalJugadoresMurcia,
  historialInicial,
  onVolver,
  onComparar,
}: PerfilJugadorProps) {
  const supabase = useMemo(() => createClient(), [])
  const temporadaJugador = jugador.temporada || '26/27'

  const [historial, setHistorial] = useState<HistorialCP[]>(historialInicial ?? [])
  const [cargandoHistorial, setCargandoHistorial] = useState(
    historialInicial === undefined
  )
  const [temporadaSeleccionada, setTemporadaSeleccionada] = useState<string>(
    temporadaJugador
  )
  const [mesActivoIdx, setMesActivoIdx] = useState<number | null>(null)
  const [copiado, setCopiado] = useState(false)
  const [generandoTarjeta, setGenerandoTarjeta] = useState(false)
  const [avisoTarjeta, setAvisoTarjeta] = useState<string | null>(null)

  useEffect(() => {
    if (historialInicial !== undefined) return

    let cancelado = false
    async function cargar() {
      const { data, error } = await supabase
        .from('historial_cp')
        .select('*')
        .eq('jugador_id', jugador.id)
        .order('fecha', { ascending: true })

      if (!cancelado) {
        if (!error && data) {
          setHistorial(data as HistorialCP[])
        }
        setCargandoHistorial(false)
      }
    }

    cargar()
    return () => {
      cancelado = true
    }
  }, [historialInicial, jugador.id, supabase])

  const temporadasDisponibles = useMemo(() => {
    const set = new Set<string>([temporadaJugador])
    for (const h of historial) {
      if (h.temporada) set.add(h.temporada)
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [historial, temporadaJugador])

  const esModoTodos = temporadaSeleccionada === 'Todos'

  const registrosFiltrados = useMemo(() => {
    if (esModoTodos) return historial
    return historial.filter((h) => h.temporada === temporadaSeleccionada)
  }, [historial, temporadaSeleccionada, esModoTodos])

  const puntosMensuales = useMemo(
    () => agruparPorMes(registrosFiltrados, esModoTodos),
    [registrosFiltrados, esModoTodos]
  )

  const estadisticasGlobales = useMemo(() => {
    const ranks: number[] = []
    if (jugador.rank_es && jugador.rank_es > 0) ranks.push(jugador.rank_es)
    for (const h of historial) {
      if (h.rank_es && h.rank_es > 0) ranks.push(h.rank_es)
    }
    const mejorRankEs = ranks.length > 0 ? Math.min(...ranks) : null

    const maxCpPorTemp = new Map<string, number>()
    const maxPpPorTemp = new Map<string, number>()
    maxCpPorTemp.set(temporadaJugador, jugador.cp_oficiales)
    maxPpPorTemp.set(temporadaJugador, jugador.puntos_regionales)

    for (const h of historial) {
      const cpPrev = maxCpPorTemp.get(h.temporada) ?? 0
      if (h.cp > cpPrev) maxCpPorTemp.set(h.temporada, h.cp)

      const ppPrev = maxPpPorTemp.get(h.temporada) ?? 0
      if (h.pp > ppPrev) maxPpPorTemp.set(h.temporada, h.pp)
    }

    let mejorCpTemporada = { cp: jugador.cp_oficiales, temporada: temporadaJugador }
    let sumaCp = 0
    let sumaPp = 0

    for (const [temp, cpVal] of maxCpPorTemp.entries()) {
      sumaCp += cpVal
      if (cpVal > mejorCpTemporada.cp) {
        mejorCpTemporada = { cp: cpVal, temporada: temp }
      }
    }
    for (const ppVal of maxPpPorTemp.values()) {
      sumaPp += ppVal
    }

    return { mejorRankEs, mejorCpTemporada, sumaCp, sumaPp }
  }, [
    historial,
    jugador.cp_oficiales,
    jugador.puntos_regionales,
    jugador.rank_es,
    temporadaJugador,
  ])

  const mayorSubidaMensual = useMemo(() => {
    let max: { delta: number; etiqueta: string } | null = null
    for (const p of puntosMensuales) {
      if (p.delta !== null && p.delta > 0 && (!max || p.delta > max.delta)) {
        max = { delta: p.delta, etiqueta: p.etiqueta }
      }
    }
    return max
  }, [puntosMensuales])

  const ultimoHistTemp =
    registrosFiltrados.length > 0
      ? registrosFiltrados[registrosFiltrados.length - 1]
      : null

  const cpActual = esModoTodos
    ? estadisticasGlobales.sumaCp
    : temporadaSeleccionada === temporadaJugador
    ? jugador.cp_oficiales
    : ultimoHistTemp?.cp ?? 0

  const ppActual = esModoTodos
    ? estadisticasGlobales.sumaPp
    : temporadaSeleccionada === temporadaJugador
    ? jugador.puntos_regionales
    : ultimoHistTemp?.pp ?? 0

  const rankEsActual = esModoTodos
    ? estadisticasGlobales.mejorRankEs
    : temporadaSeleccionada === temporadaJugador
    ? jugador.rank_es ?? ultimoHistTemp?.rank_es ?? null
    : ultimoHistTemp?.rank_es ?? null

  const idxDestacado =
    mesActivoIdx !== null && mesActivoIdx < puntosMensuales.length
      ? mesActivoIdx
      : puntosMensuales.length - 1

  const puntoDestacado =
    idxDestacado >= 0 ? puntosMensuales[idxDestacado] : null

  const baseIniciales = (jugador.equipo || jugador.nombre || 'PM').trim()
  const partesNombre = baseIniciales.split(/\s+/).filter(Boolean)
  const iniciales =
    partesNombre.length >= 2
      ? (partesNombre[0][0] + partesNombre[1][0]).toUpperCase()
      : baseIniciales.slice(0, 2).toUpperCase()

  async function copiarEnlace() {
    if (typeof window === 'undefined') return
    const url = `${window.location.origin}/ranking?perfil=${encodeURIComponent(jugador.id)}`
    try {
      await navigator.clipboard.writeText(url)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      setAvisoTarjeta('No se pudo copiar el enlace automáticamente.')
    }
  }

  function prepararDatosTarjeta() {
    const fechaGeneracion = new Date().toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
    return {
      nombre: jugador.nombre,
      equipo: jugador.equipo,
      escudoUrl,
      municipio: jugador.municipio,
      temporadaLabel: temporadaSeleccionada,
      posMurcia,
      rankEs: rankEsActual,
      cp: cpActual,
      pp: ppActual,
      mejorRankEs: estadisticasGlobales.mejorRankEs,
      mejorCpTemporada: estadisticasGlobales.mejorCpTemporada,
      puntosMensuales: puntosMensuales.map((p) => ({
        etiqueta: p.etiqueta,
        cp: p.cp,
        delta: p.delta,
      })),
      fechaGeneracion,
    }
  }

  function nombreArchivoPNG() {
    const slug = jugador.nombre
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
    const tempSlug = temporadaSeleccionada.replace('/', '-')
    return `play-murcia-${slug || 'jugador'}-${tempSlug}.png`
  }

  function descargarBlob(blob: Blob, nombreArchivo: string) {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = nombreArchivo
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function manejarDescargaPNG() {
    setGenerandoTarjeta(true)
    setAvisoTarjeta(null)
    try {
      const blob = await generarTarjetaPerfilBlob(prepararDatosTarjeta())
      descargarBlob(blob, nombreArchivoPNG())
      setAvisoTarjeta('Tarjeta PNG descargada correctamente.')
      setTimeout(() => setAvisoTarjeta(null), 2600)
    } catch {
      setAvisoTarjeta('Error al generar la tarjeta PNG.')
    } finally {
      setGenerandoTarjeta(false)
    }
  }

  async function manejarCompartir() {
    setGenerandoTarjeta(true)
    setAvisoTarjeta(null)
    try {
      const blob = await generarTarjetaPerfilBlob(prepararDatosTarjeta())
      const nombreArchivo = nombreArchivoPNG()
      const file = new File([blob], nombreArchivo, { type: 'image/png' })

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            files: [file],
            title: `${jugador.nombre} — Play Región de Murcia`,
            text: `Perfil competitivo de ${jugador.nombre} en Play Región de Murcia`,
          })
          return
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') return
        }
      }

      descargarBlob(blob, nombreArchivo)
      setAvisoTarjeta(
        'Tu navegador no permite compartir archivos directo; tarjeta descargada.'
      )
      setTimeout(() => setAvisoTarjeta(null), 3200)
    } catch {
      setAvisoTarjeta('Error al compartir la tarjeta.')
    } finally {
      setGenerandoTarjeta(false)
    }
  }

  // Geometría de la gráfica SVG
  const svgW = 760
  const svgH = 225
  const padL = 44
  const padR = 44
  const padT = 32
  const padB = 42
  const plotW = svgW - padL - padR
  const plotH = svgH - padT - padB

  const maxCpGrafica = Math.max(...puntosMensuales.map((p) => p.cp), 10)
  const yMax = Math.max(Math.ceil((maxCpGrafica * 1.25) / 10) * 10, 10)

  const coords = puntosMensuales.map((p, i) => {
    const x =
      puntosMensuales.length === 1
        ? padL + plotW / 2
        : padL + (i / (puntosMensuales.length - 1)) * plotW
    const y = padT + plotH - (p.cp / yMax) * plotH
    return { x, y, punto: p, i }
  })

  const pathLinea =
    coords.length > 1
      ? coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ')
      : ''

  const pathArea =
    coords.length > 1
      ? `M ${coords[0].x} ${padT + plotH} ${coords
          .map((c) => `L ${c.x} ${c.y}`)
          .join(' ')} L ${coords[coords.length - 1].x} ${padT + plotH} Z`
      : ''

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Barra superior: Volver + Comparar + Compartir */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onVolver}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0F1522] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-slate-200 hover:border-amber-500/40 hover:text-amber-300 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {onComparar && (
            <button
              type="button"
              onClick={onComparar}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-300 hover:bg-sky-500/25 transition-colors"
            >
              <Scale className="h-3.5 w-3.5" />
              Comparar
            </button>
          )}

          <button
            type="button"
            onClick={copiarEnlace}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0F1522] px-3 py-2 text-xs font-bold text-slate-300 hover:border-slate-600 hover:text-white transition-colors"
          >
            {copiado ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Enlace copiado
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copiar enlace
              </>
            )}
          </button>

          <button
            type="button"
            disabled={generandoTarjeta}
            onClick={manejarDescargaPNG}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25 disabled:opacity-50 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            {generandoTarjeta ? 'Generando...' : 'Tarjeta PNG'}
          </button>

          <button
            type="button"
            disabled={generandoTarjeta}
            onClick={manejarCompartir}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-600 disabled:opacity-50 transition-colors"
          >
            <Share2 className="h-3.5 w-3.5" />
            Compartir
          </button>
        </div>
      </div>

      {avisoTarjeta && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/40 px-4 py-2 text-xs font-semibold text-emerald-300">
          {avisoTarjeta}
        </div>
      )}

      {/* Tarjeta Hero del Perfil + Logros Destacados */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-red-950/45 via-[#0F1522] to-[#0D1320] p-6 shadow-2xl">
        <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-red-700/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          {/* Identidad */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 border-amber-400/70 bg-[#0B1120] p-2.5 shadow-lg overflow-hidden sm:h-24 sm:w-24">
              {escudoUrl ? (
                <img
                  src={escudoUrl}
                  alt={jugador.equipo || jugador.nombre}
                  crossOrigin="anonymous"
                  className="h-full w-full object-contain"
                />
              ) : (
                <span className="text-2xl font-black text-amber-300">{iniciales}</span>
              )}
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
                {jugador.nombre}
              </h1>

              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                {jugador.equipo && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-800/60 bg-red-950/60 px-2.5 py-1 text-red-200">
                    {escudoUrl ? (
                      <img
                        src={escudoUrl}
                        alt={jugador.equipo}
                        crossOrigin="anonymous"
                        className="h-4 w-4 rounded-sm object-contain"
                      />
                    ) : (
                      <Shield className="h-3.5 w-3.5 text-amber-400" />
                    )}
                    {jugador.equipo}
                  </span>
                )}

                {jugador.municipio && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-slate-300">
                    <MapPin className="h-3.5 w-3.5 text-amber-400" />
                    {jugador.municipio}
                  </span>
                )}

                <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-300">
                  Masters
                </span>
              </div>
            </div>
          </div>

          {/* Logros destacados */}
          <div className="space-y-2">
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
              Logros destacados
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-amber-500/30 bg-slate-950/70 px-3 py-2.5 text-center">
                <Trophy className="mx-auto mb-1 h-4 w-4 text-amber-400" />
                <p className="text-sm font-black text-amber-300">TOP {posMurcia}</p>
                <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-400">
                  Murcia ({totalJugadoresMurcia})
                </p>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-slate-950/70 px-3 py-2.5 text-center">
                <TrendingUp className="mx-auto mb-1 h-4 w-4 text-emerald-400" />
                <p className="text-sm font-black text-emerald-300">
                  {estadisticasGlobales.mejorCpTemporada.cp} CP
                </p>
                <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-400">
                  Temp. {estadisticasGlobales.mejorCpTemporada.temporada}
                </p>
              </div>

              <div className="rounded-xl border border-sky-500/30 bg-slate-950/70 px-3 py-2.5 text-center">
                <Award className="mx-auto mb-1 h-4 w-4 text-sky-400" />
                <p className="text-sm font-black text-sky-300">
                  {estadisticasGlobales.mejorRankEs
                    ? `#${estadisticasGlobales.mejorRankEs} ESP`
                    : '—'}
                </p>
                <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-slate-400">
                  Mejor nacional
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Selector de Temporada */}
        <div className="relative mt-6 flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-4">
          <button
            type="button"
            onClick={() => {
              setTemporadaSeleccionada('Todos')
              setMesActivoIdx(null)
            }}
            className={`rounded-full px-3.5 py-1 text-xs font-extrabold transition-colors ${
              esModoTodos
                ? 'bg-amber-400 text-slate-950'
                : 'border border-slate-700 bg-slate-900/80 text-slate-300 hover:border-slate-500 hover:text-white'
            }`}
          >
            Todos
          </button>

          {temporadasDisponibles.map((temp) => {
            const activa = temporadaSeleccionada === temp
            return (
              <button
                key={temp}
                type="button"
                onClick={() => {
                  setTemporadaSeleccionada(temp)
                  setMesActivoIdx(null)
                }}
                className={`rounded-full px-3.5 py-1 text-xs font-extrabold transition-colors ${
                  activa
                    ? 'bg-red-700 text-white border border-amber-400/50'
                    : 'border border-slate-700 bg-slate-900/80 text-slate-300 hover:border-slate-500 hover:text-white'
                }`}
              >
                {temp}
              </button>
            )
          })}
        </div>
      </section>

      {/* Fila de 3 indicadores principales */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-[#0F1522] p-5 text-center">
          <p className="text-2xl font-black text-sky-300 sm:text-3xl">
            {rankEsActual ? `ES #${rankEsActual}` : '—'}
          </p>
          <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {esModoTodos ? 'Mejor puesto España' : 'Puesto España'}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-[#0F1522] p-5 text-center">
          <p className="text-2xl font-black text-amber-400 sm:text-3xl">
            {cpActual}
            <span className="ml-1 text-sm font-bold text-amber-200/80">CP</span>
          </p>
          <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {esModoTodos ? 'CP acumulado histórico' : 'CP Total'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0F1522] p-5 text-center">
          <p className="text-2xl font-black text-white sm:text-3xl">
            {ppActual}
            <span className="ml-1 text-sm font-bold text-slate-400">PP</span>
          </p>
          <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {esModoTodos ? 'PP acumulado histórico' : 'PP Total'}
          </p>
        </div>
      </section>

      {/* PROGRESO DE CP */}
      <section className="rounded-2xl border border-slate-800 bg-[#0F1522] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
              Progreso de CP
            </h2>
            {mayorSubidaMensual && (
              <p className="mt-0.5 text-[11px] text-emerald-400 font-semibold">
                Mayor subida mensual: +{mayorSubidaMensual.delta} CP (
                {mayorSubidaMensual.etiqueta})
              </p>
            )}
          </div>

          {puntoDestacado && (
            <span className="text-sm font-black text-amber-400">
              {puntoDestacado.etiqueta}: {puntoDestacado.cp} CP
            </span>
          )}
        </div>

        {cargandoHistorial ? (
          <div className="py-10 text-center text-xs text-slate-400">
            Cargando histórico de puntos...
          </div>
        ) : puntosMensuales.length === 0 ? (
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 py-10 px-4 text-center space-y-1.5">
            <p className="text-sm font-bold text-slate-300">
              Aún no hay histórico mensual guardado para esta vista.
            </p>
            <p className="text-xs text-slate-500">
              Con cada sincronización diaria de Play! Pokémon se registrará la foto de CP, PP y puesto nacional.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {puntosMensuales.map((p, idx) => {
                const activo = idx === idxDestacado
                return (
                  <button
                    key={p.clave}
                    type="button"
                    onClick={() => setMesActivoIdx(idx)}
                    className={`rounded-xl border p-3 text-center transition-all ${
                      activo
                        ? 'border-amber-400/70 bg-red-950/35 shadow-sm'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {p.mesCorto} <span className="text-slate-600">{p.anio}</span>
                    </p>
                    <p className="mt-1 text-base font-black text-white">
                      {p.cp}
                      <span className="ml-0.5 text-[10px] font-bold text-slate-400">
                        CP
                      </span>
                    </p>
                    <p
                      className={`mt-0.5 text-[11px] font-bold ${
                        p.delta === null
                          ? 'text-slate-500'
                          : p.delta > 0
                          ? 'text-emerald-400'
                          : p.delta < 0
                          ? 'text-rose-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {p.delta === null
                        ? 'Inicio'
                        : p.delta > 0
                        ? `+${p.delta}`
                        : p.delta < 0
                        ? `${p.delta}`
                        : '—'}
                    </p>
                  </button>
                )
              })}
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full min-w-[320px] h-auto select-none"
                role="img"
                aria-label={`Evolución mensual de Championship Points de ${jugador.nombre}`}
              >
                <defs>
                  <linearGradient id="pmLineGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#DC2626" />
                    <stop offset="100%" stopColor="#FBBF24" />
                  </linearGradient>
                  <linearGradient id="pmAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.30" />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {[0, 1, 2, 3].map((step) => {
                  const gy = padT + (plotH / 3) * step
                  return (
                    <line
                      key={step}
                      x1={padL}
                      x2={svgW - padR}
                      y1={gy}
                      y2={gy}
                      stroke="rgba(71, 85, 105, 0.35)"
                      strokeDasharray="4 4"
                    />
                  )
                })}

                {pathArea && <path d={pathArea} fill="url(#pmAreaGrad)" />}
                {pathLinea && (
                  <path
                    d={pathLinea}
                    fill="none"
                    stroke="url(#pmLineGrad)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {coords.length === 1 && (
                  <line
                    x1={padL + 40}
                    x2={svgW - padR - 40}
                    y1={coords[0].y}
                    y2={coords[0].y}
                    stroke="rgba(245, 158, 11, 0.45)"
                    strokeWidth="2"
                    strokeDasharray="6 6"
                  />
                )}

                {coords.map(({ x, y, punto, i }) => {
                  const activo = i === idxDestacado
                  return (
                    <g
                      key={punto.clave}
                      onClick={() => setMesActivoIdx(i)}
                      className="cursor-pointer"
                    >
                      {activo && (
                        <circle cx={x} cy={y} r="13" fill="rgba(245, 158, 11, 0.2)" />
                      )}
                      <circle
                        cx={x}
                        cy={y}
                        r={activo ? 7 : 5}
                        fill="#0F1522"
                        stroke={activo ? '#FBBF24' : '#EF4444'}
                        strokeWidth="3"
                      />
                      <text
                        x={x}
                        y={y - 14}
                        textAnchor="middle"
                        fill={activo ? '#FDE68A' : '#CBD5E1'}
                        fontSize="12"
                        fontWeight="800"
                      >
                        {punto.cp}
                      </text>
                      <text
                        x={x}
                        y={padT + plotH + 22}
                        textAnchor="middle"
                        fill={activo ? '#FFFFFF' : '#94A3B8'}
                        fontSize="11"
                        fontWeight="700"
                      >
                        {punto.etiqueta}
                      </text>
                    </g>
                  )
                })}
              </svg>
            </div>

            {puntosMensuales.length === 1 && (
              <p className="text-center text-[11px] text-slate-500">
                El registro histórico mensual comenzó en {puntosMensuales[0].etiqueta}. Cada sincronización diaria irá completando la curva automáticamente.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  )
}
