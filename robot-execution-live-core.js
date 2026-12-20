// Shared actual-diagnosis planning model. Reads only the saved WIDIN diagnosis fields.
const robotExecutionLiveCore = (() => {
  "use strict";
  const prefix = robotAnalysisCore.storagePrefix;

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

  return { snapshot, rankLabel, scoreLabel, metricSummary, comparableCount, missingConditions, taskPhase };
})();
