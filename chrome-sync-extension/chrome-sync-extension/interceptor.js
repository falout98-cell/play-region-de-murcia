(function () {
    function notificarSiEsListaEventos(url, textoRespuesta) {
      if (!url || !url.includes('DataActionGetEventList')) return
      try {
        const data = JSON.parse(textoRespuesta)
        window.postMessage({ source: 'PLAY_MURCIA_SYNC', payload: data }, '*')
      } catch {
        // Ignorar si no es JSON válido
      }
    }
  
    // 1. Interceptar XMLHttpRequest (usado por Play! Pokémon / OutSystems)
    const origOpen = XMLHttpRequest.prototype.open
    const origSend = XMLHttpRequest.prototype.send
  
    XMLHttpRequest.prototype.open = function (method, url, ...rest) {
      this._playMurciaUrl = typeof url === 'string' ? url : String(url || '')
      return origOpen.apply(this, [method, url, ...rest])
    }
  
    XMLHttpRequest.prototype.send = function (...args) {
      this.addEventListener('load', function () {
        if (this.status === 200 && this.responseText) {
          notificarSiEsListaEventos(this._playMurciaUrl, this.responseText)
        }
      })
      return origSend.apply(this, args)
    }
  
    // 2. Interceptar fetch como respaldo
    const origFetch = window.fetch
    window.fetch = async function (...args) {
      const response = await origFetch.apply(this, args)
      try {
        const url = typeof args[0] === 'string' ? args[0] : args[0]?.url || ''
        if (url.includes('DataActionGetEventList')) {
          const clone = response.clone()
          clone.text().then((txt) => notificarSiEsListaEventos(url, txt)).catch(() => {})
        }
      } catch {
        // Ignorar errores
      }
      return response
    }
  })()