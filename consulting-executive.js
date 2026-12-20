// Management presentation and consolidated report use the same saved journal records.
window.widinExecutive = (() => {
  const absent = "입력된 근거 없음 · 확인 필요";
  const labels = {
    topic: "주요 내용", activities: "수행업무", findings: "현장 확인·진단", "as-is": "AS-IS",
    "to-be": "TO-BE", "verified-effect": "확인된 개선효과", "expected-effect": "예상 효과·목표",
    actions: "합의·후속조치", deliverables: "결과물", roadmap: "실행 로드맵", remaining: "미해결 사항",
    owner: "담당자", due: "기한", next: "차기 일정"
  };
  const pick = (records, key, rounds) => {
    const record = rounds.map(number => records[number - 1]).find(item => item?.recorded && item.values[key]);
    return record ? { value: record.values[key], source: record.number + "회차 " + labels[key], round: record.number } :
      { value: "", source: "입력 근거 확인 필요", round: "" };
  };
  const latest = (records, key) => pick(records, key, [...records].reverse().map(record => Number(record.number)));
  const prefer = (records, key, rounds) => {
    const selected = pick(records, key, rounds);
    return selected.value ? selected : latest(records, key);
  };
  function summarize(records) {
    const remaining = prefer(records, "remaining", [12, 11, 10, 9]);
    const lastTopic = pick(records, "topic", [12]);
    const lastActivity = pick(records, "activities", [12]);
    const followRecord = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]
      .map(round => records[round - 1]).find(record => record?.recorded &&
        ["owner", "due", "next"].some(key => record.values[key]));
    return {
      topic: lastTopic.value ? lastTopic : lastActivity.value ? { ...lastActivity, value: lastActivity.value.split(/\r?\n/u)[0] } : latest(records, "topic"),
      findings: prefer(records, "findings", [12, 4, 9]),
      asIs: prefer(records, "as-is", [12, 4, 2]),
      toBe: prefer(records, "to-be", [12, 4, 7]),
      verified: prefer(records, "verified-effect", [12, 9]),
      expected: prefer(records, "expected-effect", [12, 9, 4]),
      decision: prefer(records, "actions", [12, 11]),
      deliverables: prefer(records, "deliverables", [12, 11]),
      roadmap: prefer(records, "roadmap", [12, 11, 10]),
      remaining,
      followup: followRecord ? {
        value: ["owner", "due", "next"].filter(key => followRecord.values[key])
          .map(key => labels[key] + "  " + followRecord.values[key]).join("\n"),
        source: followRecord.number + "회차 후속 담당·기한·일정", round: followRecord.number
      } : { value: "", source: "입력 근거 확인 필요", round: "" }
    };
  }
  function excerpt(value, limit = 205) {
    if (!value) return absent;
    const lines = value.split(/\r?\n/u).map(line => line.trim()).filter(Boolean);
    const content = lines.join("\n");
    const characters = Array.from(content);
    if (characters.length <= limit) return content;
    // Keep a useful excerpt on the slide and preserve the unabridged entry in speaker notes.
    const fragment = characters.slice(0, limit - 2).join("");
    const boundary = Math.max(fragment.lastIndexOf("\n"), fragment.lastIndexOf(" "));
    return (boundary > limit * 0.82 ? fragment.slice(0, boundary) : fragment).trimEnd() + "…";
  }
  function panel(heading, field, limit) {
    return { heading, text: excerpt(field.value, limit), fullText: field.value || absent,
      source: field.source, missing: !field.value };
  }
  function combinePanel(heading, entries, limit = 205) {
    const available = entries.filter(entry => entry.value);
    if (!available.length) return panel(heading, { value: "", source: "입력 근거 확인 필요" });
    return panel(heading, { value: available.map(entry => entry.value).join("\n"),
      source: [...new Set(available.map(entry => entry.source))].join(" / ") }, limit);
  }
  function analyze(records, total) {
    const substantive = records.filter(record => record.recorded && record.values.activities && record.values.findings);
    const pending = records.filter(record => !record.recorded || record.missing.length > 0);
    const evidence = ["photo", "signature", "attachment"].map(key =>
      records.filter(record => record.recorded && record.values[key] === "1").length);
    return { substantive, pending, evidence, complete: substantive.length === 12,
      recorded: total.recorded.length, reviewed: total.reviewed.length };
  }
  function build(records, total, exampleMode) {
    const summary = summarize(records);
    const coverage = analyze(records, total);
    const hours = total.timed.length ? Math.floor(total.minutes / 60) + "시간 " + total.minutes % 60 + "분" : "미입력";
    const subtitle = exampleMode ? "교육용 가상 예시 · 실제 수행사실 및 제출용 자료 아님" : "실제 수행기록 기준 · 경영진 검토용 자동작성 초안";
    const title = (exampleMode ? "[가상 예시] " : "") + (coverage.complete ? "스마트공장 컨설팅 경영진 최종 보고" : "스마트공장 컨설팅 경영진 진행 보고");
    const timePeriod = total.period;
    const consultants = [...records].reverse().find(record => record.recorded && record.values.consultants)?.values.consultants || "";
    const sourceMark = exampleMode ? "교육용 가상 수행기록" : "위딘 회차별 실제 수행기록";
    const chosen = (key, rounds) => pick(records, key, rounds);
    const phaseGroups = [
      { title: "1~4회차 현황진단·개선과제", rounds: records.slice(0, 4) },
      { title: "5~8회차 공급사·상세설계", rounds: records.slice(4, 8) },
      { title: "9~12회차 검증·최종보고", rounds: records.slice(8, 12) }
    ].map(group => ({ title: group.title, rows: group.rounds.map(record => ({
      number: record.number, title: record.title, date: record.values.date || "일자 미입력",
      status: record.recorded ? record.status : "미입력", reviewed: record.reviewed, recorded: record.recorded
    })) }));
    const panelSlide = (titleText, subtitleText, ...panels) => ({ type: "panels", title: titleText, subtitle: subtitleText, panels });
    const slides = [
      { type: "cover", title: title, subtitle: "㈜위딘 · 1~12회차 수행결과", period: timePeriod, consultants: consultants ? excerpt(consultants,65) : "미입력", status: subtitle },
      { type: "metrics", title: "컨설팅 수행 현황", subtitle: "기록 입력 및 검토 표시 현황",
        metrics: [
          { label: "기록 입력", value: coverage.recorded + " / 12회" },
          { label: "업무·진단 결과 입력", value: coverage.substantive.length + " / 12회" },
          { label: "검토·제출 완료 표시", value: coverage.reviewed + " / 12회" }
        ],
        hours, period: timePeriod,
        dataAlert: coverage.pending.length ? "기본 항목 확인 필요 " + coverage.pending.length + "회 · 실제 일자/시간 확인 필요 " + total.pendingTimes + "회" :
          "12회차 기본 기록 항목 입력 완료 · 실제 증빙 확인 후 최종 제출",
        progress: records.map(record => ({ number: record.number, status: record.reviewed ? "reviewed" : record.recorded ? "recorded" : "empty" })) },
      panelSlide("종합 진단 및 보고 요약", "마지막 종합기록과 관련 회차의 저장 내용",
        panel("주요 개선과제", summary.findings), panel("경영진 검토·합의 사항", summary.decision)),
      { type: "timeline", title: "12회차 수행 이력", subtitle: "계획 주제와 실제 수행일·검토 표시", groups: phaseGroups },
      panelSlide("AS-IS / TO-BE", "기존 구축 자산과 개선방향",
        panel("AS-IS · 현행 상태", summary.asIs), panel("TO-BE · 협의된 개선안", summary.toBe)),
      panelSlide("추가 로봇 및 5개 기술 검토", "실제 상세설계·기술 통합 기록",
        panel("로봇 셀·공정 연계", chosen("findings", [7, 4]), 218),
        panel("AI 품질·예지보전·APS·AMR·디지털트윈", chosen("findings", [8]), 218)),
      panelSlide("확인된 개선효과 및 KPI", "입력된 실측·시연·PoC 결과 중 최종 또는 최신 확인 근거",
        panel("최종/최근 검증 결과", summary.verified, 560)),
      panelSlide("예상 개선효과 및 추진 목표", "기준·목표·가정은 해당 회차 기록을 참고",
        panel("최종/보완 목표", summary.expected, 520)),
      panelSlide("공급사 선정 및 2027년 사업 연계", "기술 평가·사업 추진 상태 및 선정 조건",
        panel("후보 비교·기술평가", chosen("findings", [6, 11]), 220),
        panel("선정 검토 및 사업 추진", prefer(records,"actions",[11,12]), 250)),
      panelSlide("우선순위별 구축 로드맵", "실제 입력된 신규 과제와 단계별 실행계획",
        panel("단계별 추진방안", summary.roadmap, 560)),
      panelSlide("경영진 의사결정 및 후속 이행", "합의 사항과 담당·기한·보완 과제",
        panel("결정·추진방향", summary.decision, 210),
        combinePanel("담당·기한·다음 조치", [summary.followup, summary.remaining], 215)),
      panelSlide("컨설팅 결과물 및 인계", "산출물 기록과 증빙 확인 표시",
        panel("주요 결과물", summary.deliverables, 220),
        { heading: "증빙 확인 현황", text: "방문 사진 확인 표시  " + coverage.evidence[0] + " / 12회\n" +
          "서명 확인 표시  " + coverage.evidence[1] + " / 12회\n" +
          "산출물 확인 표시  " + coverage.evidence[2] + " / 12회\n" +
          "기본 기록 확인 필요  " + coverage.pending.length + "회",
          fullText: "확인 표시는 저장된 체크 기록이며 실제 증빙의 첨부·승인 여부를 별도로 확인합니다.",
          source: "1~12회차 수행일지 입력·확인 표시", missing: false })
    ];
    // Unabridged source excerpts remain available in the generated PowerPoint notes.
    slides.forEach(slide => {
      slide.footer = sourceMark;
      slide.example = exampleMode;
      slide.notice = exampleMode ? "가상 예시 · 실제 자료 아님" : "검토용 초안 · 근거 확인";
    });
    return { title, subtitle, slides, summary, coverage, exampleMode, filename:
      (exampleMode ? "가상예시_" : "") + "위딘_12회차_경영진_" + (coverage.complete ? "최종" : "진행") + "_보고자료" };
  }
  return { build, summarize, analyze };
})();
