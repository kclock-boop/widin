(() => {
  "use strict";

  const groups = [...document.querySelectorAll("[data-supplier-process]")];
  const summary = document.getElementById("supplier-score-summary");
  const value = (card, key) => card.querySelector('[data-work-field="' + key + '"]').value;

  function readCard(card, group) {
    const scores = [...card.querySelectorAll("[data-score-field]")].map(field => {
      const valid = field.value !== "" && field.validity.valid && Number.isFinite(field.valueAsNumber);
      field.setAttribute("aria-invalid", String(field.validity.badInput || (field.value !== "" && !valid)));
      return valid ? field.valueAsNumber : null;
    });
    const complete = scores.every(score => score !== null);
    const total = complete ? scores.reduce((sum, score) => sum + score, 0) : null;
    const qualified = complete && value(card, "lead").trim() !== "" &&
      value(card, "scope-detail").trim() !== "" &&
      value(card, "scope") === "동일 신규 범위 및 책임 확인" &&
      value(card, "poc") === "PoC 기술·안전·품질 통과";
    return { group, card, scores, complete, total, qualified, rank: null };
  }

  function updateScores() {
    const allResults = [];
    for (const group of groups) {
      const results = [...group.querySelectorAll("[data-robot-supplier]")].map(card => readCard(card, group));
      const ranked = results.filter(result => result.qualified).sort((a, b) => b.total - a.total);
      if (ranked.length > 1) {
        ranked.forEach((result, index) => {
          result.rank = index && result.total === ranked[index - 1].total ? ranked[index - 1].rank : index + 1;
        });
      }
      for (const result of results) {
        const output = result.card.querySelector("[data-supplier-total]");
        const status = result.card.querySelector("[data-supplier-rank]");
        output.textContent = result.complete ? result.total + " / 100점" :
          "미평가 · " + result.scores.filter(score => score !== null).length + "/5";
        output.classList.toggle("is-complete", result.complete);
        status.textContent = result.rank !== null ? "공정 내 비교순위 " + result.rank + "위" :
          result.qualified ? "필수조건 확인 · 비교 후보 추가 확인 필요" :
          result.complete ? "점수 입력 완료 · 필수조건 확인 필요" : "평가자료·점수 입력 대기";
      }
      const groupStatus = group.querySelector("[data-group-status]");
      groupStatus.textContent = "평가 완료 " + results.filter(result => result.complete).length + "/" + results.length +
        " · 필수조건 확인 " + ranked.length + "개 · " +
        (ranked.length > 1 ? "공정 내 순위 비교 완료" : "동일 조건 비교 후보 2개 이상 확보 시 순위 산정");
      allResults.push(...results);
    }
    summary.textContent = "평가 완료 " + allResults.filter(result => result.complete).length + "/" + allResults.length +
      " · 필수조건 확인 " + allResults.filter(result => result.qualified).length + "개 · " +
      "공정 내 순위 산정 " + allResults.filter(result => result.rank !== null).length + "개 제안";
    return allResults;
  }

  function csvCell(value) {
    let content = String(value ?? "");
    if (/^[\s]*[=+\-@\t\r]/.test(content)) content = "'" + content;
    return '"' + content.replaceAll('"', '""') + '"';
  }

  function exportComparison() {
    const rows = [["공정", "공급사 후보", "실제 제안·설치 책임 업체/SI", "실제 제안 범위", "동일 범위·책임 판정", "PoC 판정",
      "공정 기술·품질(30)", "유사 실적·PoC(25)", "기존 자산·데이터(20)", "구축·안전·유지보수(15)",
      "문서·운영 지속성(10)", "총점", "필수조건 확인", "공정 내 비교순위", "실적·실측·검수 근거", "담당자·후속조치"]];
    for (const result of updateScores()) {
      const { group, card, scores, total, qualified, rank } = result;
      rows.push([group.dataset.processName, card.dataset.supplierName, value(card, "lead"), value(card, "scope-detail"),
        value(card, "scope"), value(card, "poc"), ...scores, total, qualified ? "확인" : "미확인", rank,
        value(card, "evidence"), value(card, "action")]);
    }
    const content = "\ufeff" + rows.map(row => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "위딘_공정별_로봇_공급사_선정평가.csv";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  document.addEventListener("input", event => {
    if (event.target.closest("[data-robot-supplier]")) updateScores();
  });
  document.addEventListener("change", event => {
    if (event.target.closest("[data-robot-supplier]")) updateScores();
  });
  window.addEventListener("pageshow", updateScores);
  window.addEventListener("storage", updateScores);
  document.querySelector("[data-robot-supplier-export]").addEventListener("click", exportComparison);
  updateScores();
})();
