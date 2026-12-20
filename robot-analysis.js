(() => {
  "use strict";

  const exampleMode = document.body.hasAttribute("data-robot-example");
  const prefix = "widin:robot-analysis:01:";
  const workbookPrefix = "widin:consulting-workbook:";
  const notice = document.querySelector("[data-analysis-storage]");
  const normalNotice = notice.textContent;
  const processContainer = document.getElementById("analysis-panels");
  const nav = document.getElementById("analysis-nav");
  const criteriaBody = document.getElementById("analysis-criteria");
  const formatter = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 3 });
  const priorityTag = {
    "기존 활용": "existing", "1차 우선": "first", "2차 확대": "second", "후속 검토": "later",
  };
  const exampleByKey = exampleMode ? robotAnalysisExamples : null;

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  }

  function add(parent, tag, content, className) {
    const element = document.createElement(tag);
    if (content !== undefined) element.textContent = content;
    if (className) element.className = className;
    parent.append(element);
    return element;
  }

  function addLink(parent, label, href) {
    const link = add(parent, "a", label);
    link.href = href;
    return link;
  }

  function tag(priority) {
    return '<span class="robot-priority-tag" data-priority="' + priorityTag[priority] + '">' +
      escapeHtml(priority) + '</span>';
  }

  function field(label, control) {
    return '<label class="work-field"><span>' + escapeHtml(label) + '</span>' + control +
      '<span class="work-print-value"></span></label>';
  }

  function selectField(key, label, options) {
    const optionsHtml = options.map(option =>
      '<option value="' + escapeHtml(option) + '">' + escapeHtml(option) + '</option>').join("");
    return field(label, '<select data-analysis-field="' + key + '"><option value="">미기재 / 미확인</option>' +
      optionsHtml + '</select>');
  }

  function textField(key, label, placeholder, multiline = false) {
    const attributes = ' data-analysis-field="' + key + '" placeholder="' + escapeHtml(placeholder) + '"';
    return field(label, multiline ? '<textarea rows="3"' + attributes + '></textarea>' :
      '<input type="text"' + attributes + '>');
  }

  function numberField(key, label, rate) {
    return field(label, '<input type="number" data-analysis-field="' + key +
      '" min="0" step="any"' + (rate ? ' max="100"' : '') + ' placeholder="숫자 입력">');
  }

  function scoreField(criterion) {
    const options = criterion.levels.map((level, index) =>
      '<option value="' + index + '">' + index + ' · ' + escapeHtml(level) + '</option>').join("");
    return '<div class="analysis-score-field">' +
      field(criterion.label + " (" + criterion.weight + "점)", '<select data-analysis-field="rating-' + criterion.key +
        '"><option value="">평가 미기재</option>' + options + '</select>') +
      '<small>' + escapeHtml(criterion.ask) + '</small><output data-score-output="' + criterion.key +
      '">미평가</output></div>';
  }

  function buildPanel(process, index) {
    const panel = document.createElement("details");
    panel.className = "work-panel analysis-process-panel";
    panel.id = "analysis-" + process.key;
    panel.dataset.analysisProcess = process.key;

    const metrics = process.metrics.map(([key, name, unit, , definition]) => {
      const rate = unit === "%";
      return '<tr data-metric-row="' + key + '"><th scope="row">' + escapeHtml(name) + '<small>' +
        escapeHtml(definition) + '</small></th><td>' + numberField("base-" + key, (exampleMode ? "AS-IS 가상값 (" : "AS-IS 실측 (") + unit + ")", rate) +
        '</td><td>' + numberField("target-" + key, (exampleMode ? "TO-BE 가상목표 (" : "TO-BE 목표 (") + unit + ")", rate) +
        '</td><td><output class="analysis-effect" data-metric-effect="' + key + '">입력 대기</output></td></tr>';
    }).join("");

    panel.innerHTML = '<summary><span><strong>' + String(index + 1).padStart(2, "0") + ' ' +
      escapeHtml(process.name) + '</strong><small data-panel-summary>현장진단 입력 대기</small></span>' +
      tag(process.priority) + (exampleMode ? '<span class="analysis-example-tag">가상 예시</span>' : '') + '</summary><div class="work-panel-body">' +
      '<div class="work-info"><strong>기존/신규 범위 확인</strong><p>' + escapeHtml(process.existing) +
      '</p><strong>공정별 검증사항</strong><p>' + escapeHtml(process.verify) +
      '</p><p data-prior-context></p><div class="work-links">' +
      '<a href="robot-process-interview.html#interview-' + process.key + '">기업 질문·요청자료</a>' +
      '<a href="robot-process-roadmap.html#process-' + process.key + '">공정 후보 및 기존 수동 평가</a>' +
      '<a href="robot-suppliers.html#eval-' + process.key + '">이 공정 공급사 평가</a>' +
      '<a href="' + (exampleMode ? "robot-analysis.html" : "robot-analysis-examples.html") + '#analysis-' +
      process.key + '">' + (exampleMode ? "이 공정 실제 진단 입력" : "이 공정 가상 입력 예시") + '</a></div></div>' +
      '<h3>1. ' + (exampleMode ? "가상" : "실제") + ' 현장진단·목표 및 근거</h3><div class="work-fields">' +
      selectField("state", "현재 자동화 상태", robotAnalysisOptions.state) +
      selectField("scope", "기존 자산 활용·신규 임무 판정", robotAnalysisOptions.scope) +
      selectField("safety", "PoC·안전/품질 검증계획", robotAnalysisOptions.safety) +
      selectField("comparison", "AS-IS/TO-BE 비교조건", robotAnalysisOptions.comparison) +
      textField("representative", "대표 품번/LOT·설비·실제 작업 범위", "제품·설비 모델·대표 작업/신규 임무") +
      textField("owner", "기업 담당자·후속 일자", "생산/기술/품질/설비/물류 담당 및 일정") +
      textField("observed", "AS-IS 관측 결과·애로", "현행 자동/수동 기능, 병목·작업자 개입·품질 문제", true) +
      textField("evidence", "현장 실측·자료 근거 및 조건", "대표 품번, 관측 기간/표본, 실측 자료명·비교 조건", true) +
      textField("target", "TO-BE 개선 임무 및 협의 목표", "기존 활용·신규 적용 임무·PoC 검증 설계", true) +
      '</div><h3>2. 개선효과 측정 및 목표</h3><p class="work-muted">동일 측정 정의와 대상 조건을 적용합니다. ' +
      'AS-IS 실측값·TO-BE 목표값을 모두 입력하면 차이를 계산합니다.</p>' +
      '<div class="work-table-wrap"><table class="work-table analysis-metric-table"><thead><tr>' +
      '<th scope="col">핵심 KPI / 측정 기준</th><th scope="col">AS-IS 실측값</th><th scope="col">TO-BE 목표</th>' +
      '<th scope="col">자동 산출 개선효과</th></tr></thead><tbody>' + metrics + '</tbody></table></div>' +
      '<h3>3. 자동 우선순위 기술평가</h3><div class="analysis-score-grid">' +
      robotAnalysisCriteria.map(scoreField).join("") + '</div><div class="process-score-output">' +
      '<output data-analysis-total>미평가</output><span data-analysis-decision>현장진단 입력 대기</span></div>' +
      '<h3>4. 자동 AS-IS / TO-BE 및 후속 검토</h3><div class="work-before-after analysis-before-after">' +
      '<article><h4>AS-IS · 입력 현황</h4><p data-analysis-asis></p></article>' +
      '<article><h4>TO-BE · 검토 제안</h4><p data-analysis-tobe></p></article></div>' +
      '<div class="work-info"><strong>자동 분석 · 다음 확인사항</strong><p data-analysis-effect-summary></p><p data-analysis-followup></p></div>' +
      '</div>';

    processContainer.append(panel);
    const link = addLink(nav, process.name, "#analysis-" + process.key);
    add(link, "small", process.priority);
    return { process, panel, fields: [...panel.querySelectorAll("[data-analysis-field]")] };
  }

  const panels = robotAnalysisProcesses.map(buildPanel);
  for (const criterion of robotAnalysisCriteria) {
    const tr = add(criteriaBody, "tr");
    add(tr, "th", criterion.label).scope = "row";
    add(tr, "td", criterion.weight + "점");
    const description = add(tr, "td");
    add(description, "p", criterion.ask);
    add(description, "small", "0단계 " + criterion.levels[0] + " · 5단계 " + criterion.levels[5]);
  }

  function fieldValue(entry, key) {
    return entry.panel.querySelector('[data-analysis-field="' + key + '"]').value.trim();
  }

  function exampleValue(entry, key) {
    const sample = exampleByKey[entry.process.key];
    if (key === "comparison") return sample.comparison || robotAnalysisOptions.comparison[0];
    if (key.startsWith("rating-")) {
      const index = robotAnalysisCriteria.findIndex(criterion => "rating-" + criterion.key === key);
      return String(sample.levels[index]);
    }
    if (key.startsWith("base-") || key.startsWith("target-")) {
      const [phase, ...parts] = key.split("-");
      const index = entry.process.metrics.findIndex(metric => metric[0] === parts.join("-"));
      return String(sample.values[index][phase === "base" ? 0 : 1]);
    }
    return sample[key] ?? "";
  }

  function storageKey(entry, field) {
    return prefix + entry.process.key + ":" + field.dataset.analysisField;
  }

  function readStored(key) {
    try { return localStorage.getItem(key) ?? ""; }
    catch { return ""; }
  }

  function restoreValues() {
    let accessible = true;
    for (const entry of panels) {
      for (const field of entry.fields) {
        if (exampleMode) {
          field.value = exampleValue(entry, field.dataset.analysisField);
        } else {
          try { field.value = localStorage.getItem(storageKey(entry, field)) ?? ""; }
          catch { accessible = false; }
        }
      }
    }
    if (!exampleMode) notice.textContent = accessible ? normalNotice :
      "브라우저 자동 저장을 사용할 수 없습니다. 현재 입력값을 CSV로 내려받아 보관하세요.";
  }

  function updateMirror(field) {
    field.parentElement.querySelector(".work-print-value").textContent =
      (field.tagName === "SELECT" ? field.selectedOptions[0]?.textContent : field.value) || "미기재";
  }

  function numeric(entry, key) {
    const field = entry.panel.querySelector('[data-analysis-field="' + key + '"]');
    const invalid = field.validity.badInput || (field.value !== "" && (!field.validity.valid || !Number.isFinite(field.valueAsNumber)));
    const present = field.value !== "" || field.validity.badInput;
    field.setAttribute("aria-invalid", String(invalid));
    return { value: present && !invalid ? field.valueAsNumber : null, present, invalid };
  }

  function metricValue(value, unit) {
    return value === null ? "미기재" : formatter.format(value) + (unit === "%" ? "%" : " " + unit);
  }

  function analyzeMetric(entry, metric, comparable) {
    const [key, name, unit, direction, definition] = metric;
    const base = numeric(entry, "base-" + key);
    const target = numeric(entry, "target-" + key);
    const valid = base.value !== null && target.value !== null;
    const result = { key, name, unit, direction, definition, base: base.value, target: target.value, valid, comparable, hasInput: base.present || target.present,
      label: base.invalid || target.invalid ? "입력 범위 확인" : "기준·목표 입력 대기", kind: "missing" };
    if (!valid) return result;

    const delta = Math.round((target.value - base.value) * 1e9) / 1e9;
    const favorable = direction === "low" ? delta < 0 : delta > 0;
    const movement = delta === 0 ? "변화 없음" : formatter.format(Math.abs(delta)) +
      (unit === "%" ? "%p" : " " + unit) + (delta < 0 ? " 감소" : " 증가");
    let relative = "";
    if (unit !== "%" && delta !== 0) {
      if (base.value !== 0) {
        const ratio = Math.abs(delta) / base.value * 100;
        relative = Number.isFinite(ratio) ? " (" + formatter.format(ratio) + "%)" : " (상대율 산정 불가)";
      } else relative = " (기준 0, 상대율 미산정)";
    }
    const kind = !comparable ? "check" : delta === 0 ? "same" : favorable ? "improve" : "worse";
    const descriptor = !comparable ? "단순 차이·비교조건 확인" :
      delta === 0 ? "동일 목표" : favorable ? "개선 목표" : "악화 목표·확인 필요";
    result.kind = kind;
    result.label = descriptor + " · " + movement + relative;
    return result;
  }

  function analyze(entry) {
    const { process } = entry;
    const state = fieldValue(entry, "state");
    const scope = fieldValue(entry, "scope");
    const safety = fieldValue(entry, "safety");
    const comparison = fieldValue(entry, "comparison");
    const representative = fieldValue(entry, "representative");
    const observed = fieldValue(entry, "observed");
    const evidence = fieldValue(entry, "evidence");
    const target = fieldValue(entry, "target");
    const owner = fieldValue(entry, "owner");
    const comparable = comparison === robotAnalysisOptions.comparison[0];
    const ratings = robotAnalysisCriteria.map(criterion => {
      const selected = fieldValue(entry, "rating-" + criterion.key);
      const level = selected === "" ? null : Number(selected);
      return { ...criterion, level, points: level === null ? null : level * criterion.weight / 5 };
    });
    const scoreComplete = ratings.every(rating => rating.level !== null);
    const total = scoreComplete ? ratings.reduce((sum, rating) => sum + rating.points, 0) : null;
    const metrics = process.metrics.map(metric => analyzeMetric(entry, metric, comparable));
    const validMetrics = metrics.filter(metric => metric.valid);
    const entered = !!(state || scope || safety || comparison || representative || observed || evidence || target || owner ||
      ratings.some(rating => rating.level !== null) || metrics.some(metric => metric.hasInput));
    const existing = scope === robotAnalysisOptions.scope[0];
    const newScope = scope === robotAnalysisOptions.scope[1];
    const safetyConfirmed = safety === robotAnalysisOptions.safety[0];
    const evidenceComplete = !!(representative && observed && evidence && state && state !== "미확인");
    const eligible = scoreComplete && newScope && safetyConfirmed && evidenceComplete;
    let decision;
    if (existing) decision = safety === robotAnalysisOptions.safety[3] ? "기구축 활용 보류" :
      safetyConfirmed ? "기구축 활용 개선" : "기구축 활용 개선·검증계획 확인";
    else if (scope === robotAnalysisOptions.scope[3] || safety === robotAnalysisOptions.safety[3]) decision = "적용 보류";
    else if (!entered) decision = "현장진단 입력 대기";
    else if (!newScope) decision = "기존·신규 범위 확인 필요";
    else if (!safetyConfirmed) decision = "PoC·안전/품질 계획 선행 확인";
    else if (!evidenceComplete) decision = "대표 품목·설비 및 현장 근거 확인 필요";
    else if (!scoreComplete) decision = "다섯 진단항목 평가 미완료";
    else decision = total >= 80 ? "1차 PoC 우선 검토" : total >= 60 ? "2차 기술 검토" : "후속 보완 검토";

    const asis = entered ? [
      "자동화 상태 · " + (state || "미확인"),
      "대표 대상 · " + (representative || "미기재"),
      "현장 결과 · " + (observed || "관측 내용 입력 필요"),
      "실측 근거 · " + (evidence || "자료 확인 필요"),
      ...metrics.filter(metric => metric.base !== null).map(metric => metric.name + " " + metricValue(metric.base, metric.unit)),
    ].join("\n") : "현장 결과 입력 대기\n사전 확인 대상 · " + process.existing;

    const proposed = existing ? process.optimize : process.proposal;
    const tobe = [
      existing ? decision : scope === robotAnalysisOptions.scope[3] || safety === robotAnalysisOptions.safety[3] ?
        "적용 보류 · 추가 확인" : newScope ? "신규 로봇 적용 검토안" : "사전 구축 후보 · 현장 범위 확인 필요",
      proposed,
      target ? "담당자 협의 목표 · " + target : "현장 협의 목표 입력 필요",
      ...metrics.filter(metric => metric.target !== null).map(metric => metric.name + " 목표 " + metricValue(metric.target, metric.unit)),
    ].join("\n");
    const actions = {
      impact: "실제 공수·대기·불량·작업부담과 개선 목표의 실측 근거를 확보",
      repeat: "반복량·제품군·예외품목·치구 전환 조건과 표준작업을 확인",
      fit: "대표/경계 제품의 전용 그리퍼·정밀취급·장비 인터록·품질/안전 PoC를 보완",
      reuse: "기존 로봇·AMR·설비/OEM·MES/WES 담당자와 신규 인터페이스·오류복구 범위를 확인",
      poc: "대표 SKU·설비 및 현장담당·시험조건·측정기준·공급사 역할과 일정을 확정",
    };
    const gaps = ratings.filter(rating => rating.level !== null && rating.level <= 2)
      .map(rating => rating.label + " " + rating.level + "단계 · " + actions[rating.key]);
    const followup = [
      "공정 검증사항 · " + process.verify,
      decision,
      ...gaps,
      !comparable ? "목표 비교조건(동일 품목/측정 정의·관측 기간)을 확인하세요." : "비교조건 확인 · 실제 목표 검증은 PoC/검수 후 수행.",
    ].join("\n");
    return { entry, state, scope, safety, comparison, representative, observed, evidence, target, owner, ratings, total,
      metrics, validMetrics, entered, existing, eligible, decision, asis, tobe, proposed, followup, rank: null };
  }

  function loadPriorContext(result) {
    const { entry } = result;
    const output = entry.panel.querySelector("[data-prior-context]");
    if (exampleMode) {
      output.textContent = "가상의 입력 예시 · 실제 공정별 면담/평가 기록은 읽지 않습니다.";
      return;
    }
    const key = entry.process.key;
    const opinion = readStored(workbookPrefix + "robot-process-" + key + ":confirmed");
    const notes = [];
    for (let index = 1; index <= 5; index++) {
      const record = workbookPrefix + "robot-process-interview-" + key + "-" + String(index).padStart(2, "0") + ":";
      if (readStored(record + "status")) notes.push(index);
    }
    output.textContent = "기존 회의 면담 판정 " + notes.length + "/5 · 기존 후보 평가 범위 " +
      (opinion || "미확인") + " · 현재 분석에는 별도 현장 근거를 입력합니다.";
  }

  function renderPanel(result) {
    const panel = result.entry.panel;
    for (const field of result.entry.fields) updateMirror(field);
    for (const metric of result.metrics) {
      const output = panel.querySelector('[data-metric-effect="' + metric.key + '"]');
      output.textContent = metric.label;
      output.dataset.effectKind = metric.kind;
    }
    for (const rating of result.ratings) {
      panel.querySelector('[data-score-output="' + rating.key + '"]').textContent =
        rating.points === null ? "미평가" : formatter.format(rating.points) + "/" + rating.weight + "점";
    }
    const total = panel.querySelector("[data-analysis-total]");
    total.textContent = result.total === null ? "미평가 · " + result.ratings.filter(r => r.level !== null).length + "/5" :
      formatter.format(result.total) + "/100점";
    panel.querySelector("[data-analysis-decision]").textContent =
      (result.rank === null ? "" : result.rank + "위 · ") + result.decision;
    panel.querySelector("[data-analysis-asis]").textContent = result.asis;
    panel.querySelector("[data-analysis-tobe]").textContent = result.tobe;
    const comparableCount = result.validMetrics.filter(metric => metric.comparable).length;
    panel.querySelector("[data-analysis-effect-summary]").textContent = "정량 효과 " + result.validMetrics.length + "/" +
      result.metrics.length + "개 산출 · 동일 조건 확인 " + comparableCount + "개. " +
      result.validMetrics.map(metric => metric.name + " " + metric.label).join(" · ");
    panel.querySelector("[data-analysis-followup]").textContent = result.followup;
    panel.querySelector("[data-panel-summary]").textContent = result.decision + " · KPI " + result.validMetrics.length +
      "/" + result.metrics.length + (result.rank ? " · " + result.rank + "위" : "");
    loadPriorContext(result);
  }

  function renderOverview(results) {
    const tbody = document.getElementById("analysis-overview");
    tbody.replaceChildren();
    for (const result of results) {
      const { process } = result.entry;
      const row = add(tbody, "tr");
      const heading = add(row, "th");
      heading.scope = "row";
      addLink(heading, process.name, "#analysis-" + process.key);
      const priority = add(heading, "small", "사전 " + process.priority, "robot-matrix-small");
      priority.classList.add("work-muted");
      const asis = add(row, "td");
      add(asis, "strong", result.state || "현장진단 미입력");
      if (result.observed) add(asis, "p", result.observed);
      const tobe = add(row, "td");
      add(tobe, "p", result.proposed);
      if (!result.scope) add(tobe, "small", "사전 후보 · 실제 범위 확인 필요");
      const effects = add(row, "td");
      if (!result.validMetrics.length) add(effects, "small", "기준·목표 입력 대기");
      else {
        for (const metric of result.validMetrics) {
          const summary = add(effects, "p", metric.name + " " + metric.label, "robot-matrix-effect");
          summary.dataset.effectKind = metric.kind;
        }
      }
      const rank = add(row, "td");
      add(rank, "strong", (result.rank ? result.rank + "위 · " : "") + result.decision);
      if (result.total !== null) add(rank, "small", result.total + "/100점");
    }
  }

  function renderRanking(results, ranked) {
    document.querySelector("[data-count-input]").textContent = results.filter(result => result.entered).length + " / " + results.length;
    document.querySelector("[data-count-kpi]").textContent = results.reduce((sum, result) => sum + result.validMetrics.length, 0) +
      " / " + results.reduce((sum, result) => sum + result.metrics.length, 0);
    document.querySelector("[data-count-existing]").textContent = results.filter(result => result.existing).length + "개";
    document.querySelector("[data-count-ranked]").textContent = ranked.length + "개";
    document.querySelector("[data-ranking-summary]").textContent = "기술평가 완료 " +
      results.filter(result => result.total !== null).length + "/" + results.length + " · 신규 순위 산정 " +
      ranked.length + "개 · 기구축 활용 개선 " + results.filter(result => result.existing).length + "개";
    const output = document.getElementById("analysis-ranking");
    output.replaceChildren();
    if (!ranked.length) {
      add(output, "p", "현장진단·기술평가 및 신규 범위·PoC 검증계획이 확인되면 신규 후보의 순위가 표시됩니다.");
      return;
    }
    const list = add(output, "ol", undefined, "process-ranking-list");
    for (const result of ranked) {
      const row = add(list, "li");
      add(row, "strong", result.rank + "위");
      addLink(row, result.entry.process.name, "#analysis-" + result.entry.process.key);
      add(row, "span", result.total + "점 · " + result.decision);
    }
  }

  function updateAnalysis() {
    const results = panels.map(analyze);
    const ranked = results.filter(result => result.eligible).sort((a, b) => b.total - a.total);
    ranked.forEach((result, index) => {
      result.rank = index && result.total === ranked[index - 1].total ? ranked[index - 1].rank : index + 1;
    });
    results.forEach(renderPanel);
    renderOverview(results);
    renderRanking(results, ranked);
    return results;
  }

  function csvCell(value) {
    let content = String(value ?? "");
    if (/^[\s]*[=+\-@\t\r]/.test(content)) content = "'" + content;
    return '"' + content.replaceAll('"', '""') + '"';
  }

  function exportAnalysis() {
    const rows = [["자료 구분", "공정", "사전 우선순위", "대표 품목·LOT·설비", "자동화 상태", "신규/기존 범위 판정", "PoC 안전·품질",
      "비교조건", "실제 관측", "현장 근거", "TO-BE 협의 목표", "담당자", "자동 AS-IS", "자동 TO-BE",
      "KPI", "측정 정의", "단위", "AS-IS 기준값", "TO-BE 목표값", "개선효과/비교조건",
      ...robotAnalysisCriteria.map(criterion => criterion.label + "(" + criterion.weight + "점)"), "합계(100점)", "신규 구축순위", "판정", "공정 검증사항", "자동 후속 검토"]];
    for (const result of updateAnalysis()) {
      for (const metric of result.metrics) {
        rows.push([exampleMode ? "가상 예시(실제 실적 아님)" : "실제 입력·목표 검토", result.entry.process.name,
          result.entry.process.priority, result.representative, result.state, result.scope, result.safety, result.comparison,
          result.observed, result.evidence, result.target, result.owner, result.asis, result.tobe, metric.name,
          metric.definition, metric.unit, metric.base, metric.target, metric.label, ...result.ratings.map(rating => rating.points),
          result.total, result.rank, result.decision, result.entry.process.verify, result.followup]);
      }
    }
    const content = "\ufeff" + rows.map(row => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = exampleMode ? "위딘_가상_로봇현장진단_자동분석.csv" : "위딘_공정별_로봇현장진단_ASIS_TOBE_우선순위.csv";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  let printState;
  window.addEventListener("beforeprint", () => {
    if (printState) return;
    printState = panels.map(entry => [entry.panel, entry.panel.open]);
    panels.forEach(entry => { entry.panel.open = true; });
    updateAnalysis();
  });
  window.addEventListener("afterprint", () => {
    if (!printState) return;
    for (const [panel, open] of printState) panel.open = open;
    printState = undefined;
  });

  function openAnchor() {
    const target = document.getElementById(location.hash.slice(1));
    const panel = target?.closest("details[data-analysis-process]");
    if (panel) panel.open = true;
    if (target) target.scrollIntoView({ block: "start" });
  }

  for (const entry of panels) {
    for (const field of entry.fields) {
      field.addEventListener("input", () => {
        if (!exampleMode) {
          try {
            localStorage.setItem(storageKey(entry, field), field.value);
            notice.textContent = normalNotice;
          } catch {
            notice.textContent = "브라우저 자동 저장을 사용할 수 없습니다. 현재 입력값을 CSV로 보관하세요.";
          }
        }
        updateAnalysis();
      });
    }
  }
  document.querySelector("[data-analysis-export]").addEventListener("click", exportAnalysis);
  document.querySelector("[data-analysis-print]").addEventListener("click", () => window.print());
  document.querySelector("[data-expand-analysis]").addEventListener("click", () => panels.forEach(entry => { entry.panel.open = true; }));
  document.querySelector("[data-collapse-analysis]").addEventListener("click", () => panels.forEach(entry => { entry.panel.open = false; }));
  document.querySelector("[data-reset-example]")?.addEventListener("click", () => {
    restoreValues();
    updateAnalysis();
  });
  window.addEventListener("storage", event => {
    if (exampleMode) return;
    if (event.key === null || event.key.startsWith(prefix)) restoreValues();
    if (event.key === null || event.key.startsWith(prefix) || event.key.startsWith(workbookPrefix)) updateAnalysis();
  });
  window.addEventListener("pageshow", () => {
    if (!exampleMode) restoreValues();
    updateAnalysis();
  });
  window.addEventListener("hashchange", openAnchor);

  restoreValues();
  updateAnalysis();
  if (location.hash) requestAnimationFrame(openAnchor);
})();
