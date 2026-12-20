(() => {
  "use strict";

  const appPrefix = "widin:robot-application:2027:";
  const selectionKey = appPrefix + "selection";
  const supplierPrefix = robotSupplierCore.storagePrefix;
  const diagnosisPrefix = robotAnalysisCore.storagePrefix;
  const journalPrefix = window.widinJournalCore.prefix;
  const supplierDetails = document.getElementById("supplier-details");
  const supplierNav = document.getElementById("supplier-nav");
  const planOutput = document.getElementById("generated-business-plan");
  const KIRIA = "https://kiria.org/portal/info/portalInfoBusinessWrite.do?ibusCode=IBUS_000000000001277";
  const MSS = "https://www.mss.go.kr/site/smba/ex/bbs/View.do?bcIdx=1073236&cbIdx=310&parentSeq=1073236";
  const docs = [
    ["사업계획서(과제 유형별 지정 양식)", "도입·공급기업 공동 작성 · 선정한 일반/AI 유형의 공식 양식", "required"],
    ["사업자등록증명원", "도입·공급기업 각 1부 · 최근 3개월 이내 최신 등록사항", "required"],
    ["공장등록증", "도입기업 · 실제 로봇 설치 장소 기준", "required"],
    ["회계감사보고서 또는 재무제표", "도입·공급기업 · 2024년 및 2025년 자료, 예외는 공고 확인", "required"],
    ["국세 및 지방세 납세증명", "도입·공급기업 · 유효한 최근 3개월 이내 증명", "required"],
    ["견적서 및 비교견적서", "도입기업 · 견적서 1부 및 비교견적 1부 이상 확보", "required"],
    ["로봇자동화시스템 상세 사양서", "공급기업 · 모델·수량·공정/제어·안전 상세 사양", "required"],
    ["로봇 도입 대상 제조공정 현장 동영상", "도입기업 · 2분 이내 현장 영상", "required"],
    ["중견기업 등 기업 규모 확인서", "도입기업 · 해당 기업 유형의 최근 3개월 내 증빙", "required"],
    ["AI 소프트웨어 관련 지정 산출내역서", "AI 기술 활용형을 선택하는 경우 해당 지정 양식", "ai"],
    ["노후로봇 교체 증빙", "노후로봇 교체 신청 시 내용연수 및 사용·구매 등 공고 증빙", "old"],
    ["가점·우대사항 해당 증빙", "해당하는 경우에만 공고의 인정 조건 및 증빙 확인", "optional"],
  ];
  const docStatuses = ["요청 필요", "요청 중", "검토/보완 중", "확보·확인 완료", "해당 없음"];
  let current;
  let appFields = [];
  let planText = [];
  let businessModel;
  let roadmapModel;
  let printState;
  let selectedPrint;

  function add(parent, tag, content, className) {
    const element = document.createElement(tag);
    if (content !== undefined) element.textContent = content;
    if (className) element.className = className;
    parent.append(element);
    return element;
  }

  function link(parent, label, href) {
    const anchor = add(parent, "a", label);
    anchor.href = href;
    return anchor;
  }

  function table(parent, headers, className = "") {
    const wrap = add(parent, "div", undefined, "work-table-wrap");
    const table = add(wrap, "table", undefined, "work-table " + className);
    const heading = add(add(table, "thead"), "tr");
    for (const label of headers) add(heading, "th", label).scope = "col";
    return add(table, "tbody");
  }

  function badge(parent, item, label = item.group.name) {
    const badge = add(parent, "span", label, "robot-priority-tag");
    badge.dataset.priority = item.group.tag;
    return badge;
  }

  function stored(key) {
    try { return localStorage.getItem(key); }
    catch { return null; }
  }

  function save(key, value) {
    try { localStorage.setItem(key, value); return true; }
    catch { return false; }
  }

  function updateStorageNotice(accessible) {
    document.querySelector("[data-business-storage]").textContent = accessible ?
      "현재 브라우저의 실제 1~12회차 수행기록, 로봇 진단·실행계획 및 공급사 평가를 반영했습니다. 신청 보완항목은 현재 브라우저에 자동 저장됩니다." :
      "브라우저 저장소를 사용할 수 없습니다. 현재 입력 내용을 사업계획서·CSV로 내려받아 보관하세요.";
  }

  function field(key) {
    return (document.querySelector('[data-app-field="' + key + '"]')?.value ?? "").trim();
  }

  function textOrPending(value, fallback = "미기재 · 기업 확인 필요") {
    return value || fallback;
  }

  function projectType() { return field("type"); }

  function requiredDoc(kind) {
    return kind === "required" || kind === "ai" && projectType() === "AI 기술 활용" ||
      kind === "old" && projectType() === "일반 · 노후로봇 교체";
  }

  function buildDocs() {
    const body = document.getElementById("document-rows");
    for (const [index, [name, condition, kind]] of docs.entries()) {
      const row = add(body, "tr");
      row.dataset.documentIndex = String(index);
      add(row, "th", name).scope = "row";
      add(row, "td", condition);
      const status = add(add(row, "td"), "select");
      status.dataset.appField = "doc-status-" + index;
      status.setAttribute("aria-label", name + " 준비 상태");
      add(status, "option", "미확인").value = "";
      for (const state of docStatuses) add(status, "option", state).value = state;
      const memo = add(add(row, "td"), "input");
      memo.type = "text";
      memo.dataset.appField = "doc-note-" + index;
      memo.placeholder = "증빙명 / 담당 / 기한";
      memo.setAttribute("aria-label", name + " 담당자, 증빙 및 기한");
      row.dataset.docKind = kind;
    }
  }

  function restore() {
    for (const input of appFields) input.value = stored(appPrefix + input.dataset.appField) ?? "";
  }

  function readManualSelection() {
    const value = stored(selectionKey);
    if (value === null) return null;
    try {
      const keys = JSON.parse(value);
      return Array.isArray(keys) ? keys.filter(key => typeof key === "string") : null;
    } catch { return null; }
  }

  function selectionFor(model) {
    const available = model.ordered.filter(item => item.plan.mode === "new");
    const high = model.representative.filter(result => available.some(item => item.result === result));
    let suggested = high;
    if (!suggested.length && available.length) {
      const firstRank = Math.min(...available.map(item => item.result.rank));
      suggested = available.filter(item => item.result.rank === firstRank).map(item => item.result);
    }
    const manual = readManualSelection();
    const keys = manual ?? suggested.map(result => result.process.key);
    const selected = available.filter(item => keys.includes(item.result.process.key));
    const excluded = keys.filter(key => !available.some(item => item.result.process.key === key));
    return { available, suggested, selected, excluded, manual: manual !== null };
  }

  function selectionChanged(input) {
    const keys = new Set(current.selection.selected.map(item => item.result.process.key));
    if (input.checked) keys.add(input.dataset.applicationProcess);
    else keys.delete(input.dataset.applicationProcess);
    if (!save(selectionKey, JSON.stringify([...keys]))) updateStorageNotice(false);
    refresh();
  }

  function supplierAssessment(item, evaluation) {
    const processReady = item.plan.mode === "new";
    const qualified = evaluation.ranked;
    const top = qualified.filter(candidate => candidate.rank === 1);
    let decision;
    if (item.result.existing) decision = "기구축 활용 · 기존 SI/OEM 우선 확인";
    else if (!processReady) decision = item.result.entered ? "현장·신규 범위/PoC 보완 후 공급사 검토" : "현장진단 입력 대기";
    else if (top.length > 0) decision = (top.length > 1 ? "공동 1위 비교 후보 · " : "평가 1위 우선 협의 후보 · ") +
      top.map(candidate => candidate.values.lead || candidate.name).join(" / ");
    else if (qualified.length === 1) decision = "단일 필수조건 확인 후보 · " + qualified[0].values.lead + " · 동일 조건 제안 비교 추가 필요";
    else decision = "제안·책임 범위·실증 평가자료 확인 대기";
    return { ...evaluation, top, decision, processReady };
  }

  function snapshot() {
    const live = robotExecutionLiveCore.snapshot();
    const selection = selectionFor(live);
    const assessments = new Map();
    for (const item of live.ordered) {
      const key = item.result.process.key;
      const evaluation = robotSupplierCore.readProcess(key, storageKey => stored(storageKey) ?? "");
      assessments.set(key, supplierAssessment(item, evaluation));
    }
    const journals = window.widinJournalCore.readActual();
    const model = { live, selection, assessments, journals };
    model.roadmap = window.widinRobotConsultingRoadmap.build(model);
    return model;
  }

  function rankLabelText(result) {
    return robotExecutionLiveCore.rankLabel(result) + " · " + robotExecutionLiveCore.scoreLabel(result);
  }

  function renderScope(model) {
    const summary = document.getElementById("business-summary");
    summary.replaceChildren();
    const evaluated = [...model.assessments.values()].flatMap(item => item.results);
    const counts = [
      ["현장진단 입력", model.live.results.filter(result => result.entered).length + "/13개", "실제 현장 결과"],
      ["신규 구축 검토 후보", model.selection.available.length + "개", "60점 이상·신규 범위/PoC 조건 확인"],
      ["2027 신청 검토 공정", model.selection.selected.length + "개", model.selection.manual ? "기업 수동 검토 선택" : "우선순위 기반 자동 제안"],
      ["공급사 평가 완료", evaluated.filter(item => item.complete).length + "/" + evaluated.length + "개", "공정별 실제 100점 평가"]
    ];
    for (const [label, value, desc] of counts) {
      const card = add(summary, "article");
      add(card, "small", label);
      add(card, "strong", value);
      add(card, "small", desc);
    }
    const selected = model.selection.selected;
    const description = model.selection.manual ? "기업이 신청 검토 공정을 선택했습니다." :
      model.selection.suggested.length ? "자동 제안 · 실제 1차 대표 후보 우선(없으면 다음 적격 상위 후보)." :
      "신규 범위·진단 근거·PoC 계획·기술평가를 완료하면 신청 검토 공정이 자동 제안됩니다.";
    document.getElementById("business-selection-description").textContent =
      description + (selected.length ? " 대상 · " + selected.map(item => item.result.process.name).join(" / ") : " 현재 신청 검토 공정 미확정.") +
      (model.selection.excluded.length ? " 이전 선택 중 조건 변경으로 보류된 공정 · " +
        model.selection.excluded.map(key => robotAnalysisProcesses.find(process => process.key === key)?.name || key).join(" / ") : "");
    const body = document.getElementById("business-scope");
    body.replaceChildren();
    for (const item of model.live.ordered) {
      const { result, plan } = item;
      const row = add(body, "tr");
      row.dataset.businessProcess = result.process.key;
      const label = add(add(row, "td"), "label", undefined, "business-select-label");
      const check = add(label, "input");
      check.type = "checkbox";
      check.dataset.applicationProcess = result.process.key;
      check.setAttribute("aria-label", result.process.name + " 신청 검토 공정 선택");
      check.checked = selected.some(entry => entry.result.process.key === result.process.key);
      check.disabled = !model.selection.available.some(entry => entry.result.process.key === result.process.key);
      add(label, "span", check.disabled ? "조건 확인" : "검토 대상");
      const name = add(row, "th");
      name.scope = "row";
      link(name, result.process.name, "robot-analysis.html#analysis-" + result.process.key);
      badge(name, item, rankLabelText(result));
      const direction = add(row, "td");
      add(direction, "strong", textOrPending(result.scope));
      add(direction, "p", plan.title);
      if (result.observed) add(direction, "p", result.observed);
      const readiness = add(row, "td");
      add(readiness, "strong", plan.status);
      add(readiness, "p", "기술평가 " + robotExecutionLiveCore.scoreLabel(result) + " · 동일조건 KPI " + plan.readyMetrics + "/3");
      if (plan.gaps.length && result.entered) add(readiness, "small", plan.gaps.slice(0, 3).join(" · "));
      link(readiness, "실행계획 확인 →", "robot-execution.html#plan-" + result.process.key);
    }
  }
  function renderSupplier(model) {
    const opened = new Set([...supplierDetails.querySelectorAll("details[open]")].map(panel => panel.id));
    supplierDetails.replaceChildren();
    supplierNav.replaceChildren();
    const body = document.getElementById("supplier-overview");
    body.replaceChildren();
    const all = [...model.assessments.values()].flatMap(assessment => assessment.results);
    document.querySelector("[data-supplier-summary]").textContent = "공급사 평가 " + all.filter(item => item.complete).length +
      "/" + all.length + "개 완료 · 필수조건 확인 " + all.filter(item => item.qualified).length +
      "개 · 공정 내 비교순위 산정 " + all.filter(item => item.rank !== null).length + "개 제안";
    for (const item of model.live.ordered) {
      const { result, plan } = item;
      const key = result.process.key;
      const assessment = model.assessments.get(key);
      const complete = assessment.results.filter(candidate => candidate.complete).length;
      const selected = model.selection.selected.some(entry => entry.result.process.key === key);
      const row = add(body, "tr");
      const name = add(row, "th");
      name.scope = "row";
      link(name, result.process.name, "#vendor-auto-" + key);
      badge(name, item, rankLabelText(result));
      if (selected) add(name, "small", "2027 신청 검토 대상", "work-stat");
      add(row, "td", "평가 완료 " + complete + "/" + assessment.results.length + " · 필수조건 " + assessment.ranked.length + "개");
      add(row, "td", assessment.decision);
      link(add(row, "td"), "실제 공급사 평가 입력", "robot-suppliers.html#eval-" + key);

      const nav = link(supplierNav, result.process.name, "#vendor-auto-" + key);
      add(nav, "small", "평가 " + complete + "/" + assessment.results.length);
      const panel = add(supplierDetails, "details", undefined, "work-panel business-vendor-panel");
      panel.id = "vendor-auto-" + key;
      panel.dataset.autoSupplierProcess = key;
      panel.open = opened.has(panel.id);
      const summary = add(panel, "summary");
      const heading = add(summary, "span");
      add(heading, "strong", result.process.name + " · 공급사 비교평가");
      add(heading, "small", assessment.decision + " · " + complete + "/" + assessment.results.length + "개 평가");
      badge(summary, item);
      const content = add(panel, "div", undefined, "work-panel-body");
      const scope = add(content, "div", undefined, "work-info");
      add(scope, "strong", "실제 진단·실행계획 기반 RFI/PoC 및 검수조건");
      add(scope, "p", "대상 · " + textOrPending(result.representative, "미확정"));
      add(scope, "p", "현장 결과 · " + textOrPending(result.observed, "진단 입력 대기"));
      add(scope, "p", "신규/기존 범위 · " + textOrPending(result.scope, "미확인") + " · " + plan.title);
      add(scope, "p", "공정 기술 검증 · " + result.process.verify);
      if (plan.tasks.length > 2) add(scope, "p", "실증 기준 · " + plan.tasks[2][4]);
      if (result.entered) add(scope, "p", "KPI 목표 · " + result.metrics.map(robotExecutionLiveCore.metricSummary).join(" / "));
      add(scope, "p", "신규 진단 범위·프로그램/장비 OEM·총괄 SI 책임·등록 자격 및 실제 업체 제안 범위를 기업 확인 후 확정.");
      const links = add(scope, "div", undefined, "work-links");
      link(links, "업체 점수·제안·PoC 기록 입력", "robot-suppliers.html#eval-" + key);
      link(links, "실제 공정 실행계획", "robot-execution.html#plan-" + key);

      const candidateRows = table(content, ["공급사 후보", "실제 제안·책임 업체 / 범위", "5개 평가 점수", "총점 / 공정 내 비교순위", "필수조건·증빙 및 후속 확인"], "business-vendor-table");
      for (const candidate of assessment.results) {
        const row = add(candidateRows, "tr");
        row.dataset.autoSupplierCandidate = key + "-" + candidate.candidate;
        const title = add(row, "th");
        title.scope = "row";
        link(title, candidate.name, "robot-suppliers.html#vendor-" + candidate.candidate);
        const proposal = add(row, "td");
        add(proposal, "strong", textOrPending(candidate.values.lead, "실제 책임 업체 미입력"));
        add(proposal, "p", textOrPending(candidate.values["scope-detail"], "제안 범위 확인 대기"));
        const criteria = add(row, "td");
        for (const [index, criterion] of robotSupplierCore.criteria.entries())
          add(criteria, "small", criterion.label + " " + (candidate.scores[index] === null ? "미평가" : candidate.scores[index] + "/" + criterion.weight), "business-criterion");
        const score = add(row, "td");
        add(score, "strong", candidate.total === null ? "미평가" : candidate.total + "/100점");
        add(score, "p", candidate.rank === null ? "비교순위 미산정" :
          "공정 평가 기록 " + candidate.rank + "위" + (!assessment.processReady ? " · 현장 조건 보완 필요" : ""));
        const evidence = add(row, "td");
        add(evidence, "p", "범위/책임 · " + textOrPending(candidate.values.scope, "확인 대기"));
        add(evidence, "p", "PoC · " + textOrPending(candidate.values.poc, "검증 대기"));
        add(evidence, "small", "실적/증빙 · " + textOrPending(candidate.values.evidence, "미기재"));
        if (candidate.values.action) add(evidence, "small", "후속 · " + candidate.values.action);
      }
    }
  }

  function updateDocProgress() {
    let ready = 0;
    let required = 0;
    for (const [index, [, , kind]] of docs.entries()) {
      const active = requiredDoc(kind);
      const row = document.querySelector('[data-document-index="' + index + '"]');
      row.classList.toggle("business-optional-doc", !active);
      row.dataset.requiredNow = String(active);
      if (active) {
        required++;
        if (field("doc-status-" + index) === "확보·확인 완료") ready++;
      }
    }
    document.getElementById("document-progress").textContent =
      "현재 선택 유형의 필수자료 확보·확인 " + ready + "/" + required + "개 · 조건부/가점 서류 별도 확인";
    return { ready, required };
  }

  function renderJournalConnection(model) {
    const { records, stats } = model.journals;
    const summary = document.getElementById("business-journal-summary");
    summary.replaceChildren();
    const counts = [
      ["실제 수행기록 입력", stats.recorded.length + "/12회"],
      ["수행업무·진단 결과", stats.substantive.length + "/12회"],
      ["검토·제출 완료 표시", stats.reviewed.length + "/12회"],
      ["확인 가능한 누적시간", stats.timed.length ? window.widinJournalCore.durationText(stats.minutes) : "미입력"]
    ];
    for (const [label, value] of counts) {
      const card = add(summary, "article");
      add(card, "small", label);
      add(card, "strong", value);
    }
    document.getElementById("business-journal-state").textContent = stats.recorded.length ?
      "실제 기록 입력 " + stats.recorded.length + "/12회 · 근무일 범위 " + stats.period +
      " · 저장된 회차별 원문을 사업계획서 및 5개년 로드맵 근거에 연결했습니다." :
      "실제 회차별 수행기록 미입력 · 기록을 입력하면 사업계획서와 5개년 로드맵에 자동 반영됩니다.";
    document.getElementById("business-journal-direction").textContent = model.roadmap.finalDirection.length ?
      "회차 수행기록의 최신 개선방향(신청 검토 근거) · " + model.roadmap.finalDirection.map(window.widinRobotConsultingRoadmap.paragraphReference).join("\n") :
      "회차별 신규 공정·개선방향 입력 대기";
    const container = document.getElementById("business-journal-evidence");
    container.replaceChildren();
    const body = table(container, ["회차", "실제 수행일·상태", "주요 결과 및 후속조치", "결과물·입력"]);
    for (const record of records) {
      const row = add(body,"tr");
      add(row,"th",record.number+"회차\n"+record.title).scope="row";
      add(row,"td",textOrPending(record.values.date)+"\n"+(record.recorded ? record.status : "미입력"));
      add(row,"td",[record.values.findings,record.values.actions].filter(Boolean).join("\n") || "실제 기록 미입력");
      const cell = add(row,"td");
      add(cell,"p",record.values.deliverables || "결과물 확인 필요");
      link(cell,"회차별 실제 수행결과 입력","journals.html#result-input-"+record.number);
    }
  }

  function roadmapYearRows(entry) {
    return [
      ["공정·기술 적용 검토", entry.scope],
      ["회차별 명시된 연도·기간 근거", entry.journal.value ? entry.journal.source + "\n" + entry.journal.value : entry.journal.source + " · 아래 연간 단계는 협의 제안"],
      ["관련 회차의 현장·협의 근거", entry.context.map(window.widinRobotConsultingRoadmap.paragraphReference).join("\n") || "해당 분야 수행기록 입력 필요"],
      ["추진내용(조건부 제안)", entry.actions],
      ["KPI·검증 기준", entry.kpi],
      ["진입·승인 조건", entry.gate],
      ["결과물·인계", entry.outputs],
      ["담당·역할 검토", entry.owner]
    ];
  }
  function renderRoadmap(model) {
    const container = document.getElementById("generated-five-year-roadmap");
    container.replaceChildren();
    const roadmap = model.roadmap;
    const title = "㈜위딘 2027~2031년 로봇·스마트공장 5개년 구축 로드맵(안)";
    const subtitle = "실제 1~12회차 수행기록 · 공정별 진단·공급사·KPI 연계 · 연차별 기업 협의용 초안";
    const heading = add(container,"div",undefined,"business-document-heading");
    add(heading,"h2",title);
    add(heading,"p",subtitle);
    const sections = [];
    const overviewRows = [
      ["기록 입력 / 수행업무·진단",roadmap.recorded+"/12회 / "+roadmap.substantive+"/12회"],
      ["신청 검토 신규 공정",roadmap.selectedLabel],
      ["기구축 활용 검토 / 확대 후보","활용 "+roadmap.existingCount+"개 · 미선택 1차 "+roadmap.firstCount+"개 · 미선택 2차 "+roadmap.secondCount+"개"],
      ["계획 적용조건","2027년 신청 및 실제 선정·협약·기업 승인, 검증된 신규 기능과 안전·품질 검수에 따라 연차별 시점과 범위를 확정."]
    ];
    function renderSection(name, rows, className = "", headers = ["항목","작성·검토 내용"], id = "") {
      const section = add(container,"section",undefined,"business-document-section "+className);
      if (id) section.id=id;
      add(section,"h3",name);
      const body = table(section,headers,"business-document-table");
      for (const values of rows) {
        const row = add(body,"tr");
        values.forEach((value,index) => {
          const cell = add(row,index===0?"th":"td",value);
          if(index===0) cell.scope="row";
        });
      }
      sections.push({heading:name,items:[{type:"table",rows,headers}]});
    }
    renderSection("5개년 추진 개요",overviewRows);
    const yearNav=add(container,"nav",undefined,"business-roadmap-nav");
    yearNav.setAttribute("aria-label","연도별 구축 로드맵 바로가기");
    for (const entry of roadmap.years) {
      const item=add(yearNav,"a");
      item.href="#roadmap-year-"+entry.year;
      add(item,"strong",entry.year+"년");
      add(item,"small",entry.phase);
    }
    const sourceRows = [
      ["최근 종합 진단·개선방향",roadmap.finalDirection.map(window.widinRobotConsultingRoadmap.paragraphReference).join("\n") || "실제 회차 기록 미입력"],
      ["최신 수행기록의 단계별 로드맵 원문",roadmap.actualRoadmap.map(window.widinRobotConsultingRoadmap.paragraphReference).join("\n") || "실제 연차/기간 기록 미입력"],
      ["검증 결과 및 예상 목표",roadmap.verified.concat(roadmap.goals).map(window.widinRobotConsultingRoadmap.paragraphReference).join("\n") || "실제 실측·PoC·목표 입력 필요"],
      ["담당·기한",roadmap.actualOwners.map(window.widinRobotConsultingRoadmap.paragraphReference).join("\n") || "기업 책임자·기한 확인 필요"],
      ["최신 합의·미해결",roadmap.recentDecision.map(window.widinRobotConsultingRoadmap.paragraphReference).join("\n") || "실제 회차 기록 미입력"]
    ];
    renderSection("실제 수행기록 연계 근거",sourceRows);
    for (const entry of roadmap.years) renderSection(entry.year+"년 · "+entry.phase,roadmapYearRows(entry),"business-roadmap-year",undefined,"roadmap-year-"+entry.year);
    const pendingRows = roadmap.pendingRows.length ? roadmap.pendingRows :
      [["현재 조건 보완 후보 없음","실제 후보·결과에 따라 갱신","기업 확인"]];
    renderSection("선행조건 보완 및 시점 미확정 공정",pendingRows,"",["공정","상태","주요 보완 조건"]);
    renderSection("현장진단 미입력·검토 유보",[
      ["현장진단 미입력",roadmap.waitingRows.join(" · ") || "없음"],
      ["연도별 구축 확정","신규 범위·실증·안전/품질·공급사 및 기업 승인 확인 후 단계별 실행 여부를 결정합니다. 5년 이후 항목은 원문을 참고합니다."]
    ]);
    roadmapModel={title,subtitle,filename:"위딘_2027-2031년_5개년_구축로드맵_협의안",sections};
  }

  function renderBusinessPlan(model) {
    planOutput.replaceChildren();
    planText = [];
    const documentSections = [];
    const documentMap = new Map();
    const selected = model.selection.selected;
    const processNames = selected.map(item => item.result.process.name);
    const title = field("title") || (processNames.length ? "㈜위딘 " + processNames.join("·") + " 로봇자동화 시스템 구축(안)" :
      "㈜위딘 로봇활용 제조혁신 사업 · 신청 대상 공정 협의안");
    const docProgress = updateDocProgress();
    const type = projectType();
    const pool = field("pool");
    const lead = field("lead");
    const confirmedKpi = selected.reduce((sum, item) => sum + item.plan.readyMetrics, 0);
    const documentTitle = add(planOutput, "div", undefined, "business-document-heading");
    add(documentTitle, "small", "2027년도 로봇활용 제조혁신 지원사업 · 지정양식 작성용 사업계획서 초안");
    add(documentTitle, "h2", title);
    const subtitle = "도입기업 ㈜위딘 · 실제 수행기록 " + model.journals.stats.recorded.length + "/12회 · 신청 검토 " + selected.length + "개 공정 · 비교조건 확인 KPI " +
      confirmedKpi + "/" + (selected.length * 3) + "개 · 공급기업 " + (lead || "확정 자료 미기재");
    add(documentTitle, "p", subtitle);
    planText.push("2027년도 로봇활용 제조혁신 지원사업 — 지정양식 작성용 초안", title,
      subtitle, "실제 수행기록·구조화 진단·평가 입력 기반 협의안");

    function section(number, name) {
      const element = add(planOutput, "section", undefined, "business-document-section");
      element.dataset.businessSection = String(number);
      add(element, "h3", number + ". " + name);
      const documentSection = {heading:number + ". " + name,items:[]};
      documentSections.push(documentSection);
      documentMap.set(element, documentSection);
      planText.push("", number + ". " + name);
      return element;
    }
    function paragraph(parent, content) {
      add(parent, "p", content, "business-document-paragraph");
      documentMap.get(parent).items.push({type:"block",label:"",value:content});
      planText.push(content);
    }
    function businessTable(parent, headers, rows) {
      const body = table(parent, headers, "business-document-table");
      documentMap.get(parent).items.push({type:"table",headers,rows});
      planText.push(headers.join(" | "));
      for (const values of rows) {
        const row = add(body, "tr");
        values.forEach((value, index) => {
          const cell = add(row, index === 0 ? "th" : "td", value);
          if (index === 0) cell.scope = "row";
        });
        planText.push(values.join(" | "));
      }
    }
    function journalTable(parent, key) {
      const entries = window.widinRobotConsultingRoadmap.planEvidence(model.journals.records,key);
      if (entries.length) businessTable(parent,["실제 컨설팅 회차·근거","수행기록의 해당 입력 내용"],entries.map(entry=>[entry.source,entry.value]));
      else paragraph(parent,"관련 회차 실제 수행기록 미입력 · 해당 항목은 기업 확인 후 보완.");
    }

    const first = section(1, "도입기업 개요·컨소시엄 구성");
    businessTable(first, ["항목", "작성 내용"], [
      ["도입기업", "㈜위딘 · 경남 창원시 의창구 사화로 172 (팔용동) · 1988년 설립(기업 제공 개요)"],
      ["기업 규모 및 주요 사업", "중견기업(공식 확인서 확인 필요) · 초경 절삭공구, 엔드밀·드릴·리머·TAP 등 제조"],
      ["설치 사업장", textOrPending(field("site"), "기업 본사/공장 설치 장소 및 공장등록증 대조 필요")],
      ["과제 유형", textOrPending(type, "일반 신규 제조로봇 중심 검토, 기업 유형 확정 필요")],
      ["도입기업 책임자", textOrPending(field("responsible"))],
      ["총괄 공급기업 법인/SI", textOrPending(lead)],
      ["공급기업 Pool 확인", textOrPending(pool, "등록 증빙 확인 필요")],
      ["실제 컨소시엄 역할 및 승인", textOrPending(field("consortium"))],
    ]);

    const background = section(2, "사업 추진 배경·목적 및 신규 제조로봇 임무");
    paragraph(background, "기구축 AutoStore·협동로봇 피킹·컨베이어·AMR 및 TAP 마킹·엔드밀 검사/레이저 마킹의 운영과 기존 MES/mWMS/WES 등 연계 기반을 활용하여 실제 진단에서 확인된 신규 제조로봇 임무를 확대하는 방향으로 검토한다. 기존 자산의 실제 활용·구축 검수 범위와 신규 기능을 기업과 확인한다.");
    if (!selected.length) paragraph(background, "신청 대상 신규 공정이 아직 선정되지 않았다. 실제 현장진단에서 신규 범위·대표 품목/설비·실측 근거와 PoC 계획/평가를 입력한 후 2027년 대상 공정을 협의한다.");
    for (const item of selected) {
      const r = item.result;
      paragraph(background, r.process.name + " (" + rankLabelText(r) + ") · 실제 입력된 대상 " +
        textOrPending(r.representative) + ". 현장 결과 · " + textOrPending(r.observed) +
        ". 자료 근거 · " + textOrPending(r.evidence) + ". 협의 목표 · " + textOrPending(r.target));
    }
    journalTable(background,"purpose");

    const scope = section(3, "AS-IS/TO-BE 및 구축 범위·기존/신규 기능 대조");
    if (selected.length) businessTable(scope, ["대상 공정", "AS-IS 및 기존 확인 대상", "TO-BE 및 신규 구축 검토 기능"], selected.map(item => [
      item.result.process.name, item.result.asis + "\n기구축 확인 대상 · " + item.result.process.existing,
      item.result.tobe + "\n실행계획 · " + item.plan.title
    ]));
    else paragraph(scope, "실제 신청 대상 공정 및 신규 작업 범위 확인 대기.");
    paragraph(scope, "기업의 기존 지원사업/신규 기능 구분·참여자격 · " + textOrPending(field("eligibility")));
    paragraph(scope, "기존 검수 및 신규 임무 증빙 · " + textOrPending(field("duplication")));
    journalTable(scope,"scope");

    const kpi = section(4, "사업 목표(KPI) 및 예상 개선효과·검증 기준");
    if (selected.length) businessTable(kpi, ["공정 / KPI", "측정 정의", "실제 AS-IS", "TO-BE 입력 목표", "자동 비교결과"], selected.flatMap(item =>
      item.result.metrics.map(metric => [item.result.process.name + " · " + metric.name, metric.definition,
        robotAnalysisCore.metricValue(metric.base, metric.unit), robotAnalysisCore.metricValue(metric.target, metric.unit), metric.label])));
    else paragraph(kpi, "실제 대상 공정 입력 후 KPI 실측 및 목표 수치가 자동 표시된다.");
    paragraph(kpi, "동일 품목군·관측시간·표본·측정 단위의 실제 기준선과 목표를 비교한다. 입력 목표는 계획 수치로 관리하고 실제 성과는 검수 시 측정한다. 서로 다른 공정·단위의 CT와 비율은 합산하지 않는다.");
    paragraph(kpi, "지정양식 사업목표 측정·추가 근거 · " + textOrPending(field("kpi")));
    journalTable(kpi,"kpi");

    const design = section(5, "로봇자동화 시스템 구축방안 및 기존 시스템 연계");
    if (selected.length) businessTable(design, ["공정", "검토 구성·작업 순서", "기술·인터페이스·선행조건"], selected.map(item =>
      [item.result.process.name, item.plan.flow.join(" → ") || item.result.proposed, item.plan.dependencies + "\n" + item.result.process.verify]));
    else paragraph(design, "로봇 모델·작업 임무·셀이 선정되면 해당 공정의 실행계획 기술구성 및 검증 요구를 연결한다.");
    paragraph(design, "로봇 본체·그리퍼·치구·주변설비·모델 및 수량 · " + textOrPending(field("spec"), "공급기업 상세 사양서 및 기업 승인 모델/수량 확인 필요"));
    paragraph(design, "배치도·I/O·기존 장비/MES/WES 연계 · " + textOrPending(field("layout")));
    paragraph(design, "일반 또는 AI 기술 활용/노후로봇 교체 등 과제 유형별 상세 기능과 증빙 · " + textOrPending(field("typeEvidence"), "신규 제조로봇 범위 및 과제유형 확인 후 해당 시 작성"));
    journalTable(design,"design");
    const vendor = section(6, "공급사 선정 평가·실적 검토 및 역할 분담");
    if (selected.length) businessTable(vendor, ["신청 검토 공정", "동일 조건 공급사 평가 결과", "비교 1위 또는 단일 검증 후보/근거"], selected.map(item => {
      const assessment = model.assessments.get(item.result.process.key);
      const verified = assessment.top.length ? assessment.top : assessment.ranked.length === 1 ? assessment.ranked : [];
      const summary = verified.length ? verified.map(candidate =>
        (candidate.values.lead || candidate.name) + " · " + candidate.total + "점 · " +
        (candidate.rank ? "공정 평가 " + candidate.rank + "위" : "단일") + " · " +
        textOrPending(candidate.values["scope-detail"], "제안 범위 확인 대기") +
        " · PoC " + textOrPending(candidate.values.poc, "확인 대기") +
        " · 실적/검수 증빙 " + textOrPending(candidate.values.evidence, "추가 확인 필요")).join("\n") :
        assessment.results.map(candidate => candidate.name + " · " + (candidate.total === null ? "평가 대기" : candidate.total + "점(필수조건 미확인)")).join(" / ");
      return [item.result.process.name, assessment.decision, summary];
    }));
    else paragraph(vendor, "신청 대상 신규 공정 확인 후 동일 기능·제안 범위 및 공급사 100점 비교 평가 기록을 연계한다.");
    paragraph(vendor, "총괄 공급기업 및 Pool 등록 · " + textOrPending(lead) + " / " + textOrPending(pool));
    paragraph(vendor, "컨소시엄 역할분담·기업 최종 선정 근거 · " + textOrPending(field("consortium")) +
      ". 자동 비교순위는 선정 검토 기록이며 현재 실제 신규 범위와 제안서/OEM·SI 책임을 기업이 대조한다.");
    journalTable(vendor,"vendor");

    const schedule = section(7, "사업 추진 일정 및 공정별 개선 실행계획");
    paragraph(schedule, "공고상 사업기간은 협약일~2027년 11월이다. 실제 과제 시점은 선정·협약과 기업·공급사 승인 조건에 따라 확정한다.");
    businessTable(schedule, ["협약 이후 일정(협의안)", "주요 수행내용", "산출물/진입조건"], [
      ["착수·설계 협의", "실제 기준선·신규/기존 범위·대표 제품, 장비/OEM 및 SI 역할, 상세 사양·안전 설계 협의", "확정 범위·기능 및 품질/안전 검증조건"],
      ["설계·제작 및 설치 준비", "그리퍼·치구·설비 I/O·제어/관제·인터페이스 상세 설계와 설치 준비", "사양·배치·통합시험·기존설비 재사용 및 운영권한"],
      ["설치·통합·시운전", "승인 대표 제조셀/공정 인계, 작업지시/LOT·완료 신호, 품목 전환 및 정지/복구 시험", "실제 시스템 통합 및 FAT/SAT·시험성적서"],
      ["2027년 11월까지 완료 협의", "기술/품질·안전·KPI 목표 검증, 교육·운영 SOP/백업 및 감리·결과보고 준비", "현장 검수 서류·인수 및 결과 증빙"]
    ]);
    if (selected.length) businessTable(schedule, ["공정", "실행과제", "제안 담당 역할·산출물", "검수/진입조건"], selected.flatMap(item =>
      item.plan.tasks.map(task => [item.result.process.name, task[0] + " · " + task[2], task[1] + " / " + task[3], task[4]])));
    paragraph(schedule, "기업의 실제 세부 일정·설치/검수 협의 · " + textOrPending(field("schedule")));
    journalTable(schedule,"schedule");

    const safety = section(8, "안전·품질·엔지니어링 및 운영 검수");
    paragraph(safety, "대상 설비의 제조사 승인 및 안전 인터록·작업자 동선·위험성 검토, 공구 손상 방지·정밀 검사·품종 전환, 예외 발생 시 실물과 전산 상태의 복구를 도입기업·공급기업과 협의한다. 엔지니어링·안전 컨설팅 및 필요한 교육, 장비·프로그램·데이터·운영 문서 인수와 유지보수 역할을 명확화한다.");
    if (selected.length) businessTable(safety, ["대상 공정", "공정별 리스크 및 대응", "자동 보완사항"], selected.map(item =>
      [item.result.process.name, item.plan.risks.map(([risk, action]) => risk + " · " + action).join("\n"), item.plan.gaps.join(" / ") || "입력 조건 확인 · 실제 PoC 및 현장 검수에서 검증"]));
    paragraph(safety, "기업·공급기업의 실제 검증 및 운영 계획 · " + textOrPending(field("safety")));
    journalTable(safety,"safety");

    const effect = section(9, "예상 개선성과·중장기 확산");
    if (selected.length) {
      for (const item of selected) {
        const valid = item.result.metrics.filter(metric => metric.valid && metric.comparable);
        paragraph(effect, item.result.process.name + " · 목표 비교 " + (valid.length ?
          valid.map(robotExecutionLiveCore.metricSummary).join(" / ") : "동일 조건 실측값과 목표 보완 필요") +
          " · 단계별 구축 제안 " + item.plan.timing);
      }
    } else paragraph(effect, "진단에 입력한 실제 기준값과 목표를 근거로 기대효과와 확산 방향을 산출할 예정이다.");
    paragraph(effect, "검증된 기존 로봇·AMR와 신규 제조셀을 우선 활용하고 품목/설비군, 공정간 인계, MES·APS·AI 품질·예지보전·디지털트윈과의 단계별 연계는 향후 실제 검증에 따라 결정한다.");
    journalTable(effect,"effect");
    businessTable(effect,["연도·단계","공정·기술 적용 검토","연도별 회차 기록 및 조건부 추진","KPI·진입조건"],model.roadmap.years.map(entry=>[
      entry.year+"년 · "+entry.phase,entry.scope,
      (entry.journal.value ? entry.journal.source+"\n"+entry.journal.value+"\n" : "")+entry.actions,
      entry.kpi+"\n"+entry.gate
    ]));

    const submission = section(10, "공고·제출 준비 및 후속 확정사항");
    paragraph(submission, "중소벤처기업부 공고 제2026-662호(2026.12.11.) 신청기간 2026.12.11.~2027.01.21. 17:00. 도입기업 및 공급기업 Pool 등록 SI 컨소시엄과 과제 유형별 지정양식·기업자격·기존 사업과의 중복성을 확인한다.");
    businessTable(submission, ["제출자료", "준비 상태 및 자료 근거"], docs.map(([name, , kind], index) => [
      name + (requiredDoc(kind) ? " · 필수" : " · 해당 시"), textOrPending(field("doc-status-" + index), "미확인") +
      (field("doc-note-" + index) ? " / " + field("doc-note-" + index) : "")
    ]));
    paragraph(submission, "필수서류 확보·확인 " + docProgress.ready + "/" + docProgress.required +
      "개. 지정 양식의 사업비 및 견적 자료는 기업·공급기업이 실제 증빙을 확인하여 별도로 작성한다.");
    const gaps = [];
    if (!type) gaps.push("공고 과제 유형 확정");
    if ((type === "AI 기술 활용" || type === "일반 · 노후로봇 교체") && !field("typeEvidence")) gaps.push("과제 유형별 추가 기술/증빙 확인");
    if (!field("responsible")) gaps.push("도입기업 사업책임자·부서 지정");
    if (!field("site")) gaps.push("실제 설치 사업장·공장등록증 대조");
    if (!selected.length) gaps.push("실제 신규 신청 대상 공정 확정");
    if (!lead || pool !== "현재 등록 확인 완료") gaps.push("총괄 공급기업 및 Pool 등록 증빙 확인");
    if (!field("consortium")) gaps.push("실제 공급사 범위/동일 조건 비교 및 기업 승인 확인");
    if (field("eligibility") !== "기업/공급사 자격 및 중복 검토 완료" || !field("duplication")) gaps.push("참여자격·기존 지원/신규 기능 대조 증빙 확인");
    if (!field("spec")) gaps.push("로봇·치구·주변설비 모델/수량·상세 사양 확정");
    if (!field("layout")) gaps.push("배치 및 장비/시스템 인터페이스 명세 확인");
    if (!field("kpi")) gaps.push("지정양식 KPI 측정 및 검수계획 확정");
    if (!field("safety")) gaps.push("안전/품질·엔지니어링 및 검수 계획 확인");
    if (!field("schedule")) gaps.push("실제 협약/설치/시운전/완료 일정 합의");
    if (docProgress.ready < docProgress.required) gaps.push("미확보 필수 서류의 증빙·기한 확인");
    for (const item of selected) {
      const name = item.result.process.name;
      const assessment = model.assessments.get(item.result.process.key);
      for (const gap of item.plan.gaps) gaps.push(name + " · " + gap);
      if (!assessment.ranked.length) gaps.push(name + " · 동일 신규 범위와 책임 및 공급사 PoC 증빙·100점 평가 확인");
      else if (assessment.ranked.length === 1) gaps.push(name + " · 단일 검증 후보 외 동일 조건 비교자료 확인");
      else if (assessment.top.length > 1) gaps.push(name + " · 공동 1위 후보의 기업 협의 및 총괄 책임 범위 확인");
      if (lead && assessment.top.length && !assessment.top.some(candidate => candidate.values.lead === lead))
        gaps.push(name + " · 평가 상위 후보와 입력 총괄 SI의 관계 및 설치·검수 책임 분담 확인");
    }
    if (model.selection.excluded.length) gaps.push("이전 신청 검토 공정의 진단/우선순위 변경에 따른 범위 재협의");
    paragraph(submission, gaps.length ? "추가 보완사항 · " + gaps.join(" / ") : "입력된 확인항목을 바탕으로 실제 지정 양식·첨부자료를 기업 및 공급기업과 최종 대조한다.");
    paragraph(submission, "기업 추가 검토 의견 · " + textOrPending(field("notes")));
    journalTable(submission,"submission");
    businessTable(submission,["회차·주제","실제 수행일·작성 상태","기록된 결과물"],model.journals.records.map(record=>[
      record.number+"회차 · "+record.title,textOrPending(record.values.date)+" / "+record.status,textOrPending(record.values.deliverables)
    ]));
    paragraph(submission, "공식 공고 및 제출양식 · 중소벤처기업부 " + MSS + " / 한국로봇산업진흥원 " + KIRIA);
    businessModel = {title,subtitle:"2027년도 로봇활용 제조혁신 지원사업 · 지정양식 작성용 초안 · "+subtitle,filename:"위딘_2027년_로봇활용_제조혁신_사업계획서_작성용초안",sections:documentSections};
  }

  function refresh() {
    current = snapshot();
    updateStorageNotice(current.live.accessible && current.journals.accessible);
    renderJournalConnection(current);
    renderScope(current);
    renderSupplier(current);
    renderBusinessPlan(current);
    renderRoadmap(current);
    return current;
  }

  function csvCell(value) {
    let content = String(value ?? "");
    if (/^[\s]*[=+\-@\t\r]/.test(content)) content = "'" + content;
    return '"' + content.replaceAll('"', '""') + '"';
  }

  function download(name, content, mime) {
    downloadBlob(name,new Blob(["\ufeff" + content], { type: mime }));
  }

  function downloadBlob(name, blob) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function documentText(documentModel) {
    return [documentModel.title,documentModel.subtitle,...documentModel.sections.flatMap(section=>[
      "",section.heading,...section.items.flatMap(item=>item.type==="table" ? [
        ...(item.headers ? [item.headers.join(" | ")] : []),...item.rows.map(row=>row.join(" | "))
      ] : [item.label,item.value])
    ])].join("\r\n");
  }

  function downloadSuppliers() {
    const model = refresh();
    const rows = [["공정", "공정 순위", "진단점수(100)", "신청 검토 여부", "실제 현장 대상", "현장 관측", "신규/기존 범위", "실행계획",
      "후보 공급사", "실제 총괄 SI/책임 업체", "제안 범위", ...robotSupplierCore.criteria.map(criterion => criterion.label + "(" + criterion.weight + ")"),
      "공급사 총점", "동일 범위/책임", "PoC 검증", "공급사 필수조건", "공정 내 공급사 순위", "공정/선정 검토", "증빙", "후속 조치"]];
    for (const item of model.live.ordered) {
      const { result, plan } = item;
      const assessment = model.assessments.get(result.process.key);
      const selected = model.selection.selected.some(entry => entry.result.process.key === result.process.key);
      for (const candidate of assessment.results) {
        rows.push([result.process.name, result.rank, result.total, selected ? "검토 대상" : "미선택",
          result.representative, result.observed, result.scope, plan.title, candidate.name, candidate.values.lead,
          candidate.values["scope-detail"], ...candidate.scores, candidate.total, candidate.values.scope, candidate.values.poc,
          candidate.qualified ? "확인" : "미확인", candidate.rank, assessment.decision, candidate.values.evidence, candidate.values.action]);
      }
    }
    download("위딘_실제_로봇_공급사_선정평가_자동연계.csv", rows.map(row => row.map(csvCell).join(",")).join("\r\n"), "text/csv;charset=utf-8");
  }

  buildDocs();
  appFields = [...document.querySelectorAll("[data-app-field]")];
  restore();
  refresh();

  document.getElementById("business-scope").addEventListener("change", event => {
    if (event.target.matches("[data-application-process]")) selectionChanged(event.target);
  });
  document.querySelector("[data-auto-selection]").addEventListener("click", () => {
    try { localStorage.removeItem(selectionKey); }
    catch { updateStorageNotice(false); return; }
    refresh();
  });
  document.querySelector("[data-business-refresh]").addEventListener("click", refresh);
  for (const input of appFields) {
    input.addEventListener("input", () => {
      const accessible = save(appPrefix + input.dataset.appField, input.value);
      if (!accessible) updateStorageNotice(false);
      renderBusinessPlan(current);
    });
  }
  for (const button of document.querySelectorAll("[data-business-download]"))
    button.addEventListener("click", () => {
      refresh();
      download("위딘_2027년_로봇활용_제조혁신_사업계획서_작성용초안.txt", planText.join("\r\n"), "text/plain;charset=utf-8");
    });
  for (const button of document.querySelectorAll("[data-business-word]")) button.addEventListener("click",()=>{
    refresh();
    downloadBlob(businessModel.filename+".docx",window.widinReportDocx.create(businessModel));
  });
  for (const button of document.querySelectorAll("[data-roadmap-download]")) button.addEventListener("click",()=>{
    refresh();
    download(roadmapModel.filename+".txt",documentText(roadmapModel),"text/plain;charset=utf-8");
  });
  for (const button of document.querySelectorAll("[data-roadmap-word]")) button.addEventListener("click",()=>{
    refresh();
    downloadBlob(roadmapModel.filename+".docx",window.widinReportDocx.create(roadmapModel));
  });
  for (const button of document.querySelectorAll("[data-supplier-download]")) button.addEventListener("click", downloadSuppliers);
  document.querySelector("[data-expand-vendors]").addEventListener("click", () =>
    supplierDetails.querySelectorAll("details").forEach(panel => { panel.open = true; }));
  document.querySelector("[data-collapse-vendors]").addEventListener("click", () =>
    supplierDetails.querySelectorAll("details").forEach(panel => { panel.open = false; }));

  for (const button of document.querySelectorAll("[data-print-business]")) {
    button.addEventListener("click", () => {
      selectedPrint = "business";
      window.print();
    });
  }
  document.querySelector("[data-print-supplier]").addEventListener("click", () => {
    selectedPrint = "supplier";
    window.print();
  });
  for (const button of document.querySelectorAll("[data-print-roadmap]")) button.addEventListener("click",()=>{
    selectedPrint="roadmap";
    window.print();
  });
  window.addEventListener("beforeprint", () => {
    if (printState) return;
    printState = [...supplierDetails.querySelectorAll("details")].map(panel => [panel, panel.open]);
    printState.forEach(([panel]) => { panel.open = true; });
    if (selectedPrint) document.body.classList.add("business-print-" + selectedPrint);
  });
  window.addEventListener("afterprint", () => {
    if (printState) for (const [panel, open] of printState) panel.open = open;
    printState = undefined;
    document.body.classList.remove("business-print-business", "business-print-supplier", "business-print-roadmap");
    selectedPrint = undefined;
  });

  function openAnchor() {
    const target = document.getElementById(location.hash.slice(1));
    const panel = target?.closest("details[data-auto-supplier-process]");
    if (panel) panel.open = true;
    if (target) target.scrollIntoView({ block: "start" });
  }
  window.addEventListener("storage", event => {
    if (event.key === null || event.key.startsWith(appPrefix)) restore();
    if (event.key === null || [appPrefix, supplierPrefix, diagnosisPrefix, journalPrefix].some(prefix => event.key.startsWith(prefix))) refresh();
  });
  window.addEventListener("pageshow", () => { restore(); refresh(); });
  window.addEventListener("hashchange", openAnchor);
  if (location.hash) requestAnimationFrame(openAnchor);
})();
