import { createClient } from '@/lib/supabase/server'
import RankingInteractivo from '@/components/RankingInteractivo'
import SolicitarAltaRanking from '@/components/SolicitarAltaRanking'
import type { Jugador } from '@/types/database'

export const dynamic = 'force-dynamic'

export default async function RankingPage() {
  const supabase = await createClient()

  const { data: jugadores } = await supabase
    .from('jugadores')
    .select('*')
    .order('cp_oficiales', { ascending: false })
    .order('puntos_regionales', { ascending: false })

  return (
    <div className="space-y-8">
      <RankingInteractivo jugadores={(jugadores as Jugador[]) || []} />

      <div className="mx-auto max-w-5xl px-4 pb-12 sm:px-6">
        <SolicitarAltaRanking />
      </div>
    </div>
  )
}