import { Trophy } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-800/80 bg-[#080B12] py-8 text-sm text-slate-400">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
        <div className="flex items-center gap-2.5">
          <Trophy className="h-4 w-4 text-amber-400" />
          <span className="font-semibold text-slate-200">Play Región de Murcia</span>
          <span className="text-slate-600">•</span>
          <span>Comunidad competitiva Pokémon TCG</span>
        </div>
        <p className="text-xs text-slate-500 text-center sm:text-right">
          Portal comunitario independiente de la Región de Murcia. No afiliado oficialmente a The Pokémon Company.
        </p>
      </div>
    </footer>
  )
}