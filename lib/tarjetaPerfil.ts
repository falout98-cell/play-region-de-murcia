export interface PuntoMensualTarjeta {
    etiqueta: string // Ej. "DIC 26"
    cp: number
    delta: number | null
  }
  
  export interface DatosTarjetaPerfil {
    nombre: string
    equipo: string | null
    escudoUrl?: string | null
    municipio: string | null
    temporadaLabel: string
    posMurcia: number
    rankEs: number | null
    cp: number
    pp: number
    mejorRankEs: number | null
    mejorCpTemporada: { cp: number; temporada: string }
    puntosMensuales: PuntoMensualTarjeta[]
    fechaGeneracion: string
  }
  
  function drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ) {
    const radio = Math.min(r, w / 2, h / 2)
    ctx.beginPath()
    ctx.moveTo(x + radio, y)
    ctx.arcTo(x + w, y, x + w, y + h, radio)
    ctx.arcTo(x + w, y + h, x, y + h, radio)
    ctx.arcTo(x, y + h, x, y, radio)
    ctx.arcTo(x, y, x + w, y, radio)
    ctx.closePath()
  }
  
  function fitFontSize(
    ctx: CanvasRenderingContext2D,
    texto: string,
    maxWidth: number,
    sizeInicial: number,
    sizeMin: number,
    weight = '800'
  ) {
    let size = sizeInicial
    while (size > sizeMin) {
      ctx.font = `${weight} ${size}px Inter, system-ui, -apple-system, sans-serif`
      if (ctx.measureText(texto).width <= maxWidth) return size
      size -= 2
    }
    return sizeMin
  }
  
  async function cargarImagenEscudo(
    url: string
  ): Promise<{ img: HTMLImageElement; liberar: () => void } | null> {
    let objectUrl: string | null = null
    try {
      const res = await fetch(url, { mode: 'cors' })
      if (!res.ok) return null
      const blob = await res.blob()
      objectUrl = URL.createObjectURL(blob)
  
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image()
        el.onload = () => resolve(el)
        el.onerror = () => reject(new Error('Error decodificando el escudo'))
        el.src = objectUrl as string
      })
  
      if (!img.naturalWidth || !img.naturalHeight) {
        URL.revokeObjectURL(objectUrl)
        return null
      }
  
      const urlParaLiberar = objectUrl
      return {
        img,
        liberar: () => URL.revokeObjectURL(urlParaLiberar),
      }
    } catch {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      return null
    }
  }
  
  function drawPokeballMurcia(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number
  ) {
    ctx.save()
  
    ctx.beginPath()
    ctx.arc(cx, cy, r + 3, 0, Math.PI * 2)
    ctx.fillStyle = '#0B1120'
    ctx.fill()
  
    ctx.beginPath()
    ctx.arc(cx, cy, r, Math.PI, 0, false)
    ctx.closePath()
    ctx.fillStyle = '#A61C31'
    ctx.fill()
  
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI, false)
    ctx.closePath()
    ctx.fillStyle = '#F59E0B'
    ctx.fill()
  
    ctx.fillStyle = '#0B1120'
    ctx.fillRect(cx - r - 1, cy - r * 0.14, (r + 1) * 2, r * 0.28)
  
    ctx.beginPath()
    ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2)
    ctx.fillStyle = '#0B1120'
    ctx.fill()
  
    ctx.beginPath()
    ctx.arc(cx, cy, r * 0.22, 0, Math.PI * 2)
    ctx.fillStyle = '#FEF3C7'
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = '#F59E0B'
    ctx.stroke()
  
    ctx.restore()
  }
  
  export async function generarTarjetaPerfilBlob(datos: DatosTarjetaPerfil): Promise<Blob> {
    const W = 1080
    const H = 1350
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
  
    if (!ctx) {
      throw new Error('No se pudo inicializar el lienzo para generar la tarjeta.')
    }
  
    const escudoCargado = datos.escudoUrl
      ? await cargarImagenEscudo(datos.escudoUrl)
      : null
  
    try {
      // Fondo base degradado
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H)
      bgGrad.addColorStop(0, '#070B13')
      bgGrad.addColorStop(0.55, '#0C1322')
      bgGrad.addColorStop(1, '#080C14')
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, W, H)
  
      // Resplandores sutiles (carmesí y oro)
      const redGlow = ctx.createRadialGradient(140, 180, 10, 140, 180, 520)
      redGlow.addColorStop(0, 'rgba(166, 28, 49, 0.32)')
      redGlow.addColorStop(1, 'rgba(166, 28, 49, 0)')
      ctx.fillStyle = redGlow
      ctx.fillRect(0, 0, W, H)
  
      const goldGlow = ctx.createRadialGradient(940, 1140, 20, 940, 1140, 480)
      goldGlow.addColorStop(0, 'rgba(245, 158, 11, 0.18)')
      goldGlow.addColorStop(1, 'rgba(245, 158, 11, 0)')
      ctx.fillStyle = goldGlow
      ctx.fillRect(0, 0, W, H)
  
      // Franja superior con los colores de la Región de Murcia
      const topBarGrad = ctx.createLinearGradient(0, 0, W, 0)
      topBarGrad.addColorStop(0, '#A61C31')
      topBarGrad.addColorStop(0.5, '#DC2626')
      topBarGrad.addColorStop(1, '#F59E0B')
      ctx.fillStyle = topBarGrad
      ctx.fillRect(0, 0, W, 12)
  
      // Cabecera
      drawPokeballMurcia(ctx, 88, 78, 28)
  
      ctx.textBaseline = 'top'
      ctx.fillStyle = '#F59E0B'
      ctx.font = '800 18px Inter, system-ui, -apple-system, sans-serif'
      ctx.fillText('PLAY! POKÉMON • TCG', 136, 54)
  
      ctx.fillStyle = '#FFFFFF'
      ctx.font = '800 28px Inter, system-ui, -apple-system, sans-serif'
      ctx.fillText('Región de Murcia', 136, 76)
  
      // Etiqueta de temporada a la derecha
      const badgeText =
        datos.temporadaLabel === 'Todos'
          ? 'HISTÓRICO GLOBAL'
          : `TEMPORADA ${datos.temporadaLabel}`
      ctx.font = '800 18px Inter, system-ui, -apple-system, sans-serif'
      const bw = ctx.measureText(badgeText).width + 44
      drawRoundedRect(ctx, W - 56 - bw, 54, bw, 46, 23)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)'
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)'
      ctx.stroke()
  
      ctx.fillStyle = '#FCD34D'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(badgeText, W - 56 - bw / 2, 77)
      ctx.textAlign = 'left'
  
      // Tarjeta Hero del jugador
      const heroX = 56
      const heroY = 140
      const heroW = 968
      const heroH = 216
      drawRoundedRect(ctx, heroX, heroY, heroW, heroH, 28)
      const heroGrad = ctx.createLinearGradient(heroX, heroY, heroX + heroW, heroY + heroH)
      heroGrad.addColorStop(0, 'rgba(127, 29, 29, 0.35)')
      heroGrad.addColorStop(0.55, 'rgba(15, 21, 34, 0.95)')
      heroGrad.addColorStop(1, 'rgba(15, 21, 34, 0.98)')
      ctx.fillStyle = heroGrad
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)'
      ctx.stroke()
  
      // Avatar circular con escudo PNG real (o iniciales si no hay logo)
      const avCx = heroX + 106
      const avCy = heroY + heroH / 2
      const avR = 64
  
      if (escudoCargado) {
        ctx.save()
        ctx.beginPath()
        ctx.arc(avCx, avCy, avR, 0, Math.PI * 2)
        ctx.fillStyle = '#0B1120'
        ctx.fill()
        ctx.clip()
  
        const innerSize = avR * 1.62
        const ratio = Math.min(
          innerSize / escudoCargado.img.naturalWidth,
          innerSize / escudoCargado.img.naturalHeight
        )
        const drawW = escudoCargado.img.naturalWidth * ratio
        const drawH = escudoCargado.img.naturalHeight * ratio
        ctx.drawImage(
          escudoCargado.img,
          avCx - drawW / 2,
          avCy - drawH / 2,
          drawW,
          drawH
        )
        ctx.restore()
  
        ctx.beginPath()
        ctx.arc(avCx, avCy, avR, 0, Math.PI * 2)
        ctx.lineWidth = 4
        ctx.strokeStyle = '#F59E0B'
        ctx.stroke()
      } else {
        ctx.beginPath()
        ctx.arc(avCx, avCy, avR, 0, Math.PI * 2)
        const avGrad = ctx.createLinearGradient(
          avCx - avR,
          avCy - avR,
          avCx + avR,
          avCy + avR
        )
        avGrad.addColorStop(0, '#991B1B')
        avGrad.addColorStop(1, '#111827')
        ctx.fillStyle = avGrad
        ctx.fill()
        ctx.lineWidth = 4
        ctx.strokeStyle = '#F59E0B'
        ctx.stroke()
  
        const baseIniciales = (datos.equipo || datos.nombre || 'PM').trim()
        const palabras = baseIniciales.split(/\s+/).filter(Boolean)
        const iniciales =
          palabras.length >= 2
            ? (palabras[0][0] + palabras[1][0]).toUpperCase()
            : baseIniciales.slice(0, 2).toUpperCase()
  
        ctx.fillStyle = '#FDE68A'
        ctx.font = '900 44px Inter, system-ui, -apple-system, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(iniciales, avCx, avCy + 2)
        ctx.textAlign = 'left'
      }
  
      // Nombre y etiquetas
      const textX = heroX + 206
      const maxNameW = heroW - 246
      const nameSize = fitFontSize(ctx, datos.nombre, maxNameW, 56, 32, '900')
      ctx.fillStyle = '#FFFFFF'
      ctx.textBaseline = 'top'
      ctx.font = `900 ${nameSize}px Inter, system-ui, -apple-system, sans-serif`
      ctx.fillText(datos.nombre, textX, heroY + 56)
  
      // Pastillas de equipo y municipio
      let chipX = textX
      const chipY = heroY + 132
      ctx.font = '700 22px Inter, system-ui, -apple-system, sans-serif'
      ctx.textBaseline = 'middle'
  
      if (datos.equipo) {
        const t = datos.equipo
        const wChip = ctx.measureText(t).width + 44
        drawRoundedRect(ctx, chipX, chipY, wChip, 44, 12)
        ctx.fillStyle = 'rgba(127, 29, 29, 0.55)'
        ctx.fill()
        ctx.lineWidth = 1.5
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)'
        ctx.stroke()
  
        ctx.fillStyle = '#FECACA'
        ctx.fillText(t, chipX + 22, chipY + 23)
        chipX += wChip + 14
      }
  
      if (datos.municipio) {
        const t = datos.municipio
        const wChip = ctx.measureText(t).width + 40
        drawRoundedRect(ctx, chipX, chipY, wChip, 44, 12)
        ctx.fillStyle = 'rgba(30, 41, 59, 0.85)'
        ctx.fill()
        ctx.lineWidth = 1.5
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.4)'
        ctx.stroke()
  
        ctx.fillStyle = '#CBD5E1'
        ctx.fillText(t, chipX + 20, chipY + 23)
      }
  
      // Fila de 3 KPI principales
      const gap = 20
      const kpiY = 386
      const kpiH = 172
      const kpiW = (heroW - gap * 2) / 3
  
      const kpis = [
        {
          label: 'PUESTO ESPAÑA',
          valor: datos.rankEs ? `ES #${datos.rankEs}` : '—',
          sub: 'Categoría Masters',
          colorValor: '#38BDF8',
          borde: 'rgba(56, 189, 248, 0.35)',
        },
        {
          label: 'CP TOTAL',
          valor: `${datos.cp}`,
          sub: 'Championship Points',
          colorValor: '#FBBF24',
          borde: 'rgba(251, 191, 36, 0.4)',
        },
        {
          label: 'PP TOTAL',
          valor: `${datos.pp}`,
          sub: 'Play Points',
          colorValor: '#FFFFFF',
          borde: 'rgba(148, 163, 184, 0.25)',
        },
      ]
  
      kpis.forEach((k, idx) => {
        const x = heroX + idx * (kpiW + gap)
        drawRoundedRect(ctx, x, kpiY, kpiW, kpiH, 24)
        ctx.fillStyle = 'rgba(15, 21, 34, 0.96)'
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = k.borde
        ctx.stroke()
  
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = k.colorValor
        const valSize = fitFontSize(ctx, k.valor, kpiW - 32, 54, 34, '900')
        ctx.font = `900 ${valSize}px Inter, system-ui, -apple-system, sans-serif`
        ctx.fillText(k.valor, x + kpiW / 2, kpiY + 68)
  
        ctx.fillStyle = '#94A3B8'
        ctx.font = '800 17px Inter, system-ui, -apple-system, sans-serif'
        ctx.fillText(k.label, x + kpiW / 2, kpiY + 118)
  
        ctx.fillStyle = '#64748B'
        ctx.font = '600 15px Inter, system-ui, -apple-system, sans-serif'
        ctx.fillText(k.sub, x + kpiW / 2, kpiY + 144)
      })
      ctx.textAlign = 'left'
  
      // Bloque Progreso de CP
      const chartCardY = 588
      const chartCardH = 428
      drawRoundedRect(ctx, heroX, chartCardY, heroW, chartCardH, 26)
      ctx.fillStyle = 'rgba(15, 21, 34, 0.96)'
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.7)'
      ctx.stroke()
  
      ctx.textBaseline = 'top'
      ctx.fillStyle = '#CBD5E1'
      ctx.font = '800 20px Inter, system-ui, -apple-system, sans-serif'
      ctx.fillText('PROGRESO DE CP', heroX + 36, chartCardY + 30)
  
      ctx.textAlign = 'right'
      ctx.fillStyle = '#FBBF24'
      ctx.font = '900 26px Inter, system-ui, -apple-system, sans-serif'
      ctx.fillText(`${datos.cp} CP`, heroX + heroW - 36, chartCardY + 26)
      ctx.textAlign = 'left'
  
      const pts = datos.puntosMensuales
      const plotX = heroX + 54
      const plotY = chartCardY + 104
      const plotW = heroW - 108
      const plotH = 224
  
      for (let i = 0; i <= 3; i++) {
        const gy = plotY + (plotH / 3) * i
        ctx.beginPath()
        ctx.moveTo(plotX, gy)
        ctx.lineTo(plotX + plotW, gy)
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)'
        ctx.lineWidth = 1.5
        ctx.setLineDash([6, 6])
        ctx.stroke()
        ctx.setLineDash([])
      }
  
      if (pts.length === 0) {
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = '#64748B'
        ctx.font = '600 22px Inter, system-ui, -apple-system, sans-serif'
        ctx.fillText(
          'Histórico mensual en recopilación diaria',
          heroX + heroW / 2,
          plotY + plotH / 2
        )
        ctx.textAlign = 'left'
      } else {
        const maxVal = Math.max(...pts.map((p) => p.cp), 10)
        const yMax = Math.max(Math.ceil((maxVal * 1.22) / 10) * 10, 10)
  
        const coords = pts.map((p, idx) => {
          const cx =
            pts.length === 1 ? plotX + plotW / 2 : plotX + (idx / (pts.length - 1)) * plotW
          const cy = plotY + plotH - (p.cp / yMax) * plotH
          return { cx, cy, ...p }
        })
  
        if (coords.length > 1) {
          ctx.beginPath()
          ctx.moveTo(coords[0].cx, plotY + plotH)
          coords.forEach((c) => ctx.lineTo(c.cx, c.cy))
          ctx.lineTo(coords[coords.length - 1].cx, plotY + plotH)
          ctx.closePath()
          const areaGrad = ctx.createLinearGradient(0, plotY, 0, plotY + plotH)
          areaGrad.addColorStop(0, 'rgba(245, 158, 11, 0.35)')
          areaGrad.addColorStop(1, 'rgba(245, 158, 11, 0)')
          ctx.fillStyle = areaGrad
          ctx.fill()
  
          ctx.beginPath()
          coords.forEach((c, idx) => {
            if (idx === 0) ctx.moveTo(c.cx, c.cy)
            else ctx.lineTo(c.cx, c.cy)
          })
          ctx.lineWidth = 5
          ctx.lineJoin = 'round'
          ctx.lineCap = 'round'
          const lineGrad = ctx.createLinearGradient(plotX, 0, plotX + plotW, 0)
          lineGrad.addColorStop(0, '#DC2626')
          lineGrad.addColorStop(1, '#FBBF24')
          ctx.strokeStyle = lineGrad
          ctx.stroke()
        } else {
          ctx.beginPath()
          ctx.moveTo(plotX + 40, coords[0].cy)
          ctx.lineTo(plotX + plotW - 40, coords[0].cy)
          ctx.lineWidth = 3
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)'
          ctx.setLineDash([8, 8])
          ctx.stroke()
          ctx.setLineDash([])
        }
  
        coords.forEach((c, idx) => {
          const esUltimo = idx === coords.length - 1
  
          ctx.beginPath()
          ctx.arc(c.cx, c.cy, esUltimo ? 12 : 9, 0, Math.PI * 2)
          ctx.fillStyle = '#0F1522'
          ctx.fill()
          ctx.lineWidth = 4
          ctx.strokeStyle = esUltimo ? '#FBBF24' : '#EF4444'
          ctx.stroke()
  
          ctx.textAlign = 'center'
          ctx.textBaseline = 'bottom'
          ctx.fillStyle = esUltimo ? '#FDE68A' : '#E2E8F0'
          ctx.font = '800 21px Inter, system-ui, -apple-system, sans-serif'
          ctx.fillText(`${c.cp}`, c.cx, c.cy - 18)
  
          ctx.textBaseline = 'top'
          ctx.fillStyle = '#94A3B8'
          ctx.font = '700 17px Inter, system-ui, -apple-system, sans-serif'
          ctx.fillText(c.etiqueta, c.cx, plotY + plotH + 18)
  
          if (c.delta !== null) {
            ctx.fillStyle =
              c.delta > 0 ? '#34D399' : c.delta < 0 ? '#F87171' : '#64748B'
            ctx.font = '800 16px Inter, system-ui, -apple-system, sans-serif'
            const txtDelta =
              c.delta > 0 ? `+${c.delta}` : c.delta < 0 ? `${c.delta}` : '—'
            ctx.fillText(txtDelta, c.cx, plotY + plotH + 44)
          }
        })
        ctx.textAlign = 'left'
      }
  
      // Fila de 3 logros destacados
      const achY = 1046
      const achH = 162
      const logros = [
        {
          label: 'RANKING MURCIA',
          valor: `TOP ${datos.posMurcia}`,
          sub: 'Clasificación regional',
          color: '#FBBF24',
        },
        {
          label: 'MÁS CP TEMPORADA',
          valor: `${datos.mejorCpTemporada.cp} CP`,
          sub: `Temp. ${datos.mejorCpTemporada.temporada}`,
          color: '#34D399',
        },
        {
          label: 'MEJOR RANKING ESP',
          valor: datos.mejorRankEs ? `#${datos.mejorRankEs}` : '—',
          sub: 'Mejor marca registrada',
          color: '#38BDF8',
        },
      ]
  
      logros.forEach((l, idx) => {
        const x = heroX + idx * (kpiW + gap)
        drawRoundedRect(ctx, x, achY, kpiW, achH, 22)
        ctx.fillStyle = 'rgba(15, 21, 34, 0.92)'
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.7)'
        ctx.stroke()
  
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = l.color
        const vSize = fitFontSize(ctx, l.valor, kpiW - 36, 40, 28, '900')
        ctx.font = `900 ${vSize}px Inter, system-ui, -apple-system, sans-serif`
        ctx.fillText(l.valor, x + kpiW / 2, achY + 58)
  
        ctx.fillStyle = '#CBD5E1'
        ctx.font = '800 16px Inter, system-ui, -apple-system, sans-serif'
        ctx.fillText(l.label, x + kpiW / 2, achY + 104)
  
        ctx.fillStyle = '#64748B'
        ctx.font = '600 15px Inter, system-ui, -apple-system, sans-serif'
        ctx.fillText(l.sub, x + kpiW / 2, achY + 130)
      })
      ctx.textAlign = 'left'
  
      // Pie de tarjeta
      ctx.beginPath()
      ctx.moveTo(heroX, 1252)
      ctx.lineTo(heroX + heroW, 1252)
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.65)'
      ctx.lineWidth = 1.5
      ctx.stroke()
  
      ctx.textBaseline = 'middle'
      ctx.fillStyle = '#94A3B8'
      ctx.font = '700 20px Inter, system-ui, -apple-system, sans-serif'
      ctx.fillText('play-region-de-murcia.vercel.app', heroX, 1294)
  
      ctx.textAlign = 'right'
      ctx.fillStyle = '#64748B'
      ctx.font = '600 19px Inter, system-ui, -apple-system, sans-serif'
      ctx.fillText(datos.fechaGeneracion, heroX + heroW, 1294)
  
      return await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob)
          else reject(new Error('No se pudo exportar la imagen PNG.'))
        }, 'image/png')
      })
    } finally {
      if (escudoCargado) escudoCargado.liberar()
    }
  }
  