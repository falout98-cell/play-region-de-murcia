'use client'

import { useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Clock,
  X,
  Coins,
  Layers,
} from 'lucide-react'
import type { EventoCalendario } from '@/types/database'

const MUNICIPIOS_BASE = ['Todas', 'Cartagena', 'Murcia', 'Lorca', 'Molina de Segura']

const TIPOS_INDIVIDUALES = [
  { id: 'Copa', label: 'Copa', dot: 'bg-red-500' },
  { id: 'Desafío', label: 'Desafío', dot: 'bg-sky-400' },
  { id: 'Liga', label: 'Liga', dot: 'bg-amber-400' },
  { id: 'Prelanzamiento', label: 'Prelanzamiento', dot: 'bg-emerald-400' },
]

function estiloPorTipo(tipo: string) {
  const t = tipo.toLowerCase()
  if (t.includes('copa') || t.includes('cup')) {
    return {
      pill: 'border-red-500/50 bg-red-950/80 text-red-200 hover:border-red-400',
      dot: 'bg-red-500',
      etiqueta: 'Copa de Liga',
    }
  }
  if (t.includes('desaf') || t.includes('challenge')) {
    return {
      pill: 'border-sky-500/50 bg-sky-950/80 text-sky-200 hover:border-sky-400',
      dot: 'bg-sky-400',
      etiqueta: 'Desafío de Liga',
    }
  }
  if (t.includes('pre')) {
    return {
      pill: 'border-emerald-500/50 bg-emerald-950/80 text-emerald-200 hover:border-emerald-400',
      dot: 'bg-emerald-400',
      etiqueta: 'Prelanzamiento',
    }
  }
  return {
    pill: 'border-amber-500/40 bg-amber-950/60 text-amber-200 hover:border-amber-400',
    dot: 'bg-amber-400',
    etiqueta: 'Liga',
  }
}

function coincideTipoUnico(tipoEvento: string, filtro: string) {
  const t = tipoEvento.toLowerCase()
  if (filtro === 'Copa') return t.includes('copa') || t.includes('cup')
  if (filtro === 'Desafío') return t.includes('desaf') || t.includes('challenge')
  if (filtro === 'Prelanzamiento') return t.includes('pre')
  if (filtro === 'Liga')
    return (
      !t.includes('copa') &&
      !t.includes('cup') &&
      !t.includes('desaf') &&
      !t.includes('challenge') &&
      !t.includes('pre')
    )
  return true
}

function coincideTipos(tipoEvento: string, filtros: string[]) {
  if (filtros.length === 0) return true
  return filtros.some((f) => coincideTipoUnico(tipoEvento, f))
}

export default function CalendarioInteractivo({
  eventos,
}: {
  eventos: EventoCalendario[]
}) {
  const hoyObj = new Date()
  const hoyISO = `${hoyObj.getFullYear()}-${String(hoyObj.getMonth() + 1).padStart(2, '0')}-${String(
    hoyObj.getDate()
  ).padStart(2, '0')}`

  const [anio, setAnio] = useState(hoyObj.getFullYear())
  const [mes, setMes] = useState(hoyObj.getMonth())
  const [municipioFiltro, setMunicipioFiltro] = useState('Todas')
  const [tiposFiltro, setTiposFiltro] = useState<string[]>([])
  const [tiendaFiltro, setTiendaFiltro] = useState('Todas')
  const [vista, setVista] = useState<'mes' | 'semana' | 'lista'>('mes')
  const [eventoActivo, setEventoActivo] = useState<EventoCalendario | null>(null)

  function toggleTipo(id: string) {
    setTiposFiltro((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      // Si se seleccionan los 4 tipos a la vez, volver a "Todos" ([])
      if (next.length === TIPOS_INDIVIDUALES.length) return []
      return next
    })
  }

  const tiendasDisponibles = useMemo(() => {
    const set = new Set<string>()
    eventos.forEach((e) => e.tienda && set.add(e.tienda))
    return ['Todas', ...Array.from(set).sort()]
  }, [eventos])

  const municipiosDisponibles = useMemo(() => {
    const set = new Set<string>(MUNICIPIOS_BASE)
    eventos.forEach((e) => e.municipio && set.add(e.municipio))
    return Array.from(set)
  }, [eventos])

  const eventosFiltrados = useMemo(() => {
    return eventos.filter((ev) => {
      if (
        municipioFiltro !== 'Todas' &&
        ev.municipio.toLowerCase() !== municipioFiltro.toLowerCase()
      ) {
        return false
      }
      if (!coincideTipos(ev.tipo, tiposFiltro)) return false
      if (tiendaFiltro !== 'Todas' && ev.tienda !== tiendaFiltro) return false
      return true
    })
  }, [eventos, municipioFiltro, tiposFiltro, tiendaFiltro])

  const celdasMes = useMemo(() => {
    const primerDia = new Date(anio, mes, 1)
    const ultimoDia = new Date(anio, mes + 1, 0)
    const offsetInicio = (primerDia.getDay() + 6) % 7
    const totalDias = ultimoDia.getDate()

    const celdas: Array<{ fechaISO: string | null; dia: number | null }> = []
    for (let i = 0; i < offsetInicio; i++) {
      celdas.push({ fechaISO: null, dia: null })
    }
    for (let d = 1; d <= totalDias; d++) {
      const f = `${anio}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      celdas.push({ fechaISO: f, dia: d })
    }
    while (celdas.length % 7 !== 0) {
      celdas.push({ fechaISO: null, dia: null })
    }
    return celdas
  }, [anio, mes])

  const nombreMes = new Date(anio, mes, 1).toLocaleDateString('es-ES', {
    month: 'long',
    year: 'numeric',
  })

  function cambiarMes(delta: number) {
    const nueva = new Date(anio, mes + delta, 1)
    setAnio(nueva.getFullYear())
    setMes(nueva.getMonth())
  }

  function irAHoy() {
    setAnio(hoyObj.getFullYear())
    setMes(hoyObj.getMonth())
  }

  const prefijoMes = `${anio}-${String(mes + 1).padStart(2, '0')}`
  const eventosDelMes = eventosFiltrados.filter((e) => e.fecha.startsWith(prefijoMes))

  return (
    <div className="space-y-5">
      {/* CABECERA Y BARRA DE FILTROS */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-extrabold text-white">
            Eventos Región de Murcia
          </h1>
          <span className="text-xs font-semibold text-slate-400">
            {eventosFiltrados.length} eventos
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800/90 bg-[#0F1522] p-3">
          {/* Filtro Municipio */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Municipio
            </span>
            {municipiosDisponibles.map((mun) => (
              <button
                key={mun}
                onClick={() => setMunicipioFiltro(mun)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  municipioFiltro === mun
                    ? 'bg-red-800 text-white border border-amber-500/40'
                    : 'bg-slate-900/80 text-slate-400 hover:text-white'
                }`}
              >
                {mun}
              </button>
            ))}
          </div>

          <div className="hidden h-5 w-px bg-slate-800 lg:block" />

          {/* Filtro Tipo (Selección múltiple) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Tipo
            </span>
            <button
              onClick={() => setTiposFiltro([])}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                tiposFiltro.length === 0
                  ? 'bg-slate-800 text-amber-300 border border-amber-500/40'
                  : 'bg-slate-900/80 text-slate-400 hover:text-white'
              }`}
            >
              Todos
            </button>

            {TIPOS_INDIVIDUALES.map((t) => {
              const activo = tiposFiltro.includes(t.id)
              return (
                <button
                  key={t.id}
                  onClick={() => toggleTipo(t.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    activo
                      ? 'bg-slate-800 text-amber-300 border border-amber-500/50 shadow-xs'
                      : 'bg-slate-900/80 text-slate-400 border border-transparent hover:text-white'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${t.dot}`} />
                  {t.label}
                </button>
              )
            })}
          </div>

          {/* Selector de Tienda */}
          <div className="ml-auto">
            <select
              value={tiendaFiltro}
              onChange={(e) => setTiendaFiltro(e.target.value)}
              className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 focus:border-amber-500/50 focus:outline-none"
            >
              {tiendasDisponibles.map((tienda) => (
                <option key={tienda} value={tienda}>
                  {tienda === 'Todas' ? 'Todas las tiendas' : tienda}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Barra de navegación de mes + Leyenda + Selector de vista */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-slate-800 bg-[#0F1522] p-1">
              <button
                onClick={() => cambiarMes(-1)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Mes anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[145px] text-center text-sm font-bold capitalize text-white">
                {nombreMes}
              </span>
              <button
                onClick={() => cambiarMes(1)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Mes siguiente"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              onClick={irAHoy}
              className="rounded-xl border border-slate-800 bg-[#0F1522] px-3 py-2 text-xs font-semibold text-slate-300 hover:border-amber-500/40 hover:text-amber-300"
            >
              Hoy
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="hidden xl:flex items-center gap-3 text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-red-500" /> Copa de Liga
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-sky-400" /> Desafío de Liga
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-400" /> Liga
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> Prelanzamiento
              </span>
            </div>

            <div className="inline-flex rounded-xl border border-slate-800 bg-[#0F1522] p-1 text-xs font-semibold">
              {(['semana', 'mes', 'lista'] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setVista(v)}
                  className={`rounded-lg px-3 py-1 capitalize transition-colors ${
                    vista === v
                      ? 'bg-red-800 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* VISTA MES (CUADRÍCULA L - D) */}
      {vista === 'mes' && (
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0D1320]">
          <div className="grid grid-cols-7 border-b border-slate-800 bg-[#111827] py-2.5 text-center text-xs font-bold uppercase text-slate-400">
            <div>L</div>
            <div>M</div>
            <div>X</div>
            <div>J</div>
            <div>V</div>
            <div>S</div>
            <div>D</div>
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-800/70">
            {celdasMes.map((celda, idx) => {
              if (!celda.fechaISO || !celda.dia) {
                return <div key={idx} className="min-h-[115px] bg-[#090D16]/60 p-2" />
              }

              const esHoy = celda.fechaISO === hoyISO
              const eventosDia = eventosFiltrados.filter((e) => e.fecha === celda.fechaISO)

              return (
                <div
                  key={celda.fechaISO}
                  className={`min-h-[115px] p-1.5 sm:p-2 transition-colors ${
                    esHoy ? 'bg-red-950/15' : 'hover:bg-slate-900/40'
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        esHoy
                          ? 'bg-red-600 text-white shadow-sm'
                          : 'text-slate-400'
                      }`}
                    >
                      {celda.dia}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {eventosDia.map((ev) => {
                      const est = estiloPorTipo(ev.tipo)
                      return (
                        <button
                          key={ev.id}
                          onClick={() => setEventoActivo(ev)}
                          className={`flex w-full items-center gap-1.5 rounded border px-1.5 py-0.5 text-left text-[10px] font-bold uppercase tracking-tight transition-colors ${est.pill}`}
                          title={`${ev.titulo} - ${ev.tienda}`}
                        >
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${est.dot}`} />
                          <span className="truncate">{ev.tienda}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* VISTA SEMANA / LISTA */}
      {(vista === 'lista' || vista === 'semana') && (
        <div className="space-y-2.5">
          {eventosDelMes.length > 0 ? (
            eventosDelMes.map((ev) => {
              const est = estiloPorTipo(ev.tipo)
              return (
                <button
                  key={ev.id}
                  onClick={() => setEventoActivo(ev)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F1522] p-4 text-left hover:border-red-800/60 transition-colors"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="min-w-[68px] rounded-lg border border-red-900/50 bg-red-950/50 px-2.5 py-1.5 text-center">
                      <span className="text-xs font-extrabold uppercase text-amber-400">
                        {new Date(ev.fecha + 'T00:00:00').toLocaleDateString('es-ES', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </span>
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${est.dot}`} />
                        <span className="text-xs font-bold uppercase text-slate-300">
                          {ev.tipo}
                        </span>
                        {ev.hora && (
                          <span className="text-xs text-slate-500">• {ev.hora}</span>
                        )}
                      </div>
                      <p className="mt-0.5 text-sm font-bold text-white">{ev.titulo}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                    <MapPin className="h-3.5 w-3.5 text-red-400" />
                    <span>
                      {ev.tienda} ({ev.municipio})
                    </span>
                  </div>
                </button>
              )
            })
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-[#0F1522]/60 py-12 text-center text-sm text-slate-400">
              No hay eventos registrados en {nombreMes} con estos filtros.
            </div>
          )}
        </div>
      )}

      {/* MODAL DETALLE DEL EVENTO AL HACER CLIC */}
      {eventoActivo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setEventoActivo(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#111827] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block rounded bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-xs font-bold uppercase text-amber-300">
                  {eventoActivo.tipo}
                </span>
                <h3 className="mt-2 text-lg font-extrabold text-white">
                  {eventoActivo.titulo}
                </h3>
              </div>
              <button
                onClick={() => setEventoActivo(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2.5 text-sm text-slate-300 border-t border-slate-800 pt-3">
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-red-400" />
                <span>
                  <strong>{eventoActivo.tienda}</strong> — {eventoActivo.municipio}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-amber-400" />
                <span>
                  {eventoActivo.fecha}
                  {eventoActivo.hora ? ` a las ${eventoActivo.hora}` : ''}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-slate-400" />
                <span>Formato {eventoActivo.formato}</span>
              </p>
              {eventoActivo.precio && (
                <p className="flex items-center gap-2">
                  <Coins className="h-4 w-4 text-amber-400" />
                  <span>Inscripción: {eventoActivo.precio}</span>
                </p>
              )}
              {eventoActivo.notas && (
                <p className="rounded-xl bg-slate-900 p-3 text-xs text-slate-400">
                  {eventoActivo.notas}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}