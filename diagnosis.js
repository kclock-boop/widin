function setupDiagnosisChecklist() {
  const root = document.querySelector('#diagnosis-checklist');
  const round = document.querySelector('.meeting-picker')?.dataset.meeting;
  if (!root || !round) return;

  const prefix = 'widin:field-diagnosis:' + round + ':';
  const fields = [...root.querySelectorAll('[data-diagnosis-key]')];
  const fieldMap = new Map(fields.map(field => [field.dataset.diagnosisKey, field]));
  const checks = fields.filter(field => field.type === 'checkbox');
  const stages = [...root.querySelectorAll('[data-diagnosis-stage]')].map(stage => ({
    stage,
    key: stage.id.replace('diagnosis-', ''),
    checks: [...stage.querySelectorAll('input[type="checkbox"]')],
    output: stage.querySelector('[data-diagnosis-count]'),
    verdict: stage.querySelector('.diagnosis-verdict select'),
  }));
  const progressText = root.querySelector('#diagnosis-progress-text');
  const progressBar = root.querySelector('#diagnosis-progress-bar');
  const verdictSummary = root.querySelector('#diagnosis-verdict-summary');
  const storageStatus = root.querySelector('#diagnosis-storage-status');
  const guidance = storageStatus.textContent;
  const tools = root.querySelector('.diagnosis-tools');

  function updateProgress() {
    const completed = checks.filter(field => field.checked).length;
    progressText.textContent = completed + ' / ' + checks.length + ' 확인';
    progressBar.max = checks.length || 1;
    progressBar.value = completed;

    for (const { stage, checks: stageChecks, output, verdict } of stages) {
      const count = stageChecks.filter(field => field.checked).length;
      output.textContent = count + ' / ' + stageChecks.length;
      output.title = '공정 판정: ' + (verdict.value || '미판정');
      stage.classList.toggle('is-complete', count === stageChecks.length);
    }

    const judged = stages.filter(({ verdict }) => verdict.value).length;
    const needsImprovement = stages.filter(({ verdict }) => verdict.value === '개선 필요').length;
    const needsReview = stages.filter(({ verdict }) => verdict.value === '추가 확인').length;
    verdictSummary.textContent = '공정 판정 ' + judged + ' / ' + stages.length
      + ' · 개선 필요 ' + needsImprovement + ' · 추가 확인 ' + needsReview;
  }

  function syncPrintValue(field) {
    const mirror = field.parentElement.querySelector('[data-diagnosis-print]');
    if (!mirror) return;
    const value = field.tagName === 'SELECT'
      ? field.selectedOptions[0]?.textContent
      : field.value.trim();
    mirror.textContent = value || '미기재';
  }

  function setStorageStatus(available) {
    const message = available
      ? '입력한 내용은 이 브라우저에 자동 저장됩니다.'
      : '브라우저 자동 저장을 사용할 수 없어 현재 화면에 기록됩니다. CSV 저장으로 기록을 보관할 수 있습니다.';
    storageStatus.textContent = guidance + ' ' + message;
  }

  function restoreFields() {
    try {
      for (const field of fields) {
        const stored = localStorage.getItem(prefix + field.dataset.diagnosisKey);
        if (field.type === 'checkbox') {
          field.checked = stored === null ? field.defaultChecked : stored === '1';
        } else if (field.tagName === 'SELECT') {
          field.value = stored ?? '';
        } else {
          field.value = stored ?? field.defaultValue;
        }
      }
      setStorageStatus(true);
    } catch {
      setStorageStatus(false);
    }
    fields.forEach(syncPrintValue);
    updateProgress();
  }

  for (const field of fields) {
    const isCheckbox = field.type === 'checkbox';
    const isSelect = field.tagName === 'SELECT';
    field.addEventListener(isCheckbox || isSelect ? 'change' : 'input', () => {
      if (isCheckbox || isSelect) updateProgress();
      syncPrintValue(field);
      try {
        const value = isCheckbox ? (field.checked ? '1' : '0') : field.value;
        localStorage.setItem(prefix + field.dataset.diagnosisKey, value);
        setStorageStatus(true);
      } catch {
        setStorageStatus(false);
      }
    });
  }

  const keys = ['visit-date', 'product', 'work-order', 'production-type', 'line', 'operator'];
  const readValue = key => fieldMap.get(key)?.value.trim() || '';

  function csvCell(value) {
    const text = String(value ?? '');
    // Prevent entered formulas from being executed when the CSV opens in a spreadsheet.
    const safe = /^[\s]*[=+\-@]/u.test(text) || /^[\t\r]/u.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  }

  function exportDiagnosis() {
    const context = keys.map(readValue);
    const headers = [
      '진단일', '대표 품목/품번', '작업지시/LOT', '생산유형', '설비ID/라인', '현장담당자',
      '공정', '점검 항목', '세부 확인 내용', '확인 자료', '확인 여부', '공정 판정',
      '개선 우선순위', '후속 담당자', '후속 기한', '현장 메모 및 증빙',
    ];
    const rows = [headers];
    for (const { stage, key, checks: stageChecks } of stages) {
      const stageValues = ['verdict', 'priority', 'owner', 'due', 'memo'].map(field => readValue(key + '-' + field));
      for (const check of stageChecks) {
        const label = check.closest('label');
        const title = label.querySelector('.diagnosis-check-copy > strong').textContent.trim();
        const detail = label.querySelector('.diagnosis-check-text').textContent.trim();
        const evidence = label.querySelector('.diagnosis-evidence').textContent.replace(/^확인 자료\s*/u, '').trim();
        rows.push([
          ...context, stage.dataset.stageTitle, title, detail, evidence,
          check.checked ? '확인' : '미확인', ...stageValues,
        ]);
      }
    }
    rows.push([...context, '종합 후속조치', '', '', '', '', '', '', '', '', readValue('overall-memo')]);
    const content = '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = '위딘_공정별_현장진단_' + (readValue('visit-date') || '미기재') + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  root.querySelector('#diagnosis-expand').addEventListener('click', () => {
    stages.forEach(({ stage }) => { stage.open = true; });
  });
  root.querySelector('#diagnosis-collapse').addEventListener('click', () => {
    stages.forEach(({ stage }) => { stage.open = false; });
  });
  root.querySelector('#diagnosis-export').addEventListener('click', exportDiagnosis);
  root.querySelector('#diagnosis-print').addEventListener('click', () => {
    document.body.classList.add('diagnosis-print-only');
    try {
      window.print();
    } catch (error) {
      document.body.classList.remove('diagnosis-print-only');
      throw error;
    }
  });

  let printOpenStates;
  window.addEventListener('beforeprint', () => {
    if (printOpenStates) return;
    printOpenStates = stages.map(({ stage }) => stage.open);
    stages.forEach(({ stage }) => { stage.open = true; });
    fields.forEach(syncPrintValue);
  });
  window.addEventListener('afterprint', () => {
    if (printOpenStates) {
      stages.forEach(({ stage }, index) => { stage.open = printOpenStates[index]; });
      printOpenStates = undefined;
    }
    document.body.classList.remove('diagnosis-print-only');
  });

  root.classList.add('is-interactive');
  tools.hidden = false;
  restoreFields();
  window.addEventListener('pageshow', restoreFields);
  window.addEventListener('storage', event => {
    if (event.key === null || event.key.startsWith(prefix)) restoreFields();
  });
}

setupDiagnosisChecklist();
