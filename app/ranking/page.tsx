import { createClient } from '@/lib/supabase/server'
import RankingInteractivo from '@/components/RankingInteractivo'
import type { Jugador } from '@/types/database'

export default async function RankingPage() {
  const supabase = await createClient()

  const { data: jugadores } = await supabase
    .from('jugadores')
    .select('*')
    .order('cp_oficiales', { ascending: false })
    .order('puntos_regionales', { ascending: false })

  return <RankingInteractivo jugadores={(jugadores as Jugador[]) || []} />
}