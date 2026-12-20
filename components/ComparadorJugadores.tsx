'use client'

import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowLeftRight,
  Award,
  Check,
  Copy,
  MapPin,
  Shield,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { Equipo, HistorialCP, Jugador } from '@/types/database'

const TEMPORADAS_ORDEN = ['26/27', '25/26', '24/25', '23/24']
const TEMPORADAS_ASC = ['23/24', '24/25', '25/26', '26/27']
const TEMPORADA_ACTUAL = '26/27'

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

type ResumenHistorialPasado = Pick<
  HistorialCP,
  'jugador_id' | 'temporada' | 'fecha' | 'cp' | 'pp' | 'rank_es'
>

interface ResumenJugador {
  cp: number
  pp: number
  rankEs: number | null
  posMurcia: number | null
  mejorRankEsGlobal: number | null
  mejorCpTemporada: { cp: number; temporada: string }
  maxCpPorTemp: Map<string, number>
}

interface ComparadorJugadoresProps {
  jugadores: Jugador[]
  equipos: Equipo[]
  historialPasadas: ResumenHistorialPasado[]
  jugadorAId: string
  jugadorBId: string
  onCambiarJugadores: (nuevoAId: string, nuevoBId: string) => void
  onVolverPerfil: (jugadorId: string) => void
  onVolverRanking: () => void
}

function obtenerIniciales(texto: string) {
  const limpio = (texto || 'PM').trim()
  const partes = limpio.split(/\s+/).filter(Boolean)
  if (partes.length >= 2) {
    return (partes[0][0] + partes[1][0]).toUpperCase()
  }
  return limpio.slice(0, 2).toUpperCase()
}

function parseYmEtiqueta(ym: string) {
  const [anioStr, mesStr] = ym.split('-')
  const mesIdx = Math.max(0, Math.min(11, Number(mesStr) - 1))
  const mesCorto = MESES_CORTOS[mesIdx] || ym
  return `${mesCorto} ${(anioStr || '').slice(-2)}`
}

function ultimosPorMes(registros: HistorialCP[], temporada: string) {
  const filtrados = registros
    .filter((r) => r.temporada === temporada)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))

  const mapa = new Map<string, HistorialCP>()
  for (const r of filtrados) {
    mapa.set(r.fecha.slice(0, 7), r)
  }
  return mapa
}

function calcularResumen(
  jugador: Jugador,
  historial: HistorialCP[],
  temporadaSeleccionada: string,
  posicionesPorTemporada: Map<string, Map<string, number>>
): ResumenJugador {
  const tempJugador = jugador.temporada || TEMPORADA_ACTUAL
  const maxCpPorTemp = new Map<string, number>()
  const maxPpPorTemp = new Map<string, number>()

  maxCpPorTemp.set(tempJugador, jugador.cp_oficiales)
  maxPpPorTemp.set(tempJugador, jugador.puntos_regionales)

  const ranksGlobales: number[] = []
  if (jugador.rank_es && jugador.rank_es > 0) ranksGlobales.push(jugador.rank_es)

  for (const h of historial) {
    const prevCp = maxCpPorTemp.get(h.temporada) ?? 0
    if (h.cp > prevCp) maxCpPorTemp.set(h.temporada, h.cp)

    const prevPp = maxPpPorTemp.get(h.temporada) ?? 0
    if (h.pp > prevPp) maxPpPorTemp.set(h.temporada, h.pp)

    if (h.rank_es && h.rank_es > 0) ranksGlobales.push(h.rank_es)
  }

  let mejorCpTemporada = { cp: jugador.cp_oficiales, temporada: tempJugador }
  let sumaCp = 0
  let sumaPp = 0

  for (const [temp, val] of maxCpPorTemp.entries()) {
    sumaCp += val
    if (val > mejorCpTemporada.cp) {
      mejorCpTemporada = { cp: val, temporada: temp }
    }
  }
  for (const val of maxPpPorTemp.values()) {
    sumaPp += val
  }

  const mejorRankEsGlobal =
    ranksGlobales.length > 0 ? Math.min(...ranksGlobales) : null

  if (temporadaSeleccionada === 'Todos') {
    const posTemp: number[] = []
    for (const mapa of posicionesPorTemporada.values()) {
      const p = mapa.get(jugador.id)
      if (p) posTemp.push(p)
    }
    return {
      cp: sumaCp,
      pp: sumaPp,
      rankEs: mejorRankEsGlobal,
      posMurcia: posTemp.length > 0 ? Math.min(...posTemp) : null,
      mejorRankEsGlobal,
      mejorCpTemporada,
      maxCpPorTemp,
    }
  }

  const delPeriodo = historial
    .filter((h) => h.temporada === temporadaSeleccionada)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
  const ultimo = delPeriodo.length > 0 ? delPeriodo[delPeriodo.length - 1] : null

  const cp =
    temporadaSeleccionada === tempJugador ? jugador.cp_oficiales : ultimo?.cp ?? 0
  const pp =
    temporadaSeleccionada === tempJugador
      ? jugador.puntos_regionales
      : ultimo?.pp ?? 0
  const rankEs =
    temporadaSeleccionada === tempJugador
      ? jugador.rank_es ?? ultimo?.rank_es ?? null
      : ultimo?.rank_es ?? null

  const posMurcia =
    posicionesPorTemporada.get(temporadaSeleccionada)?.get(jugador.id) ?? null

  return {
    cp,
    pp,
    rankEs,
    posMurcia,
    mejorRankEsGlobal,
    mejorCpTemporada,
    maxCpPorTemp,
  }
}

export default function ComparadorJugadores({
  jugadores,
  equipos,
  historialPasadas,
  jugadorAId,
  jugadorBId,
  onCambiarJugadores,
  onVolverPerfil,
  onVolverRanking,
}: ComparadorJugadoresProps) {
  const supabase = useMemo(() => createClient(), [])
  const [historialPorJugador, setHistorialPorJugador] = useState<
    Record<string, HistorialCP[]>
  >({})
  const [cargando, setCargando] = useState(true)
  const [temporadaSeleccionada, setTemporadaSeleccionada] = useState<string>(
    TEMPORADA_ACTUAL
  )
  const [copiado, setCopiado] = useState(false)

  const jugadoresOrdenados = useMemo(
    () => [...jugadores].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    [jugadores]
  )

  const jugadorA = useMemo(
    () => jugadores.find((j) => j.id === jugadorAId) ?? jugadores[0] ?? null,
    [jugadores, jugadorAId]
  )

  const jugadorB = useMemo(
    () =>
      jugadores.find((j) => j.id === jugadorBId) ??
      jugadores.find((j) => j.id !== jugadorA?.id) ??
      jugadores[0] ??
      null,
    [jugadores, jugadorBId, jugadorA?.id]
  )

  const mapaEscudos = useMemo(() => {
    const mapa = new Map<string, string>()
    for (const eq of equipos) {
      if (eq.escudo_url) {
        mapa.set(eq.nombre.trim().toLowerCase(), eq.escudo_url)
      }
    }
    return mapa
  }, [equipos])

  // Cargar historial_cp de ambos jugadores
  useEffect(() => {
    const ids = Array.from(
      new Set([jugadorA?.id, jugadorB?.id].filter((x): x is string => Boolean(x)))
    )
    if (ids.length === 0) {
      setCargando(false)
      return
    }

    let cancelado = false
    async function cargar() {
      setCargando(true)
      const { data, error } = await supabase
        .from('historial_cp')
        .select('*')
        .in('jugador_id', ids)
        .order('fecha', { ascending: true })

      if (!cancelado) {
        if (!error && data) {
          const agrupado: Record<string, HistorialCP[]> = {}
          for (const id of ids) agrupado[id] = []
          for (const row of data as HistorialCP[]) {
            if (!agrupado[row.jugador_id]) agrupado[row.jugador_id] = []
            agrupado[row.jugador_id].push(row)
          }
          setHistorialPorJugador(agrupado)
        }
        setCargando(false)
      }
    }

    cargar()
    return () => {
      cancelado = true
    }
  }, [jugadorA?.id, jugadorB?.id, supabase])

  // Mapa de posiciones regionales por temporada
  const posicionesPorTemporada = useMemo(() => {
    const mapa = new Map<string, Map<string, number>>()

    for (const temp of TEMPORADAS_ORDEN) {
      const lista: Array<{
        id: string
        nombre: string
        cp: number
        pp: number
        rank_es: number | null
      }> = []

      if (temp === TEMPORADA_ACTUAL) {
        for (const j of jugadores) {
          if (!j.temporada || j.temporada === TEMPORADA_ACTUAL) {
            lista.push({
              id: j.id,
              nombre: j.nombre,
              cp: j.cp_oficiales,
              pp: j.puntos_regionales,
              rank_es: j.rank_es ?? null,
            })
          }
        }
      } else {
        const cierrePorJugador = new Map<string, ResumenHistorialPasado>()
        for (const h of historialPasadas) {
          if (h.temporada !== temp) continue
          const prev = cierrePorJugador.get(h.jugador_id)
          if (!prev || h.fecha >= prev.fecha) {
            cierrePorJugador.set(h.jugador_id, h)
          }
        }
        for (const j of jugadores) {
          const snap = cierrePorJugador.get(j.id)
          if (snap) {
            lista.push({
              id: j.id,
              nombre: j.nombre,
              cp: snap.cp,
              pp: snap.pp,
              rank_es: snap.rank_es,
            })
          }
        }
      }

      lista.sort((a, b) => {
        if (b.cp !== a.cp) return b.cp - a.cp
        if (b.pp !== a.pp) return b.pp - a.pp
        const ra = a.rank_es && a.rank_es > 0 ? a.rank_es : Number.MAX_SAFE_INTEGER
        const rb = b.rank_es && b.rank_es > 0 ? b.rank_es : Number.MAX_SAFE_INTEGER
        if (ra !== rb) return ra - rb
        return a.nombre.localeCompare(b.nombre, 'es')
      })

      const posMap = new Map<string, number>()
      lista.forEach((item, idx) => posMap.set(item.id, idx + 1))
      mapa.set(temp, posMap)
    }

    return mapa
  }, [jugadores, historialPasadas])

  if (!jugadorA || !jugadorB) {
    return (
      <div className="mx-auto max-w-4xl rounded-2xl border border-slate-800 bg-[#0F1522] p-8 text-center text-sm text-slate-400">
        Se necesitan al menos 2 jugadores en el ranking para abrir el comparador.
      </div>
    )
  }

  const histA = historialPorJugador[jugadorA.id] || []
  const histB = historialPorJugador[jugadorB.id] || []

  const resumenA = calcularResumen(
    jugadorA,
    histA,
    temporadaSeleccionada,
    posicionesPorTemporada
  )
  const resumenB = calcularResumen(
    jugadorB,
    histB,
    temporadaSeleccionada,
    posicionesPorTemporada
  )

  const escudoA = jugadorA.equipo
    ? mapaEscudos.get(jugadorA.equipo.trim().toLowerCase()) || null
    : null
  const escudoB = jugadorB.equipo
    ? mapaEscudos.get(jugadorB.equipo.trim().toLowerCase()) || null
    : null

  const esModoTodos = temporadaSeleccionada === 'Todos'

  async function copiarEnlaceComparativa() {
    if (typeof window === 'undefined' || !jugadorA || !jugadorB) return
    const url = `${window.location.origin}/ranking?perfil=${encodeURIComponent(
      jugadorA.id
    )}&comparar=${encodeURIComponent(jugadorB.id)}`
    try {
      await navigator.clipboard.writeText(url)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      // Ignorar si el navegador restringe el portapapeles
    }
  }

  // Cálculo de filas comparativas
  const filas: Array<{
    id: string
    label: string
    icon: typeof Trophy
    textoA: string
    textoB: string
    ganador: 'A' | 'B' | 'empate' | null
    pctA: number
    pctB: number
    diff: string | null
  }> = []

  // 1. CP
  {
    const a = resumenA.cp
    const b = resumenB.cp
    const total = a + b
    const diffNum = Math.abs(a - b)
    filas.push({
      id: 'cp',
      label: esModoTodos ? 'CP acumulado histórico' : 'Championship Points (CP)',
      icon: Trophy,
      textoA: `${a} CP`,
      textoB: `${b} CP`,
      ganador: a > b ? 'A' : b > a ? 'B' : 'empate',
      pctA: total > 0 ? Math.round((a / total) * 100) : 50,
      pctB: total > 0 ? Math.round((b / total) * 100) : 50,
      diff: diffNum > 0 ? `+${diffNum} CP` : 'Empate',
    })
  }

  // 2. PP
  {
    const a = resumenA.pp
    const b = resumenB.pp
    const total = a + b
    const diffNum = Math.abs(a - b)
    filas.push({
      id: 'pp',
      label: esModoTodos ? 'PP acumulado histórico' : 'Play Points (PP)',
      icon: Award,
      textoA: `${a} PP`,
      textoB: `${b} PP`,
      ganador: a > b ? 'A' : b > a ? 'B' : 'empate',
      pctA: total > 0 ? Math.round((a / total) * 100) : 50,
      pctB: total > 0 ? Math.round((b / total) * 100) : 50,
      diff: diffNum > 0 ? `+${diffNum} PP` : 'Empate',
    })
  }

  // 3. Puesto España (menor es mejor)
  {
    const a = resumenA.rankEs
    const b = resumenB.rankEs
    let ganador: 'A' | 'B' | 'empate' | null = null
    let diff: string | null = null
    if (a && b) {
      ganador = a < b ? 'A' : b < a ? 'B' : 'empate'
      const d = Math.abs(a - b)
      diff = d > 0 ? `${d} ${d === 1 ? 'puesto' : 'puestos'}` : 'Empate'
    } else if (a && !b) {
      ganador = 'A'
    } else if (!a && b) {
      ganador = 'B'
    }
    const pctA =
      ganador === 'A' ? 68 : ganador === 'B' ? 32 : 50
    filas.push({
      id: 'rankEs',
      label: esModoTodos ? 'Mejor puesto España' : 'Puesto España',
      icon: TrendingUp,
      textoA: a ? `ES #${a}` : '—',
      textoB: b ? `ES #${b}` : '—',
      ganador,
      pctA,
      pctB: 100 - pctA,
      diff,
    })
  }

  // 4. Puesto Región de Murcia (menor es mejor)
  {
    const a = resumenA.posMurcia
    const b = resumenB.posMurcia
    let ganador: 'A' | 'B' | 'empate' | null = null
    let diff: string | null = null
    if (a && b) {
      ganador = a < b ? 'A' : b < a ? 'B' : 'empate'
      const d = Math.abs(a - b)
      diff = d > 0 ? `${d} ${d === 1 ? 'puesto' : 'puestos'}` : 'Empate'
    } else if (a && !b) {
      ganador = 'A'
    } else if (!a && b) {
      ganador = 'B'
    }
    const pctA =
      ganador === 'A' ? 68 : ganador === 'B' ? 32 : 50
    filas.push({
      id: 'posMurcia',
      label: esModoTodos ? 'Mejor puesto Murcia' : 'Puesto Murcia',
      icon: Users,
      textoA: a ? `TOP ${a}` : '—',
      textoB: b ? `TOP ${b}` : '—',
      ganador,
      pctA,
      pctB: 100 - pctA,
      diff,
    })
  }

  // 5. Mejor temporada histórica CP
  {
    const a = resumenA.mejorCpTemporada.cp
    const b = resumenB.mejorCpTemporada.cp
    const total = a + b
    const diffNum = Math.abs(a - b)
    filas.push({
      id: 'mejorTemp',
      label: 'Mejor temporada (CP)',
      icon: Trophy,
      textoA: `${a} CP (${resumenA.mejorCpTemporada.temporada})`,
      textoB: `${b} CP (${resumenB.mejorCpTemporada.temporada})`,
      ganador: a > b ? 'A' : b > a ? 'B' : 'empate',
      pctA: total > 0 ? Math.round((a / total) * 100) : 50,
      pctB: total > 0 ? Math.round((b / total) * 100) : 50,
      diff: diffNum > 0 ? `+${diffNum} CP` : 'Empate',
    })
  }

  // Datos para gráfica comparativa
  const barrasPorTemporada = TEMPORADAS_ASC.map((temp) => ({
    temp,
    cpA: resumenA.maxCpPorTemp.get(temp) ?? 0,
    cpB: resumenB.maxCpPorTemp.get(temp) ?? 0,
  }))

  const mapaMesesA = !esModoTodos
    ? ultimosPorMes(histA, temporadaSeleccionada)
    : new Map<string, HistorialCP>()
  const mapaMesesB = !esModoTodos
    ? ultimosPorMes(histB, temporadaSeleccionada)
    : new Map<string, HistorialCP>()

  const ymsComunes = Array.from(
    new Set([...mapaMesesA.keys(), ...mapaMesesB.keys()])
  ).sort()

  const puntosMeses = ymsComunes.map((ym) => ({
    ym,
    etiqueta: parseYmEtiqueta(ym),
    cpA: mapaMesesA.get(ym)?.cp ?? null,
    cpB: mapaMesesB.get(ym)?.cp ?? null,
  }))

  // Geometría SVG para gráfica mensual doble
  const svgW = 760
  const svgH = 240
  const padL = 48
  const padR = 48
  const padT = 30
  const padB = 42
  const plotW = svgW - padL - padR
  const plotH = svgH - padT - padB

  const valoresMensuales = puntosMeses.flatMap((p) => [
    p.cpA ?? 0,
    p.cpB ?? 0,
  ])
  const yMaxMensual = Math.max(
    Math.ceil((Math.max(...valoresMensuales, 10) * 1.25) / 10) * 10,
    10
  )

  const coordsMesA = puntosMeses
    .map((p, idx) => {
      if (p.cpA === null) return null
      const x =
        puntosMeses.length === 1
          ? padL + plotW / 2
          : padL + (idx / (puntosMeses.length - 1)) * plotW
      const y = padT + plotH - (p.cpA / yMaxMensual) * plotH
      return { x, y, cp: p.cpA, etiqueta: p.etiqueta }
    })
    .filter((c): c is NonNullable<typeof c> => c !== null)

  const coordsMesB = puntosMeses
    .map((p, idx) => {
      if (p.cpB === null) return null
      const x =
        puntosMeses.length === 1
          ? padL + plotW / 2
          : padL + (idx / (puntosMeses.length - 1)) * plotW
      const y = padT + plotH - (p.cpB / yMaxMensual) * plotH
      return { x, y, cp: p.cpB, etiqueta: p.etiqueta }
    })
    .filter((c): c is NonNullable<typeof c> => c !== null)

  const pathA =
    coordsMesA.length > 1
      ? coordsMesA.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ')
      : ''
  const pathB =
    coordsMesB.length > 1
      ? coordsMesB.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ')
      : ''

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Barra superior */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onVolverPerfil(jugadorA.id)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0F1522] px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider text-slate-200 hover:border-amber-500/40 hover:text-amber-300 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Perfil
          </button>

          <button
            type="button"
            onClick={onVolverRanking}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0F1522] px-3 py-2 text-xs font-bold text-slate-400 hover:border-slate-600 hover:text-white transition-colors"
          >
            Ranking completo
          </button>
        </div>

        <button
          type="button"
          onClick={copiarEnlaceComparativa}
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25 transition-colors"
        >
          {copiado ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              Enlace copiado
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copiar comparativa
            </>
          )}
        </button>
      </div>

      {/* Cabecera VS con selectores */}
      <section className="rounded-3xl border border-slate-800 bg-gradient-to-br from-red-950/35 via-[#0F1522] to-sky-950/30 p-5 sm:p-6 space-y-5">
        <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-center">
          {/* Jugador A */}
          <div className="rounded-2xl border border-amber-500/40 bg-slate-950/60 p-4 space-y-3">
            <div className="flex items-center gap-3.5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-amber-400 bg-[#0B1120] p-2 overflow-hidden">
                {escudoA ? (
                  <img
                    src={escudoA}
                    alt={jugadorA.equipo || jugadorA.nombre}
                    crossOrigin="anonymous"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-lg font-black text-amber-300">
                    {obtenerIniciales(jugadorA.equipo || jugadorA.nombre)}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400">
                  Jugador 1
                </p>
                <p className="truncate text-lg font-black text-white">
                  {jugadorA.nombre}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                  {jugadorA.equipo && (
                    <span className="inline-flex items-center gap-1 text-red-300">
                      <Shield className="h-3 w-3 text-amber-400" />
                      {jugadorA.equipo}
                    </span>
                  )}
                  {jugadorA.municipio && (
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <MapPin className="h-3 w-3" />
                      {jugadorA.municipio}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <select
              value={jugadorA.id}
              onChange={(e) => onCambiarJugadores(e.target.value, jugadorB.id)}
              className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-bold text-white focus:border-amber-400 focus:outline-none"
              aria-label="Seleccionar primer jugador"
            >
              {jugadoresOrdenados.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.nombre} ({j.cp_oficiales} CP)
                </option>
              ))}
            </select>
          </div>

          {/* Botón Swap VS */}
          <div className="flex flex-col items-center justify-center gap-1.5">
            <span className="text-xs font-black uppercase tracking-widest text-slate-400">
              VS
            </span>
            <button
              type="button"
              onClick={() => onCambiarJugadores(jugadorB.id, jugadorA.id)}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400 hover:text-amber-300 transition-colors"
              title="Intercambiar jugadores"
              aria-label="Intercambiar jugadores"
            >
              <ArrowLeftRight className="h-4 w-4" />
            </button>
          </div>

          {/* Jugador B */}
          <div className="rounded-2xl border border-sky-500/40 bg-slate-950/60 p-4 space-y-3">
            <div className="flex items-center gap-3.5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-sky-400 bg-[#0B1120] p-2 overflow-hidden">
                {escudoB ? (
                  <img
                    src={escudoB}
                    alt={jugadorB.equipo || jugadorB.nombre}
                    crossOrigin="anonymous"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-lg font-black text-sky-300">
                    {obtenerIniciales(jugadorB.equipo || jugadorB.nombre)}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-400">
                  Jugador 2
                </p>
                <p className="truncate text-lg font-black text-white">
                  {jugadorB.nombre}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                  {jugadorB.equipo && (
                    <span className="inline-flex items-center gap-1 text-red-300">
                      <Shield className="h-3 w-3 text-sky-400" />
                      {jugadorB.equipo}
                    </span>
                  )}
                  {jugadorB.municipio && (
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <MapPin className="h-3 w-3" />
                      {jugadorB.municipio}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <select
              value={jugadorB.id}
              onChange={(e) => onCambiarJugadores(jugadorA.id, e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-bold text-white focus:border-sky-400 focus:outline-none"
              aria-label="Seleccionar segundo jugador"
            >
              {jugadoresOrdenados.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.nombre} ({j.cp_oficiales} CP)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Selector de Temporada */}
        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-slate-800/80 pt-4">
          <button
            type="button"
            onClick={() => setTemporadaSeleccionada('Todos')}
            className={`rounded-full px-3.5 py-1 text-xs font-extrabold transition-colors ${
              esModoTodos
                ? 'bg-amber-400 text-slate-950'
                : 'border border-slate-700 bg-slate-900/80 text-slate-300 hover:border-slate-500 hover:text-white'
            }`}
          >
            Todos
          </button>

          {TEMPORADAS_ORDEN.map((temp) => {
            const activa = temporadaSeleccionada === temp
            return (
              <button
                key={temp}
                type="button"
                onClick={() => setTemporadaSeleccionada(temp)}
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

      {/* Tabla Cara a Cara con Barras */}
      <section className="rounded-2xl border border-slate-800 bg-[#0F1522] p-5 space-y-4">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
          Comparativa directa •{' '}
          {esModoTodos ? 'Histórico global' : `Temporada ${temporadaSeleccionada}`}
        </h2>

        {cargando ? (
          <div className="py-10 text-center text-xs text-slate-400">
            Cargando estadísticas de ambos jugadores...
          </div>
        ) : (
          <div className="space-y-4">
            {filas.map((f) => {
              const Icon = f.icon
              return (
                <div
                  key={f.id}
                  className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5 space-y-2"
                >
                  <div className="grid grid-cols-3 items-center gap-2 text-sm">
                    <div
                      className={`font-black ${
                        f.ganador === 'A'
                          ? 'text-amber-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {f.textoA}
                    </div>

                    <div className="text-center">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <Icon className="h-3 w-3" />
                        <span className="hidden sm:inline">{f.label}</span>
                      </span>
                      <p className="text-[10px] font-bold text-slate-500 sm:hidden">
                        {f.label}
                      </p>
                      {f.diff && (
                        <p className="text-[10px] font-semibold text-slate-500">
                          {f.diff}
                        </p>
                      )}
                    </div>

                    <div
                      className={`text-right font-black ${
                        f.ganador === 'B'
                          ? 'text-sky-300'
                          : 'text-slate-300'
                      }`}
                    >
                      {f.textoB}
                    </div>
                  </div>

                  {/* Barra proporcional */}
                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-900">
                    <div
                      className="h-full bg-amber-400 transition-all duration-300"
                      style={{ width: `${f.pctA}%` }}
                    />
                    <div
                      className="h-full bg-sky-400 transition-all duration-300"
                      style={{ width: `${f.pctB}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Gráfica Comparativa */}
      <section className="rounded-2xl border border-slate-800 bg-[#0F1522] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
            {esModoTodos
              ? 'CP por temporada'
              : `Evolución mensual • ${temporadaSeleccionada}`}
          </h2>

          <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              {jugadorA.nombre}
            </span>
            <span className="inline-flex items-center gap-1.5 text-sky-300">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
              {jugadorB.nombre}
            </span>
          </div>
        </div>

        {cargando ? (
          <div className="py-10 text-center text-xs text-slate-400">
            Preparando gráfica comparativa...
          </div>
        ) : esModoTodos ? (
          /* Barras agrupadas por temporada */
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 pt-2">
            {barrasPorTemporada.map((b) => {
              const maxBar = Math.max(
                ...barrasPorTemporada.flatMap((x) => [x.cpA, x.cpB]),
                10
              )
              const hA = Math.round((b.cpA / maxBar) * 140)
              const hB = Math.round((b.cpB / maxBar) * 140)
              return (
                <div
                  key={b.temp}
                  className="flex flex-col items-center rounded-xl border border-slate-800/80 bg-slate-950/60 p-3"
                >
                  <div className="flex h-[168px] items-end justify-center gap-3">
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-[11px] font-black text-amber-300">
                        {b.cpA}
                      </span>
                      <div
                        className="w-8 rounded-t-lg bg-gradient-to-t from-amber-600 to-amber-400 transition-all duration-300"
                        style={{ height: `${Math.max(hA, b.cpA > 0 ? 8 : 2)}px` }}
                      />
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-[11px] font-black text-sky-300">
                        {b.cpB}
                      </span>
                      <div
                        className="w-8 rounded-t-lg bg-gradient-to-t from-sky-600 to-sky-400 transition-all duration-300"
                        style={{ height: `${Math.max(hB, b.cpB > 0 ? 8 : 2)}px` }}
                      />
                    </div>
                  </div>
                  <p className="mt-2.5 text-xs font-extrabold text-slate-300">
                    {b.temp}
                  </p>
                </div>
              )
            })}
          </div>
        ) : puntosMeses.length === 0 ? (
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 py-10 text-center text-xs text-slate-500">
            Aún no hay registros históricos guardados en la temporada {temporadaSeleccionada}.
          </div>
        ) : puntosMeses.length === 1 ? (
          /* Si solo hay 1 mes o cierre registrado, barras comparativas claras */
          <div className="space-y-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-5">
            <p className="text-center text-xs font-bold text-slate-400">
              Snapshot registrado en {puntosMeses[0].etiqueta}
            </p>
            <div className="grid grid-cols-2 gap-4 max-w-md mx-auto">
              <div className="rounded-xl border border-amber-500/30 bg-[#0F1522] p-4 text-center">
                <p className="truncate text-xs font-bold text-slate-400">
                  {jugadorA.nombre}
                </p>
                <p className="mt-1 text-2xl font-black text-amber-300">
                  {puntosMeses[0].cpA ?? 0} CP
                </p>
              </div>
              <div className="rounded-xl border border-sky-500/30 bg-[#0F1522] p-4 text-center">
                <p className="truncate text-xs font-bold text-slate-400">
                  {jugadorB.nombre}
                </p>
                <p className="mt-1 text-2xl font-black text-sky-300">
                  {puntosMeses[0].cpB ?? 0} CP
                </p>
              </div>
            </div>
          </div>
        ) : (
          /* Líneas dobles SVG mes a mes */
          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full min-w-[320px] h-auto select-none"
              role="img"
              aria-label={`Comparativa mensual entre ${jugadorA.nombre} y ${jugadorB.nombre}`}
            >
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

              {pathA && (
                <path
                  d={pathA}
                  fill="none"
                  stroke="#FBBF24"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {pathB && (
                <path
                  d={pathB}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {coordsMesA.map((c, idx) => (
                <g key={`a-${idx}`}>
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r="5.5"
                    fill="#0F1522"
                    stroke="#FBBF24"
                    strokeWidth="3"
                  />
                  <text
                    x={c.x}
                    y={c.y - 12}
                    textAnchor="middle"
                    fill="#FDE68A"
                    fontSize="11"
                    fontWeight="800"
                  >
                    {c.cp}
                  </text>
                </g>
              ))}

              {coordsMesB.map((c, idx) => (
                <g key={`b-${idx}`}>
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r="5.5"
                    fill="#0F1522"
                    stroke="#38BDF8"
                    strokeWidth="3"
                  />
                  <text
                    x={c.x}
                    y={c.y + 20}
                    textAnchor="middle"
                    fill="#7DD3FC"
                    fontSize="11"
                    fontWeight="800"
                  >
                    {c.cp}
                  </text>
                </g>
              ))}

              {puntosMeses.map((p, idx) => {
                const x =
                  puntosMeses.length === 1
                    ? padL + plotW / 2
                    : padL + (idx / (puntosMeses.length - 1)) * plotW
                return (
                  <text
                    key={p.ym}
                    x={x}
                    y={padT + plotH + 24}
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {p.etiqueta}
                  </text>
                )
              })}
            </svg>
          </div>
        )}
      </section>
    </div>
  )
}
