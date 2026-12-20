import { createClient } from '@/lib/supabase/server'
import RankingInteractivo from '@/components/RankingInteractivo'
import SolicitarAltaRanking from '@/components/SolicitarAltaRanking'
import type { Equipo, HistorialCP, Jugador } from '@/types/database'

export const dynamic = 'force-dynamic'

const TEMPORADAS_PASADAS = ['25/26', '24/25', '23/24']

type ResumenHistorialPasado = Pick<
  HistorialCP,
  'jugador_id' | 'temporada' | 'fecha' | 'cp' | 'pp' | 'rank_es'
>

export default async function RankingPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const supabase = await createClient()
  const params = await searchParams
  const perfilRaw = params.perfil
  const compararRaw = params.comparar
  const perfilInicialId =
    typeof perfilRaw === 'string' && perfilRaw.trim() ? perfilRaw.trim() : null
  const compararInicialId =
    typeof compararRaw === 'string' && compararRaw.trim()
      ? compararRaw.trim()
      : null

  const [{ data: jugadores }, { data: equipos }, { data: histPasadas }] =
    await Promise.all([
      supabase
        .from('jugadores')
        .select('*')
        .order('cp_oficiales', { ascending: false })
        .order('puntos_regionales', { ascending: false }),
      supabase.from('equipos').select('*').order('nombre', { ascending: true }),
      supabase
        .from('historial_cp')
        .select('jugador_id, temporada, fecha, cp, pp, rank_es')
        .in('temporada', TEMPORADAS_PASADAS)
        .order('fecha', { ascending: true }),
    ])

  let historialInicial: HistorialCP[] = []

  if (perfilInicialId && !compararInicialId) {
    const { data: hist } = await supabase
      .from('historial_cp')
      .select('*')
      .eq('jugador_id', perfilInicialId)
      .order('fecha', { ascending: true })

    if (hist) {
      historialInicial = hist as HistorialCP[]
    }
  }

  return (
    <div className="space-y-8">
      <RankingInteractivo
        jugadores={(jugadores as Jugador[]) || []}
        equipos={(equipos as Equipo[]) || []}
        perfilInicialId={perfilInicialId}
        compararInicialId={compararInicialId}
        historialInicial={historialInicial}
        historialPasadas={(histPasadas as ResumenHistorialPasado[]) || []}
      />

      <div className="mx-auto max-w-5xl px-4 pb-12 sm:px-6">
        <SolicitarAltaRanking />
      </div>
    </div>
  )
}
