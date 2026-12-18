document.querySelectorAll('[data-pdf-preview]').forEach(preview => {
  const frame = preview.querySelector('.pdf-preview-reader');
  const reader = frame.querySelector('.application-pages');
  const controls = frame.querySelector('.pdf-preview-controls');
  const pages = [...reader.querySelectorAll('img')];
  const firstPage = pages[0];
  const lastPage = pages[pages.length - 1];
  const previous = controls.querySelector('[data-page-previous]');
  const next = controls.querySelector('[data-page-next]');
  const counter = controls.querySelector('output');
  const jump = controls.querySelector('.notice-preview-jump');
  const fullscreen = controls.querySelector('[data-preview-fullscreen]');
  const summary = preview.querySelector('summary');
  const background = [];
  let current = 0;
  let pageHeight = 0;
  let readingProgress = 0;

  function pageTop(page) {
    return page.offsetTop - firstPage.offsetTop;
  }

  function syncCurrentPage() {
    if (!preview.open || !pageHeight || firstPage.offsetHeight !== pageHeight) return;

    const readingLine = reader.scrollTop;
    const following = pages.findIndex(page => pageTop(page) > readingLine + 1);
    current = following === -1 ? pages.length - 1 : Math.max(0, following - 1);
    readingProgress = Math.min(1, Math.max(0, (readingLine - pageTop(pages[current])) / pageHeight));
    const label = `${current + 1} / ${pages.length}쪽`;
    if (counter.value !== label) counter.value = label;

    const focused = document.activeElement;
    if ((focused === previous && current === 0) || (focused === next && current === pages.length - 1)) {
      reader.focus({ preventScroll: true });
    }
    previous.disabled = current === 0;
    next.disabled = current === pages.length - 1;
  }

  function fitPages() {
    if (!preview.open || !reader.clientHeight) return;

    // Keep the last page reachable at the same reading line when it is shorter than the pane.
    const padding = Math.max(8, reader.clientHeight - firstPage.offsetTop - lastPage.offsetHeight);
    reader.style.setProperty('--pdf-preview-end-padding', `${padding}px`);
    if (firstPage.offsetHeight !== pageHeight) {
      // Keep the reading position when fullscreen changes the width of each page.
      pageHeight = firstPage.offsetHeight;
      reader.scrollTop = pageTop(pages[current]) + readingProgress * pageHeight;
    }
    syncCurrentPage();
  }

  function goToPage(index) {
    const page = pages[index];
    if (!page) return;
    fitPages();
    reader.scrollTop = pageTop(page);
    syncCurrentPage();
  }

  function syncFullscreen() {
    const active = document.fullscreenElement === frame || frame.classList.contains('is-immersive');
    fullscreen.textContent = active ? '전체화면 종료' : '전체화면';
    fitPages();
  }

  function setImmersive(enabled) {
    frame.classList.toggle('is-immersive', enabled);
    document.body.classList.toggle('has-immersive-pdf-preview', enabled);
    if (enabled) {
      frame.setAttribute('role', 'dialog');
      frame.setAttribute('aria-modal', 'true');
      for (let element = frame; element !== document.body; element = element.parentElement) {
        for (const sibling of element.parentElement.children) {
          if (sibling === element || sibling.inert) continue;
          sibling.inert = true;
          background.push(sibling);
        }
      }
    } else {
      frame.setAttribute('role', 'region');
      frame.removeAttribute('aria-modal');
      for (const sibling of background.splice(0)) sibling.inert = false;
    }
    syncFullscreen();
    fullscreen.focus({ preventScroll: true });
  }

  async function toggleFullscreen() {
    if (frame.classList.contains('is-immersive')) {
      setImmersive(false);
      return;
    }
    if (document.fullscreenElement === frame) {
      await document.exitFullscreen();
      return;
    }
    if (document.fullscreenEnabled && frame.requestFullscreen) {
      try {
        await frame.requestFullscreen();
        fullscreen.focus({ preventScroll: true });
        return;
      } catch {
        // Use in-page fullscreen when the browser declines native fullscreen.
      }
    }
    setImmersive(true);
  }

  previous.addEventListener('click', () => goToPage(current - 1));
  next.addEventListener('click', () => goToPage(current + 1));
  for (const link of preview.querySelectorAll('.notice-contents a')) {
    const index = pages.findIndex(page => `#${page.id}` === link.hash);
    if (index === -1) continue;
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      goToPage(index);
    });
  }
  if (jump) {
    const pageNumber = jump.querySelector('input');
    pageNumber.max = pages.length;
    jump.addEventListener('submit', event => {
      event.preventDefault();
      goToPage(pageNumber.valueAsNumber - 1);
      jump.reset();
    });
  }
  reader.addEventListener('scroll', syncCurrentPage, { passive: true });
  reader.addEventListener('click', () => reader.focus({ preventScroll: true }));
  summary.addEventListener('click', () => summary.focus({ preventScroll: true }));
  preview.addEventListener('toggle', fitPages);
  fullscreen.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', syncFullscreen);
  document.addEventListener('keydown', event => {
    const immersive = frame.classList.contains('is-immersive');
    if (!preview.open || (!immersive && document.fullscreenElement !== frame && !preview.contains(event.target))) return;
    if (event.key === 'Escape' && immersive) {
      event.preventDefault();
      setImmersive(false);
      return;
    }
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]')) return;

    event.preventDefault();
    syncCurrentPage();
    goToPage(current + (event.key === 'ArrowLeft' ? -1 : 1));
  });

  const resize = new ResizeObserver(fitPages);
  resize.observe(reader);
  resize.observe(lastPage);
  previous.setAttribute('aria-keyshortcuts', 'ArrowLeft');
  next.setAttribute('aria-keyshortcuts', 'ArrowRight');
  controls.hidden = false;
});
