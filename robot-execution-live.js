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

  function rankLabel(result) {
    if (result.rank !== null) return result.rank + "위";
    if (result.existing) return "기존 활용";
    return result.entered ? "순위 보류" : "진단 대기";
  }

  function scoreLabel(result) {
    return result.total === null ? "미평가" : result.total + "/100점";
  }

  function metricSummary(metric) {
    return metric.name + " " + robotAnalysisCore.metricValue(metric.base, metric.unit) + " → " +
      robotAnalysisCore.metricValue(metric.target, metric.unit) + " · " + metric.label;
  }

  function hasEvidence(result) {
    return !!(result.representative && result.observed && result.evidence &&
      result.state && result.state !== "미확인");
  }

  function comparableCount(result) {
    return result.metrics.filter(metric => metric.valid && metric.comparable).length;
  }

  function missingConditions(result) {
    const gaps = [];
    if (!result.state || result.state === "미확인") gaps.push("현재 자동화 상태 확인");
    if (!result.representative) gaps.push("대표 품목·설비·작업 범위 입력");
    if (!result.observed) gaps.push("현장 관측·애로 입력");
    if (!result.evidence) gaps.push("실측 기간·표본 및 자료 근거 확보");
    if (!result.scope || result.scope === robotAnalysisOptions.scope[2]) gaps.push("기구축 기능과 신규 임무 대조");
    if (result.scope === robotAnalysisOptions.scope[3]) gaps.push("기업의 적용 보류 사유 및 재검토 여부 확인");
    if (result.safety !== robotAnalysisOptions.safety[0]) gaps.push("PoC 안전·품질 검증계획 및 보완사항 협의");
    if (!result.existing && result.total === null)
      gaps.push("다섯 기술 진단항목 미확인 (" + result.ratings.filter(rating => rating.level !== null).length + "/5)");
    if (result.total !== null && !result.existing && result.total < 60) gaps.push("기술 평가 60점 미만 항목의 실행 가능성·실증 준비 보완");
    if (result.comparison !== robotAnalysisOptions.comparison[0]) gaps.push("동일 품목·측정 정의·비교조건 확인");
    for (const metric of result.metrics) {
      if (!metric.valid) gaps.push(metric.name + " 기준값/TO-BE 목표 확인");
      else if (metric.kind === "worse") gaps.push(metric.name + " 목표 악화 여부·수용 조건 재검토");
    }
    if (!result.owner) gaps.push("담당부서·후속일정 확정");
    if (!result.target) gaps.push("기업의 실제 개선 임무·협의 목표 확인");
    return gaps;
  }

  function snapshot() {
    let accessible = true;
    const results = robotAnalysisProcesses.map(process => {
      const read = key => {
        try { return (localStorage.getItem(prefix + process.key + ":" + key) ?? "").trim(); }
        catch { accessible = false; return ""; }
      };
      return robotAnalysisCore.analyzeValues(process, read);
    });
    const ranked = robotAnalysisCore.rank(results);
    const groups = [
      { key: "existing", name: "기구축 활용 개선", tag: "existing", items: results.filter(result => result.existing),
        note: "기존 자산·인터페이스의 활용 개선과 검증계획" },
      { key: "first", name: "1차 PoC 우선", tag: "first", items: ranked.filter(result => result.total >= 80),
        note: "80점 이상 및 신규 범위·진단 근거·PoC 계획 확인" },
      { key: "second", name: "2차 기술·확대 검토", tag: "second", items: ranked.filter(result => result.total >= 60 && result.total < 80),
        note: "60~79점의 신규 후보 · 검증 후 단계 확대 검토" },
      { key: "pending", name: "선행조건·후속 보완", tag: "later", items: results.filter(result => result.entered && !result.existing && (!result.eligible || result.total < 60)),
        note: "미확정 범위·PoC·근거 또는 60점 미만 후보 재평가" },
      { key: "waiting", name: "현장진단 입력 대기", tag: "later", items: results.filter(result => !result.entered),
        note: "현장 결과·범위·자료 입력 후 실행계획 생성" },
    ];
    const first = groups[1].items;
    const cutoff = first.length ? first[Math.min(1, first.length - 1)].rank : null;
    const representative = first.filter(result => result.rank <= cutoff);
    const ordered = groups.flatMap(group => group.items.map(result => {
      const isRepresentative = representative.includes(result);
      return { result, group, plan: buildPlan(result, group, isRepresentative), isRepresentative };
    }));
    return { accessible, results, ranked, groups, representative, ordered };
  }

  // The existing fictional plan data supplies technical work templates and public supplier candidates only.
  // All actual field evidence, targets, decisions, owners and rank come from the saved field diagnosis.
  function neutralText(text) {
    return text.replace(/가상\s*/g, "").replace("기준 3개 지표", "입력된 KPI").replace("목표 3개를", "입력된 목표를");
  }

  function livePhase(group, representative) {
    if (group.key === "existing") return "현행~2027년 · 기구축 활용 개선 협의";
    if (group.key === "first") return representative ? "2027년 · 대표 PoC 우선 후보(안)" : "1~3년 · 검증 셀의 순차 확대 후보(안)";
    if (group.key === "second") return "1~3년/3~5년 · 검증 후 2차 확대 후보(안)";
    if (group.key === "pending") return "선행조건 보완 후 재평가 · 구축시기 미확정";
    return "현장진단 입력 후 결정";
  }

  function taskPhase(mode, index, timing) {
    if (index === 0) return "1. 진단·기준선 (1~4회차)";
    if (index === 1) return "2. 사양·공급사 검토 (5~6회차)";
    if (mode === "pending") return index === 2 ? "3. 선행조건 충족 후 PoC 검토" : "4. 재평가·시기 협의";
    if (mode === "existing") return index === 2 ? "3. 기존 기능 개선 실증 (7~9회차 조건부)" : "4. 활용 안정화·검수 (승인 후)";
    return index === 2 ? "3. 대표 품목 PoC (7~9회차 조건부)" : "4. 시범 구축·확산 · " + timing;
  }

  function buildPlan(result, group, representative) {
    const process = result.process;
    const template = robotExecutionPlans[process.key];
    const gaps = missingConditions(result);
    const evidenceComplete = hasEvidence(result);
    const existingReady = result.existing && evidenceComplete && result.safety === robotAnalysisOptions.safety[0];
    const newReady = result.eligible && result.total >= 60;
    const mode = !result.entered ? "waiting" : existingReady ? "existing" : newReady ? "new" : "pending";
    const timing = mode === "pending" && result.existing ? "기구축 활용 조건 보완 · 시기 협의" : livePhase(group, representative);
    const readyMetrics = comparableCount(result);
    const metricTargets = result.metrics.map(metric =>
      metric.name + " · " + robotAnalysisCore.metricValue(metric.base, metric.unit) + " → " +
      robotAnalysisCore.metricValue(metric.target, metric.unit) +
      (metric.valid ? " (" + metric.label + ")" : " (추가 실측/목표 확인)")).join(" / ");
    const actualOwner = result.owner || "기업 담당자 미기재 · 관련부서/책임자 지정 필요";
    const roles = "제안 참여 역할 · " + template.lead;
    const baseTask = "대표 대상 " + (result.representative || "미확정") + " · 현장 관측 " +
      (result.observed || "미기재") + " · 자료/실측 근거 " + (result.evidence || "확인 필요");
    const gate = "기구축·신규 범위와 공급사/OEM 책임·실측 조건을 확인하고, 실제 승인 기준·안전/품질 실증 및 오류복구 검증 후 다음 단계에 진입.";
    const commonGoal = "KPI 목표/검증 · " + metricTargets;
    const actualCondition = gaps.length ? "보완·확인 · " + gaps.join(" / ") : "입력 조건 확인 · 기업·공급사 공동 PoC 및 실제 검수에서 재확인.";
    const defaultExisting = ["material", "mark"].includes(process.key);
    const defaultPending = ["pvd", "outsource"].includes(process.key);
    const templateMatches = mode === "existing" && defaultExisting ||
      mode === "new" && !defaultExisting && !defaultPending;
    let title;
    let tasks;
    let flow;
    let supplier;

    if (mode === "waiting") {
      title = process.name + " · 현장진단 대기";
      tasks = [];
      flow = [];
      supplier = "공급사 검토 대상·군은 실제 신규 범위 확인 후 결정";
    } else if (mode === "pending") {
      title = process.name + " · 선행조건 보완 및 재평가";
      supplier = result.existing ? "기존 구축 공급사·장비 OEM 지원 범위를 우선 확인" :
        "기술 검토 후보(선정 미확정) · " + template.supplier;
      flow = ["실제 진단·신규 범위/기존 기능 확인", "업체/OEM·품질·안전·KPI 조건 보완", "조건 충족 후 대표 PoC 검토", "자동 우선순위 재평가·기업 판단"];
      tasks = [
        ["실제 작업·근거 및 범위 보완", template.lead, baseTask + "\n" + actualCondition + "\n" +
          "공정 확인 · " + process.existing, "현장 실측·기존/신규 범위 대조표 및 미확정 사항 목록",
          "대표 대상, 기존 기능 및 신규 작업의 구분, 실측/관측 근거 및 담당 확인."],
        ["선행조건 및 기술 제안 확인", template.lead, "기구축 자산 보존, 공정 검증사항 · " + process.verify +
          "\n기술 검토 · " + template.dependencies + "\n" + actualCondition, "OEM/기존 SI 책임·인터페이스 요구, 비교조건·안전/품질 검증계획 보완표",
          "신규 범위·안전/품질 PoC 계획과 업체 역할 확인. 적용 보류 사항은 기업 검토가 필요함."],
        ["선행조건 충족 후 대표 실증 검토", "생산기술·품질·설비·IT 및 실제 후보 SI", "현재 판정 · " + result.decision +
          "\n" + commonGoal + "\n승인된 범위와 대표·경계 샘플, 동일 실측 정의로만 실증 계획을 협의.",
          "조건부 PoC 사양·KPI 목표·품질/안전 및 예외복구 시험계획", "미확정 신규 임무/PoC 계획과 비교조건 정비 후 실증. 적용 보류 상태는 기업 재승인 후 검토."],
        ["기술평가 갱신·단계별 구축 여부 재판단", "기업 담당자·생산기술·품질·경영진", "보완된 근거를 실제 현장진단에 입력하여 점수와 순위를 재산정하고, 실제 PoC 결과에 따라 사업 범위 및 착수 시기를 협의.",
          "갱신된 진단·자동순위 및 신규/기존 범위 판단서", "기업의 신규 범위 및 실증 승인, 실제 검수기준 확정 후 시범 구축 검토."]
      ];
    } else {
      title = templateMatches ? template.title : mode === "existing" ?
        process.name + " · 기구축 자산 활용 개선" : process.name + " · 신규 로봇 대표 임무 실증·확대";
      supplier = mode === "existing" ? "현재 구축 공급사·설비 OEM 우선 확인 · " + template.supplier :
        "동일 신규 대상에 대한 RFI 후보 · " + template.supplier;
      flow = templateMatches || mode === "new" ? template.flow :
        ["기구축 기능·기준선 실측", "기존 치구·제어·업무 개선", "동일 조건 개선 실증", "승인 범위 운영 안정화"];
      if (templateMatches) {
        tasks = template.tasks.map(task => task.map(neutralText));
      } else {
        tasks = [
          ["실제 신규/기존 작업·기준선 확정", template.lead, "현행 확인 · " + process.existing,
            "실제 자산/기능·공정 대상·KPI 기준선 및 적용범위 대조표", "대표 품목/설비·실측 정의 및 " + result.scope + " 판정 확인."],
          [mode === "existing" ? "기존 구축자산 기능 개선 설계" : "공정 맞춤 신규 로봇 사양 설계·공급사 RFI", template.lead,
            result.proposed + "\n조건 · " + process.verify, "기능·그리퍼/치구·장비 I/O 및 통합 제어·품질/안전 사양",
            "기존 자산 활용 및 중복 범위, OEM·SI 책임, 동일 조건 실제 샘플과 실증계획 확인."],
          ["대표 제품·공정 동일 조건 PoC", template.lead, "기존 상태와 비교할 수 있는 대표·경계 품목으로 " +
            process.verify, "공정별 CT·품질·이송/LOT·오류복구·검수 성적서", gate],
          [mode === "existing" ? "기존 운영 안정화 및 활용 확대" : "승인 대표 임무의 시범 구축·단계 확대", template.lead,
            result.proposed + "\n검증된 데이터·운영·표준·교육을 이전 및 후속 공정에 연결.", "시범 검수·SOP·인터페이스 문서 및 단계별 확산조건", gate]
        ];
      }
      // Incorporate actual data and comparison gaps into every process-specific draft.
      tasks[0][2] += "\n" + baseTask;
      tasks[0][4] += "\n" + actualCondition;
      tasks[1][2] += "\n기업 협의 목표 · " + (result.target || "입력 및 실제 범위 협의 필요");
      tasks[2][2] += "\n" + commonGoal;
      tasks[2][4] += "\n" + (readyMetrics === result.metrics.length ?
        "입력 KPI " + readyMetrics + "개를 실제 수용기준으로 협의한 후 검증." :
        "비교 가능한 KPI " + readyMetrics + "/" + result.metrics.length + "개. 미확정·미입력 목표를 먼저 보완한 후 PoC.");
      tasks[3][2] += "\n시기 협의안 · " + timing;
    }

    let status;
    if (mode === "waiting") status = "현장진단 입력 대기";
    else if (mode === "pending") status = "선행조건 보완 · 실행/구축 시점 미확정";
    else if (gaps.length) status = "실행계획 초안 · 보완 및 실증조건 확인 필요";
    else status = "실행계획 협의안 · PoC/현장 검수 및 기업 승인 필요";

    return { title, mode, timing, tasks, flow, supplier, actualOwner, roles, dependencies: template.dependencies,
      risks: template.risks.map(risk => risk.map(neutralText)), gaps, readyMetrics, status };
  }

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
