let sincronizadoEnEstaCarga = false

function mostrarAviso(texto, esError = false) {
  let banner = document.getElementById('play-murcia-sync-toast')
  if (!banner) {
    banner = document.createElement('div')
    banner.id = 'play-murcia-sync-toast'
    Object.assign(banner.style, {
      position: 'fixed',
      bottom: '20px',
      right: '20px',
      zIndex: '2147483647',
      padding: '12px 18px',
      borderRadius: '10px',
      fontFamily: 'system-ui, sans-serif',
      fontSize: '13px',
      fontWeight: '600',
      color: '#ffffff',
      boxShadow: '0 10px 25px rgba(0,0,0,0.35)',
    })
    ;(document.body || document.documentElement).appendChild(banner)
  }

  banner.style.backgroundColor = esError ? '#dc2626' : '#059669'
  banner.textContent = texto
}

window.addEventListener('message', async (event) => {
  if (event.source !== window || event.data?.source !== 'PLAY_MURCIA_SYNC') return

  const payload = event.data.payload
  const lista = payload?.data?.EventList?.List
  if (!Array.isArray(lista) || lista.length === 0 || sincronizadoEnEstaCarga) return

  sincronizadoEnEstaCarga = true
  mostrarAviso(`Sincronizando ${lista.length} torneos con Play Región de Murcia...`)

  try {
    const res = await fetch('https://play-region-de-murcia.vercel.app/api/importar-eventos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload }),
    })
    const data = await res.json()

    if (!res.ok) {
      sincronizadoEnEstaCarga = false
      mostrarAviso(`Error al sincronizar: ${data.error || 'Fallo en servidor'}`, true)
    } else {
      mostrarAviso(`✅ Play Región de Murcia: ${data.guardados} torneos sincronizados`)
    }
  } catch {
    sincronizadoEnEstaCarga = false
    mostrarAviso('Error de red enviando torneos a Play Región de Murcia', true)
  }
})