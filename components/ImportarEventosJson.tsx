'use client'

import { useState } from 'react'

export default function ImportarEventosJson() {
  const [rawJson, setRawJson] = useState('')
  const [cargando, setCargando] = useState(false)
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

  async function manejarImportacion(e: React.FormEvent) {
    e.preventDefault()
    setCargando(true)
    setMensaje(null)

    try {
      const res = await fetch('/api/importar-eventos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawJson }),
      })
      const data = await res.json()

      if (!res.ok) {
        setMensaje({ tipo: 'error', texto: data.error || 'Error al importar eventos.' })
      } else {
        setMensaje({
          tipo: 'ok',
          texto: `Calendario actualizado: ${data.guardados} de ${data.total} torneos guardados.`,
        })
        setRawJson('')
      }
    } catch {
      setMensaje({ tipo: 'error', texto: 'Error de conexión con el servidor.' })
    } finally {
      setCargando(false)
    }
  }

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/80 p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Sincronizar Calendario (Play! Pokémon)
          </h2>
          <p className="text-xs text-slate-400">
            Abre el buscador oficial en Chrome, pulsa F12 → Network → Fetch/XHR, haz clic derecho
            en <code className="text-slate-200">DataActionGetEventList</code> → Copy → Copy response y pégalo aquí.
          </p>
        </div>
        <a
          href="https://events.pokemon.com/EventLocator/?locale=es-419&range=100&iskm=true&latitude=38.02789320000001&longitude=-1.3861193&filters=prerelease,league_cup,league_challenge,tcg"
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          Abrir Event Locator ↗
        </a>
      </div>

      <form onSubmit={manejarImportacion} className="space-y-3">
        <textarea
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          rows={5}
          placeholder='Pega aquí el JSON completo de DataActionGetEventList ({"versionInfo":...})'
          className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-red-500 focus:outline-none"
        />

        <div className="flex items-center justify-between gap-3">
          <button
            type="submit"
            disabled={cargando || !rawJson.trim()}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {cargando ? 'Guardando torneos...' : 'Importar torneos al calendario'}
          </button>

          {mensaje && (
            <p
              className={`text-xs font-medium ${
                mensaje.tipo === 'ok' ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {mensaje.texto}
            </p>
          )}
        </div>
      </form>
    </section>
  )
}