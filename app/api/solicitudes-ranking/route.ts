import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseSecretKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !supabaseSecretKey) {
      return NextResponse.json(
        { error: 'Falta configuración de Supabase en el servidor.' },
        { status: 500 }
      )
    }

    const body = await req.json()
    const nombreWeb = String(body?.nombreWeb || '').trim()
    const nombrePokemon = String(body?.nombrePokemon || '').trim()
    const equipo = String(body?.equipo || '').trim() || null
    const telefono = String(body?.telefono || '').trim()

    if (!nombreWeb || !nombrePokemon || !telefono) {
      return NextResponse.json(
        { error: 'Completa tu nombre en la web, tu nombre oficial en Pokémon y tu teléfono.' },
        { status: 400 }
      )
    }

    // Evitar nombres abreviados tipo "Carlos M."
    const palabras = nombrePokemon.split(/\s+/).filter(Boolean)
    const ultimaPalabra = palabras[palabras.length - 1] || ''
    if (palabras.length < 2 || /^[A-Za-zÁÉÍÓÚÑáéíóúñ]\.?$/.test(ultimaPalabra)) {
      return NextResponse.json(
        {
          error:
            'Debes aparecer con tu nombre y apellido completos en Play! Pokémon (no se admiten iniciales como "Carlos M.").',
        },
        { status: 400 }
      )
    }

    const supabase = createClient(supabaseUrl, supabaseSecretKey)

    // Comprobar si ya hay una solicitud pendiente con ese mismo nombre oficial
    const { data: existente } = await supabase
      .from('solicitudes_ranking')
      .select('id')
      .ilike('nombre_pokemon', nombrePokemon)
      .eq('estado', 'pendiente')
      .maybeSingle()

    if (existente) {
      return NextResponse.json(
        { error: 'Ya existe una solicitud pendiente con ese nombre de Play! Pokémon.' },
        { status: 409 }
      )
    }

    const { error } = await supabase.from('solicitudes_ranking').insert({
      nombre_web: nombreWeb,
      nombre_pokemon: nombrePokemon,
      equipo,
      telefono,
      estado: 'pendiente',
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ ok: true })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Error interno enviando la solicitud.' },
      { status: 500 }
    )
  }
}