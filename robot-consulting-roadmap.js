// Convert stored journal evidence and the existing structured robot model into a five-year review plan.
window.widinRobotConsultingRoadmap = (() => {
  const { evidence } = window.widinJournalCore;
  const missing = "실제 수행기록 미입력 · 기업 확인 필요";
  const mappings = {
    purpose: [[1, ["topic", "findings"]], [2, ["findings"]], [3, ["findings"]], [4, ["findings"]], [12, ["findings"]]],
    scope: [[2, ["as-is"]], [4, ["as-is", "to-be"]], [5, ["to-be"]], [12, ["to-be"]]],
    kpi: [[4, ["expected-effect"]], [9, ["verified-effect", "expected-effect"]], [12, ["verified-effect", "expected-effect"]]],
    design: [[3, ["to-be"]], [7, ["findings", "to-be"]], [8, ["findings", "to-be"]]],
    vendor: [[5, ["actions"]], [6, ["findings"]], [11, ["findings", "actions"]], [12, ["actions"]]],
    schedule: [[1, ["roadmap"]], [7, ["next"]], [10, ["actions"]], [11, ["roadmap"]], [12, ["roadmap"]]],
    safety: [[7, ["remaining"]], [9, ["remaining"]], [10, ["remaining"]], [12, ["remaining"]]],
    effect: [[9, ["verified-effect"]], [12, ["expected-effect", "roadmap"]]],
    submission: [[8, ["deliverables"]], [10, ["deliverables"]], [11, ["remaining", "deliverables"]], [12, ["deliverables", "owner", "due", "next"]]]
  };
  function planEvidence(records, key) {
    return mappings[key].flatMap(([round, fields]) => evidence(records, [round], fields));
  }
  function latestEvidence(records, fields, rounds = [12,11,10,9,8,7,6,5,4,3,2,1]) {
    for (const round of rounds) {
      const entries = evidence(records, [round], fields);
      if (entries.length) return entries;
    }
    return [];
  }
  function paragraphReference(entry) {
    return entry.source + " · " + entry.value;
  }
  function names(items) {
    return items.length ? items.map(item => item.result.process.name + (item.result.rank !== null ? " (" + item.result.rank + "위)" : "")).join(" · ") : "";
  }
  function explicitYears(line) {
    const text = line.trim().replace(/^[•·*\-–—]\s*/u,"").replace(/^\d+[.)]\s*/u,"");
    let found = text.match(/^(20\d{2})(?:년)?\s*(?:[~～–-]\s*(20\d{2})(?:년)?)?(?:\s|[:：·(]|$)/u);
    if (found) {
      const start = Number(found[1]), end = Number(found[2] || found[1]);
      return [2027,2028,2029,2030,2031].filter(year => year >= start && year <= end);
    }
    found = text.match(/^(\d+)(?:\s*[~～–-]\s*(\d+))?\s*년\s*(?:차)?\s*(?:이상|이후)?(?:\s|[:：·(]|$)/u);
    if (found) {
      const start = Number(found[1]), end = Number(found[2] || found[1]);
      if (start < 1 || start > 5 || end < start) return [];
      if (/년\s*(?:이상|이후)/u.test(text)) return [];
      return [2027,2028,2029,2030,2031].filter(year => year >= 2026 + start && year <= 2026 + end);
    }
    if (/^단기(?:\s|[:：·(]|$)/u.test(text)) return [2027];
    return [];
  }
  function annualRecord(records, year) {
    // The latest explicit year/relative-year entry wins. Keep the exact journal wording.
    for (const record of [...records].reverse()) {
      const lines = record.values.roadmap.split(/\r?\n/u).map(line => line.trim()).filter(line => explicitYears(line).includes(year));
      if (lines.length) return { source:record.number + "회차 실행 로드맵(연도/기간 명시)", value:lines.join("\n") };
    }
    return { source:"명시된 연도별 수행기록 없음", value:"" };
  }
  function metricText(items) {
    const lines = items.flatMap(item => item.result.metrics.filter(metric => metric.valid && metric.comparable)
      .map(metric => item.result.process.name + " · " + robotExecutionLiveCore.metricSummary(metric)));
    return lines.length ? lines.join("\n") + "\n목표 비교값이며 실제 개선 후 실적은 별도 검증." : "동일 조건의 실제 기준값·목표·검수 조건 확정 필요.";
  }
  function build(model) {
    const records = model.journals.records;
    const selected = model.selection.selected;
    const selectedKeys = new Set(selected.map(item => item.result.process.key));
    const existing = model.live.ordered.filter(item => item.plan.mode === "existing");
    const first = model.live.ordered.filter(item => item.plan.mode === "new" && item.group.key === "first" && !selectedKeys.has(item.result.process.key));
    const second = model.live.ordered.filter(item => item.plan.mode === "new" && item.group.key === "second" && !selectedKeys.has(item.result.process.key));
    const pending = model.live.ordered.filter(item => item.plan.mode === "pending");
    const waiting = model.live.ordered.filter(item => item.plan.mode === "waiting");
    const actualRoadmap = latestEvidence(records, ["roadmap"]);
    const finalDirection = latestEvidence(records, ["findings", "to-be"], [12,4,11,7]);
    const recentDecision = latestEvidence(records, ["actions", "remaining", "owner", "due"], [12,11,10,9,8,7,6,5,4,3,2,1]);
    const owners = items => [...new Set(items.map(item => item.result.owner).filter(Boolean))].join(" / ");
    const ownerFallback = "기업 담당자 및 SI 책임 확정 필요";
    const actualOwners = latestEvidence(records, ["owner", "due"], [12,11,10,9]);
    const selectedLabel = names(selected) || "신청 대상 신규 공정 협의 필요";
    const suggestedLabel = names(model.selection.available.filter(item => model.selection.suggested.includes(item.result)));
    const selectedKpi = metricText(selected);
    const verified = latestEvidence(records, ["verified-effect"], [12,9]);
    const goals = latestEvidence(records, ["expected-effect"], [12,9,4]);
    const yearDefinitions = [
      {
        year:2027, phase:"1년차 · 신규 시범 및 기존 활용",
        context:finalDirection,
        scope:"신청 검토 신규: " + selectedLabel + "\n기구축 활용 검토: " + (names(existing) || "현장 범위 확인 필요") +
          (!selected.length && suggestedLabel ? "\n자동 검토 후보(미선택): " + suggestedLabel : ""),
        actions:"신규/기존 기능 구분, 대표 셀 상세 사양·SI 비교 및 PoC, 기존 ERP/MES/WES·로봇·AMR 연계, 안전·품질 검증. 협약 및 승인 시 설치·시운전·검수 일정 협의.",
        kpi:selectedKpi,
        gate:"신규 범위·실제 공급사 적격성 및 PoC·안전/품질·검수 기준 확정. 2027년 지원사업 추진 시 공고·협약 일정에 맞추어 작성.",
        outputs:"신청/구축계획, 설계·검수·SOP 및 실증자료",
        owner:owners(selected.concat(existing))
      },
      {
        year:2028, phase:"2년차 · 시범 안정화·1차 확대",
        context:latestEvidence(records,["roadmap","remaining"],[11,10,7]),
        scope:"전년도 승인/검증 공정: " + selectedLabel + "\n미선택 1차 우선 후보: " + (names(first) || "추가 후보 재평가"),
        actions:"2027 시범 운영 성과·품질·예외복구 검증. 실제 적격 및 검수 완료 셀의 동종 품목/설비 확대, 그리퍼·치구 표준 및 기존 AMR 인계 안정화.",
        kpi:metricText(first),
        gate:"2027년 승인·검수·가동 데이터, 확산 대상의 품종 변동·안전·품질·CT 검증 후 차기 셀 승인.",
        outputs:"운영 성적서, 표준 셀 사양, 동종 공정 확산 검토서",
        owner:owners(first.concat(selected))
      },
      {
        year:2029, phase:"3년차 · 공정군 확대 및 정보 표준화",
        context:latestEvidence(records,["to-be","actions"],[4,7,11]),
        scope:"미선택 2차 기술·확대 후보: " + (names(second) || "실제 추가 진단 후 확정"),
        actions:"검증된 로봇 작업을 공정군에 순차 확대. LOT·설비 이벤트 표준화, 물류 인수·인계와 품질/정비 데이터 정합 확인. APS·AI 품질·예지보전 적용 조건 마련.",
        kpi:metricText(second),
        gate:"대표 셀 재현성, 실제 2차 후보 신규 범위·실증·데이터 품질 및 수용 기준 검증 후 확대.",
        outputs:"표준 인터페이스, 공정군 확대 계획, 데이터 사전·품질 기준",
        owner:owners(second)
      },
      {
        year:2030, phase:"4년차 · 5개 기술 통합·생산 최적화",
        context:latestEvidence(records,["findings","to-be"],[8]),
        scope:"승인·검증된 기존/신규 제조셀 및 공정물류 연계",
        actions:"AI 품질·예지보전·APS·AMR·디지털트윈의 데이터 적합성, MES/WES 연계, 상태 예측·계획/병목 시나리오를 실증하고 운영 표준에 연결.",
        kpi:"검증된 기준선, 기술별 실증 수치 및 운영 결과로 CT·불량·설비정지·납기·이송 KPI 목표 재산정.",
        gate:"데이터 추적·정합성과 기술별 PoC, 품질/안전·업무권한·복구·유지보수 검증.",
        outputs:"5개 기술 연계구조, 시나리오/검증 결과, 운영·모니터링 계획",
        owner:"생산·품질·보전·물류·IT/OT 및 경영진 협의"
      },
      {
        year:2031, phase:"5년차 · 자율형 공장 운영 및 확산",
        context:latestEvidence(records,["to-be","actions"],[12,11]),
        scope:"검증된 제조·물류 공정군의 통합 운영 및 확대 후보",
        actions:"실제 운영성과·검증 근거를 바탕으로 로봇/시스템 통합 최적화, 운영자 교육·모델/변경 관리 및 복구 절차를 표준화. 추가 공정·해외거점 확산의 타당성 검토.",
        kpi:"2027~2030 실제 검수·운영 실적에 기반해 향후 목표 확정. 달성률·확산 효과는 동일 조건에서 측정.",
        gate:"단계별 수용·운영성과 및 경영진 승인, 추가 거점과 실제 적용 범위·책임 확인.",
        outputs:"5개년 성과 검토, 자율형 운영 표준, 다음 단계 확산·재평가 계획",
        owner:"경영진·스마트공장 총괄 및 관련 부서 협의"
      }
    ];
    const recordedOwners = actualOwners.map(paragraphReference).join(" / ");
    const years = yearDefinitions.map(entry => ({
      ...entry, owner:entry.owner || (recordedOwners ? recordedOwners+" · 연차별 책임 협의 필요" : ownerFallback), journal:annualRecord(records,entry.year)
    }));
    const pendingRows = pending.map(item => [item.result.process.name, item.plan.status, item.plan.gaps.join(" / ") || "실제 기술 및 승인 확인 필요"]);
    const waitingRows = waiting.map(item => item.result.process.name);
    return { years, selectedLabel, actualRoadmap, finalDirection, recentDecision, verified, goals, actualOwners, pendingRows, waitingRows,
      selectedCount:selected.length, recorded:model.journals.stats.recorded.length, substantive:model.journals.stats.substantive.length,
      reviewed:model.journals.stats.reviewed.length, existingCount:existing.length, firstCount:first.length, secondCount:second.length };
  }
  return { build, planEvidence, paragraphReference, latestEvidence, missing };
})();
