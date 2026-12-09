'use client'

import { useState } from 'react'

const URL_LEADERBOARD_OFICIAL =
  'https://championships.pokemon.com/es-la/competitors/leaderboards?pillar=tcg&division=masters&region=ES&period=1c13d02f09f3f0713f7e41986bef2f36'

export default function SolicitarAltaRanking() {
  const [abierto, setAbierto] = useState(false)
  const [nombreWeb, setNombreWeb] = useState('')
  const [nombrePokemon, setNombrePokemon] = useState('')
  const [equipo, setEquipo] = useState('')
  const [telefono, setTelefono] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [mensaje, setMensaje] = useState<{ tipo: 'ok' | 'error'; texto: string } | null>(null)

  async function enviarSolicitud(e: React.FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setMensaje(null)

    try {
      const res = await fetch('/api/solicitudes-ranking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombreWeb, nombrePokemon, equipo, telefono }),
      })
      const data = await res.json()

      if (!res.ok) {
        setMensaje({ tipo: 'error', texto: data.error || 'No se pudo enviar la solicitud.' })
      } else {
        setMensaje({
          tipo: 'ok',
          texto: 'Solicitud enviada. La revisaremos pronto y aparecerás en el ranking tras la próxima actualización.',
        })
        setNombreWeb('')
        setNombrePokemon('')
        setEquipo('')
        setTelefono('')
      }
    } catch {
      setMensaje({ tipo: 'error', texto: 'Error de conexión con el servidor.' })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">
            ¿No apareces en el ranking regional?
          </h3>
          <p className="text-xs text-slate-400">
            Solo categoría <strong className="text-slate-200">Masters</strong> que compitan en tiendas de la Región de Murcia.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAbierto((v) => !v)}
          className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500"
        >
          {abierto ? 'Cerrar formulario' : 'Solicitar alta en el ranking'}
        </button>
      </div>

      {abierto && (
        <form onSubmit={enviarSolicitud} className="mt-4 space-y-4 border-t border-slate-800 pt-4">
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <strong>Requisito obligatorio:</strong> Para vincular tus Championship Points automáticamente, debes tener visible tu <strong>nombre y apellido completos</strong> en la clasificación oficial de Pokémon (no son válidos nombres abreviados tipo <em>&ldquo;Carlos M.&rdquo;</em>).{' '}
            <a
              href={URL_LEADERBOARD_OFICIAL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline hover:text-white"
            >
              Búscate aquí en el ranking oficial ↗
            </a>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Nombre en Play Región de Murcia *
              </label>
              <input
                type="text"
                required
                value={nombreWeb}
                onChange={(e) => setNombreWeb(e.target.value)}
                placeholder="Ej. Jesús Pérez"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Nombre exacto en la clasificación de Pokémon *
              </label>
              <input
                type="text"
                required
                value={nombrePokemon}
                onChange={(e) => setNombrePokemon(e.target.value)}
                placeholder="Cópialo tal cual sale en Pokémon.com"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Equipo (opcional)
              </label>
              <input
                type="text"
                value={equipo}
                onChange={(e) => setEquipo(e.target.value)}
                placeholder="Ej. Alto Mando, Independiente..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Teléfono de contacto (privado) *
              </label>
              <input
                type="tel"
                required
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Ej. 600 123 456"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="submit"
              disabled={enviando}
              className="rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
            >
              {enviando ? 'Enviando...' : 'Enviar solicitud'}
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
      )}
    </div>
  )
}