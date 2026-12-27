export function setupFullscreen(button, notice) {
  const root = document.documentElement
  const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1)
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) {
    button.hidden = true
    return
  }
  const active = () => Boolean(document.fullscreenElement || root.classList.contains('immersive'))
  const update = () => {
    button.textContent = active() ? '⛶ Sair da tela cheia' : '⛶ Tela cheia'
    button.setAttribute('aria-pressed', String(active()))
  }
  function leaveFallback() {
    root.classList.remove('immersive')
    if (notice) notice.hidden = true
    update()
  }
  button.addEventListener('click', async () => {
    if (active()) {
      if (document.fullscreenElement) await document.exitFullscreen()
      leaveFallback()
    } else {
      try {
        await root.requestFullscreen()
      } catch {
        root.classList.add('immersive')
        if (notice) {
          if (!appleMobile) notice.textContent = 'Este navegador deixou a barra visível. O jogo já ocupa a área disponível.'
          notice.hidden = false
        }
      }
    }
    update()
  })
  document.addEventListener('fullscreenchange', update)
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && root.classList.contains('immersive')) leaveFallback()
  })
  update()
}
