(() => {
  "use strict";

  // Always use the same default fictional input and calculation as the analysis example.
  const results = robotAnalysisProcesses.map(process =>
    robotAnalysisCore.analyzeExample(process, robotAnalysisExamples[process.key]));
  const ranked = robotAnalysisCore.rank(results);
  const groups = [
    { key: "existing", name: "기구축 활용 개선", tag: "existing", items: results.filter(result => result.existing),
      note: "현재 로봇·AMR·제어 및 품질 기능 활용도 개선" },
    { key: "first", name: "1차 PoC 우선", tag: "first", items: ranked.filter(result => result.total >= 80),
      note: "대표 제조셀 + 기존 AMR 공정 간 인계 우선 실증" },
    { key: "second", name: "2차 기술·확대 검토", tag: "second", items: ranked.filter(result => result.total >= 60 && result.total < 80),
      note: "선행 셀의 표준·품질 검증 이후 후공정/대상 제품 확대" },
    { key: "pending", name: "선행조건·후속 보완", tag: "later", items: results.filter(result => !result.existing && (!result.eligible || result.total < 60)),
      note: "신규 범위·OEM/안전·품질·데이터 조건 보완 및 재평가" },
  ];
  const ordered = groups.flatMap(group => group.items.map(result => ({ result, group, plan: robotExecutionPlans[result.process.key] })));
  const planContainer = document.getElementById("execution-plans");
  const nav = document.getElementById("execution-nav");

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

  function badge(parent, group, label = group.name) {
    const element = add(parent, "span", label, "robot-priority-tag");
    element.dataset.priority = group.tag;
    return element;
  }

  function table(parent, headers, className = "") {
    const wrap = add(parent, "div", undefined, "work-table-wrap");
    const table = add(wrap, "table", undefined, "work-table " + className);
    const header = add(add(table, "thead"), "tr");
    headers.forEach(label => { add(header, "th", label).scope = "col"; });
    return add(table, "tbody");
  }

  function metricSummary(metric) {
    return metric.name + " " + robotAnalysisCore.metricValue(metric.base, metric.unit) + " → " +
      robotAnalysisCore.metricValue(metric.target, metric.unit) + " · " + metric.label;
  }

  function resultRank(result) {
    return result.rank === null ? (result.existing ? "기존 활용" : "순위 보류") : result.rank + "위";
  }

  function addKpi(cell, metric) {
    const item = add(cell, "div", undefined, "execution-kpi-line");
    add(item, "strong", metric.name);
    add(item, "p", robotAnalysisCore.metricValue(metric.base, metric.unit) + " → " +
      robotAnalysisCore.metricValue(metric.target, metric.unit));
    const effect = add(item, "small", metric.label, "analysis-effect");
    effect.dataset.effectKind = metric.kind;
  }

  function phaseLabel(group, index) {
    if (index === 0) return "1. 진단·기준선 (1~4회차)";
    if (index === 1) return "2. 사양·공급사 검토 (5~6회차)";
    if (group.key === "pending") return index === 2 ? "3. 선행조건 충족 후 PoC" : "4. 재평가·조건부 구축 협의";
    if (group.key === "existing") return index === 2 ? "3. 기존 셀 개선 실증 (7~9회차)" : "4. 기존 운영 안정화 (10~12회차 및 승인 후)";
    return index === 2 ? "3. 대표 품목 PoC (7~9회차)" : "4. 시범 구축·확산 (10~12회차 협의 및 승인 후)";
  }

  function renderOverview() {
    const summary = document.getElementById("execution-summary");
    for (const group of groups) {
      const card = add(summary, "article");
      badge(card, group, group.name + " · " + group.items.length + "개");
      add(card, "strong", group.items.map(result => result.process.name).join(" / ") || "대상 없음");
      add(card, "small", group.note);
    }
    const tbody = document.getElementById("execution-overview");
    for (const { result, group, plan } of ordered) {
      const row = add(tbody, "tr");
      const first = add(row, "th");
      first.scope = "row";
      badge(first, group, resultRank(result));
      add(first, "small", group.name, "robot-matrix-small");
      const process = add(row, "td");
      link(process, result.process.name, "#plan-" + result.process.key);
      const score = add(row, "td");
      add(score, "strong", result.total + "점");
      add(score, "small", result.decision, "robot-matrix-small");
      const metrics = add(row, "td");
      addKpi(metrics, result.metrics[0]);
      const direction = add(row, "td");
      add(direction, "p", plan.title);
      link(direction, "세부 실행계획 →", "#plan-" + result.process.key);
    }
  }

  function renderRoadmap() {
    const flow = document.getElementById("execution-stage-flow");
    for (const group of groups) {
      const article = add(flow, "article");
      badge(article, group, group.items.length + "개");
      add(article, "strong", group.name, "execution-flow-title");
      add(article, "small", group.note);
    }

    const first = groups[1].items;
    const second = groups[2].items;
    const pending = groups[3].items;
    const stages = [
      ["현재~2027년 · 기존 활용 개선", groups[0].items, "기존 자동창고–피킹–AMR·검사/마킹의 실측·현재 기능 개선 및 제조셀 인계 표준·기존 지원 검수 범위 확정.", "기구축 실적, 증빙 기준선·품목/LOT/실물 정합 및 신규/기존 기능 대조 승인."],
      ["2027년 · 1차 대표 신규 제조셀 PoC", first.slice(0, 2), "가상 1순위 CNC 대표 품목군의 정밀 투입·취출 및 현 AMR 경로/도킹·보호트레이 인계를 하나의 연계 실증으로 검토.", "기존 장비/OEM·총괄 SI 책임, 샘플 품질·CT·도킹/LOT·안전 및 예외복구 검증과 기업 승인."],
      ["1~3년 · 1차 제조셀 확산", first.slice(2), "기존 AMR 및 검증된 CNC 셀과 동일한 보호 트레이·기계 신호·LOT 표준을 활용하여 반복 규격 센터리스·다연삭 및 설비군으로 확대.", "재사용 지그/인터페이스·제품 전환 및 반복 품질/가동 KPI 재현, 신규 공정별 승인."],
      ["1~3년 · 후공정/전처리 2차 PoC 및 적용", second.filter(result => result.process.key !== "pack"), "검사/분류의 기구축 범위 대조, 세척·건조·절단·호닝/후처리의 미자동화 임무를 표준 용기·기구·품질 조건과 연결해 실증.", "검사·세척/호닝 CTQ·제품 보호, 장비 OEM/안전, 작업지시·LOT 및 동일 조건 KPI 확인."],
      ["상류 안정화 후 · 2차 후속 포장·출하", second.filter(result => result.process.key === "pack"), "기존 포장 및 출고 설비를 재사용하고 박스 단위 적재·라벨·수량·출고 인수 자동화. 상류 품질/LOT가 안정된 범위부터 시작.", "포장/라벨·품목 합포장·기존 AMR/창고 인수, 출고 실물·전산 정합·안전 검증."],
      ["선행조건 보완 · 시기 미확정", pending, "PVD OEM 승인·청정/열/안전 조건 및 동일 비교 조건, 외주 ERP/MES/mWMS의 기존/신규 업무와 실물 인계 임무를 먼저 분리·확인.", "신규 범위·실제 근거·PoC 안전/품질 계획 확정 및 우선순위 재산정 후 구축 여부 협의."],
      ["3~5년 · 유연 제조로봇·5개 기술 통합", [], "검증 셀·공정물류 및 신규 승인 범위 확대. APS의 설비/배치/이송 제약, AI 품질·예지보전, 디지털트윈 모델과 로봇 관제·MES 연계.", "실제 생산·설비·품질·물류 기록 정합, 모델 결과·재현성과 시나리오 검증, 로봇 프로그램·운영/예외 승인."],
      ["5년 이상 · 자율형 운영 고도화", [], "운영 영역별 검증 결과로 생산계획·로봇/AMR·품질·보전·물류 통합 의사결정과 승인 기반 최적화·거점 확장.", "안전·품질·보안·수동 복구·운영자 교육 및 경영진 단계 승인."]
    ];
    const tbody = document.getElementById("execution-roadmap");
    for (const [stage, items, description, gate] of stages) {
      const row = add(tbody, "tr");
      add(row, "th", stage).scope = "row";
      const names = add(row, "td");
      if (items.length) for (const result of items) {
        const paragraph = add(names, "p");
        link(paragraph, result.process.name + " (" + resultRank(result) + ")", "#plan-" + result.process.key);
      }
      else add(names, "span", "검증된 셀·공정군 및 기존 시스템");
      add(row, "td", description);
      add(row, "td", gate);
    }
  }

  function renderPlan({ result, group, plan }, index) {
    const process = result.process;
    const navLink = link(nav, process.name, "#plan-" + process.key);
    add(navLink, "small", resultRank(result) + " · " + result.total + "점");
    const panel = add(planContainer, "details", undefined, "work-panel execution-plan-panel");
    panel.id = "plan-" + process.key;
    panel.dataset.executionPlan = process.key;
    panel.dataset.group = group.key;
    panel.open = index === 2;
    const summary = add(panel, "summary");
    const text = add(summary, "span");
    add(text, "strong", process.name + " · " + plan.title);
    add(text, "small", resultRank(result) + " · " + result.total + "점 · " + result.decision + " · 4개 실행과제");
    badge(summary, group, "가상 " + group.name);

    const body = add(panel, "div", undefined, "work-panel-body");
    const status = add(body, "div", undefined, group.key === "pending" ? "work-callout example-warning" : "work-callout");
    add(status, "strong", resultRank(result) + " · " + result.total + "/100점 · " + result.decision);
    add(status, "p", "기술평가 · " + result.ratings.map(item => item.label + " " + item.points + "/" + item.weight + "점").join(" · "));
    add(status, "p", "범위 · " + result.scope + " / PoC · " + result.safety + " / 비교조건 · " + result.comparison);
    const links = add(status, "div", undefined, "work-links");
    link(links, "가상 진단·자동분석 근거", "robot-analysis-examples.html#analysis-" + process.key);
    link(links, "실제 진단 입력", "robot-analysis.html#analysis-" + process.key);
    link(links, "공정별 공급사 선정", "robot-suppliers.html#eval-" + process.key);
    const print = add(links, "button", "이 공정 실행계획 인쇄", "button outline");
    print.type = "button";
    print.dataset.printPlan = panel.id;

    const beforeAfter = add(body, "div", undefined, "work-before-after");
    const before = add(beforeAfter, "article");
    add(before, "h4", "가상 AS-IS · 현장진단");
    add(before, "p", result.asis);
    const after = add(beforeAfter, "article");
    add(after, "h4", "가상 TO-BE · 목표 개선");
    add(after, "p", result.tobe);

    const info = add(body, "div", undefined, "work-info");
    add(info, "strong", "추진 담당 역할(가정)");
    add(info, "p", plan.lead);
    add(info, "strong", "국내 공급사 접촉 후보");
    add(info, "p", plan.supplier);
    add(info, "strong", "의존 공정·선행조건");
    add(info, "p", plan.dependencies);

    add(body, "h3", "개선 목표 및 KPI 검수계획");
    const kpiBody = table(body, ["KPI / 측정 기준", "가상 AS-IS", "가상 TO-BE 목표", "자동 분석 결과"], "execution-kpi-table");
    for (const metric of result.metrics) {
      const row = add(kpiBody, "tr");
      const head = add(row, "th", metric.name);
      head.scope = "row";
      add(head, "small", metric.definition, "robot-matrix-small");
      add(row, "td", robotAnalysisCore.metricValue(metric.base, metric.unit));
      add(row, "td", robotAnalysisCore.metricValue(metric.target, metric.unit));
      const effect = add(row, "td");
      const output = add(effect, "span", metric.label, "analysis-effect");
      output.dataset.effectKind = metric.kind;
    }
    add(body, "p", group.key === "pending" ?
      "비교조건 또는 선행조건 미확정 공정입니다. 위 수치 차이는 동일 조건의 개선효과로 확정하지 않으며, 조건 보완 후 실제 목표 및 진입 여부를 다시 협의합니다." :
      "가상의 기준·목표입니다. 위딘 실제 대표 품목·교대/부하·측정 정의를 확인하고 공급사 실증·현장 검수의 수용조건을 합의합니다.", "work-muted");

    add(body, "h3", "단계별 로봇 구축/연계 구성");
    const flow = add(body, "div", undefined, "robot-roadmap-flow execution-process-flow");
    for (const [position, label] of plan.flow.entries()) {
      const item = add(flow, "article");
      add(item, "small", String(position + 1).padStart(2, "0"));
      add(item, "strong", label);
    }
    if (group.key === "pending") add(body, "p", "개념 검토 구성 · 승인/선행조건 충족 및 재평가 이후에만 시범 검토", "work-muted");

    add(body, "h3", "4단계 실행과제·담당·산출물·완료기준");
    const tasks = table(body, ["실행단계", "과제 / 구체 실행내용", "담당 역할(안)", "산출물", "검수 및 진입조건"], "execution-task-table");
    for (const [taskIndex, [title, owner, action, deliverable, gate]] of plan.tasks.entries()) {
      const row = add(tasks, "tr");
      row.dataset.executionTask = process.key + "-" + (taskIndex + 1);
      add(row, "th", phaseLabel(group, taskIndex)).scope = "row";
      const content = add(row, "td");
      add(content, "strong", title);
      add(content, "p", action);
      add(row, "td", owner);
      add(row, "td", deliverable);
      add(row, "td", gate);
    }
    add(body, "h3", "공정 주요 리스크·대응 및 선행 보완");
    const riskBody = table(body, ["핵심 리스크", "대응·확인 계획"], "execution-risk-table");
    for (const [risk, response] of plan.risks) {
      const row = add(riskBody, "tr");
      add(row, "th", risk).scope = "row";
      add(row, "td", response);
    }
    const followup = add(body, "div", undefined, "work-info");
    add(followup, "strong", "자동분석에서 이어지는 확인사항");
    add(followup, "p", result.followup, "execution-followup");
  }

  function renderPlans() {
    let order = 0;
    for (const group of groups) {
      const heading = add(planContainer, "div", undefined, "execution-group-heading");
      badge(heading, group);
      add(heading, "h3", group.name + " · " + group.items.length + "개 공정");
      add(heading, "p", group.note);
      for (const item of ordered.filter(item => item.group.key === group.key)) {
        renderPlan(item, order++);
      }
    }
  }

  function csvCell(value) {
    let content = String(value ?? "");
    if (/^[\s]*[=+\-@\t\r]/.test(content)) content = "'" + content;
    return '"' + content.replaceAll('"', '""') + '"';
  }

  function exportExecution() {
    const rows = [["자료구분", "우선순위별 추진 구분", "공정", "신규 자동순위", "기술점수(100)", "자동판정", "신규/기존 범위",
      "PoC 검증계획", "비교조건", "대표 대상", "가상 AS-IS", "가상 TO-BE", "가상 KPI 1", "가상 KPI 2", "가상 KPI 3",
      "추진 역할", "검토 공급사", "의존 공정/선행조건", "실행 단계", "실행과제", "담당 역할", "구체 실행내용",
      "산출물", "검수/진입조건", "리스크·대응"]];
    for (const { result, group, plan } of ordered) {
      for (const [index, task] of plan.tasks.entries()) {
        rows.push(["가상 예시(기업 실제 실적 아님)", group.name, result.process.name, result.rank, result.total, result.decision,
          result.scope, result.safety, result.comparison, result.representative, result.asis, result.tobe,
          ...result.metrics.map(metricSummary), plan.lead, plan.supplier, plan.dependencies, phaseLabel(group, index),
          ...task, plan.risks.map(([risk, response]) => risk + " · " + response).join(" / ")]);
      }
    }
    const content = "\ufeff" + rows.map(row => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "위딘_가상_공정별_로봇_개선실행계획서_단계별구축방안.csv";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  renderOverview();
  renderRoadmap();
  renderPlans();
  const panels = [...document.querySelectorAll("[data-execution-plan]")];

  function openAnchor() {
    const target = document.getElementById(location.hash.slice(1));
    const panel = target?.closest("details[data-execution-plan]");
    if (panel) panel.open = true;
    if (target) target.scrollIntoView({ block: "start" });
  }

  let printState;
  let selectedPanel;
  window.addEventListener("beforeprint", () => {
    if (printState) return;
    printState = panels.map(panel => [panel, panel.open]);
    for (const panel of panels) panel.open = true;
    if (selectedPanel) {
      document.body.classList.add("execution-selected-print");
      selectedPanel.classList.add("execution-print-target");
    }
  });
  window.addEventListener("afterprint", () => {
    if (printState) for (const [panel, open] of printState) panel.open = open;
    printState = undefined;
    document.body.classList.remove("execution-selected-print");
    selectedPanel?.classList.remove("execution-print-target");
    selectedPanel = undefined;
  });
  document.querySelector("[data-execution-export]").addEventListener("click", exportExecution);
  document.querySelector("[data-execution-print]").addEventListener("click", () => window.print());
  for (const button of document.querySelectorAll("[data-print-plan]")) {
    button.addEventListener("click", () => {
      selectedPanel = document.getElementById(button.dataset.printPlan);
      window.print();
    });
  }
  document.querySelector("[data-expand-execution]").addEventListener("click", () => panels.forEach(panel => { panel.open = true; }));
  document.querySelector("[data-collapse-execution]").addEventListener("click", () => panels.forEach(panel => { panel.open = false; }));
  window.addEventListener("hashchange", openAnchor);
  if (location.hash) requestAnimationFrame(openAnchor);
})();
