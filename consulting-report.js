(() => {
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
  const roundSelect = document.getElementById("report-round");
  const kindSelect = document.getElementById("report-kind");
  const article = document.getElementById("report-document");
  const state = document.getElementById("report-state");
  const empty = "미입력 / 확인 필요";
  const program = "2026년 경남형 스마트공장 컨설팅 지원사업";
  let model;
  let storageAvailable = true;

  const formatNumber = number => String(number).padStart(2, "0");
  const display = value => value || empty;
  const checked = value => value === "1" ? "확인 표시" : "미확인";
  const durationText = minutes => Math.floor(minutes / 60) + "시간 " + minutes % 60 + "분";
  const validTime = value => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
  const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  function duration(start, end) {
    if (!validTime(start) || !validTime(end)) return null;
    const minutes = time => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
    const difference = minutes(end) - minutes(start);
    return difference > 0 ? difference : null;
  }
  function getRecords() {
    storageAvailable = true;
    return titles.map((title, index) => {
      const number = formatNumber(index + 1);
      const values = {};
      for (const field of fields) {
        try { values[field] = (localStorage.getItem(prefix + "journal-" + number + ":" + field) || "").trim(); }
        catch { storageAvailable = false; values[field] = ""; }
      }
      const actual = fields.filter(field => !["state", "photo", "signature", "attachment"].includes(field));
      const recorded = actual.some(field => values[field]) || ["photo", "signature", "attachment"].some(field => values[field] === "1");
      const minutes = duration(values.start, values.end);
      const missing = [
        ["근무일자", !validDate(values.date)], ["근무시간", minutes === null],
        ["수행 장소", !values.place], ["지원기업 담당자", !values.contact],
        ["DX코칭단", !values.consultants], ["수행업무내용", !values.activities],
        ["현장 확인 결과", !values.findings], ["산출물·증빙", !values.deliverables]
      ].filter(([, absent]) => absent).map(([name]) => name);
      return { number, title, values, recorded, minutes, missing,
        reviewed: recorded && ["검토 완료", "제출 완료"].includes(values.state),
        status: values.state || (recorded ? "작성 중" : "미작성") };
    });
  }
  function timeLabel(record) {
    const { start, end } = record.values;
    if (!start && !end) return empty;
    return (start || "미기재") + " ~ " + (end || "미기재") + " / " +
      (record.minutes === null ? "시간 확인 필요" : durationText(record.minutes));
  }
  function topic(record) {
    return record.values.topic || record.values.activities.split(/\r?\n/u).find(line => line.trim()) || "";
  }
  const table = (rows, headers = null) => ({ type: "table", rows, headers });
  const block = (label, value, missing = !value) => ({ type: "block", label, value: display(value), missing });
  const section = (heading, ...items) => ({ heading, items });
  const meta = (record) => {
    const v = record.values;
    return table([
      ["기업명", "㈜위딘"], ["수행 횟수", Number(record.number) + "회 / 총 12회"],
      ["근무일자", display(v.date)], ["근무시간", timeLabel(record)],
      ["수행 장소", display(v.place)], ["지원기업 담당자", display(v.contact)],
      ["DX코칭단", display(v.consultants)], ["수요기업 참석자·역할", display(v.participants)],
      ["수행계획 주제", record.title], ["입력 기록 상태", record.status]
    ]);
  };
  function activityItems(record) {
    const v = record.values;
    return [
      block("주요 내용", topic(record)), block("실제 수행업무내용", v.activities),
      block("현장 확인·진단 결과", v.findings),
      block("AS-IS (현행 문제·현장 기준)", v["as-is"]), block("TO-BE (협의된 개선 방향)", v["to-be"]),
      block("실측·시연으로 확인된 개선효과 및 근거", v["verified-effect"]),
      block("예상 개선효과 및 목표·가정", v["expected-effect"]),
      block("합의사항·결정 및 후속 조치", v.actions), block("컨설팅 결과물·증빙 목록", v.deliverables)
    ];
  }
  function nextItems(record) {
    const v = record.values;
    return [
      block("별첨(1) DX코칭 세부 로드맵·구축방안", v.roadmap),
      block("미해결·추가 확인사항", v.remaining),
      block("후속 담당자 / 기한", [v.owner, v.due].filter(Boolean).join(" / ")),
      block("차기 일정·범위", v.next || "미정", !v.next)
    ];
  }
  function evidenceItems(record) {
    const v = record.values;
    return [
      block("방문수행증빙(사진) · 내부 자료명/위치", v["photo-reference"]),
      table([["방문 사진 확인", checked(v.photo)], ["서명·확인 증빙", checked(v.signature)], ["산출물 확인", checked(v.attachment)]]),
      block("첨부 및 서명란", "방문 사진·실제 증빙을 별첨하고 다음 서명란은 원본 확인 후 작성합니다.\n지원기업 담당자 (인/서명) __________________\nDX코칭단 (인/서명) __________________")
    ];
  }
  function buildJournal(record) {
    return {
      title: program + " 수행일지",
      subtitle: "㈜위딘 · " + Number(record.number) + "회차 / 총 12회 · 자동작성 검토용 초안",
      filename: "위딘_" + record.number + "회차_수행일지",
      sections: [
        section("기본 정보", meta(record)),
        section("주요 내용 및 수행업무내용", ...activityItems(record)),
        section("별첨 DX코칭 로드맵 및 차기 일정", ...nextItems(record)),
        section("방문수행증빙 및 확인", ...evidenceItems(record)),
        section("작성 확인 사항", block("미입력·확인 필요 항목", record.missing.length ? record.missing.join(" · ") : "기본 기록 항목 입력 완료. 실제 증빙 및 내부 검토 상태를 확인하세요."))
      ]
    };
  }
  function reportSections(record, includeMeta) {
    const v = record.values;
    const roundLabel = includeMeta ? "" : record.number + "회차 · ";
    const sections = [
      section(roundLabel + "세부 수행과 컨설팅 결과",
        ...(includeMeta ? [] : [meta(record)]), ...activityItems(record)),
      section(roundLabel + "개선 실행계획 및 후속 이행", ...nextItems(record)),
      section(roundLabel + "확인 근거 및 검토 상태", block("방문·산출물 증빙 확인", [
        "사진: " + checked(v.photo), "서명: " + checked(v.signature), "산출물: " + checked(v.attachment),
        "사진/증빙 참조: " + display(v["photo-reference"]), "기록 상태: " + record.status
      ].join("\n")), block("미입력·확인 필요 항목", record.missing.length ? record.missing.join(" · ") : "기본 기록 항목 입력 완료. 제출 전 근거 확인."))
    ];
    return sections;
  }
  function buildRoundReport(record) {
    return {
      title: "회차별 스마트공장 컨설팅 결과보고서",
      subtitle: program + " · ㈜위딘 · " + Number(record.number) + "회차 · 자동작성 검토용 초안",
      filename: "위딘_" + record.number + "회차_컨설팅_결과보고서",
      sections: [
        section("1. 컨설팅 개요", meta(record),
          block("해당 회차의 수행계획", record.title), block("실제 주요 내용", topic(record))),
        ...reportSections(record, true)
      ]
    };
  }
  function stats(records) {
    const recorded = records.filter(record => record.recorded);
    const reviewed = records.filter(record => record.reviewed);
    const timed = recorded.filter(record => validDate(record.values.date) && record.minutes !== null);
    const dates = recorded.map(record => record.values.date).filter(validDate).sort();
    return { recorded, reviewed, timed, minutes: timed.reduce((total, record) => total + record.minutes, 0),
      period: dates.length ? (dates[0] === dates.at(-1) ? dates[0] : dates[0] + " ~ " + dates.at(-1)) : empty,
      pendingTimes: recorded.length - timed.length };
  }
  function buildCumulative(records) {
    const total = stats(records);
    const rows = records.map(record => [record.number + "회차", record.title, display(record.values.date),
      record.minutes !== null && validDate(record.values.date) ? durationText(record.minutes) : "미확인",
      record.recorded ? record.status : "실제 기록 미입력"]);
    const missing = records.filter(record => !record.recorded).map(record => record.number + "회차").join(", ");
    const effects = key => total.recorded.filter(record => record.values[key]).map(record =>
      block(record.number + "회차 · " + record.title, record.values[key]));
    const pending = total.recorded.filter(record => [record.values.remaining, record.values.actions, record.values.owner,
      record.values.due, record.values.next, record.values.roadmap].some(Boolean));
    const actionRows = pending.map(record => [
      record.number + "회차", [record.values.remaining, record.values.actions].filter(Boolean).join("\n") || empty,
      [record.values.owner, record.values.due].filter(Boolean).join(" / ") || empty,
      [record.values.roadmap, record.values.next].filter(Boolean).join("\n") || "미정"
    ]);
    return {
      title: "스마트공장 컨설팅 누적 결과보고서",
      subtitle: program + " · ㈜위딘 · 1~12회차 · 자동작성 검토용 초안",
      filename: "위딘_12회차_누적_컨설팅_결과보고서",
      sections: [
        section("1. 컨설팅 개요 및 수행 실적", table([
          ["기업명", "㈜위딘"], ["사업명", program], ["수행계획", "총 12회차"],
          ["실제 입력된 근무일 범위", total.period], ["기록 입력 회차", total.recorded.length + " / 12회"],
          ["검토·제출 완료 표시", total.reviewed.length + " / 12회"],
          ["확인 가능한 누적 근무시간", total.timed.length ? durationText(total.minutes) + " (" + total.timed.length + "회)" : empty],
          ["일자·시간 확인 필요", total.pendingTimes + "회 (기록 입력 회차 중)"], ["실제 기록 미입력 회차", missing || "없음"]
        ]), block("수행 방향", "기존 스마트공장·로봇 활용 수준을 진단하고 공정별 추가 로봇 및 AI 품질·예지보전·APS·AMR·디지털트윈 연계 개선을 검토하는 수행계획입니다.")),
        section("2. 회차별 수행 현황", table(rows, ["회차", "수행계획 주제", "실제 수행일", "확인 시간", "기록 상태"])),
        section("3. 확인된 개선효과 및 근거", ...(effects("verified-effect").length ? effects("verified-effect") : [block("확인 결과", "")])),
        section("4. 예상 개선효과 및 목표", ...(effects("expected-effect").length ? effects("expected-effect") : [block("예상 결과", "")])),
        section("5. 후속조치 · 개선 실행계획 · 로드맵", ...(actionRows.length ?
          [table(actionRows, ["회차", "미해결 사항·조치", "담당·기한", "로드맵·차기 일정"])] : [block("후속조치", "")])),
        ...total.recorded.flatMap(record => reportSections(record, false)),
        section("종합 검토", block("검토용 초안", "실제 기록 입력 회차의 내용을 누적 반영했습니다. 각 회차의 확인 근거, 검증 상태, 결과물 및 미해결 사항은 원본 증빙·기업 확인 후 확정합니다."), block("미입력 회차", missing || "없음"))
      ]
    };
  }
  function appendText(parent, tag, value, className) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.textContent = value;
    parent.append(element);
    return element;
  }
  function renderTable(parent, item) {
    const wrap = document.createElement("div");
    wrap.className = "report-table-wrap";
    const element = document.createElement("table");
    element.className = "report-table" + (item.headers ? " report-wide" : "");
    if (item.headers) {
      const row = element.createTHead().insertRow();
      for (const heading of item.headers) appendText(row, "th", heading).scope = "col";
    }
    const body = element.createTBody();
    for (const values of item.rows) {
      const row = body.insertRow();
      values.forEach((value, i) => {
        const cell = appendText(row, !item.headers && i === 0 ? "th" : "td", value);
        if (cell.tagName === "TH") cell.scope = "row";
      });
    }
    wrap.append(element);
    parent.append(wrap);
  }
  function renderDocument(documentModel) {
    article.replaceChildren();
    const heading = document.createElement("header");
    heading.className = "report-document-header";
    appendText(heading, "p", "WIDIN · 컨설팅 수행기록");
    appendText(heading, "h2", documentModel.title);
    appendText(heading, "small", documentModel.subtitle);
    article.append(heading);
    for (const part of documentModel.sections) {
      const element = document.createElement("section");
      element.className = "report-section";
      appendText(element, "h3", part.heading);
      for (const item of part.items) {
        if (item.type === "table") renderTable(element, item);
        else {
          const container = document.createElement("div");
          container.className = "report-block";
          appendText(container, "h4", item.label);
          appendText(container, "p", item.value).dataset.missing = String(item.missing);
          element.append(container);
        }
      }
      article.append(element);
    }
    appendText(article, "footer", "자동작성 검토용 초안 · 실제 입력 및 증빙 기준 · 제출 전 확인", "report-document-footer");
  }
  function renderProgress(records) {
    const total = stats(records);
    const element = document.getElementById("report-progress");
    element.replaceChildren();
    const values = [
      ["기록 입력", total.recorded.length + " / 12회"],
      ["검토·제출 표시", total.reviewed.length + " / 12회"],
      ["누적 확인 시간", total.timed.length ? durationText(total.minutes) : "미기재"],
      ["일자·시간 확인 필요", total.pendingTimes + "회"]
    ];
    for (const [label, value] of values) {
      const card = document.createElement("div");
      appendText(card, "small", label);
      appendText(card, "strong", value);
      element.append(card);
    }
  }
  function refresh() {
    const records = getRecords();
    const record = records[Number(roundSelect.value) - 1];
    const cumulative = kindSelect.value === "cumulative";
    roundSelect.disabled = cumulative;
    model = cumulative ? buildCumulative(records) : kindSelect.value === "round" ? buildRoundReport(record) : buildJournal(record);
    renderProgress(records);
    renderDocument(model);
    const total = stats(records);
    state.dataset.unready = String(!storageAvailable || (cumulative ? total.recorded.length < 12 : !record.recorded || record.missing.length > 0));
    state.textContent = !storageAvailable ? "브라우저 저장 데이터에 접근할 수 없습니다. 입력 페이지에서 기록을 확인하세요." : cumulative ?
      "실제 기록 입력 " + total.recorded.length + "/12회 · 누적 보고서를 최신 저장값으로 작성했습니다." :
      record.number + "회차 · " + (record.recorded ? "저장된 실제 수행기록 반영" : "실제 수행기록 미입력") +
      (record.missing.length ? " · 확인 필요: " + record.missing.join(" · ") : " · 기본 기록 항목 입력 완료");
    document.getElementById("report-storage").textContent = storageAvailable ?
      "현재 브라우저에 저장된 입력을 반영했습니다. 편집하려면 수행결과 입력 페이지에서 수정하세요." :
      "브라우저 저장소를 사용할 수 없습니다. 입력 자료를 확인한 뒤 다시 열어주세요.";
    document.getElementById("edit-round").href = "journals.html#result-input-" + record.number;
  }
  function plainText(documentModel) {
    const lines = [documentModel.title, documentModel.subtitle, ""];
    for (const part of documentModel.sections) {
      lines.push(part.heading);
      for (const item of part.items) {
        if (item.type === "table") {
          if (item.headers) lines.push(item.headers.join(" | "));
          for (const row of item.rows) lines.push(row.join(" | "));
        } else lines.push("[" + item.label + "]", item.value);
      }
      lines.push("");
    }
    return lines.join("\r\n");
  }
  function download(filename, blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  titles.forEach((title, i) => {
    const option = document.createElement("option");
    option.value = String(i + 1);
    option.textContent = formatNumber(i + 1) + "회차 · " + title;
    roundSelect.append(option);
  });
  const params = new URLSearchParams(location.search);
  const initialRound = Number(params.get("round"));
  roundSelect.value = initialRound >= 1 && initialRound <= 12 && Number.isInteger(initialRound) ? String(initialRound) : "1";
  if (["journal", "round", "cumulative"].includes(params.get("kind"))) kindSelect.value = params.get("kind");
  function updateSelection() {
    const url = new URL(location.href);
    url.searchParams.set("round", roundSelect.value);
    url.searchParams.set("kind", kindSelect.value);
    try { history.replaceState(null, "", url); } catch { /* Local-file browsers may restrict URL updates. */ }
    refresh();
  }
  roundSelect.addEventListener("change", updateSelection);
  kindSelect.addEventListener("change", updateSelection);
  document.getElementById("report-word").addEventListener("click", () => {
    refresh();
    download(model.filename + ".docx", window.widinReportDocx.create(model));
  });
  document.getElementById("report-text").addEventListener("click", () => {
    refresh();
    download(model.filename + ".txt", new Blob(["\ufeff" + plainText(model)], { type: "text/plain;charset=utf-8" }));
  });
  document.getElementById("report-print").addEventListener("click", () => { refresh(); window.print(); });
  window.addEventListener("beforeprint", refresh);
  window.addEventListener("storage", event => { if (event.key === null || event.key.startsWith(prefix)) refresh(); });
  window.addEventListener("pageshow", refresh);
  refresh();
})();
