// Shared calculation logic for live diagnosis and fictional execution planning.
const robotAnalysisCore = (() => {
  "use strict";
  const formatter = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 3 });
  const storagePrefix = "widin:robot-analysis:01:";

  function exampleValue(process, sample, key) {
    if (key === "comparison") return sample.comparison || robotAnalysisOptions.comparison[0];
    if (key.startsWith("rating-")) {
      const index = robotAnalysisCriteria.findIndex(criterion => "rating-" + criterion.key === key);
      return String(sample.levels[index]);
    }
    if (key.startsWith("base-") || key.startsWith("target-")) {
      const [phase, ...parts] = key.split("-");
      const index = process.metrics.findIndex(metric => metric[0] === parts.join("-"));
      return String(sample.values[index][phase === "base" ? 0 : 1]);
    }
    return sample[key] ?? "";
  }

  function metricValue(value, unit) {
    return value === null ? "미기재" : formatter.format(value) + (unit === "%" ? "%" : " " + unit);
  }

  function analyzeMetric(metric, numeric, comparable) {
    const [key, name, unit, direction, definition] = metric;
    const base = numeric("base-" + key);
    const target = numeric("target-" + key);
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

  function analyze(process, read, numeric) {
    const state = read("state");
    const scope = read("scope");
    const safety = read("safety");
    const comparison = read("comparison");
    const representative = read("representative");
    const observed = read("observed");
    const evidence = read("evidence");
    const target = read("target");
    const owner = read("owner");
    const comparable = comparison === robotAnalysisOptions.comparison[0];
    const ratings = robotAnalysisCriteria.map(criterion => {
      const selected = read("rating-" + criterion.key);
      const parsed = Number(selected);
      const level = selected !== "" && Number.isInteger(parsed) && parsed >= 0 && parsed <= 5 ? parsed : null;
      return { ...criterion, level, points: level === null ? null : level * criterion.weight / 5 };
    });
    const scoreComplete = ratings.every(rating => rating.level !== null);
    const total = scoreComplete ? ratings.reduce((sum, rating) => sum + rating.points, 0) : null;
    const metrics = process.metrics.map(metric => analyzeMetric(metric, numeric, comparable));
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
    return { process, state, scope, safety, comparison, representative, observed, evidence, target, owner, ratings, total,
      metrics, validMetrics, entered, existing, eligible, decision, asis, tobe, proposed, followup, rank: null };
  }

  function rank(results) {
    for (const result of results) result.rank = null;
    const ranked = results.filter(result => result.eligible).sort((a, b) => b.total - a.total);
    ranked.forEach((result, index) => {
      result.rank = index && result.total === ranked[index - 1].total ? ranked[index - 1].rank : index + 1;
    });
    return ranked;
  }

  function analyzeValues(process, read) {
    const numeric = key => {
      const raw = read(key);
      const present = raw !== "";
      const parsed = Number(raw);
      const metric = process.metrics.find(item => key === "base-" + item[0] || key === "target-" + item[0]);
      const invalid = present && (!Number.isFinite(parsed) || parsed < 0 || (metric[2] === "%" && parsed > 100));
      return { value: present && !invalid ? parsed : null, present, invalid };
    };
    return analyze(process, read, numeric);
  }

  function analyzeExample(process, sample) {
    return analyzeValues(process, key => exampleValue(process, sample, key));
  }

  return { storagePrefix, analyze, analyzeValues, analyzeExample, exampleValue, metricValue, rank };
})();
