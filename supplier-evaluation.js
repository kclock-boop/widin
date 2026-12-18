(() => {
  const root = document.querySelector('#suppliers');
  if (!root) return;

  const prefix = 'widin:supplier-evaluation:01:';
  const cards = [...root.querySelectorAll('[data-supplier-score]')].map(element => {
    const domain = element.closest('[data-supplier-domain]');
    return {
      element, domain,
      scores: [...element.querySelectorAll('input[type="number"]')],
      notes: element.querySelector('textarea'),
      total: element.querySelector('.supplier-total'),
    };
  });

  function key(card, field) {
    return prefix + card.domain.dataset.supplierDomain + ':' +
      card.element.dataset.supplierScore + ':' + field.dataset.supplierField;
  }

  function score(card) {
    let count = 0;
    let total = 0;
    for (const field of card.scores) {
      const hasValue = field.value !== '';
      const valid = hasValue && field.validity.valid;
      const invalid = field.validity.badInput || (hasValue && !valid);
      field.setAttribute('aria-invalid', String(invalid));
      if (valid) {
        count++;
        total += field.valueAsNumber;
      }
    }
    return { count, total: count === card.scores.length ? total : null };
  }

  function update() {
    let completed = 0;
    for (const card of cards) {
      const result = score(card);
      const evaluated = result.total !== null;
      card.total.value = evaluated ? result.total + ' / 100점' : '미평가 · ' + result.count + '/5';
      card.total.classList.toggle('is-complete', evaluated);
      completed += Number(evaluated);
    }
    root.querySelector('#supplier-progress').textContent = '평가 완료 ' + completed + '/' + cards.length;
  }

  function restore() {
    try {
      for (const card of cards) {
        for (const field of [...card.scores, card.notes]) {
          field.value = localStorage.getItem(key(card, field)) ?? '';
        }
      }
    } catch {
      // Scoring and export remain usable when browser storage is unavailable.
    }
    update();
  }

  for (const card of cards) {
    for (const field of [...card.scores, card.notes]) {
      field.addEventListener('input', () => {
        try {
          localStorage.setItem(key(card, field), field.value);
        } catch {
          root.querySelector('#supplier-storage').textContent = '현재 브라우저에 저장할 수 없습니다. 평가 기록을 CSV로 내려받아 보관하세요.';
        }
        update();
      });
    }
  }

  function csvCell(value) {
    let text = String(value ?? '');
    if (/^[\s]*[=+\-@]/u.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  }

  root.querySelector('#supplier-export').addEventListener('click', () => {
    const rows = [['분야', '공급사', '기술·연계(30)', '유사실적·PoC(25)', '구축·운영(20)',
      '투자·TCO(15)', '데이터·계약(10)', '총점(100)', '평가 증빙·추가 확인']];
    for (const card of cards) {
      const result = score(card);
      rows.push([card.domain.dataset.domainName, card.element.dataset.supplierName,
        ...card.scores.map(field => field.validity.valid ? field.value : ''),
        result.total ?? '', card.notes.value]);
    }
    const content = '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
    link.download = '위딘_국내공급사_선정평가표.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  restore();
  window.addEventListener('pageshow', restore);
  window.addEventListener('storage', event => {
    if (event.key === null || event.key.startsWith(prefix)) restore();
  });
})();

