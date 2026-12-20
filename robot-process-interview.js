(() => {
  "use strict";

  const groups = [...document.querySelectorAll("[data-robot-interview-group]")];
  const items = [...document.querySelectorAll("[data-robot-interview-item]")];
  const coreToggle = document.querySelector("[data-core-toggle]");
  const summary = document.getElementById("overall-interview-status");
  const context = document.querySelector('[data-record="robot-process-meeting-context"]');
  const value = (record, key) => record.querySelector('[data-work-field="' + key + '"]').value;
  let coreOnly = false;

  function counts(selection) {
    return {
      reviewed: selection.filter(item => value(item, "status") !== "").length,
      confirmed: selection.filter(item => value(item, "status") === "확인 완료").length,
      requested: selection.filter(item => ["요청 완료", "일부 확보"].includes(value(item, "evidence"))).length,
      evidence: selection.filter(item => ["자료 확보", "현장 열람"].includes(value(item, "evidence"))).length,
      supplier: selection.filter(item => value(item, "supplier") === "확인 완료").length,
      next: selection.filter(item => value(item, "followup").trim() || value(item, "owner").trim() || value(item, "due")).length,
    };
  }

  function updateProgress() {
    for (const group of groups) {
      const groupItems = [...group.querySelectorAll("[data-robot-interview-item]")];
      const c = counts(groupItems);
      group.querySelector("[data-group-progress]").textContent =
        "판정 " + c.reviewed + "/" + groupItems.length + " · 자료 " + c.evidence + " · 공급사 " + c.supplier;
      document.querySelector('[data-nav-progress="' + group.dataset.robotInterviewGroup + '"]').textContent =
        "판정 " + c.reviewed + "/" + groupItems.length + " · 자료 " + c.evidence;
    }
    const c = counts(items);
    summary.textContent = "면담 판정 " + c.reviewed + "/" + items.length + " (확인 완료 " + c.confirmed +
      ") · 자료 요청 중 " + c.requested + " · 자료 확보/열람 " + c.evidence +
      " · 공급사 확인 완료 " + c.supplier + " · 후속조치 기재 " + c.next +
      " · 현재 표시 " + items.filter(item => !item.hidden).length + "개";
  }

  function setCoreOnly(enabled) {
    coreOnly = enabled;
    for (const item of items) item.hidden = enabled && item.dataset.interviewPriority !== "core";
    for (const group of groups) group.hidden = enabled && group.dataset.hasCore !== "true";
    for (const link of document.querySelectorAll("[data-group-link]"))
      link.hidden = enabled && link.dataset.hasCore !== "true";
    coreToggle.setAttribute("aria-pressed", String(enabled));
    coreToggle.textContent = enabled ? "전체 72개 질문 보기" : "1차 핵심 23개만 보기";
    updateProgress();
  }

  function csvCell(value) {
    let content = String(value ?? "");
    if (/^[\s]*[=+\-@\t\r]/.test(content)) content = "'" + content;
    return '"' + content.replaceAll('"', '""') + '"';
  }

  function exportInterview() {
    const rows = [["실제 회의일", "참석자·기업 담당부서", "대표 품번·LOT", "대표 설비·공정", "공정", "구분",
      "질문 항목", "위딘 담당자 질문", "기업 요청자료", "공급사 선정 핵심 확인사항",
      "면담 판정", "요청자료 상태", "공급사·PoC 확인 상태", "답변·실측값·자료명",
      "공급사 확인 결과·후속조치", "담당자", "기한"]];
    for (const item of items) {
      const group = item.closest("[data-robot-interview-group]");
      rows.push([value(context, "date"), value(context, "participants"), value(context, "sku"), value(context, "equipment"),
        group.dataset.groupName, item.dataset.interviewPriority === "core" ? "1차 핵심" : "세부 확인",
        item.querySelector("h5").textContent, item.querySelector("[data-question]").textContent,
        item.querySelector("[data-evidence-request]").textContent, item.querySelector("[data-vendor-check]").textContent,
        value(item, "status"), value(item, "evidence"), value(item, "supplier"), value(item, "answer"),
        value(item, "followup"), value(item, "owner"), value(item, "due")]);
    }
    const csv = "\ufeff" + rows.map(row => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "위딘_로봇_공정별_1차면담_자료요청_공급사확인.csv";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function revealAnchor() {
    const target = document.getElementById(location.hash.slice(1));
    const group = target?.closest("[data-robot-interview-group]");
    const item = target?.closest("[data-robot-interview-item]");
    if (coreOnly && (group?.hidden || item?.hidden)) {
      setCoreOnly(false);
      group.open = true;
      target.scrollIntoView({ block: "start" });
    }
  }

  coreToggle.addEventListener("click", () => setCoreOnly(!coreOnly));
  document.querySelector("[data-open-all]").addEventListener("click", () => {
    groups.filter(group => !group.hidden).forEach(group => { group.open = true; });
  });
  document.querySelector("[data-close-all]").addEventListener("click", () => {
    groups.forEach(group => { group.open = false; });
  });
  document.querySelector("[data-robot-interview-export]").addEventListener("click", exportInterview);
  document.addEventListener("input", event => {
    if (event.target.closest("[data-robot-interview-item]")) updateProgress();
  });
  document.addEventListener("change", event => {
    if (event.target.closest("[data-robot-interview-item]")) updateProgress();
  });
  window.addEventListener("pageshow", updateProgress);
  window.addEventListener("storage", updateProgress);
  window.addEventListener("hashchange", revealAnchor);
  updateProgress();
})();
