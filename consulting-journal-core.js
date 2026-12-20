// Shared source of actual 12-round journal data. No example data is stored here.
window.widinJournalCore = (() => {
  const prefix = "widin:consulting-workbook:";
  const titles = [
    "Kick-off · 신청 목적 및 사업계획 분석",
    "공정·제품·현장업무 상세 진단",
    "기존 H/W·S/W 및 로봇 활용 수준",
    "AS-IS/TO-BE · 개선 과제 도출",
    "구축 목표·요구사항 / 공급사 선정 착수",
    "공급사 1차 검토 · 기술 발표 및 비교",
    "로봇 상세 설계 · 공정 연계 검토",
    "5개 기술 통합 · 부서별 개선안 보완",
    "시연·PoC · 공급사 기술 검증 및 KPI 보완",
    "모의 중간점검 · 사업계획서 1차 보완",
    "정부사업 연계 · 공급사 선정(안)",
    "최종보고 · 경영진 합의 및 인계"
  ];
  const fields = [
    "date", "start", "end", "place", "consultants", "participants", "contact", "topic",
    "activities", "findings", "as-is", "to-be", "verified-effect", "expected-effect",
    "actions", "deliverables", "remaining", "owner", "due", "roadmap", "next",
    "photo-reference", "state", "photo", "signature", "attachment"
  ];
  const fieldLabels = {
    topic:"주요 내용", activities:"수행업무", findings:"현장 확인·진단",
    "as-is":"AS-IS", "to-be":"TO-BE", "verified-effect":"실측·시연·검증 결과",
    "expected-effect":"예상 효과·목표", actions:"합의·후속조치", deliverables:"결과물·증빙",
    remaining:"미해결 사항", owner:"담당자", due:"기한", roadmap:"실행 로드맵", next:"차기 일정"
  };
  const formatNumber = number => String(number).padStart(2, "0");
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  const validTime = value => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
  const durationText = minutes => Math.floor(minutes / 60) + "시간 " + minutes % 60 + "분";
  function duration(start, end) {
    if (!validTime(start) || !validTime(end)) return null;
    const minutes = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    const difference = minutes(end) - minutes(start);
    return difference > 0 ? difference : null;
  }
  function analyze(index, supplied) {
    const number = formatNumber(index + 1);
    const values = Object.fromEntries(fields.map(key => [key, String(supplied?.[key] ?? "").trim()]));
    const actual = fields.filter(key => !["state", "photo", "signature", "attachment"].includes(key));
    const recorded = actual.some(key => values[key]) || ["photo", "signature", "attachment"].some(key => values[key] === "1");
    const minutes = duration(values.start, values.end);
    const missing = [
      ["근무일자", !validDate(values.date)], ["근무시간", minutes === null],
      ["수행 장소", !values.place], ["지원기업 담당자", !values.contact],
      ["DX코칭단", !values.consultants], ["수행업무내용", !values.activities],
      ["현장 확인 결과", !values.findings], ["산출물·증빙", !values.deliverables]
    ].filter(([, absent]) => absent).map(([name]) => name);
    return { number, title:titles[index], values, recorded, minutes, missing,
      reviewed:recorded && ["검토 완료","제출 완료"].includes(values.state),
      status:values.state || (recorded ? "작성 중" : "미작성") };
  }
  function fromValues(values) {
    return titles.map((_, index) => analyze(index, values[index]));
  }
  function readActual() {
    let accessible = true;
    const records = titles.map((_, index) => {
      const number = formatNumber(index + 1);
      const values = {};
      for (const key of fields) {
        try { values[key] = localStorage.getItem(prefix + "journal-" + number + ":" + key) || ""; }
        catch { accessible = false; values[key] = ""; }
      }
      return analyze(index, values);
    });
    return { records, accessible, stats:stats(records) };
  }
  function stats(records) {
    const recorded = records.filter(record => record.recorded);
    const reviewed = records.filter(record => record.reviewed);
    const substantive = records.filter(record => record.recorded && record.values.activities && record.values.findings);
    const timed = recorded.filter(record => validDate(record.values.date) && record.minutes !== null);
    const dates = recorded.map(record => record.values.date).filter(validDate).sort();
    return { recorded, reviewed, substantive, timed, minutes:timed.reduce((total, record) => total + record.minutes, 0),
      period: dates.length ? (dates[0] === dates.at(-1) ? dates[0] : dates[0] + " ~ " + dates.at(-1)) : "미입력 / 확인 필요",
      pendingTimes:recorded.length - timed.length };
  }
  function evidence(records, rounds, keys) {
    return rounds.flatMap(number => {
      const record = records[number - 1];
      return keys.filter(key => record?.recorded && record.values[key]).map(key => ({
        number:record.number, label:fieldLabels[key] || key, value:record.values[key], source:record.number + "회차 " + (fieldLabels[key] || key)
      }));
    });
  }
  return { prefix, titles, fields, fieldLabels, fromValues, readActual, stats, formatNumber, validDate, durationText, evidence };
})();
