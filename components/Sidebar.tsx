'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Calendar, Trophy, Globe, ShieldCheck, Menu, X } from 'lucide-react'
import { useState } from 'react'

const menuItems = [
  { href: '/calendario', label: 'Calendario', icon: Calendar },
  { href: '/ranking', label: 'Ranking', icon: Trophy },
  { href: '/regionales', label: 'Regionales', icon: Globe },
]

function PokeballMurciaIcon({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="30" fill="#0F1522" />
      <path d="M 6 32 A 26 26 0 0 1 58 32 Z" fill="#A61C31" />
      <path d="M 6 32 A 26 26 0 0 0 58 32 Z" fill="#F59E0B" />
      <rect x="4" y="28.5" width="56" height="7" fill="#0F1522" />
      <circle cx="32" cy="32" r="26" fill="none" stroke="#0F1522" strokeWidth="4" />
      <circle cx="32" cy="32" r="9.5" fill="#0F1522" />
      <circle cx="32" cy="32" r="6" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.5" />
    </svg>
  )
}

export default function Sidebar({ ultimaSync }: { ultimaSync?: string | null }) {
  const pathname = usePathname()
  const [movilAbierto, setMovilAbierto] = useState(false)

  const contenidoSidebar = (
    <div className="flex h-full flex-col justify-between bg-[#0B0F19] border-r border-slate-800/80 px-3.5 py-5">
      <div className="space-y-6">
        {/* Logo y Marca */}
        <Link
          href="/calendario"
          onClick={() => setMovilAbierto(false)}
          className="flex items-center gap-3 px-2 group"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 to-[#0B0F19] border border-amber-500/40 shadow-lg shadow-red-950/40 group-hover:border-amber-400 transition-colors">
            <PokeballMurciaIcon className="h-7 w-7" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400/90">
              PLAY! POKÉMON • TCG
            </p>
            <p className="truncate text-sm font-extrabold text-white">
              Región de Murcia
            </p>
          </div>
        </Link>

        {/* Navegación principal */}
        <nav className="space-y-1.5">
          {menuItems.map((item) => {
            const Icon = item.icon
            const activo =
              pathname === item.href || pathname.startsWith(`${item.href}/`)
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMovilAbierto(false)}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                  activo
                    ? 'bg-gradient-to-r from-red-950/90 to-red-900/40 text-amber-400 border border-red-800/60 shadow-sm'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${activo ? 'text-amber-400' : 'text-slate-400'}`}
                />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>
      </div>

      {/* Pie lateral: estado de sincronización y acceso Admin */}
      <div className="space-y-3 pt-4 border-t border-slate-800/80">
        <div className="rounded-xl border border-slate-800/80 bg-[#111827]/70 px-3 py-2.5 text-[11px] text-slate-400">
          <div className="flex items-center gap-2 font-semibold text-slate-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Portal Regional Activo</span>
          </div>
          <p className="mt-1 text-[10px] text-slate-500">
            {ultimaSync ? `Actualizado: ${ultimaSync}` : 'Región de Murcia • Temp. 26/27'}
          </p>
        </div>

        <Link
          href="/admin"
          onClick={() => setMovilAbierto(false)}
          className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
            pathname.startsWith('/admin')
              ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
              : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-amber-500/40 hover:text-amber-300'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          <span>Administración</span>
        </Link>
      </div>
    </div>
  )

  return (
    <>
      {/* Barra superior solo visible en móvil */}
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-slate-800 bg-[#0B0F19]/95 px-4 backdrop-blur md:hidden">
        <Link href="/calendario" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 border border-amber-500/40">
            <PokeballMurciaIcon className="h-6 w-6" />
          </div>
          <span className="text-sm font-extrabold text-white">
            Play Región de Murcia
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMovilAbierto(!movilAbierto)}
          className="rounded-lg p-2 text-slate-300 hover:bg-slate-800"
          aria-label="Abrir menú"
        >
          {movilAbierto ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Cajón móvil */}
      {movilAbierto && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-64">{contenidoSidebar}</div>
          <div
            className="flex-1 bg-black/60 backdrop-blur-xs"
            onClick={() => setMovilAbierto(false)}
          />
        </div>
      )}

      {/* Barra lateral fija en escritorio */}
      <aside className="hidden md:block md:w-60 md:shrink-0">
        <div className="sticky top-0 h-screen">{contenidoSidebar}</div>
      </aside>
    </>
  )
}
