import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'
import Sidebar from '@/components/Sidebar'
import { createClient } from '@/lib/supabase/server'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Play Región de Murcia | Pokémon TCG',
  description:
    'Calendario oficial de eventos y ranking competitivo de Pokémon TCG en la Región de Murcia.',
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  let ultimaSyncFormateada: string | null = null

  try {
    const supabase = await createClient()
    const { data } = await supabase
      .from('estado_sincronizacion')
      .select('ultima_sync, estado')
      .eq('id', 1)
      .single()

    if (data?.ultima_sync && data.estado !== 'pendiente') {
      const fecha = new Date(data.ultima_sync)
      ultimaSyncFormateada = fecha.toLocaleString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Europe/Madrid',
      })
    }
  } catch {
    // Mantiene el texto por defecto si aún no se ha ejecutado ninguna sincronización
  }

  return (
    <html lang="es" className="dark">
      <body className={`${inter.className} min-h-screen bg-[#080C14] text-slate-100 antialiased`}>
        <div className="flex min-h-screen flex-col md:flex-row">
          <Sidebar ultimaSync={ultimaSyncFormateada} />
          <main className="flex-1 min-w-0 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
        </div>
        <Analytics />
      </body>
    </html>
  )
}
