(() => {
  const nav = document.querySelector('.section-nav-inner');
  const menus = [
    ['컨설팅 회의', [
      ['1차 킥오프', [['1차 회의 진행표·시간대별 질문', '#kickoff-agenda-plan'], ['전체 안건', '#agenda'], ['기업소개', '#company'], ['12회차 수행계획', '#schedule'], ['회차별 세부 수행계획·준비자료·결과물', 'journals.html#journals'], ['현장순회', '#diagnosis'], ['1차 회의·현장진단 결과 입력', 'field-diagnosis.html'], ['현장진단 자동 분석', 'proposal-analysis.html'], ['가상 작성 예시', 'analysis-examples.html'], ['개선 실행계획서·단계별 구축방안 예시', 'execution-examples.html'], ['공정별 현장진단 체크리스트', '#diagnosis-checklist'], ['5개 기술 심층 면담·자료요청', 'workbench.html#interview'], ['토론 및 Q&A', '#decisions']]],
      ['2차 현장진단 회의(안)', [['2차 회의 전체 안건', 'meeting-02.html'], ['1차 후속조치', 'meeting-02.html#carry-over'], ['대표 품목·LOT 추적', 'meeting-02.html#process-flow'], ['5개 기술 데이터 확인', 'meeting-02.html#data-review'], ['3차 추진계획 협의', 'meeting-02.html#decisions']]],
    ]],
    ['스마트공장 자료실', [
      ['로봇활용 지원사업', [['2027년 로봇활용 제조혁신 지원사업', 'robot-review.html#funding'], ['2027년 로봇활용 제조혁신 사업계획서 자동작성', 'robot-business-plan.html#business-plan'], ['1~12회차 연계 2027 사업계획·5개년 로드맵', 'robot-business-plan.html#journal-linkage'], ['2027~2031년 구축 로드맵 자동작성', 'robot-business-plan.html#five-year-roadmap']]],
      ['위딘 구축 사업계획', [['2027년 스마트공장 구축 사업계획서(안)', 'workbench.html#business-plan']]],
      ['공공 안내', [['스마트공장 자료실', '#library'], ['2027년 스마트공장 구축사업', '#smart-factory-2027'], ['스마트공장 사업관리시스템', 'https://www.smart-factory.kr/'], ['경남테크노파크', 'https://www.gntp.or.kr/biz/smartFactory']]],
    ]],
    ['기업 요청사항', [
      ['로봇 구축 검토', [['로봇 중심 사업방향 및 신청 목적 연계', 'robot-review.html'], ['공정별 로봇 후보 및 우선순위 평가', 'robot-process-roadmap.html'], ['공정별 단계별 구축 로드맵', 'robot-process-roadmap.html#roadmap'], ['국내 로봇 공급사·솔루션', 'robot-suppliers.html'], ['실제 로봇 구축 사례', 'robot-suppliers.html#robot-cases'], ['로봇 공급사 선정·100점 비교평가', 'robot-suppliers.html#selection'], ['로봇·자동창고·AMR 연계 구성', 'robot-review.html#architecture'], ['로봇 공정별 1차 면담·자료요청·공급사 확인', 'robot-process-interview.html'], ['로봇 공정별 현장진단·AS-IS/TO-BE 자동분석', 'robot-analysis.html'], ['로봇 현장진단·자동분석 가상 예시', 'robot-analysis-examples.html'], ['실제 로봇 개선 실행계획서·로드맵 자동작성', 'robot-execution.html'], ['실제 공급사 선정 평가 자동연계', 'robot-business-plan.html#supplier-evaluation'], ['2027년 로봇 사업계획서 자동작성', 'robot-business-plan.html'], ['실제 우선순위별 단계별 구축 로드맵', 'robot-execution.html#roadmap'], ['로봇 가상 개선 실행계획서·단계별 구축방안', 'robot-execution-examples.html'], ['로봇 우선순위별 구축 로드맵 예시', 'robot-execution-examples.html#roadmap'], ['로봇 도입 공통 면담·자료요청(12개)', 'robot-review.html#interview'], ['5개 기술과 로봇 연계', 'robot-review.html#strategy'], ['로봇 처리용량 및 KPI', 'robot-review.html#capacity'], ['단계별 구축 및 안전 검수', 'robot-review.html#roadmap']]],
      ['개선 실행계획서·구축방안 예시', [['전체 실행계획·통합 로드맵', 'execution-examples.html'], ['APS 실행계획', 'execution-examples.html#plan-aps'], ['AI 품질 실행계획', 'execution-examples.html#plan-ai'], ['예지보전 실행계획', 'execution-examples.html#plan-pdm'], ['AMR 실행계획', 'execution-examples.html#plan-amr'], ['디지털트윈 실행계획', 'execution-examples.html#plan-twin']]],
      ['가상 작성 예시', [['가상 현장진단·자동분석 전체', 'analysis-examples.html'], ['APS 예시', 'analysis-examples.html#example-aps'], ['AI 품질 예시', 'analysis-examples.html#example-ai'], ['예지보전 예시', 'analysis-examples.html#example-pdm'], ['AMR 예시', 'analysis-examples.html#example-amr'], ['디지털트윈 예시', 'analysis-examples.html#example-twin']]],
      ['AS-IS / TO-BE·개선효과 자동 분석', [['전체 자동 분석', 'proposal-analysis.html'], ['APS 분석', 'proposal-analysis.html#analysis-aps'], ['AI 품질 분석', 'proposal-analysis.html#analysis-ai'], ['예지보전 분석', 'proposal-analysis.html#analysis-pdm'], ['AMR 분석', 'proposal-analysis.html#analysis-amr'], ['디지털트윈 분석', 'proposal-analysis.html#analysis-twin']]],
      ['현장진단 결과 입력', [['전체 현장진단 및 1차 회의 결과', 'field-diagnosis.html'], ['APS 생산계획', 'field-diagnosis.html#field-aps'], ['AI 품질관리', 'field-diagnosis.html#field-ai'], ['예지보전', 'field-diagnosis.html#field-pdm'], ['AMR 공정물류', 'field-diagnosis.html#field-amr'], ['디지털트윈', 'field-diagnosis.html#field-twin']]],
      ['1차 면담·자료요청 (40개)', [['전체 면담표', 'workbench.html#interview'], ['APS 생산계획 면담', 'workbench.html#interview-aps'], ['AI 품질관리 면담', 'workbench.html#interview-ai'], ['예지보전 면담', 'workbench.html#interview-pdm'], ['AMR 공정물류 면담', 'workbench.html#interview-amr'], ['디지털트윈 면담', 'workbench.html#interview-twin']]],
      ['5개 기술 개선과제·AS-IS / TO-BE', [['전체 요구사항 및 개선효과', 'workbench.html#requirements'], ['APS 생산계획', 'workbench.html#request-aps'], ['AI 품질관리', 'workbench.html#request-ai'], ['예지보전', 'workbench.html#request-pdm'], ['AMR 공정물류', 'workbench.html#request-amr'], ['디지털트윈', 'workbench.html#request-twin'], ['공통 IT/OT·데이터 기반', 'workbench.html#request-foundation']]],
      ['회의 준비', [['신청 목적', '#purpose'], ['수요기업 준비사항', '#prep'], ['자료 담당자·기한 합의', '#decisions']]],
    ]],
    ['구축 사례', [
      ['실제 구축 사례', [['전체 사례 및 동종업계 벤치마크', '#cases'], ['AI 품질관리', '#case-ai'], ['예지보전', '#case-pdm'], ['APS 생산계획', '#case-aps'], ['AMR 공정물류', '#case-amr'], ['디지털트윈', '#case-twin']]],
      ['국내 공급사 후보·평가', [['전체 공급사 및 평가표', '#suppliers'], ['AI 품질관리 공급사', '#suppliers-ai'], ['예지보전 공급사', '#suppliers-pdm'], ['APS 생산계획 공급사', '#suppliers-aps'], ['AMR 공정물류 공급사', '#suppliers-amr'], ['디지털트윈 공급사', '#suppliers-twin']]],
    ]],
    ['수행일지', [
      ['회차별 기록', [['1~12회차 수행결과 입력', 'journals.html'], ['회차별 수행일지 자동작성', 'consulting-report.html?kind=journal'], ['회차별 컨설팅 결과보고서', 'consulting-report.html?kind=round'], ['1회차 가상 수행결과 입력 예시', 'consulting-report.html?example=1&kind=journal#example-input'], ['가상 수행일지·결과보고서 예시', 'consulting-report.html?example=1&kind=round#report-document'], ['1~12회차 전체 가상 수행결과 입력', 'consulting-report.html?example=12&kind=journal#example-input'], ['12회차 누적 최종 결과보고서 예시', 'consulting-report.html?example=12&kind=cumulative#report-document'], ['경영진 발표자료 가상 예시', 'consulting-report.html?example=12&kind=presentation#executive-deck'], ['12회차 최종 결과보고서 자동작성', 'consulting-report.html?kind=cumulative#report-document'], ['경영진 보고용 발표자료 자동작성', 'consulting-report.html?kind=presentation#executive-deck'], ['실제 수행결과 기반 2027년 로봇 사업계획서', 'robot-business-plan.html#business-plan'], ['실제 수행결과 기반 5개년 구축 로드맵', 'robot-business-plan.html#five-year-roadmap'], ['1회차 수행결과 입력', 'journals.html#result-input-01'], ['2회차 일지 작성', 'journals.html#journal-02'], ['5회차 공급사 선정 착수', 'journals.html#journal-05'], ['6회차 적격 검토', 'journals.html#journal-06']]],
      ['기록 기준', [['수행결과(1회차)', '#results'], ['수행일지와 증빙', '#records']]],
    ]],
  ];

  function renderGroup([title, links]) {
    const group = document.createElement('div');
    group.className = 'site-menu-group';
    const heading = document.createElement('h3');
    heading.textContent = title;
    const list = document.createElement('ul');
    for (const [label, href] of links) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      item.append(link);
      list.append(item);
    }
    group.append(heading, list);
    return group;
  }

  function renderMenu([label, groups]) {
    const menu = document.createElement('details');
    menu.className = 'site-menu';
    menu.name = 'consulting-navigation';
    const summary = document.createElement('summary');
    const caption = document.createElement('span');
    caption.textContent = label;
    summary.append(caption);
    const panel = document.createElement('div');
    panel.className = 'site-menu-panel';
    const columns = document.createElement('div');
    columns.className = 'site-menu-columns';
    columns.append(...groups.map(renderGroup));
    panel.append(columns);
    menu.append(summary, panel);
    return menu;
  }

  nav.replaceChildren(...menus.map(renderMenu));
  const picker = document.querySelector('.meeting-picker');

  function updateCurrentMenu() {
    for (const menu of nav.querySelectorAll('.site-menu')) {
      const links = [...menu.querySelectorAll('a[href^="#"]')];
      for (const link of links) {
        if (link.hash === location.hash) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
      const summary = menu.querySelector('summary');
      if (links.some((link) => link.hasAttribute('aria-current'))) summary.setAttribute('aria-current', 'true');
      else summary.removeAttribute('aria-current');
    }
  }

  document.addEventListener('click', (event) => {
    const menu = nav.querySelector('.site-menu[open]');
    const link = event.target.closest('a');
    if (menu && (!menu.contains(event.target) || link)) menu.open = false;
    if (picker.open && (!picker.contains(event.target) || link)) picker.open = false;

    if (!link || !nav.contains(link) || !link.getAttribute('href').startsWith('#')) return;
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    goToMeetingSection(link.hash);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const menu = nav.querySelector('.site-menu[open]') || (picker.open ? picker : null);
    if (!menu) return;
    menu.open = false;
    menu.querySelector('summary').focus();
  });

  window.addEventListener('hashchange', updateCurrentMenu);
  window.addEventListener('meeting-location-change', updateCurrentMenu);
  updateCurrentMenu();
})();
