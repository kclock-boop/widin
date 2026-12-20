(() => {
  const prefix = 'widin:consulting-workbook:';
  const exampleMode = document.body.hasAttribute('data-analysis-example');
  const fields = [...document.querySelectorAll('[data-work-field]')];
  const inputs = new Map(fields.map(field => [
    field.closest('[data-record]').dataset.record + ':' + field.dataset.workField, field
  ]));
  const fmt = new Intl.NumberFormat('ko-KR', {maximumFractionDigits: 3});
  const number = value => fmt.format(value);
  const sign = value => (value > 0 ? '+' : '') + number(value);
  const domains = Object.keys(widinAnalysisConfig);

  function read(scope, key) {
    if (exampleMode) {
      return typeof widinExampleRecords === 'undefined' ? '' :
        String(widinExampleRecords[scope]?.[key] ?? '').trim();
    }
    const field = inputs.get(scope + ':' + key);
    if (field) return field.type === 'checkbox' ? (field.checked ? '1' : '0') : field.value.trim();
    try { return (localStorage.getItem(prefix + scope + ':' + key) || '').trim(); }
    catch { return ''; }
  }

  function scalar(text, integer = false) {
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/u.test(text)) return null;
    const value = Number(text);
    return Number.isFinite(value) && value >= 0 && (!integer || Number.isSafeInteger(value)) ? value : null;
  }

  function series(text) {
    const values = text.split(/[,\s;]+/u).filter(Boolean).map(item => scalar(item));
    if (!values.length || values.some(item => item === null)) return null;
    return values;
  }

  function metricRaw(metric, key, phase) {
    const scope = 'field-metric-' + key;
    const get = field => read(scope, phase + '-' + field);
    let names;
    if (metric.type === 'ratio' || metric.type === 'division') names = [metric.numerator, metric.denominator];
    else if (metric.type === 'replay') names = [metric.actual, metric.model];
    else if (metric.type === 'downtime') names = [metric.field, metric.exposure];
    else names = [metric.field];
    const values = names.map(get);
    if (values.every(value => !value)) return {present:false};
    const bad = message => ({present:true, value:null, source:message});
    const good = (value, source, exposure) => Number.isFinite(value) ?
      {present:true, value, source, exposure} : bad('유효한 계산값 확인 필요');

    if (metric.type === 'ratio' || metric.type === 'division') {
      const numerator = scalar(values[0], true);
      const denominator = scalar(values[1], metric.type === 'ratio');
      if (numerator === null || denominator === null || denominator <= 0) {
        return bad('분자·분모 입력 및 0보다 큰 분모 확인 필요');
      }
      if (metric.type === 'ratio' && numerator > denominator) return bad('분자가 분모를 초과합니다.');
      const value = numerator / denominator * (metric.type === 'ratio' ? 100 : 1);
      return good(value, '원자료 · ' + number(numerator) + ' / ' + number(denominator));
    }
    if (metric.type === 'replay') {
      const actual = scalar(values[0], true), model = scalar(values[1]);
      if (actual === null || actual <= 0 || model === null) return bad('실제 처리량(0 초과) 및 모델 처리량 확인 필요');
      return good(Math.abs(model - actual) / actual * 100,
        '원자료 · 실제 ' + number(actual) + ' / 모델 ' + number(model));
    }
    if (metric.type === 'downtime') {
      const downtime = scalar(values[0]), exposure = scalar(values[1]);
      if (downtime === null || exposure === null || exposure <= 0) return bad('정지시간과 0보다 큰 관측시간 확인 필요');
      if (downtime > exposure) return bad('돌발정지시간이 관측 설비시간을 초과합니다.');
      return good(downtime, '원자료 · 관측 ' + number(exposure) + '시간 / 정지율 ' +
        number(downtime / exposure * 100) + '%', exposure);
    }
    const samples = series(values[0]);
    if (!samples) return bad('0 이상의 숫자 목록을 쉼표·공백·줄바꿈으로 입력하세요.');
    if (metric.type === 'p90') {
      samples.sort((a,b) => a-b);
      return good(samples[Math.ceil(samples.length * 0.9)-1],
        '원자료 · ' + samples.length + '개 표본, 최근접 순위 P90');
    }
    return good(samples.reduce((sum,value) => sum+value,0) / samples.length,
      '원자료 · ' + samples.length + '개 유효 경보 사건의 평균');
  }

  function manualMetric(metric, key, index, phase) {
    const value = scalar(read('request-' + key, (phase === 'before' ? 'base' : 'target') + (index+1)));
    if (value === null || (metric.unit === '%' && value > 100 && metric.type !== 'replay')) {
      return {value:null, source:'직접 입력 수치 미기재 / 확인 필요'};
    }
    return {value, source:'기존 KPI 직접 입력값'};
  }

  function metricSide(metric, key, index, phase) {
    const raw = metricRaw(metric, key, phase);
    return raw.present ? raw : manualMetric(metric, key, index, phase);
  }

  function metricValue(result, unit) {
    return result.value === null ? '미산출' : number(result.value) + (unit === '%' ? '%' : ' ' + unit);
  }

  function domainData(key) {
    const config = widinAnalysisConfig[key];
    const scope = 'request-' + key;
    const rawScope = 'field-metric-' + key;
    const kind = read(rawScope,'kind') || read(scope,'comparison');
    const matched = read(rawScope,'matched');
    const beforeRef = read(rawScope,'before-reference');
    const afterRef = read(rawScope,'after-reference');
    const commonPeriod = read(scope,'period');
    const metrics = config.metrics.map((metric,index) => {
      const before = metricSide(metric,key,index,'before');
      const after = metricSide(metric,key,index,'after');
      let delta = null, improvement = null, relative = null;
      let change = '비교값 미산출', comparison = '현행·비교 수치 확인 필요', level = 'pending';
      if (before.value !== null && after.value !== null) {
        delta = after.value - before.value;
        improvement = metric.direction === 'high' ? delta : -delta;
        relative = before.value > 0 ? delta / before.value * 100 : null;
        const differenceUnit = metric.unit === '%' ? '%p' : ' ' + metric.unit;
        change = sign(delta) + differenceUnit + (relative === null ? ' · 상대 변화율 미산출(기준 0)' : ' · 상대 변화 ' + sign(relative) + '%');
        const references = (beforeRef && afterRef) || (!before.present && !after.present && commonPeriod);
        const exposureMismatch = metric.type === 'downtime' && before.exposure != null && after.exposure != null && before.exposure !== after.exposure;
        if (exposureMismatch) comparison = '관측 설비시간 차이 · 정지합계의 효과 비교 보류, 정지율을 별도 확인';
        else if (!kind) comparison = '비교값 성격 선택 필요 · 단순 차이';
        else if (matched !== '동일 비교조건 확인' || !references) comparison = '비교조건·자료 근거 확인 필요 · 단순 차이';
        else {
          comparison = kind + ' · ' + (improvement > 1e-9 ? '개선 방향' : improvement < -1e-9 ? '악화 방향' : '변화 없음');
          level = improvement > 1e-9 ? 'positive' : improvement < -1e-9 ? 'negative' : 'neutral';
        }
      }
      let goal = '';
      if (metric.officialGoal && before.value !== null) {
        const official = metric.officialGoal;
        if (before.value + 1e-9 < official) {
          goal = '신청 목표 −0.2%p: 현행 불량률 ' + number(before.value) + '%가 0.2%p 미만이므로 절대 감소폭 목표를 기업과 재협의합니다.';
        } else {
          const target = Math.max(0,before.value - official);
          goal = '신청 목표 −0.2%p 기준 목표 불량률 ≤ ' + number(target) + '%';
          if (after.value !== null) {
            if (level !== 'pending') {
              const reached = before.value - after.value + 1e-9 >= official;
              goal += ' · ' + kind + ' 기준 ' + (reached ? '목표 범위 충족' : '목표 범위 미충족');
            } else goal += ' · 비교조건 확인 후 목표 충족 여부 검토';
          }
        }
      }
      return {metric,before,after,delta,improvement,change,comparison,level,goal};
    });
    const rows = (widinInterviewData[key] || []).map(([title,question,data,core],index) => {
      const id = 'interview-' + String(index+1).padStart(2,'0');
      const verdict = read(scope,id+'-verdict');
      const note = read(scope,id+'-note');
      const action = read(scope,id+'-action');
      const owner = read(scope,id+'-owner');
      const due = read(scope,id+'-due');
      const evidence = read(scope,id+'-evidence');
      const answered = read(scope,id+'-checked') === '1';
      const recorded = Boolean(verdict || note || action || owner || due || evidence || answered);
      let tobe, expected;
      if (verdict === '개선 필요') {
        tobe = '검토 제안 · ' + config.actions[index][0];
        expected = '검증할 개선효과 · ' + config.actions[index][1];
      } else if (verdict === '자료 요청' || verdict === '추가 확인') {
        tobe = '확인 후 검토 · ' + config.actions[index][0];
        expected = '자료 확보·판정 검증 후 ' + config.actions[index][1] + '을(를) 확인';
      } else if (verdict === '확인 완료') {
        tobe = '확인한 현황과 근거를 기준으로 기업의 개선 필요 여부를 협의합니다.';
        expected = '추가 개선과제가 승인되면 동일 기준 효과 검증';
      } else if (verdict === '해당 없음') {
        tobe = '진단 대상 제외 사유와 기업 합의 범위를 확인합니다.';
        expected = '대상 제외';
      } else {
        tobe = '현장 확인 및 판정 후 개선방안을 검토합니다.';
        expected = '현장 판정 및 근거 확인 필요';
      }
      return {id,title,priority:index<3?'우선':'세부',verdict:verdict||'미점검',note,action,owner,due,
        evidence:evidence||'미요청 / 미확인',answered,recorded,tobe,expected,data,core};
    });
    const counts = {
      judged: rows.filter(row=>row.verdict!=='미점검').length,
      issue: rows.filter(row=>row.verdict==='개선 필요').length,
      pending: rows.filter(row=>['자료 요청','추가 확인'].includes(row.verdict)).length,
      missing: rows.filter(row=>row.verdict!=='미점검'&&!row.note).length,
      comparable: metrics.filter(result=>result.delta!==null&&result.level!=='pending').length
    };
    return {key,config,rows,metrics,counts,kind,matched,beforeRef,afterRef,commonPeriod,
      actual:read(scope,'asis'),target:read(scope,'tobe'),request:read(scope,'request'),
      pilot:read(scope,'pilot'),poc:read(scope,'poc'),owner:read(scope,'owner'),due:read(scope,'due'),
      samples:config.samples.map(([record,title,items])=>({
        title, fields:items.map(([id,label])=>[label,read(record,id)]).filter(([,value])=>value)
      })).filter(sample=>sample.fields.length),
      notes:read(rawScope,'notes')};
  }

  function el(tag,text,cls) {
    const element = document.createElement(tag);
    if (text != null) element.textContent = text;
    if (cls) element.className=cls;
    return element;
  }
  function add(parent,tag,text,cls) {
    const element=el(tag,text,cls);parent.append(element);return element;
  }
  function link(parent,text,href) {
    const element=add(parent,'a',text);element.href=href;return element;
  }
  function statusLine(data) {
    return '판정 ' + data.counts.judged + '/8 · 개선 필요 ' + data.counts.issue +
      ' · 추가 확인/자료요청 ' + data.counts.pending + ' · 근거 미기재 ' + data.counts.missing;
  }

  function renderMetrics(parent,data) {
    const group=add(parent,'div',null,'analysis-result-grid');
    for (const result of data.metrics) {
      const {metric,before,after,change,comparison,level,goal}=result;
      const card=add(group,'article',null,'analysis-result-card');
      add(card,'h4',metric.name);
      add(card,'p',metric.formula,'work-muted');
      const pair=add(card,'div',null,'analysis-value-pair');
      for (const [phase,measure] of [['AS-IS 현행',before],['TO-BE 비교',after]]) {
        const side=add(pair,'div',null,'analysis-value');
        add(side,'small',phase);
        add(side,'strong',metricValue(measure,metric.unit));
        add(side,'p',measure.source,'analysis-source');
      }
      const effect=add(card,'p',change,'analysis-effect');
      effect.dataset.level=level;
      add(card,'p',comparison,'analysis-comparison');
      if (goal) add(card,'p',goal,'analysis-goal');
    }
  }

  function renderSummary(parent,data,compact=false) {
    const pair=add(parent,'div',null,'analysis-as-is-to-be');
    const asis=add(pair,'article',null,'analysis-asis');
    add(asis,'h4','AS-IS · 실제 입력된 현황');
    if (data.actual) add(asis,'p',data.actual,'analysis-recorded');
    const recorded=data.rows.filter(row=>row.note||row.verdict!=='미점검');
    if (recorded.length) {
      const list=add(asis,'ul');
      for (const row of (compact ? recorded.slice(0,3) : recorded)) {
        add(list,'li',row.title+' · '+row.verdict+' · '+(row.note||'판정 근거 미기재'));
      }
      if (compact && recorded.length>3) add(asis,'small','외 '+(recorded.length-3)+'건 · 상세 분석에서 확인');
    } else if (!data.actual) add(asis,'p','현재 입력된 현장 확인 결과가 없습니다.');
    const tobe=add(pair,'article',null,'analysis-tobe');
    add(tobe,'h4','TO-BE · 기업 협의 및 자동 검토 제안');
    if (data.target) add(tobe,'p','기업 희망 상태 · '+data.target,'analysis-recorded');
    if (data.request) add(tobe,'p','기업 요청 · '+data.request,'analysis-recorded');
    const issues=data.rows.filter(row=>row.verdict==='개선 필요');
    const actions=data.rows.filter(row=>row.action&&row.verdict!=='해당 없음');
    if (issues.length || actions.length) {
      const items=[...issues,...actions.filter(row=>!issues.includes(row))];
      const list=add(tobe,'ul');
      for (const row of (compact ? items.slice(0,3) : items)) {
        add(list,'li',row.title+' · '+(row.action?'기록된 조치: '+row.action : row.tobe));
      }
      if (compact && items.length>3) add(tobe,'small','외 '+(items.length-3)+'건 · 상세 분석에서 확인');
    } else if (!data.target && !data.request) {
      add(tobe,'p','개선 필요 판정과 실제 요청·조치를 입력하면 항목별 검토 제안을 표시합니다.');
    }
    const pending=data.rows.filter(row=>['자료 요청','추가 확인'].includes(row.verdict));
    if (pending.length) {
      add(tobe,'p','추가 확인 · '+pending.map(row=>row.title).join(' / '),'analysis-source');
    }
  }

  function renderInline(parent,data) {
    parent.replaceChildren();
    const header=add(parent,'header',null,'analysis-inline-head');
    add(header,'h3','자동 분석 · '+data.config.title);
    add(header,'small',statusLine(data));
    renderSummary(parent,data,true);
    renderMetrics(parent,data);
    const links=add(parent,'div',null,'work-links');
    link(links,'분야별 상세 AS-IS / TO-BE 및 개선효과','proposal-analysis.html#analysis-'+data.key);
    if (!document.querySelector('[data-raw-metrics="'+data.key+'"]')) {
      link(links,'현장진단·실적 원자료 입력','field-diagnosis.html#metrics-'+data.key);
    }
  }

  function renderOverview(parent,values) {
    parent.replaceChildren();
    const total=values.reduce((sum,data)=>({
      judged:sum.judged+data.counts.judged,issue:sum.issue+data.counts.issue,
      pending:sum.pending+data.counts.pending,missing:sum.missing+data.counts.missing,
      comparable:sum.comparable+data.counts.comparable
    }),{judged:0,issue:0,pending:0,missing:0,comparable:0});
    const cards=add(parent,'div',null,'analysis-total-grid');
    for(const [label,value] of [
      ['현장 판정',total.judged+' / 40'],['개선 필요',total.issue+'건'],
      ['자료 요청·추가 확인',total.pending+'건'],['판정 근거 미기재',total.missing+'건'],['비교조건 확인된 KPI',total.comparable+' / 10']
    ]) {
      const card=add(cards,'article',null,'analysis-count-card');
      add(card,'small',label);add(card,'strong',value);
    }
    const grid=add(parent,'div',null,'analysis-domain-nav');
    for(const data of values) {
      const card=link(grid,null,'#analysis-'+data.key);
      add(card,'strong',data.config.title);add(card,'small','판정 '+data.counts.judged+'/8 · 개선필요 '+data.counts.issue);
      add(card,'small','KPI 비교 '+data.counts.comparable+'/2');
    }
    if(exampleMode) {
      add(parent,'h3','가상 KPI 개선효과 종합 비교');
      const comparisonWrap=add(parent,'div',null,'analysis-table-wrap');
      const table=add(comparisonWrap,'table',null,'work-table example-overview-table');
      const header=add(add(table,'thead'),'tr');
      for(const title of ['기술 분야','KPI','AS-IS 가상 기준','TO-BE 가상 비교','자동 산출 차이']) {
        const th=add(header,'th',title);th.scope='col';
      }
      const body=add(table,'tbody');
      for(const data of values) {
        for(const result of data.metrics) {
          const row=add(body,'tr');
          const th=add(row,'th');th.scope='row';
          link(th,data.config.title,'#analysis-'+data.key);
          add(row,'td',result.metric.name);
          add(row,'td',metricValue(result.before,result.metric.unit));
          add(row,'td',metricValue(result.after,result.metric.unit));
          add(row,'td',result.change);
        }
      }
      add(parent,'p','위 값은 가설 시나리오의 자동 계산 결과입니다. 동일한 실제 조건에서 검증한 성과는 현장진단 기록을 통해 별도로 확인합니다.','work-muted');
    }
    const visit=add(parent,'div',null,'analysis-meeting');
    const date=read('journal-01','date');
    add(visit,'strong','1차 회의 입력 기록 '+(date?'· '+date:'· 일자 미기재'));
    add(visit,'p',read('journal-01','findings')||'현장 확인 결과 미기재');
    if(read('journal-01','actions'))add(visit,'p','합의·후속 조치 · '+read('journal-01','actions'));
    link(visit,exampleMode?'실제 현장진단의 별도 입력 화면 →':'현장진단 원본 입력 →','field-diagnosis.html#visit');
  }

  function renderTable(parent,data) {
    const heading=add(parent,'h3','항목별 AS-IS / TO-BE 및 검증할 개선효과');
    heading.id='details-'+data.key;
    const wrap=add(parent,'div',null,'analysis-table-wrap');
    const table=add(wrap,'table',null,'work-table analysis-detail-table');
    const tr=add(add(table,'thead'),'tr');
    for (const label of ['현장진단 항목·판정','AS-IS 확인 결과·자료','TO-BE 조치·검토 제안','개선효과·담당·기한']) {
      const th=add(tr,'th',label);th.scope='col';
    }
    const body=add(table,'tbody');
    for(const row of data.rows) {
      const tr=add(body,'tr');
      const th=add(tr,'th');th.scope='row';
      add(th,'strong',row.title);
      const tag=add(th,'small',row.priority+' · '+row.verdict,'analysis-verdict');tag.dataset.verdict=row.verdict;
      const before=add(tr,'td');
      add(before,'p',row.note||'현장 확인 근거 미기재');
      add(before,'small',(row.answered?'답변 확인 · ':'')+'자료 상태 · '+row.evidence);
      if(row.verdict==='자료 요청'||row.verdict==='추가 확인')add(before,'p','요청 자료 · '+row.data,'analysis-source');
      const target=add(tr,'td');
      if(row.action)add(target,'p','기록된 조치 · '+row.action,'analysis-recorded');
      add(target,'p',row.tobe);
      const effect=add(tr,'td');
      add(effect,'p',row.expected);
      if(row.owner||row.due)add(effect,'small',[row.owner,row.due].filter(Boolean).join(' · '));
    }
  }

  function renderDetail(parent,data) {
    parent.replaceChildren();
    const intro=add(parent,'div',null,'analysis-scope');
    add(intro,'strong','컨설팅 신청 목표');add(intro,'p',data.config.goal);
    add(intro,'small',data.config.source+' · ');
    link(intro,'신청서 원문','assets/consulting-application.pdf');
    add(parent,'p',statusLine(data),'analysis-status-line');
    renderSummary(parent,data);
    add(parent,'h3','개선효과 자동 분석 · 현행 / 비교');
    const meta=add(parent,'div',null,'analysis-comparison-context');
    add(meta,'p','비교 성격 · '+(data.kind||'미정')+' / 비교조건 · '+(data.matched||'미확인'));
    if(data.beforeRef||data.afterRef)add(meta,'p','현행 근거 · '+(data.beforeRef||'미기재')+' / 비교 근거 · '+(data.afterRef||'미기재'));
    else if(data.commonPeriod)add(meta,'p','측정 조건 · '+data.commonPeriod);
    if(data.notes)add(meta,'p','자료 및 검증 메모 · '+data.notes);
    renderMetrics(parent,data);
    if(data.pilot||data.poc||data.owner||data.due) {
      const section=add(parent,'div',null,'analysis-meeting');
      add(section,'strong','현장 기록 · 대표 범위 및 후속 검증');
      if(data.pilot)add(section,'p','대표 품목·설비·PoC · '+data.pilot);
      if(data.poc)add(section,'p','PoC 결과·후속 조치 · '+data.poc);
      if(data.owner||data.due)add(section,'p','담당·기한 · '+[data.owner,data.due].filter(Boolean).join(' / '));
    }
    renderTable(parent,data);
    add(parent,'h3','대표 실측·자료 수집 기록');
    if(!data.samples.length)add(parent,'p','대표 표본 미입력. 현장진단에서 해당 분야 자료 양식을 작성하세요.','work-muted');
    for(const sample of data.samples) {
      const card=add(parent,'article',null,'analysis-sample');
      add(card,'strong',sample.title);
      const list=add(card,'dl');
      for(const [label,value] of sample.fields){add(list,'dt',label);add(list,'dd',value);}
    }
    const links=add(parent,'div',null,'work-links');
    if (exampleMode) link(links,'가상 현장진단 입력 예시 다시 보기','#example-input-'+data.key);
    if (exampleMode) link(links,'가상 개선 실행계획서·단계별 구축방안','execution-examples.html#plan-'+data.key);
    link(links,exampleMode?'실제 현장진단 작성(별도 기록)':'현장진단 원본 입력','field-diagnosis.html#field-'+data.key);
    link(links,exampleMode?'실제 개선효과 원자료 입력(별도 기록)':'개선효과 원자료 입력','field-diagnosis.html#metrics-'+data.key);
    link(links,'기업 요청·개선과제 수정','workbench.html#request-'+data.key);
    link(links,'국내 공급사 및 평가','index.html#suppliers-'+data.key);
  }

  function renderExampleInput(parent,data) {
    if (!exampleMode) return;
    parent.replaceChildren();
    const note=add(parent,'div',null,'example-indicator');
    add(note,'strong','가상 현장진단 입력값 · '+data.config.title);
    add(note,'p','아래 판정, 답변, 조치, 실적 수치는 설명용으로 만든 가상의 기록입니다. 실제 위딘의 실적 및 기록과 독립되어 있습니다.');
    const context=add(parent,'div',null,'analysis-as-is-to-be');
    const left=add(context,'article',null,'analysis-asis');
    add(left,'h4','가상 AS-IS 입력 및 요청');
    add(left,'p',data.actual);
    add(left,'p',data.request);
    const right=add(context,'article',null,'analysis-tobe');
    add(right,'h4','가상 TO-BE · 적용 범위');
    add(right,'p',data.target);
    add(right,'p',data.pilot);
    add(parent,'h3','현장진단 입력 예시 · 8개 항목');
    const wrap=add(parent,'div',null,'analysis-table-wrap');
    const table=add(wrap,'table',null,'work-table example-input-table');
    const head=add(add(table,'thead'),'tr');
    for(const title of ['현장진단 항목·판정','가상 확인 결과·증빙','자료 상태','가상 조치·담당·기한']) {
      const th=add(head,'th',title);th.scope='col';
    }
    const body=add(table,'tbody');
    for(const row of data.rows) {
      const tr=add(body,'tr');
      const th=add(tr,'th');th.scope='row';
      add(th,'strong',row.title);
      const badge=add(th,'small',row.priority+' · '+row.verdict,'analysis-verdict');
      badge.dataset.verdict=row.verdict;
      add(tr,'td',row.note||'가상 근거 미입력');
      add(tr,'td',(row.answered?'답변 확인 · ':'')+row.evidence);
      const action=add(tr,'td');
      add(action,'p',row.action||'미정');
      add(action,'small',[row.owner,row.due].filter(Boolean).join(' · '));
    }
    add(parent,'h3','개선효과 산출용 가상 원자료 입력 예시');
    const meta=add(parent,'div',null,'analysis-comparison-context');
    add(meta,'p','성격 · '+data.kind+' / 비교조건(가정) · '+data.matched);
    add(meta,'p','현행 근거 · '+data.beforeRef+' / 비교 근거 · '+data.afterRef);
    add(meta,'p',data.notes);
    const rawWrap=add(parent,'div',null,'analysis-table-wrap');
    const rawTable=add(rawWrap,'table',null,'work-table example-raw-table');
    const rawHead=add(add(rawTable,'thead'),'tr');
    for (const name of ['입력 필드','AS-IS 가상 기준','TO-BE 가상 비교']) {
      const th=add(rawHead,'th',name);th.scope='col';
    }
    const rawBody=add(rawTable,'tbody');
    for(const [id,title,unit] of data.config.input) {
      const tr=add(rawBody,'tr');
      const th=add(tr,'th',title+' ('+unit+')');th.scope='row';
      add(tr,'td',read('field-metric-'+data.key,'before-'+id));
      add(tr,'td',read('field-metric-'+data.key,'after-'+id));
    }
    const controls=add(parent,'div',null,'work-links');
    link(controls,'이 예시의 AS-IS / TO-BE·자동 계산 결과 ↓','#analysis-'+data.key);
  }

  const executionWindows = ['착수~2개월', '2~4개월', '4~7개월', '7개월 이후'];

  function executionEvidence(data, refs) {
    return refs.map(index=>{
      const row=data.rows[index-1];
      return String(index).padStart(2,'0')+' '+row.title+' · '+row.verdict;
    });
  }

  function executionTable(parent,headers,rows,cls) {
    const wrap=add(parent,'div',null,'analysis-table-wrap');
    const table=add(wrap,'table',null,'work-table '+cls);
    const head=add(add(table,'thead'),'tr');
    for(const label of headers) {
      const th=add(head,'th',label);th.scope='col';
    }
    const body=add(table,'tbody');
    for(const row of rows) {
      const tr=add(body,'tr');
      row.forEach((value,index)=>{
        const cell=add(tr,index===0?'th':'td',null);
        if(index===0)cell.scope='row';
        if(Array.isArray(value)) {
          for(const item of value)add(cell,'p',item);
        } else add(cell,'p',value);
      });
    }
    return table;
  }

  function renderExecutionOverview(parent,values) {
    parent.replaceChildren();
    add(parent,'h3','5개 분야 가상 실행계획과 목표 KPI');
    const table=executionTable(parent,['기술 분야/문서','개선 실행과제','구축 단계','KPI 기준 → 가상 목표'],
      values.map(data=>{
        const plan=widinExecutionPlans[data.key];
        return [[data.config.title,plan.code],plan.tasks.length+'개 실행과제',plan.phases.length+'개 구축 단계',
          data.metrics.map(result=>result.metric.name+' · '+metricValue(result.before,result.metric.unit)+' → '+metricValue(result.after,result.metric.unit))];
      }),'execution-overview-table');
    [...table.querySelectorAll('tbody th')].forEach((cell,index)=>{
      link(cell,'분야별 실행계획서 보기','#plan-'+values[index].key);
    });
  }

  function renderExecution(parent,data,plan) {
    parent.replaceChildren();
    const doc=add(parent,'div',null,'execution-document');
    add(doc,'strong',plan.name);
    add(doc,'p','문서번호 '+plan.code+' · Rev.0 가상 작성안 · 기업 승인 미확정');
    add(doc,'p','적용 범위 · '+plan.scope);
    add(doc,'p','개선 목적 · '+plan.objective);
    link(doc,'작성 근거: 5개 기술 가상 현장진단 및 자동분석','analysis-examples.html#analysis-'+data.key);
    add(parent,'h3','1. 가상 현장진단에서 도출된 AS-IS / TO-BE');
    add(parent,'p',statusLine(data),'analysis-status-line');
    renderSummary(parent,data,true);
    add(parent,'h3','2. 개선목표 및 KPI 검증 기준');
    add(parent,'p','예시의 가설 시나리오 자동 산출값을 개선목표의 협의 출발점으로 활용합니다. 실제 PoC에서는 기준기간·품목군·설비·분모 및 수용조건을 다시 확정합니다.','work-muted');
    renderMetrics(parent,data);

    add(parent,'h3','3. 개선 실행계획 · 진단 근거 연결');
    add(parent,'p','회차는 기존 12회차 컨설팅 계획의 검토 시기를 기준으로 제안했습니다. 구축 시기와 실제 담당자는 기업 내부 승인 후 결정합니다.','work-muted');
    executionTable(parent,['과제 ID·실행과제','가상 현장진단 근거','실행 방법','담당 역할·시기','산출물·완료 검증'],
      plan.tasks.map(([id,title,refs,when,owner,action,output,gate])=>[
        [id,title],executionEvidence(data,refs),action,[owner,when],['산출물 · '+output,'검증 · '+gate]
      ]),'execution-task-table');

    add(parent,'h3','4. 단계별 구축방안 및 정보 흐름');
    const flow=add(parent,'div',null,'execution-flow');
    plan.path.forEach(([title,description])=>{
      const node=add(flow,'article',null,'execution-node');
      add(node,'strong',title); add(node,'small',description);
    });
    add(parent,'p','기존 ERP/MES/POP와 현장 승인 기반의 단계적 연계를 전제로 합니다. 다음은 해당 분야의 구축 승인·착수 이후 예시 구간이며, 실제 일정은 PoC 결과와 계약 범위에 따라 확정합니다.','work-muted');
    executionTable(parent,['단계·예시 구간','목표 및 구축 작업','핵심 기능·데이터','다음 단계 진입 검증'],
      plan.phases.map(([id,title,stage,work,functions,gate],index)=>[
        [id+'단계 · '+title,stage+' / '+executionWindows[index]],work,functions,gate
      ]),'execution-phase-table');

    add(parent,'h3','5. 투자·운영 및 검수 유의사항');
    const guard=add(parent,'div',null,'analysis-method');
    add(guard,'strong','투자 범위 및 총소유비용 검토');
    add(guard,'p',plan.investment);
    const list=add(guard,'ul');
    plan.risks.forEach(risk=>add(list,'li',risk));
    const links=add(parent,'div',null,'work-links execution-controls');
    link(links,'가상 입력 및 자동분석 세부 근거','analysis-examples.html#example-'+data.key);
    link(links,'분야별 국내 공급사 후보·평가','index.html#suppliers-'+data.key);
    const csv=add(links,'button','이 분야 실행계획 CSV 저장','button outline');
    csv.type='button';
    csv.addEventListener('click',()=>exportExecution(data.key));
    const print=add(links,'button','이 분야 인쇄 / PDF','button outline');
    print.type='button';
    print.addEventListener('click',()=>{
      const section=parent.closest('.execution-domain');
      section.classList.add('execution-print-selected');
      document.body.classList.add('execution-print-only');
      try { window.print(); } finally {
        section.classList.remove('execution-print-selected');
        document.body.classList.remove('execution-print-only');
      }
    });
  }

  function exportExecution(onlyKey) {
    if(!exampleMode||typeof widinExecutionPlans==='undefined')return;
    const rows=[['자료 구분','기술 분야','가상 문서번호','구분','과제/단계','제목','연계 진단 근거','실행 또는 구축 방법','담당 역할/예시 시기','산출물·핵심 기능','완료·검증 기준']];
    for(const key of domains.filter(key=>!onlyKey||key===onlyKey)) {
      const data=domainData(key);
      const plan=widinExecutionPlans[key];
      const common=['가상 작성 예시 (실제 승인·실적 아님)',data.config.title,plan.code];
      rows.push([...common,'계획 개요','',plan.name,plan.scope,plan.objective,'가상 역할·협의 예정',data.config.source,'기업 내부 승인 후 실제 범위 확정']);
      for (const result of data.metrics) rows.push([...common,'가상 KPI','',result.metric.name,result.metric.formula,
        metricValue(result.before,result.metric.unit)+' → '+metricValue(result.after,result.metric.unit),'가설 시나리오',result.change,result.comparison+' '+result.goal]);
      for(const [id,title,refs,when,owner,action,output,gate] of plan.tasks)rows.push([...common,'개선 실행과제',id,title,
        executionEvidence(data,refs).join(' / '),action,owner+' / '+when,output,gate]);
      for(const [id,title,stage,work,functions,gate] of plan.phases)rows.push([...common,'구축단계',id,title,'',work,stage+' / '+executionWindows[Number(id)-1],functions,gate]);
      rows.push([...common,'투자·운영','', '투자/TCO 및 위험', '', plan.investment,'',plan.path.map(([title,description])=>title+' · '+description).join(' → '),plan.risks.join(' / ')]);
    }
    const csv='\uFEFF'+rows.map(row=>row.map(escCsv).join(',')).join('\r\n');
    const download=document.createElement('a');
    download.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    download.download='위딘_가상예시_'+(onlyKey?onlyKey.toUpperCase()+'_':'')+'개선실행계획서_단계별구축방안.csv';
    download.click(); setTimeout(()=>URL.revokeObjectURL(download.href),1000);
  }

  function escCsv(value) {
    const text=String(value ?? '');
    return '"'+(/^[\s]*[=+\-@]/u.test(text)?"'"+text:text).replaceAll('"','""')+'"';
  }
  function exportAnalysis() {
    const rows=[['기술 분야','구분','항목','현장 판정','AS-IS·현행','TO-BE·비교','현장 기록 또는 개선 제안','개선효과·검증','자료 및 비교조건','담당·기한']];
    for(const key of domains) {
      const data=domainData(key);
      rows.push([data.config.title,'신청 목표','기술 분야 목표','',data.actual,data.target,data.request,data.config.goal,data.config.source,[data.owner,data.due].filter(Boolean).join(' / ')]);
      for(const row of data.rows)rows.push([data.config.title,'현장진단',row.title,row.verdict,row.note,row.tobe,row.action,row.expected,row.evidence,[row.owner,row.due].filter(Boolean).join(' / ')]);
      for(const r of data.metrics)rows.push([data.config.title,'KPI',r.metric.name,'',metricValue(r.before,r.metric.unit),metricValue(r.after,r.metric.unit),r.metric.formula,r.change+' · '+r.comparison+(r.goal?' · '+r.goal:''),r.before.source+' / '+r.after.source+' / '+(data.kind||'비교 미정')+' / '+(data.matched||'조건 미확인')+' / '+[data.beforeRef,data.afterRef,data.commonPeriod,data.notes].filter(Boolean).join(' / '),'']);
      if(exampleMode) for(const [id,title,unit] of data.config.input) rows.push([data.config.title,
        '가상 원자료 입력',title+' ('+unit+')','',read('field-metric-'+key,'before-'+id),read('field-metric-'+key,'after-'+id),'','','가설 시나리오·동일 비교조건 가정','']);
      for(const sample of data.samples)rows.push([data.config.title,'대표 자료',sample.title,'',sample.fields.map(([k,v])=>k+' · '+v).join(' / '),'','','','','']);
    }
    const exported=exampleMode ? rows.map((row,index)=>[index===0?'자료 구분':'가상 예시 (실제 실적 아님)',...row]) : rows;
    const text='\uFEFF'+exported.map(row=>row.map(escCsv).join(',')).join('\r\n');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
    link.download=exampleMode?'위딘_가상예시_5개기술_자동분석.csv':'위딘_5개기술_ASIS_TOBE_개선효과_자동분석.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }

  function update() {
    const hasAnalysis=document.querySelector('[data-analysis-overview],[data-analysis-inline],[data-analysis-detail],[data-execution-plan]');
    if(!hasAnalysis)return;
    const values=domains.map(domainData);
    for(const overview of document.querySelectorAll('[data-analysis-overview]'))renderOverview(overview,values);
    if(exampleMode && typeof widinExecutionPlans!=='undefined') {
      for(const overview of document.querySelectorAll('[data-execution-overview]'))renderExecutionOverview(overview,values);
      for(const data of values) for(const parent of document.querySelectorAll('[data-execution-plan="'+data.key+'"]'))
        renderExecution(parent,data,widinExecutionPlans[data.key]);
    }
    for(const data of values) {
      for(const element of document.querySelectorAll('[data-analysis-inline="'+data.key+'"]'))renderInline(element,data);
      for(const element of document.querySelectorAll('[data-analysis-detail="'+data.key+'"]'))renderDetail(element,data);
      for(const element of document.querySelectorAll('[data-example-input="'+data.key+'"]'))renderExampleInput(element,data);
    }
  }
  document.querySelector('[data-analysis-export]')?.addEventListener('click',exportAnalysis);
  document.querySelector('[data-execution-export]')?.addEventListener('click',()=>exportExecution());
  window.addEventListener('afterprint',()=>{
    document.body.classList.remove('execution-print-only');
    document.querySelectorAll('.execution-print-selected').forEach(section=>section.classList.remove('execution-print-selected'));
  });
  document.querySelector('[data-analysis-print]')?.addEventListener('click',()=>window.print());
  document.addEventListener('input',event=>{if(event.target.matches('[data-work-field]'))update();});
  window.addEventListener('pageshow',update);
  window.addEventListener('storage',event=>{if(event.key===null||event.key.startsWith('widin:'))update();});
  update();
})();
