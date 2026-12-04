'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Trophy, Calendar, BarChart3, Home, ShieldCheck, Menu, X } from 'lucide-react'
import { useState } from 'react'

const navItems = [
  { href: '/', label: 'Inicio', icon: Home },
  { href: '/clasificacion', label: 'Clasificación', icon: Trophy },
  { href: '/calendario', label: 'Calendario', icon: Calendar },
  { href: '/torneos', label: 'Torneos y Meta', icon: BarChart3 },
]

export default function Navbar() {
  const pathname = usePathname()
  const [abierto, setAbierto] = useState(false)

  return (
    <header className="sticky top-0 z-50 border-b border-slate-800/80 bg-[#0B0F19]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        {/* Marca Play Región de Murcia */}
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-red-700 to-red-900 border border-amber-500/40 shadow-md shadow-red-950/50 group-hover:border-amber-400 transition-colors">
            <Trophy className="h-5 w-5 text-amber-400" />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-extrabold tracking-tight text-white leading-none">
              PLAY <span className="text-amber-400">REGIÓN DE MURCIA</span>
            </span>
            <span className="text-[11px] font-medium text-slate-400 tracking-wider uppercase mt-0.5">
              Pokémon TCG Circuito Regional
            </span>
          </div>
        </Link>

        {/* Navegación Desktop */}
        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const activo = pathname === item.href
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-all ${
                  activo
                    ? 'bg-red-950/70 text-amber-400 border border-red-800/60'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 ${activo ? 'text-amber-400' : 'text-slate-400'}`} />
                {item.label}
              </Link>
            )
          })}

          <div className="mx-2 h-5 w-px bg-slate-800" />

          <Link
            href="/admin"
            title="Panel de Administración"
            className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
              pathname.startsWith('/admin')
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:bg-slate-800/70 hover:text-amber-400'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Admin</span>
          </Link>
        </nav>

        {/* Botón menú móvil */}
        <button
          onClick={() => setAbierto(!abierto)}
          className="md:hidden rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
          aria-label="Abrir menú"
        >
          {abierto ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Desplegable móvil */}
      {abierto && (
        <div className="md:hidden border-t border-slate-800 bg-[#0B0F19] px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const activo = pathname === item.href
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setAbierto(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                  activo
                    ? 'bg-red-950/70 text-amber-400 border border-red-800/60'
                    : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            )
          })}
          <Link
            href="/admin"
            onClick={() => setAbierto(false)}
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-amber-400/90 hover:bg-slate-800/60"
          >
            <ShieldCheck className="h-4 w-4" />
            Panel de Administración
          </Link>
        </div>
      )}
    </header>
  )
}