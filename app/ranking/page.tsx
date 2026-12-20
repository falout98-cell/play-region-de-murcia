import { createClient } from '@/lib/supabase/server'
import RankingInteractivo from '@/components/RankingInteractivo'
import SolicitarAltaRanking from '@/components/SolicitarAltaRanking'
import type { HistorialCP, Jugador } from '@/types/database'

export const dynamic = 'force-dynamic'

export default async function RankingPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const supabase = await createClient()
  const params = await searchParams
  const perfilRaw = params.perfil
  const perfilInicialId =
    typeof perfilRaw === 'string' && perfilRaw.trim() ? perfilRaw.trim() : null

  const { data: jugadores } = await supabase
    .from('jugadores')
    .select('*')
    .order('cp_oficiales', { ascending: false })
    .order('puntos_regionales', { ascending: false })

  let historialInicial: HistorialCP[] = []

  if (perfilInicialId) {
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
        perfilInicialId={perfilInicialId}
        historialInicial={historialInicial}
      />

      <div className="mx-auto max-w-5xl px-4 pb-12 sm:px-6">
        <SolicitarAltaRanking />
      </div>
    </div>
  )
}
