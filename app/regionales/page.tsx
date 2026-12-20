import { createClient } from '@/lib/supabase/server'
import RegionalesInteractivo from '@/components/RegionalesInteractivo'
import type {
  Equipo,
  Jugador,
  MazoArte,
  Regional,
  ResultadoRegional,
} from '@/types/database'

export const dynamic = 'force-dynamic'

export default async function RegionalesPage() {
  const supabase = await createClient()

  const [
    { data: regionales },
    { data: resultados },
    { data: jugadores },
    { data: equipos },
    { data: mazosArte },
  ] = await Promise.all([
    supabase.from('regionales').select('*').order('fecha', { ascending: false }),
    supabase
      .from('resultados_regionales')
      .select('*')
      .order('posicion', { ascending: true }),
    supabase.from('jugadores').select('*').order('nombre', { ascending: true }),
    supabase.from('equipos').select('*').order('nombre', { ascending: true }),
    supabase.from('mazos_arte').select('*'),
  ])

  return (
    <RegionalesInteractivo
      regionales={(regionales as Regional[]) || []}
      resultados={(resultados as ResultadoRegional[]) || []}
      jugadores={(jugadores as Jugador[]) || []}
      equipos={(equipos as Equipo[]) || []}
      mazosArte={(mazosArte as MazoArte[]) || []}
    />
  )
}
