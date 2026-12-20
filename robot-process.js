(() => {
  "use strict";

  const candidates = [...document.querySelectorAll("[data-robot-candidate]")];
  const summary = document.getElementById("process-score-summary");
  const ranking = document.getElementById("process-ranking-output");
  const value = (candidate, key) => candidate.querySelector('[data-work-field="' + key + '"]').value;

  function readCandidate(candidate) {
    const scored = candidate.dataset.scored === "true";
    const fields = [...candidate.querySelectorAll("[data-process-score]")];
    const scores = fields.map(field => {
      const valid = field.value !== "" && field.validity.valid && Number.isFinite(field.valueAsNumber);
      field.setAttribute("aria-invalid", String(field.value !== "" && !valid));
      return valid ? field.valueAsNumber : null;
    });
    const complete = scored && scores.every(score => score !== null);
    const total = complete ? scores.reduce((sum, score) => sum + score, 0) : null;
    const eligible = complete && value(candidate, "confirmed") === "신규 범위 확인" &&
      value(candidate, "safety") === "PoC 안전·품질 검증계획 합의";
    return { candidate, scored, scores, complete, total, eligible, rank: null };
  }

  function updateRanking() {
    const results = candidates.map(readCandidate);
    const ranked = results.filter(result => result.eligible).sort((a, b) => b.total - a.total);
    ranked.forEach((result, index) => {
      result.rank = index && result.total === ranked[index - 1].total ? ranked[index - 1].rank : index + 1;
    });

    for (const result of results) {
      const output = result.candidate.querySelector("[data-process-total]");
      const status = result.candidate.querySelector("[data-process-status]");
      if (output) output.textContent = result.total === null ? "미평가" : result.total + "점 / 100점";
      if (status) {
        status.textContent = !result.scored ? "기구축 활용·운영 검토" :
          result.rank !== null ? "검토순위 " + result.rank + "위" :
          result.complete ? "점수 입력 완료 · 선행조건 확인 필요" : "5개 평가항목 입력 대기";
      }
    }

    const newCandidates = results.filter(result => result.scored);
    summary.textContent = "평가 완료 " + newCandidates.filter(result => result.complete).length +
      " / " + newCandidates.length + " · 순위 산정 " + ranked.length + "개 후보";
    ranking.replaceChildren();
    if (!ranked.length) {
      const note = document.createElement("p");
      note.textContent = "신규 적용 범위·PoC 검증계획을 확인하고 평가점수를 입력하면 검토순위가 표시됩니다.";
      ranking.append(note);
    } else {
      const list = document.createElement("ol");
      list.className = "process-ranking-list";
      for (const result of ranked) {
        const item = document.createElement("li");
        const rank = document.createElement("strong");
        rank.textContent = result.rank + "위";
        const link = document.createElement("a");
        link.href = "#process-" + result.candidate.dataset.robotCandidate;
        link.textContent = result.candidate.dataset.name;
        const score = document.createElement("span");
        score.textContent = result.total + "점 · 사전 " + result.candidate.dataset.priorityLabel;
        item.append(rank, link, score);
        list.append(item);
      }
      ranking.append(list);
    }
    return results;
  }

  function csvCell(value) {
    let content = String(value ?? "");
    if (/^[\s]*[=+\-@\t\r]/.test(content)) content = "'" + content;
    return '"' + content.replaceAll('"', '""') + '"';
  }

  function exportCsv() {
    const rows = [["공정", "사전 우선순위", "검토 유형", "추가 적용 후보", "성과·현장 부담 (25)",
      "반복성·표준화 (20)", "기술·품질 적합성 (25)", "자산·데이터 연계 (15)", "PoC·확산 준비도 (15)",
      "기존/신규 적용 범위", "PoC·안전/품질 검토", "총점", "검토순위", "담당부서·기한",
      "실제 품목·설비·작업범위", "확인 자료·실측값", "후속조치"]];
    for (const result of updateRanking()) {
      const candidate = result.candidate;
      const target = candidate.querySelector(".work-before-after article:last-child p").textContent;
      rows.push([candidate.dataset.name, candidate.dataset.priorityLabel, result.scored ? "신규 후보" : "기구축 활용",
        target, ...(result.scored ? result.scores : Array(5).fill(null)),
        value(candidate, "confirmed"), value(candidate, "safety"), result.total, result.rank,
        value(candidate, "owner"), value(candidate, "scope"), value(candidate, "evidence"), value(candidate, "plan")]);
    }
    const blob = new Blob(["\ufeff" + rows.map(row => row.map(csvCell).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "위딘_공정별_로봇_우선순위_검토.csv";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  document.addEventListener("input", event => {
    if (event.target.closest("[data-robot-candidate]")) updateRanking();
  });
  document.addEventListener("change", event => {
    if (event.target.closest("[data-robot-candidate]")) updateRanking();
  });
  window.addEventListener("pageshow", updateRanking);
  window.addEventListener("storage", updateRanking);
  document.querySelector("[data-process-export]").addEventListener("click", exportCsv);
  updateRanking();
})();
