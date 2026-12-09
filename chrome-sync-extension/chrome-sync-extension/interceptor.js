(function () {
    const origFetch = window.fetch
    window.fetch = async function (...args) {
      const response = await origFetch.apply(this, args)
      try {
        const url = typeof args[0] === 'string' ? args[0] : args[0]?.url || ''
        if (url.includes('DataActionGetEventList')) {
          const clone = response.clone()
          clone
            .json()
            .then((data) => {
              window.postMessage({ source: 'PLAY_MURCIA_SYNC', payload: data }, '*')
            })
            .catch(() => {})
        }
      } catch {
        // Ignorar errores de lectura
      }
      return response
    }
  })()