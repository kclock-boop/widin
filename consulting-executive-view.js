window.widinExecutiveView = (() => {
  const deck = document.getElementById("executive-deck");
  const stage = document.getElementById("executive-slides");
  const previous = document.getElementById("executive-prev");
  const next = document.getElementById("executive-next");
  const select = document.getElementById("executive-slide-select");
  const count = document.getElementById("executive-counter");
  const fullscreen = document.getElementById("executive-fullscreen");
  let current = 0;
  let pages = [];

  function element(parent, tag, text, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  }
  function header(slide, data) {
    const entry = element(slide, "header", undefined, "executive-slide-header");
    element(entry, "h2", data.title);
    element(entry, "p", data.subtitle);
  }
  function footer(slide, data, index, total) {
    const entry = element(slide, "footer", undefined, "executive-slide-footer");
    element(entry, "span", data.footer + " · " + data.notice);
    element(entry, "span", String(index + 1).padStart(2, "0") + " / " + total);
  }
  function cover(slide, data) {
    const photo = element(slide, "div", undefined, "executive-cover-photo");
    const image = element(photo, "img");
    image.src = "assets/widin-headquarters.jpg";
    image.alt = "위딘 창원 본사 회사소개 전경";
    const body = element(slide, "div", undefined, "executive-cover-content");
    element(body, "p", "2026년 경남형 스마트공장 컨설팅지원사업");
    element(body, "h2", data.title);
    element(body, "h3", data.subtitle);
    element(body, "p", "수행기록 기간  " + data.period + " · 컨설턴트  " + data.consultants);
    element(body, "small", data.status);
  }
  function panelContent(slide, data) {
    const body = element(slide, "div", undefined, "executive-panels");
    for (const panel of data.panels) {
      const item = element(body, "section", undefined, "executive-panel");
      element(item, "h3", panel.heading);
      const text = element(item, "p", panel.text, "executive-panel-text");
      if (panel.missing) text.dataset.missing = "true";
      text.title = panel.fullText;
      element(item, "small", panel.source + (panel.text.endsWith("…") ? " · 전체 원문은 보고서 및 PPTX 발표자 노트" : ""), "executive-source");
    }
  }
  function metricContent(slide, data) {
    const body = element(slide, "div", undefined, "executive-metrics-content");
    const numbers = element(body, "div", undefined, "executive-metrics");
    for (const metric of data.metrics) {
      const block = element(numbers, "div", undefined, "executive-metric");
      element(block, "strong", metric.value);
      element(block, "span", metric.label);
    }
    const progress = element(body, "div", undefined, "executive-progress");
    for (const entry of data.progress) {
      const cell = element(progress, "span", entry.number + "회", "executive-progress-cell");
      cell.dataset.status = entry.status;
    }
    const legend = element(body, "div", undefined, "executive-legend");
    for (const [status, label] of [["reviewed","검토·제출 표시"],["recorded","기록 입력"],["empty","미입력"]]) {
      const item = element(legend, "span", undefined, "executive-legend-item");
      element(item, "i").dataset.status = status;
      element(item, "span", label);
    }
    const detail = element(body, "div", undefined, "executive-hours");
    element(detail, "p", "확인된 입력 근무시간  " + data.hours);
    element(detail, "p", "수행기록 기간  " + data.period);
    element(body, "p", data.dataAlert, "executive-data-alert");
  }
  function timelineContent(slide, data) {
    const body = element(slide, "div", undefined, "executive-timeline");
    for (const group of data.groups) {
      const column = element(body, "section", undefined, "executive-phase");
      element(column, "h3", group.title);
      for (const row of group.rows) {
        const item = element(column, "div", undefined, "executive-round");
        element(item, "strong", row.number + "회차  " + row.title);
        element(item, "small", row.date + " · " + row.status);
        item.dataset.status = row.reviewed ? "reviewed" : row.recorded ? "recorded" : "empty";
      }
    }
  }
  function show(index) {
    current = Math.max(0, Math.min(index, pages.length - 1));
    pages.forEach((page, i) => { page.hidden = i !== current; });
    previous.disabled = current === 0;
    next.disabled = current === pages.length - 1;
    select.value = String(current);
    count.textContent = (current + 1) + " / " + pages.length;
  }
  function render(model) {
    const slides = model.slides;
    stage.replaceChildren();
    select.replaceChildren();
    pages = slides.map((data, index) => {
      const option = element(select, "option", (index + 1) + ". " + data.title);
      option.value = String(index);
      const slide = element(stage, "article", undefined, "executive-slide executive-" + data.type);
      slide.dataset.slide = String(index + 1);
      slide.setAttribute("aria-label", (index + 1) + ". " + data.title);
      if (data.example) slide.classList.add("executive-example");
      if (data.type === "cover") cover(slide, data);
      else {
        header(slide, data);
        if (data.type === "panels") panelContent(slide, data);
        else if (data.type === "metrics") metricContent(slide, data);
        else if (data.type === "timeline") timelineContent(slide, data);
        footer(slide, data, index, slides.length);
      }
      return slide;
    });
    show(current);
  }
  function visible() { return !deck.hidden; }
  function syncFullscreen() {
    const active = document.fullscreenElement === deck || deck.classList.contains("executive-immersive");
    fullscreen.textContent = active ? "전체화면 종료" : "전체화면";
  }
  function immersive(enabled) {
    deck.classList.toggle("executive-immersive", enabled);
    document.body.classList.toggle("executive-immersive-page", enabled);
    syncFullscreen();
  }
  previous.addEventListener("click", () => show(current - 1));
  next.addEventListener("click", () => show(current + 1));
  select.addEventListener("change", () => show(Number(select.value)));
  fullscreen.addEventListener("click", async () => {
    if (document.fullscreenElement === deck) { await document.exitFullscreen(); return; }
    if (deck.classList.contains("executive-immersive")) { immersive(false); return; }
    if (document.fullscreenEnabled && deck.requestFullscreen) {
      try { await deck.requestFullscreen(); return; } catch { /* Browser may block fullscreen. */ }
    }
    immersive(true);
  });
  document.addEventListener("fullscreenchange", syncFullscreen);
  document.addEventListener("keydown", event => {
    if (!visible() || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.target.matches("input,textarea,select,[contenteditable]")) return;
    if (event.key === "Escape" && deck.classList.contains("executive-immersive")) immersive(false);
    const step = { ArrowLeft:-1, PageUp:-1, ArrowRight:1, PageDown:1 }[event.key];
    if (step) { event.preventDefault(); show(current + step); }
  });
  return { render, show };
})();
