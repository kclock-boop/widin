const items = [...document.querySelectorAll('.agenda-item')];
const agendaGroup = 'meeting-agenda';
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const search = document.querySelector('#agenda-search');
const jump = document.querySelector('#agenda-jump');
const count = document.querySelector('#agenda-count');
const noResults = document.querySelector('#no-results');
const searchIndex = items.map((item) => item.textContent.toLocaleLowerCase('ko-KR').normalize('NFC'));

function filterAgenda() {
  const terms = search.value.trim().toLocaleLowerCase('ko-KR').normalize('NFC').split(/\s+/).filter(Boolean);
  let visible = 0;
  items.forEach((item, index) => {
    const matches = terms.every((term) => searchIndex[index].includes(term));
    item.hidden = !matches;
    visible += Number(matches);
  });
  count.textContent = terms.length ? `검색 결과 ${visible}개` : `${items.length}개 안건`;
  noResults.hidden = visible > 0;
}

function openAgenda(id, focus = false) {
  const target = document.getElementById(id);
  const item = target?.closest('.agenda-item');
  if (!item) return;
  if (item.hidden) {
    search.value = '';
    filterAgenda();
  }
  item.open = true;
  const diagnosisStage = target.closest('details[data-diagnosis-stage]');
  const planSection = target.closest('details.plan-details');
  if (diagnosisStage) diagnosisStage.open = true;
  if (planSection) planSection.open = true;
  if (focus) (diagnosisStage || planSection || item).querySelector('summary').focus({ preventScroll: true });
  target.scrollIntoView({ block: 'start' });
}

function openCaseStudy(id, focus = false) {
  const target = document.getElementById(id);
  const study = target?.closest('details.case-study');
  if (!study) return false;
  study.open = true;
  if (focus) study.querySelector('summary').focus({ preventScroll: true });
  target.scrollIntoView({ block: 'start' });
  return true;
}

function goToMeetingSection(hash) {
  const id = hash.slice(1);
  const target = document.getElementById(id);
  if (!target) return;

  if (location.hash !== hash) {
    history.pushState(null, '', hash);
    window.dispatchEvent(new Event('meeting-location-change'));
  }
  if (target.closest('.agenda-item')) {
    openAgenda(id, true);
  } else if (!openCaseStudy(id, true)) {
    target.scrollIntoView({ block: 'start' });
  }
}

items.forEach((item) => {
  item.open = false;
  item.setAttribute('name', agendaGroup);

  item.querySelector('summary').addEventListener('click', () => {
    if (item.open) return;
    requestAnimationFrame(() => {
      if (!item.open || item.hidden) return;
      item.scrollIntoView({
        block: 'start',
        behavior: motionPreference.matches ? 'auto' : 'smooth',
      });
    });
  });
});
document.querySelector('.toolbar').hidden = false;
search.addEventListener('input', filterAgenda);
jump.addEventListener('change', () => {
  const target = jump.value;
  jump.value = '';
  if (!target) return;
  goToMeetingSection(`#${target}`);
});

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  const target = link.hash.slice(1);
  if (!document.getElementById(target)?.closest('.agenda-item')) return;
  link.addEventListener('click', (event) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    goToMeetingSection(link.hash);
  });
});

const planDetails = document.querySelector('#schedule .plan-details');
const caseStudies = [...document.querySelectorAll('details.case-study')];
let casePrintState;
let planDetailsWasOpen;
let printState;
window.addEventListener('beforeprint', () => {
  if (printState) return;
  printState = items.map((item) => ({ open: item.open, hidden: item.hidden }));
  casePrintState = caseStudies.map(study => study.open);
  caseStudies.forEach(study => { study.open = true; });
  if (planDetails) {
    planDetailsWasOpen = planDetails.open;
    planDetails.open = true;
  }
  items.forEach((item) => {
    item.removeAttribute('name');
    item.hidden = false;
    item.open = true;
  });
});
window.addEventListener('afterprint', () => {
  if (!printState) return;
  items.forEach((item, index) => {
    item.open = printState[index].open;
    item.hidden = printState[index].hidden;
    item.setAttribute('name', agendaGroup);
  });
  if (planDetails) planDetails.open = planDetailsWasOpen;
  caseStudies.forEach((study, index) => { study.open = casePrintState[index]; });
  printState = undefined;
});
document.querySelector('#print').addEventListener('click', () => window.print());
window.addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  openAgenda(id);
  openCaseStudy(id);
});
filterAgenda();
openAgenda(location.hash.slice(1));
openCaseStudy(location.hash.slice(1));

function setupMeetingChecklist() {
  const round = document.querySelector('.meeting-picker')?.dataset.meeting;
  if (!round) return;

  const keyPrefix = 'widin:meeting-checks:' + round + ':';
  const checklist = [...document.querySelectorAll('.agenda-callout input[data-check-key]')].map((checkbox) => ({
    checkbox,
    key: keyPrefix + checkbox.dataset.checkKey,
  }));

  const progress = document.querySelector('#agenda-progress');
  const progressBar = document.querySelector('#agenda-progress-bar');

  function updateChecklistProgress() {
    if (!progress) return;
    const completed = checklist.filter(({ checkbox }) => checkbox.checked).length;
    progress.textContent = '확인 완료 ' + completed + '/' + checklist.length;
    if (progressBar) {
      progressBar.max = checklist.length || 1;
      progressBar.value = completed;
    }
    const progressGroup = progress.parentElement;
    progressGroup.classList.toggle('is-complete', completed > 0 && completed === checklist.length);
    progressGroup.hidden = false;
  }

  function restoreChecks() {
    try {
      for (const { checkbox, key } of checklist) {
        checkbox.checked = localStorage.getItem(key) === '1';
      }
    } catch {
      // The checklist still works on the current page if storage is unavailable.
    }
    updateChecklistProgress();
  }

  for (const { checkbox, key } of checklist) {
    checkbox.addEventListener('change', () => {
      updateChecklistProgress();
      try {
        localStorage.setItem(key, checkbox.checked ? '1' : '0');
      } catch {
        // Leave the current check state in place.
      }
    });
  }

  restoreChecks();
  window.addEventListener('pageshow', restoreChecks);
}

setupMeetingChecklist();

const carol = document.querySelector('#christmas-audio');
const carolPlay = document.querySelector('#carol-play');
const carolError = document.querySelector('#carol-error');

if (carol && carolPlay && carolError) {
  function updateCarolButton() {
    carolPlay.textContent = carol.paused ? '캐럴 재생' : '캐럴 일시정지';
  }

  for (const event of ['play', 'pause', 'ended']) {
    carol.addEventListener(event, updateCarolButton);
  }

  carolPlay.addEventListener('click', async () => {
    carolError.hidden = true;
    if (!carol.paused) {
      carol.pause();
      return;
    }
    try {
      await carol.play();
    } catch (error) {
      if (error.name !== 'AbortError') carolError.hidden = false;
    }
  });

  carol.hidden = true;
  carolPlay.hidden = false;
}

const christmasCard = document.querySelector('#christmas-card');
const fireplaceButton = document.querySelector('#fireplace-motion');

if (christmasCard && fireplaceButton) {
  function setFireplaceMotion(playing) {
    christmasCard.dataset.motion = playing ? 'playing' : 'paused';
    fireplaceButton.textContent = playing ? '화면 일시정지' : '화면 재생';
  }

  fireplaceButton.addEventListener('click', () => {
    setFireplaceMotion(christmasCard.dataset.motion !== 'playing');
  });
  motionPreference.addEventListener('change', (event) => setFireplaceMotion(!event.matches));
  setFireplaceMotion(!motionPreference.matches);
  fireplaceButton.hidden = false;
}

const visitRecord = document.querySelector('#visit-record');
const status = document.querySelector('#record-status');
const recordKey = 'widin:meeting-record:01';
if (visitRecord) {
  try { visitRecord.value = localStorage.getItem(recordKey) || ''; } catch {}
  document.querySelector('#save-record').addEventListener('click', () => {
    try {
      localStorage.setItem(recordKey, visitRecord.value);
      status.textContent = '이 브라우저에 저장했습니다.';
    } catch { status.textContent = '저장할 수 없습니다. 다운로드를 사용해 주세요.'; }
  });
  document.querySelector('#download-record').addEventListener('click', () => {
    const blob = new Blob(['\uFEFF㈜위딘 1차 킥오프 회의 메모\n\n' + visitRecord.value], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = '위딘_1회차_수행일지_메모.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    status.textContent = '메모 다운로드를 시작했습니다.';
  });
}
