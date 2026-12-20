(() => {
  "use strict";

  const prefix = robotAnalysisCore.storagePrefix;
  const planContainer = document.getElementById("live-execution-plans");
  const nav = document.getElementById("live-execution-nav");
  let current;
  let printState;
  let selectedPanel;

  function add(parent, tag, content, className) {
    const element = document.createElement(tag);
    if (content !== undefined) element.textContent = content;
    if (className) element.className = className;
    parent.append(element);
    return element;
  }

  function link(parent, label, href) {
    const element = add(parent, "a", label);
    element.href = href;
    return element;
  }

  function table(parent, headers, className = "") {
    const wrap = add(parent, "div", undefined, "work-table-wrap");
    const table = add(wrap, "table", undefined, "work-table " + className);
    const header = add(add(table, "thead"), "tr");
    headers.forEach(label => { add(header, "th", label).scope = "col"; });
    return add(table, "tbody");
  }

  function badge(parent, group, label = group.name) {
    const element = add(parent, "span", label, "robot-priority-tag");
    element.dataset.priority = group.tag;
    return element;
  }

  const { snapshot, rankLabel, scoreLabel, metricSummary, comparableCount, taskPhase } = robotExecutionLiveCore;

  function addKpi(cell, metric) {
    const item = add(cell, "div", undefined, "execution-kpi-line");
    add(item, "strong", metric.name);
    add(item, "p", robotAnalysisCore.metricValue(metric.base, metric.unit) + " → " +
      robotAnalysisCore.metricValue(metric.target, metric.unit));
    const output = add(item, "small", metric.label, "analysis-effect");
    output.dataset.effectKind = metric.kind;
  }

  function renderOverview(model) {
    const summary = document.getElementById("live-execution-summary");
    summary.replaceChildren();
    for (const group of model.groups) {
      const card = add(summary, "article");
      badge(card, group, group.name + " · " + group.items.length + "개");
      const names = group.items.slice(0, 3).map(result => result.process.name);
      const label = group.key === "waiting" && group.items.length ? group.items.length + "개 공정 진단 대기" :
        names.join(" / ") + (group.items.length > 3 ? " 외 " + (group.items.length - 3) + "개" : "");
      add(card, "strong", label || "대상 없음");
      add(card, "small", group.note);
    }
    const entered = model.results.filter(result => result.entered).length;
    const count = model.ordered.reduce((sum, item) => sum + item.plan.tasks.length, 0);
    document.getElementById("live-execution-progress").textContent = "진단 입력 " + entered + "/13개 · 신규 순위 " +
      model.ranked.length + "개 · 생성된 실행/보완 과제 " + count + "개 · 비교조건 확인 KPI " +
      model.results.reduce((sum, result) => sum + comparableCount(result), 0) + "/39개";
    document.querySelector("[data-live-status]").textContent = model.accessible ?
      "현재 브라우저에 저장된 실제 로봇 현장진단을 반영했습니다. 진단 입력을 수정하면 현재 페이지를 열거나 다른 탭에서 변경할 때 자동 갱신됩니다." :
      "브라우저 저장소를 읽을 수 없습니다. 현장진단 기록에 접근할 수 있는 브라우저에서 열어 주세요.";
    const tbody = document.getElementById("live-execution-overview");
    tbody.replaceChildren();
    for (const { result, group, plan } of model.ordered) {
      const row = add(tbody, "tr");
      row.dataset.overviewProcess = result.process.key;
      const first = add(row, "th");
      first.scope = "row";
      badge(first, group, rankLabel(result));
      add(first, "small", group.name, "robot-matrix-small");
      const process = add(row, "td");
      link(process, result.process.name, "#plan-" + result.process.key);
      const score = add(row, "td");
      add(score, "strong", scoreLabel(result));
      add(score, "small", result.decision, "robot-matrix-small");
      const metrics = add(row, "td");
      const metric = result.metrics.find(item => item.valid) || result.metrics[0];
      addKpi(metrics, metric);
      add(metrics, "small", "산출 " + result.validMetrics.length + "/3 · 동일조건 " + plan.readyMetrics + "/3", "robot-matrix-small");
      const action = add(row, "td");
      add(action, "strong", plan.title);
      add(action, "p", plan.status);
      link(action, plan.mode === "waiting" ? "현장진단 입력 →" : "이 공정 실행계획 →",
        plan.mode === "waiting" ? "robot-analysis.html#analysis-" + result.process.key : "#plan-" + result.process.key);
    }
  }

  function renderRoadmap(model) {
    const flow = document.getElementById("live-stage-flow");
    flow.replaceChildren();
    for (const group of model.groups) {
      const article = add(flow, "article");
      badge(article, group, group.items.length + "개");
      add(article, "strong", group.name);
      add(article, "small", group.note);
    }
    const [existing, first, second, pending, waiting] = model.groups;
    const firstExpand = first.items.filter(result => !model.representative.includes(result));
    const stages = [
      ["현장진단·기준선 확보", waiting.items, "미입력 공정의 실제 자동화 상태·품번/설비·관측 및 실측 근거·신규 범위·목표와 기술평가를 입력.", "진단 입력·범위/안전·품질 계획 및 근거 확인 후 자동 분류/재평가."],
      ["현재~2027년 · 기구축 활용 개선(안)", existing.items, "기업이 기존 활용 개선으로 판정한 공정의 자동화 기능·장비를 활용하고 운영·품질·인수 및 예외복구를 보완.", "현재 실제 운영 기준선·기존 공급사/자산 역할과 안전·품질 검증계획을 확인한 범위에서 개선 실증."],
      ["2027년 · 1차 대표 신규 PoC(안)", model.representative, "80점 이상 상위 1~2개 대표 후보(동점 포함)의 동일 조건 PoC를 우선 제안. 실제 순위·의존 공정·현장 설비 조합으로 대표 제조 임무 및 기존 AMR/로봇 연계를 협의.", "기존 범위·신규 작업, 실측 KPI 목표·OEM/SI 책임, 샘플 품질/안전 및 예외 검증·기업 승인."],
      ["1~3년 · 1차 제조셀 확산(안)", firstExpand, "나머지 1차 우선 후보는 선행 대표 셀·그리퍼/보호트레이·기존 제어·작업지시/LOT·인계 검증 결과와 공정별 의존성을 고려해 순차 실증.", "선행 셀 검수 및 동일 조건 반복 품질·설비 연계/시운전, 기업의 확대 승인."],
      ["1~3년/3~5년 · 2차 기술·확대 검토(안)", second.items, "60~79점 신규 후보를 선행 셀의 실증·품질·데이터 표준 및 기존 자산 활용 가능성과 연계해 순차 검토. 1차 후보가 없는 경우 대표 시범 적합성부터 협의.", "동일 증빙·KPI 및 안전/품질 PoC, 기술 적합성·공급사 검증, 의존 공정과 실제 타이밍 확인."],
      ["선행조건 보완 / 후속 재평가 · 시기 미확정", pending.items, "신규 범위·실측 근거·PoC 안전/품질 계획 또는 낮은 기술평가 항목을 보완하고 현장진단 페이지에서 새 결과를 입력해 우선순위를 갱신.", "보완 근거·검증계획과 실제 기업 판단 후 신규 순위/구축시기 재협의."],
      ["3~5년 · 제조로봇·5개 기술 통합 구상", [], "검증된 공정의 확장 및 실제 ERP/MES·mWMS/WES·로봇 관제·APS·AI 품질/예지보전·디지털트윈 연계 검토.", "실제 생산·품질·설비·물류 데이터 정합과 모델/실증 재현, 승인·복구 및 기업 단계 승인."],
      ["5년 이상 · 자율형 제조 운영 구상", [], "실증과 운영 성과가 확인된 셀/공정군에서 생산계획·로봇·품질·설비·물류를 통합 최적화 및 운영 확대.", "안전·품질·보안·수동대체, 운영·조직 교육과 경영진 승인."]
    ];
    const tbody = document.getElementById("live-roadmap");
    tbody.replaceChildren();
    for (const [index, [title, items, action, gate]] of stages.entries()) {
      const row = add(tbody, "tr");
      row.dataset.roadmapPhase = String(index);
      add(row, "th", title).scope = "row";
      const cell = add(row, "td");
      if (items.length && index === 0) {
        link(cell, items.length + "개 미입력 공정 · 현장진단 입력", "robot-analysis.html#process-analysis");
        add(cell, "p", items.slice(0, 3).map(result => result.process.name).join(" / ") +
          (items.length > 3 ? " 외 " + (items.length - 3) + "개" : ""), "work-muted");
      } else if (items.length) {
        for (const result of items) {
          const paragraph = add(cell, "p");
          const item = model.ordered.find(entry => entry.result === result);
          link(paragraph, result.process.name + " (" + rankLabel(result) + ")", "#plan-" + result.process.key);
          if (item.plan.mode === "pending" || item.plan.mode === "waiting" ||
              item.plan.readyMetrics < result.metrics.length) add(paragraph, "small", " · 선행조건/KPI 확인", "robot-matrix-small");
        }
      } else add(cell, "span", index >= 6 ? "검증 이후 통합 운영 대상 협의" : "현재 해당 공정 없음", "work-muted");
      add(row, "td", action);
      add(row, "td", gate);
    }
  }

  function renderPlan(item, open) {
    const { result, group, plan } = item;
    const process = result.process;
    const navLink = link(nav, process.name, "#plan-" + process.key);
    add(navLink, "small", group.name + " · " + rankLabel(result) + " · " + scoreLabel(result));
    const panel = add(planContainer, "details", undefined, "work-panel execution-plan-panel");
    panel.id = "plan-" + process.key;
    panel.dataset.liveExecutionPlan = process.key;
    panel.dataset.group = group.key;
    panel.dataset.planMode = plan.mode;
    panel.open = open;
    const summary = add(panel, "summary");
    const heading = add(summary, "span");
    add(heading, "strong", plan.title);
    add(heading, "small", rankLabel(result) + " · " + scoreLabel(result) + " · " + plan.status);
    badge(summary, group);
    const body = add(panel, "div", undefined, "work-panel-body");
    const label = add(body, "div", undefined, plan.mode === "pending" || plan.mode === "waiting" ?
      "work-callout example-warning" : "work-callout");
    add(label, "strong", rankLabel(result) + " · " + scoreLabel(result) + " · " + result.decision);
    add(label, "p", "단계·시기 협의안 · " + plan.timing);
    if (result.entered) {
      add(label, "p", "기술평가 · " + result.ratings.map(rating =>
        rating.label + " " + (rating.points === null ? "미평가" : rating.points + "/" + rating.weight + "점")).join(" · "));
      add(label, "p", "범위 · " + (result.scope || "미확인") + " / PoC · " + (result.safety || "미확인") +
        " / 비교조건 · " + (result.comparison || "미확인"));
    }
    const links = add(label, "div", undefined, "work-links");
    link(links, "실제 현장진단 입력·수정", "robot-analysis.html#analysis-" + process.key);
    link(links, "기업 면담·자료요청", "robot-process-interview.html#interview-" + process.key);
    link(links, "공급사 비교평가", "robot-suppliers.html#eval-" + process.key);
    link(links, "자동 공급사 비교·2027 사업계획", "robot-business-plan.html#vendor-auto-" + process.key);
    const print = add(links, "button", "공정 실행계획 인쇄", "button outline");
    print.type = "button";
    print.dataset.livePrintPlan = panel.id;
    if (plan.mode === "waiting") {
      add(body, "h3", "진단 입력 후 실행계획 자동작성");
      add(body, "p", "사전 확인 대상 · " + process.existing);
      add(body, "p", "현장 자료·검증사항 · " + process.verify);
      add(body, "p", "현장 상태·범위·관측·측정값과 목표·기술평가를 입력하면 공정 실행계획과 단계별 구축방안이 표시됩니다.", "work-muted");
      return;
    }

    const beforeAfter = add(body, "div", undefined, "work-before-after");
    const asis = add(beforeAfter, "article");
    add(asis, "h4", "AS-IS · 실제 입력·현장진단");
    add(asis, "p", result.asis);
    const tobe = add(beforeAfter, "article");
    add(tobe, "h4", "TO-BE · 입력 목표 및 자동 검토방향");
    add(tobe, "p", result.tobe);
    const info = add(body, "div", undefined, "work-info");
    add(info, "strong", "실제 입력 담당자·후속일자");
    add(info, "p", plan.actualOwner);
    add(info, "strong", "공급기업 및 참여 역할 검토안");
    add(info, "p", plan.roles);
    add(info, "p", plan.supplier);
    add(info, "strong", "공정 기술·기존 구축자산 연계 선행조건");
    add(info, "p", plan.dependencies);

    add(body, "h3", "실제 KPI 입력·개선효과·목표 검수");
    const kpi = table(body, ["KPI / 측정 정의", "AS-IS 입력 기준값", "TO-BE 입력 목표", "자동 비교결과"], "execution-kpi-table");
    for (const metric of result.metrics) {
      const row = add(kpi, "tr");
      const title = add(row, "th", metric.name);
      title.scope = "row";
      add(title, "small", metric.definition, "robot-matrix-small");
      add(row, "td", robotAnalysisCore.metricValue(metric.base, metric.unit));
      add(row, "td", robotAnalysisCore.metricValue(metric.target, metric.unit));
      const output = add(add(row, "td"), "span", metric.label, "analysis-effect");
      output.dataset.effectKind = metric.kind;
    }
    add(body, "p", "입력 KPI 차이 산출 " + result.validMetrics.length + "/3개 · 동일 비교조건 확인 " +
      plan.readyMetrics + "/3개. TO-BE는 입력한 개선 목표이며 실제 성과는 PoC와 검수에서 확인합니다.", "work-muted");

    add(body, "h3", "단계별 로봇 구축·검증 방향");
    const flow = add(body, "div", undefined, "robot-roadmap-flow execution-process-flow");
    for (const [index, step] of plan.flow.entries()) {
      const card = add(flow, "article");
      add(card, "small", String(index + 1).padStart(2, "0"));
      add(card, "strong", step);
    }
    if (plan.mode === "pending") add(body, "p", "현장 검증·선행조건 확정 전의 보완계획입니다. 신규 도입은 재평가·기업 승인 이후 협의합니다.", "work-muted");

    add(body, "h3", plan.mode === "pending" ? "선행조건 보완 실행과제·담당·산출물 및 진입조건" : "4단계 개선 실행과제·담당·산출물 및 완료기준");
    const tasks = table(body, ["단계/회차 협의안", "실행과제 및 구체 내용", "제안 담당 역할", "산출물", "검수·진입조건"], "execution-task-table");
    for (const [index, [title, owner, action, deliverable, gate]] of plan.tasks.entries()) {
      const row = add(tasks, "tr");
      row.dataset.liveExecutionTask = process.key + "-" + (index + 1);
      add(row, "th", taskPhase(plan.mode, index, plan.timing)).scope = "row";
      const content = add(row, "td");
      add(content, "strong", title);
      add(content, "p", action, "live-task-text");
      add(row, "td", owner);
      add(row, "td", deliverable);
      add(row, "td", gate, "live-task-text");
    }

    add(body, "h3", "공정 리스크 및 보완 확인사항");
    const riskBody = table(body, ["공정 리스크 검토", "대응 및 실증계획"], "execution-risk-table");
    for (const [risk, response] of plan.risks) {
      const row = add(riskBody, "tr");
      add(row, "th", risk).scope = "row";
      add(row, "td", response);
    }
    const gapInfo = add(body, "div", undefined, "work-info");
    add(gapInfo, "strong", "진단 결과 기반 자동 보완사항");
    if (plan.gaps.length) {
      const list = add(gapInfo, "ul");
      for (const gap of plan.gaps) add(list, "li", gap);
    } else add(gapInfo, "p", "입력된 항목이 모두 확인되었습니다. 실제 PoC·안전/품질·운영 검수 및 기업 승인에서 확인합니다.");
    add(gapInfo, "p", result.followup, "execution-followup");
  }

  function refresh() {
    const opened = new Set([...planContainer.querySelectorAll("details[open]")].map(panel => panel.id));
    current = snapshot();
    renderOverview(current);
    renderRoadmap(current);
    nav.replaceChildren();
    planContainer.replaceChildren();
    for (const group of current.groups) {
      const items = current.ordered.filter(item => item.group.key === group.key);
      if (!items.length) continue;
      const heading = add(planContainer, "div", undefined, "execution-group-heading");
      badge(heading, group);
      add(heading, "h3", group.name + " · " + items.length + "개");
      add(heading, "p", group.note);
      for (const item of items)
        renderPlan(item, opened.has("plan-" + item.result.process.key));
    }
    const target = document.getElementById(location.hash.slice(1));
    if (target?.matches("[data-live-execution-plan]")) target.open = true;
    return current;
  }

  function csvCell(value) {
    let content = String(value ?? "");
    if (/^[\s]*[=+\-@\t\r]/.test(content)) content = "'" + content;
    return '"' + content.replaceAll('"', '""') + '"';
  }

  function exportPlan() {
    const model = refresh();
    const rows = [["자료구분", "추진 구분", "공정", "자동순위", "기술점수(100)", "진단·자동판정", "실행계획 상태", "구축 시기 협의안",
      "현장 대상", "실제 현장결과", "실측/자료 근거", "입력 담당자", "기존/신규 범위", "안전/품질 PoC", "비교조건", "입력 목표",
      "자동 AS-IS", "자동 TO-BE", "KPI 1", "KPI 2", "KPI 3", "공정 선행조건", "공급사 검토", "단계/회차",
      "실행과제", "제안 담당 역할", "구체 실행내용", "산출물", "검수/진입조건", "자동 보완사항"]];
    for (const { result, group, plan } of model.ordered) {
      const taskRows = plan.tasks.length ? plan.tasks : [["현장진단 입력 대기", "", "", "", ""]];
      for (const [index, task] of taskRows.entries()) {
        rows.push(["실제 입력 기반 협의안", group.name, result.process.name, result.rank, result.total, result.decision,
          plan.status, plan.timing, result.representative, result.observed, result.evidence, result.owner, result.scope,
          result.safety, result.comparison, result.target, result.asis, result.tobe, ...result.metrics.map(metricSummary),
          plan.dependencies, plan.supplier, plan.tasks.length ? taskPhase(plan.mode, index, plan.timing) : "진단 입력 후 생성",
          ...task, plan.gaps.join(" / ")]);
      }
    }
    const content = "\ufeff" + rows.map(row => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const download = document.createElement("a");
    download.href = url;
    download.download = "위딘_실제_로봇_개선실행계획서_단계별구축로드맵.csv";
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function openAnchor() {
    const target = document.getElementById(location.hash.slice(1));
    const panel = target?.closest("details[data-live-execution-plan]");
    if (panel) panel.open = true;
    if (target) target.scrollIntoView({ block: "start" });
  }

  document.querySelector("[data-live-refresh]").addEventListener("click", refresh);
  document.querySelector("[data-live-execution-export]").addEventListener("click", exportPlan);
  document.querySelector("[data-live-execution-print]").addEventListener("click", () => window.print());
  document.querySelector("[data-live-expand]").addEventListener("click", () =>
    planContainer.querySelectorAll("details").forEach(panel => { panel.open = true; }));
  document.querySelector("[data-live-collapse]").addEventListener("click", () =>
    planContainer.querySelectorAll("details").forEach(panel => { panel.open = false; }));
  planContainer.addEventListener("click", event => {
    const button = event.target.closest("[data-live-print-plan]");
    if (!button) return;
    selectedPanel = document.getElementById(button.dataset.livePrintPlan);
    window.print();
  });

  window.addEventListener("beforeprint", () => {
    if (printState) return;
    printState = [...planContainer.querySelectorAll("details")].map(panel => [panel, panel.open]);
    printState.forEach(([panel]) => { panel.open = true; });
    if (selectedPanel) {
      document.body.classList.add("execution-selected-print");
      selectedPanel.classList.add("execution-print-target");
    }
  });
  window.addEventListener("afterprint", () => {
    if (printState) printState.forEach(([panel, wasOpen]) => { panel.open = wasOpen; });
    printState = undefined;
    document.body.classList.remove("execution-selected-print");
    selectedPanel?.classList.remove("execution-print-target");
    selectedPanel = undefined;
  });
  window.addEventListener("storage", event => {
    if (event.key === null || event.key.startsWith(prefix)) refresh();
  });
  window.addEventListener("pageshow", refresh);
  window.addEventListener("hashchange", openAnchor);

  refresh();
  if (location.hash) requestAnimationFrame(openAnchor);
})();
