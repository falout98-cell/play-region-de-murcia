'use client'

import { useState } from 'react'
import type { MazoArte } from '@/types/database'

function parsearPosicion(pos?: string | null): { x: number; y: number } {
  if (!pos) return { x: 50, y: 28 }
  const nums = pos.match(/\d+(?:\.\d+)?/g)
  if (!nums || nums.length < 2) return { x: 50, y: 28 }
  const x = Math.min(100, Math.max(0, Number(nums[0])))
  const y = Math.min(100, Math.max(0, Number(nums[1])))
  return {
    x: Number.isFinite(x) ? x : 50,
    y: Number.isFinite(y) ? y : 28,
  }
}

interface BannerMazoProps {
  nombre: string | null
  arte?: MazoArte | null
  sprites?: string[] | null
}

export default function BannerMazo({
  nombre,
  arte = null,
  sprites = [],
}: BannerMazoProps) {
  const [errorImg1, setErrorImg1] = useState(false)
  const [errorImg2, setErrorImg2] = useState(false)

  const img1 = !errorImg1 ? arte?.imagen_url_1 || null : null
  const img2 = !errorImg2 ? arte?.imagen_url_2 || null : null
  const pos1 = parsearPosicion(arte?.pos_1)
  const pos2 = parsearPosicion(arte?.pos_2)
  const altTexto = nombre || 'Mazo Pokémon TCG'

  // Caso 1: Banner partido en diagonal (2 cartas protagonistas)
  if (img1 && img2) {
    return (
      <div className="relative h-[52px] w-[144px] sm:w-[156px] shrink-0 overflow-hidden rounded-lg border border-slate-700/80 bg-[#0B1120] shadow-inner">
        {/* Mitad izquierda */}
        <div
          className="absolute inset-y-0 left-0 w-[55%] overflow-hidden"
          style={{ clipPath: 'polygon(0 0, 100% 0, 81.8% 100%, 0 100%)' }}
        >
          <img
            src={img1}
            alt={altTexto}
            loading="lazy"
            onError={() => setErrorImg1(true)}
            className="pointer-events-none absolute max-w-none select-none"
            style={{
              width: '145%',
              height: 'auto',
              left: '46%',
              top: '50%',
              transform: `translate(-${pos1.x}%, -${pos1.y}%)`,
            }}
          />
        </div>

        {/* Mitad derecha */}
        <div
          className="absolute inset-y-0 right-0 w-[55%] overflow-hidden"
          style={{ clipPath: 'polygon(20.9% 0, 100% 0, 100% 100%, 2.7% 100%)' }}
        >
          <img
            src={img2}
            alt={altTexto}
            loading="lazy"
            onError={() => setErrorImg2(true)}
            className="pointer-events-none absolute max-w-none select-none"
            style={{
              width: '145%',
              height: 'auto',
              left: '54%',
              top: '50%',
              transform: `translate(-${pos2.x}%, -${pos2.y}%)`,
            }}
          />
        </div>

        <div className="pointer-events-none absolute inset-0 rounded-lg shadow-[inset_0_0_12px_rgba(0,0,0,0.45)]" />
      </div>
    )
  }

  // Caso 2: Banner único (1 carta protagonista)
  const unicaImg = img1 || img2
  const unicaPos = img1 ? pos1 : pos2

  if (unicaImg) {
    return (
      <div className="relative h-[52px] w-[144px] sm:w-[156px] shrink-0 overflow-hidden rounded-lg border border-slate-700/80 bg-[#0B1120] shadow-inner">
        <img
          src={unicaImg}
          alt={altTexto}
          loading="lazy"
          onError={() => {
            if (img1) setErrorImg1(true)
            else setErrorImg2(true)
          }}
          className="pointer-events-none absolute max-w-none select-none"
          style={{
            width: '122%',
            height: 'auto',
            left: '50%',
            top: '50%',
            transform: `translate(-${unicaPos.x}%, -${unicaPos.y}%)`,
          }}
        />
        <div className="pointer-events-none absolute inset-0 rounded-lg shadow-[inset_0_0_14px_rgba(0,0,0,0.45)]" />
      </div>
    )
  }

  // Respaldo: sprites clásicos si el arquetipo aún no tiene arte en mazos_arte
  return (
    <div className="flex h-[52px] w-[144px] sm:w-[156px] shrink-0 items-center justify-center gap-1 rounded-lg border border-slate-800 bg-slate-950/80">
      {sprites && sprites.length > 0 ? (
        sprites.slice(0, 2).map((src, idx) => (
          <img
            key={`${altTexto}-sp-${idx}`}
            src={src}
            alt={altTexto}
            loading="lazy"
            className="h-9 w-9 object-contain"
          />
        ))
      ) : (
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
          Sin arte
        </span>
      )}
    </div>
  )
}
