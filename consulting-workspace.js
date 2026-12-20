(() => {
  const prefix = 'widin:consulting-workbook:';
  const diagnosisPrefix = 'widin:field-diagnosis:01:';
  const fields = [...document.querySelectorAll('[data-work-field]')];
  const records = [...document.querySelectorAll('[data-record]')];
  const storageNotice = document.querySelector('[data-work-storage]');
  const storageMessage = storageNotice.textContent;
  const requestTopics = [
    ['request-aps', 'APS 생산계획'],
    ['request-ai', 'AI 품질관리'],
    ['request-pdm', '예지보전'],
    ['request-amr', 'AMR 공정물류'],
    ['request-twin', '디지털트윈'],
    ['request-foundation', '공통 데이터 기반'],
  ];
  const stageNames = {
    material: '초경 소재 입고·검사', pregrind: '소재 전처리·원통/단차 연삭',
    planning: '수주·계획', grinding: 'CNC 연삭', pvd: 'PVD', shipping: '출하',
    honing: '호닝', inspection: '정밀검사', equipment: '설비보전',
    systems: 'IT/OT', cleaning: '세척', logistics: '공정물류',
  };

  function read(key) {
    try {
      return localStorage.getItem(key) ?? '';
    } catch {
      return '';
    }
  }

  function recordKey(scope, key) {
    return prefix + scope + ':' + key;
  }

  function getValue(scope, key) {
    const record = records.find(item => item.dataset.record === scope);
    const field = record?.querySelector('[data-work-field="' + key + '"]');
    return field ? fieldValue(field) : read(recordKey(scope, key));
  }

  function fieldValue(field) {
    return field.type === 'checkbox' ? (field.checked ? '1' : '0') : field.value;
  }

  function fieldKey(field) {
    return recordKey(field.closest('[data-record]').dataset.record, field.dataset.workField);
  }

  function showStorageState(successful) {
    storageNotice.textContent = successful ? storageMessage :
      '브라우저 자동 저장을 사용할 수 없습니다. 현재 화면의 입력 내용을 CSV로 저장해 보관하세요.';
  }

  function restore() {
    try {
      for (const field of fields) {
        const value = localStorage.getItem(fieldKey(field));
        if (field.type === 'checkbox') {
          field.checked = value === null ? field.defaultChecked : value === '1';
        } else {
          field.value = value ?? field.defaultValue ?? '';
        }
      }
      showStorageState(true);
    } catch {
      showStorageState(false);
    }
    update();
  }

  function updateMirror(field) {
    const mirror = field.parentElement.querySelector('.work-print-value');
    if (!mirror) return;
    if (field.type === 'checkbox') {
      mirror.textContent = field.checked ? '확인' : '미확인';
    } else {
      mirror.textContent = field.value || '미기재';
    }
  }

  for (const field of fields) {
    const mirror = document.createElement('span');
    mirror.className = 'work-print-value';
    field.insertAdjacentElement('afterend', mirror);
    field.addEventListener('input', () => {
      try {
        localStorage.setItem(fieldKey(field), fieldValue(field));
        showStorageState(true);
      } catch {
        showStorageState(false);
      }
      update();
    });
  }

  const formatter = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });
  function signed(value) {
    return (value > 0 ? '+' : '') + formatter.format(value);
  }

  function updateMetrics() {
    for (const metric of document.querySelectorAll('[data-metric]')) {
      const baseline = metric.querySelector('[data-baseline]');
      const target = metric.querySelector('[data-target]');
      const output = metric.querySelector('[data-metric-output]');
      const valid = [baseline, target].every(field => field.value !== '' && field.validity.valid &&
        Number.isFinite(field.valueAsNumber));
      if (!valid) {
        output.textContent = '미입력 / 확인 필요';
        output.removeAttribute('data-result');
        continue;
      }
      const base = baseline.valueAsNumber;
      const compare = target.valueAsNumber;
      const diff = compare - base;
      const unit = metric.dataset.unit;
      const good = metric.dataset.direction === 'high' ? diff > 0 : diff < 0;
      const relative = base === 0 ? '' : ' · 상대 ' + signed(diff / base * 100) + '%';
      const change = diff === 0 ? '변화 없음' : (good ? '개선 방향' : '악화 방향');
      output.textContent = signed(diff) + (unit === '%' ? '%p' : ' ' + unit) +
        relative + ' · ' + change;
      output.dataset.result = diff === 0 ? 'neutral' : (good ? 'positive' : 'negative');
    }
  }

  function updateDurations() {
    for (const record of records) {
      const output = record.querySelector('[data-duration]');
      if (!output) continue;
      const start = record.querySelector('[data-time-start]').value;
      const end = record.querySelector('[data-time-end]').value;
      const minutes = value => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
      if (!start || !end) {
        output.textContent = '미기재';
      } else {
        const delta = minutes(end) - minutes(start);
        output.textContent = delta > 0 ?
          Math.floor(delta / 60) + '시간 ' + delta % 60 + '분' : '종료 시각 확인 필요';
      }
    }
  }

  function textBlock(parent, tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.append(element);
    return element;
  }

  function fieldVerdicts(scope) {
    return Array.from({ length: 8 }, (_, i) => getValue(scope,
      'interview-' + String(i + 1).padStart(2, '0') + '-verdict'));
  }

  function fieldCounts(values) {
    return {
      judged: values.filter(Boolean).length,
      issues: values.filter(value => value === '개선 필요').length,
      requests: values.filter(value => value === '자료 요청').length,
      review: values.filter(value => value === '추가 확인').length,
    };
  }

  function fieldSummary(counts, total) {
    return '판정 ' + counts.judged + '/' + total + ' · 개선 필요 ' + counts.issues +
      ' · 자료 요청 ' + counts.requests + ' · 추가 확인 ' + counts.review;
  }

  function updateFieldResults() {
    const domains = [...document.querySelectorAll('[data-interview-domain]')];
    let all = [];
    for (const domain of domains) {
      const key = domain.dataset.interviewDomain;
      const scope = 'request-' + key;
      const verdicts = fieldVerdicts(scope);
      all.push(...verdicts);
      const counts = fieldCounts(verdicts);
      const nav = document.querySelector('[data-field-nav="' + key + '"]');
      if (nav) {
        nav.textContent = fieldSummary(counts, verdicts.length);
        document.querySelector('[data-field-meter="' + key + '"]').value = counts.judged;
        document.querySelector('[data-field-panel="' + key + '"]').textContent = '판정 ' + counts.judged + '/' + verdicts.length;
      }
      for (const item of domain.querySelectorAll('[data-interview-item]')) {
        const prefix = item.dataset.interviewKey;
        const verdict = getValue(scope, prefix + '-verdict');
        const link = item.querySelector('[data-field-linked-result]');
        if (link) {
          const action = getValue(scope, prefix + '-action');
          const due = getValue(scope, prefix + '-due');
          link.textContent = '현장 판정 · ' + (verdict || '미점검') +
            (action ? ' / 후속 조치 · ' + action : '') + (due ? ' / 기한 · ' + due : '');
          link.dataset.verdict = verdict;
        }
        const select = item.querySelector('[data-field-verdict]');
        if (select) select.dataset.verdict = verdict;
      }
    }
    const total = document.querySelector('[data-field-total]');
    if (total) {
      const counts = fieldCounts(all);
      total.textContent = counts.judged + ' / ' + all.length;
      const meter = document.querySelector('[data-field-total-meter]');
      meter.max = all.length || 1;
      meter.value = counts.judged;
      let missing = 0;
      for (const domain of domains) {
        const scope = 'request-' + domain.dataset.interviewDomain;
        for (const item of domain.querySelectorAll('[data-interview-item]')) {
          const prefix = item.dataset.interviewKey;
          if (getValue(scope, prefix + '-verdict') &&
              !getValue(scope, prefix + '-note').trim()) missing++;
        }
      }
      document.querySelector('[data-field-detail]').textContent =
        '개선 필요 ' + counts.issues + ' · 자료 요청 ' + counts.requests +
        ' · 추가 확인 ' + counts.review + ' · 근거 미기재 ' + missing;
    }
  }

  function updateRequests() {
    const requested = requestTopics.filter(([scope]) =>
      ['기업 요청 확인', '협의 완료'].includes(getValue(scope, 'status'))).length;
    const agreed = requestTopics.filter(([scope]) => getValue(scope, 'status') === '협의 완료').length;
    for (const element of document.querySelectorAll('[data-request-summary]')) {
      element.textContent = '기업 요청 확인·협의 ' + requested + ' / ' + requestTopics.length +
        ' · 협의 완료 ' + agreed;
    }
    for (const element of document.querySelectorAll('[data-request-list]')) {
      element.replaceChildren();
      for (const [scope, title] of requestTopics) {
        const card = document.createElement('article');
        const header = textBlock(card, 'strong', title);
        header.className = 'work-linked-title';
        const status = getValue(scope, 'status') || '미확인';
        const priority = getValue(scope, 'priority');
        textBlock(card, 'small', status + (priority ? ' · 우선순위 ' + priority : ''));
        textBlock(card, 'p', getValue(scope, 'request') || '기업 요청 미기재');
        const owner = getValue(scope, 'owner');
        const due = getValue(scope, 'due');
        if (owner || due) textBlock(card, 'small', [owner, due].filter(Boolean).join(' · '));
        const link = textBlock(card, 'a', '요청 기록 바로가기');
        link.href = 'workbench.html#' + scope;
        if (scope !== 'request-foundation') {
          const counts = fieldCounts(fieldVerdicts(scope));
          textBlock(card, 'small', fieldSummary(counts, 8));
          const resultLink = textBlock(card, 'a', '현장진단 결과');
          resultLink.href = 'field-diagnosis.html#field-' + scope.slice('request-'.length);
          resultLink.className = 'field-result-link';
        }
        element.append(card);
      }
    }
  }

  function updateCarryOver() {
    for (const element of document.querySelectorAll('[data-carry-over]')) {
      element.replaceChildren();
      for (const [key, title] of [
        ['findings', '1회차 현장 확인 결과'], ['actions', '1회차 합의·후속 조치'],
        ['next', '차기 방문·준비자료'], ['deliverables', '1차 산출물·증빙']
      ]) {
        const card = document.createElement('article');
        textBlock(card, 'strong', title);
        textBlock(card, 'p', getValue('journal-01', key) || '미기재 (1회차 수행일지 작성 후 연계)');
        element.append(card);
      }
    }
    const memo = read('widin:meeting-record:01');
    for (const element of document.querySelectorAll('[data-first-memo]')) {
      element.textContent = memo ? '기존 1차 회의 메모 · ' + memo : '기존 1차 회의 메모 · 미기재';
    }
    for (const element of document.querySelectorAll('[data-stage-context]')) {
      element.textContent = '현장진단 판정(현재 브라우저) · ' + element.dataset.stageContext
        .split(',').map(stage => stageNames[stage] + ' ' +
          (read(diagnosisPrefix + stage + '-verdict') || '미판정')).join(' / ');
    }
  }

  function updatePanels() {
    const hasJournalInput = record => [...record.querySelectorAll('[data-work-field]')].some(field =>
      field.dataset.workField !== 'state' && (field.type === 'checkbox' ? field.checked : field.value.trim()));
    for (const panel of document.querySelectorAll('.work-panel')) {
      const record = panel.querySelector('[data-record]');
      const status = panel.querySelector('[data-panel-status]');
      if (!record || !status) continue;
      const scope = record.dataset.record;
      if (scope.startsWith('request-')) {
        status.textContent = getValue(scope, 'status') || '미확인';
      } else if (scope.startsWith('journal-')) {
        status.textContent = getValue(scope, 'state') ||
          (hasJournalInput(record) ? '작성 중' : '미작성');
      }
    }
    const element = document.querySelector('[data-journal-summary]');
    if (element) {
      let started = 0;
      let reviewed = 0;
      for (const record of records.filter(item => item.dataset.record.startsWith('journal-'))) {
        const scope = record.dataset.record;
        if (hasJournalInput(record)) {
          started++;
          if (['검토 완료', '제출 완료'].includes(getValue(scope, 'state'))) reviewed++;
        }
      }
      element.textContent = '기록 착수 ' + started + ' / 12 · 검토·제출 완료 ' + reviewed + ' / 12';
    }
  }

  function interviewSummary(items) {
    const answered = items.filter(item => item.querySelector('[data-interview-checked]').checked).length;
    const states = items.map(item => item.querySelector('[data-interview-evidence]').value);
    const requested = states.filter(state => state === '요청 완료').length;
    const reviewed = states.filter(state => state === '자료 확보' || state === '현장 열람').length;
    return '답변 ' + answered + '/' + items.length + ' · 요청 중 ' + requested +
      ' · 자료 확인 ' + reviewed + '/' + items.length;
  }

  function updateInterviews() {
    const domains = [...document.querySelectorAll('[data-interview-domain]')];
    if (!domains.length) return;
    for (const domain of domains) {
      domain.querySelector('[data-interview-progress]').textContent =
        interviewSummary([...domain.querySelectorAll('[data-interview-item]')]);
    }
    document.querySelector('[data-interview-overall]').textContent =
      interviewSummary([...document.querySelectorAll('[data-interview-item]')]);
  }

  function update() {
    fields.forEach(updateMirror);
    updateInterviews();
    updateFieldResults();
    updateMetrics();
    updateDurations();
    updateRequests();
    updateCarryOver();
    updatePanels();
  }

  function csvCell(value) {
    const text = String(value ?? '');
    const safe = /^[\s]*[=+\-@]/u.test(text) || /^[\t\r]/u.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  }

  function exportRecords(selection, filename) {
    const rows = [['기록 구분', '항목', '입력 내용']];
    for (const record of selection) {
      const scope = record.dataset.record;
      const title = record.dataset.recordTitle ?? record.closest('.work-panel')?.querySelector('summary strong')?.textContent ??
        record.closest('.work-section')?.querySelector('h2')?.textContent ?? scope;
      for (const field of record.querySelectorAll('[data-work-field]')) {
        const label = field.closest('label');
        const labelText = label.querySelector('span:not(.work-print-value)')?.textContent ??
          [...label.childNodes].filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent).join('').trim();
        const value = field.type === 'checkbox' ? (field.checked ? '확인' : '미확인') : field.value;
        const interviewTitle = field.closest('[data-interview-item]')?.querySelector('h5').textContent;
        rows.push([title, interviewTitle ? interviewTitle + ' · ' + labelText : labelText, value]);
      }
      for (const metric of record.querySelectorAll('[data-metric]')) {
        rows.push([title, metric.querySelector('.work-metric-title strong').textContent + ' 비교 결과',
          metric.querySelector('[data-metric-output]').textContent]);
      }
      const duration = record.querySelector('[data-duration]');
      if (duration) rows.push([title, '실제 수행시간', duration.textContent]);
    }
    downloadCsv(rows, filename);
  }

  function downloadCsv(rows, filename) {
    const csv = '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  function exportInterviews() {
    const rows = [['기술 분야', '구분', '면담 항목', '담당자에게 질문', '요청 자료', '핵심 확인사항',
      '답변 확인', '자료 상태', '답변·확인 근거', '자료 담당자 / 기한', '현장 판정', '후속 조치', '후속 기한']];
    for (const domain of document.querySelectorAll('[data-interview-domain]')) {
      const title = domain.querySelector('.interview-heading h4').textContent.split(' · ')[0];
      for (const item of domain.querySelectorAll('[data-interview-item]')) {
        const columns = [...item.querySelectorAll('.interview-columns p')].map(element => element.textContent);
        rows.push([title, item.dataset.interviewPriority === 'core' ? '우선 질문' : '세부 확인',
          item.querySelector('h5').textContent, ...columns,
          item.querySelector('[data-interview-checked]').checked ? '확인' : '미확인',
          item.querySelector('[data-interview-evidence]').value || '미요청 / 미확인',
          item.querySelector('textarea').value, item.querySelector('input[type=text]').value,
          getValue('request-' + domain.dataset.interviewDomain, item.dataset.interviewKey + '-verdict') || '미점검',
          getValue('request-' + domain.dataset.interviewDomain, item.dataset.interviewKey + '-action'),
          getValue('request-' + domain.dataset.interviewDomain, item.dataset.interviewKey + '-due')]);
      }
    }
    downloadCsv(rows, '위딘_5개기술_면담_자료요청표.csv');
  }
  document.querySelector('[data-interview-export]')?.addEventListener('click', exportInterviews);
  function exportFieldDiagnosis() {
    const common = [
      ['journal-01', 'date', '진단일'], ['journal-01', 'participants', '참석자'],
      ['field-visit', 'product', '대표 품번'], ['field-visit', 'lot', '작업지시·LOT·설비'],
      ['field-visit', 'scope', '진단·자료 범위']
    ];
    const commonValues = common.map(([scope, key]) => getValue(scope, key));
    const rows = [[...common.map(([, , title]) => title), '기술 분야', '면담 항목', '구분', '질문', '요청 자료',
      '핵심 확인사항', '현장 판정', '답변 확인', '자료 상태', '1차 확인 결과·증빙', '추가 요청·개선 조치', '자료 담당자 / 기한', '후속 기한']];
    for (const domain of document.querySelectorAll('[data-interview-domain]')) {
      const scope = 'request-' + domain.dataset.interviewDomain;
      const title = domain.querySelector('.interview-heading h4').textContent.split(' · ')[0];
      for (const item of domain.querySelectorAll('[data-interview-item]')) {
        const key = item.dataset.interviewKey;
        const value = field => getValue(scope, key + '-' + field);
        const columns = [...item.querySelectorAll('.interview-columns p')].map(element => element.textContent);
        rows.push([...commonValues, title, item.querySelector('h5').textContent,
          item.dataset.interviewPriority === 'core' ? '우선 질문' : '세부 확인', ...columns,
          value('verdict') || '미점검', value('checked') === '1' ? '확인' : '미확인',
          value('evidence') || '미요청 / 미확인', value('note'), value('action'), value('owner'), value('due')]);
      }
    }
    downloadCsv(rows, '위딘_1차_5개기술_현장진단결과.csv');
  }
  document.querySelector('[data-field-export]')?.addEventListener('click', exportFieldDiagnosis);


  document.querySelector('[data-work-export]').addEventListener('click', () => {
    const name = document.querySelector('h1').textContent.replace(/[()·/]/g, '').replace(/\s+/g, '_');
    exportRecords(records, '위딘_' + name + '.csv');
  });
  for (const button of document.querySelectorAll('[data-record-export]')) {
    button.addEventListener('click', () => {
      const record = button.closest('[data-record]');
      exportRecords([record], '위딘_' + record.dataset.record + '.csv');
    });
  }

  function openAnchor() {
    const id = location.hash.slice(1);
    const target = document.getElementById(id);
    const panel = target?.closest('details');
    if (panel) panel.open = true;
    if (target) target.scrollIntoView({ block: 'start' });
  }

  let printState;
  window.addEventListener('beforeprint', () => {
    if (printState) return;
    const panels = [...document.querySelectorAll('.work-panel')];
    printState = panels.map(panel => [panel, panel.open]);
    panels.forEach(panel => { panel.open = true; });
    fields.forEach(updateMirror);
  });
  window.addEventListener('afterprint', () => {
    if (!printState) return;
    for (const [panel, wasOpen] of printState) panel.open = wasOpen;
    printState = undefined;
  });
  document.querySelector('[data-work-print]').addEventListener('click', () => window.print());
  function clearPrintTarget() {
    document.body.classList.remove('work-print-selected');
    document.querySelectorAll('.work-print-section, .work-print-panel-only, .work-print-target')
      .forEach(element => element.classList.remove('work-print-section', 'work-print-panel-only', 'work-print-target'));
  }
  for (const button of document.querySelectorAll('[data-print-target]')) {
    button.addEventListener('click', () => {
      const target = document.getElementById(button.dataset.printTarget);
      const section = target.closest('.work-section');
      document.body.classList.add('work-print-selected');
      section.classList.add('work-print-section');
      if (target !== section) {
        section.classList.add('work-print-panel-only');
        target.classList.add('work-print-target');
      }
      try {
        window.print();
      } finally {
        clearPrintTarget();
      }
    });
  }
  window.addEventListener('afterprint', clearPrintTarget);
  function clearInterviewPrint() {
    document.body.classList.remove('work-interview-print');
  }
  document.querySelector('[data-interview-print]')?.addEventListener('click', () => {
    document.body.classList.add('work-interview-print');
    try {
      window.print();
    } finally {
      clearInterviewPrint();
    }
  });
  window.addEventListener('afterprint', clearInterviewPrint);


  restore();
  window.addEventListener('pageshow', restore);
  window.addEventListener('storage', event => {
    if (event.key === null || event.key.startsWith('widin:')) restore();
  });
  window.addEventListener('hashchange', openAnchor);
  if (location.hash) requestAnimationFrame(openAnchor);
})();

