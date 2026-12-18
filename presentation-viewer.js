(() => {
  const deck = document.querySelector('#presentation-deck');
  const slides = [...deck.querySelectorAll('.presentation-slide')];
  const jumps = [...document.querySelectorAll('.presentation-jump a')];
  const controls = deck.querySelector('.presentation-controls');
  const previous = deck.querySelector('#slide-previous');
  const next = deck.querySelector('#slide-next');
  const counter = deck.querySelector('#slide-counter');
  const fullscreen = deck.querySelector('#presentation-fullscreen');
  const header = document.querySelector('.presentation-header');
  let current = 0;

  function showSlide(index, updateAddress = true) {
    current = Math.max(0, Math.min(index, slides.length - 1));
    slides.forEach((slide, position) => { slide.hidden = position !== current; });
    previous.disabled = current === 0;
    next.disabled = current === slides.length - 1;
    counter.value = `${current + 1} / ${slides.length}`;
    const hash = `#${slides[current].id}`;
    for (const link of jumps) {
      if (link.hash === hash) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    if (updateAddress && hash !== location.hash) history.replaceState(history.state, '', hash);
  }

  function showAddressedSlide() {
    showSlide(slides.findIndex(slide => `#${slide.id}` === location.hash), false);
  }

  function syncFullscreenLabel() {
    const active = document.fullscreenElement === deck || deck.classList.contains('is-immersive');
    fullscreen.textContent = active ? '전체화면 종료' : '전체화면';
  }

  function setImmersive(enabled) {
    deck.classList.toggle('is-immersive', enabled);
    document.body.classList.toggle('has-immersive-deck', enabled);
    header.inert = enabled;
    syncFullscreenLabel();
    fullscreen.focus({ preventScroll: true });
  }

  async function toggleFullscreen() {
    if (document.fullscreenElement === deck) {
      await document.exitFullscreen();
      return;
    }
    if (deck.classList.contains('is-immersive')) {
      setImmersive(false);
      return;
    }
    if (document.fullscreenEnabled && deck.requestFullscreen) {
      try {
        await deck.requestFullscreen();
        return;
      } catch {
        // A browser or embedded viewer can deny native fullscreen.
      }
    }
    setImmersive(true);
  }

  previous.addEventListener('click', () => showSlide(current - 1));
  next.addEventListener('click', () => showSlide(current + 1));
  fullscreen.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', syncFullscreenLabel);
  window.addEventListener('hashchange', showAddressedSlide);

  for (const link of jumps) {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showSlide(slides.findIndex(slide => `#${slide.id}` === link.hash));
    });
  }

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.matches('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'Escape' && deck.classList.contains('is-immersive')) {
      event.preventDefault();
      setImmersive(false);
      return;
    }
    const step = { ArrowLeft: -1, PageUp: -1, ArrowRight: 1, PageDown: 1 }[event.key];
    if (step === 1 || step === -1) {
      event.preventDefault();
      showSlide(current + step);
    }
  });

  showAddressedSlide();
  deck.classList.add('is-interactive');
  controls.hidden = false;
})();
