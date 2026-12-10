import { createClient } from '@/lib/supabase/server'
import CalendarioInteractivo from '@/components/CalendarioInteractivo'
import type { EventoCalendario } from '@/types/database'

export const dynamic = 'force-dynamic'

export default async function CalendarioPage() {
  const supabase = await createClient()

  const { data: eventos } = await supabase
    .from('eventos_calendario')
    .select('*')
    .order('fecha', { ascending: true })

  return <CalendarioInteractivo eventos={(eventos as EventoCalendario[]) || []} />
}