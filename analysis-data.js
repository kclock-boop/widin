const widinAnalysisConfig = {
  aps: {
    title: 'APS 생산계획·납기',
    goal: '비재고 제품의 긴급 주문·계획 변경과 공정 병목에 대응하고 생산계획 최적화로 납기 및 생산성을 개선합니다.',
    source: '신청서 3~4쪽 · 생산관리, 납기 병목 및 생산계획 최적화',
    input: [
      ['orders', '대상 출고 주문행 수', '건', 'count', '동일 납기 기준으로 실제 대상이 된 주문행'],
      ['ontime', '약속 납기 이내 출고 주문행 수', '건', 'count', '최초/변경 약속납기 기준을 동일하게 적용'],
      ['lead', '대표 작업지시별 리드타임', '시간', 'series', '예: 8.5, 10, 12 · 발행부터 완료까지, 동일 품목군']
    ],
    metrics: [
      {name:'납기준수율 (OTD)', unit:'%', direction:'high', formula:'납기 이내 출고 주문행 ÷ 대상 주문행 × 100', type:'ratio', numerator:'ontime', denominator:'orders'},
      {name:'생산 리드타임 P90', unit:'시간', direction:'low', formula:'동일 조건 작업지시 발행→완료 시간의 P90 (최근접 순위)', type:'p90', field:'lead'}
    ],
    actions: [
      ['비재고·긴급주문 기준과 납기 약속·변경 우선순위를 ERP/MES 계획에 명시하고 변경 승인 이력을 연결합니다.','긴급주문 대응시간·OTD 및 후속 주문 지연'],
      ['계획 버전·변경시각·승인·현장 실행 순서를 연결하고 APS 유한능력 재계획/현장 반영 절차를 검증합니다.','재계획 시간·계획 준수율·일정 변경 영향'],
      ['대표 LOT의 작업·대기·이송을 분리하고 병목 자원 기준으로 일정·WIP를 최적화합니다.','리드타임 P90·공정 대기·WIP'],
      ['품목군·라우팅 개정·대체설비·가공 가능 범위 및 품질 승인 조건을 기준정보로 정비합니다.','계획 오류·대체설비 활용·일정 실행가능성'],
      ['교대·정비·셋업·숫돌 교환/드레싱의 순서별 시간을 반영하여 유한능력 제약을 모델링합니다.','셋업·가동률·일정 준수율'],
      ['PVD 레시피·챔버 용량·치구·배치 호환성 및 LOT 분할/병합 제약을 APS에 반영합니다.','코팅 배치 대기·처리량·납기 영향'],
      ['재고 예약·WIP 위치·품질 보류 및 가용 시점을 실행계획과 연계하여 결품·재작업을 반영합니다.','재고 차이·대기·납기 위험'],
      ['계획 승인·동결구간·수동 조정·실적 피드백과 동일 데이터 기반 PoC 수용기준을 설정합니다.','계획 계산시간·제약 위반·OTD·리드타임']
    ],
    samples: [
      ['field-sample-aps-stock','대표 A 재고형', [['product','품번·LOT'],['order','판매오더/작업지시'],['schedule','약속납기·계획'],['actual','실제 공정·출하'],['bottleneck','병목·대기'],['evidence','자료 근거']]],
      ['field-sample-aps-urgent','대표 B 비재고/긴급', [['product','품번·LOT'],['order','판매오더/작업지시'],['change','긴급 변경'],['constraint','생산 제약'],['impact','기존 주문 영향'],['evidence','자료 근거']]]
    ]
  },
  ai: {
    title: 'AI 품질관리',
    goal: '품질검사 자동화와 실시간 품질 예측을 단계적으로 검토하며 신청서상 공정 불량률 0.2%p 감소 목표를 근거로 검증합니다.',
    source: '신청서 2~4·6쪽 · AI 품질 예측, 검사 자동화, 불량률 0.2%p 감소',
    input: [
      ['inspected', '검사 대상 제품 수', 'ea', 'count', '동일 기준의 검사 대상 제품수, 중복 제외'],
      ['defective', '불량 제품 수', 'ea', 'count', '동일 검사 대상 중 불량 제품수, 재작업 집계 기준 일치'],
      ['actualbad', '정답 라벨이 불량인 검증셋 수', 'ea', 'count', 'AI/기존 검사 방식별 동일 결함·표본 기준'],
      ['missed', '실제 불량 중 정상 판정 수', 'ea', 'count', '정답 불량 중 미검출한 제품수']
    ],
    metrics: [
      {name:'공정 불량률', unit:'%', direction:'low', formula:'불량 제품수 ÷ 검사 대상 제품수 × 100', type:'ratio', numerator:'defective', denominator:'inspected', officialGoal:0.2},
      {name:'결함 미검출률', unit:'%', direction:'low', formula:'실제 불량 중 정상 판정 수 ÷ 검증셋 실제 불량 수 × 100', type:'ratio', numerator:'missed', denominator:'actualbad'}
    ],
    actions: [
      ['제품 단위 검사 분모·재작업·불량코드를 표준화하고 손실/빈도 상위 결함을 대표 PoC 대상으로 선정합니다.','불량률 0.2%p 목표·품질 손실 및 재작업'],
      ['CTQ·승인 공차·검사 주기와 계측/외관 판정 역할을 정의하고 검사기·판정 기준을 검증합니다.','검사 재현성·검사 CT·검출 일관성'],
      ['작업지시·품번·LOT·설비·공정조건·검사·코팅 배치 간 공통키 및 이력 추적을 연결합니다.','원인 추적시간·이력 완전성·불량 대응시간'],
      ['조명/반사·품목·결함별 영상 및 승인 정답 라벨을 확보하고 독립 검증셋으로 AI 미검/과검을 평가합니다.','미검출률·과검출률·검사 CT'],
      ['검사기 교정·반복성/재현성(MSA)과 작업자 판정 일치도를 확보하여 학습·검증 라벨 신뢰도를 높입니다.','측정 신뢰도·판정 편차·오분류 위험'],
      ['가공조건과 CTQ를 같은 LOT/시각으로 연결하고 검사 전에 취득된 신호로 품질예측 가설을 검증합니다.','사전 경보·불량률·재작업'],
      ['호닝·세척·PVD 배치별 조건과 CTQ·불량을 연결하여 품목/코팅조건별 원인을 확인합니다.','공정별 불량·코팅 불량 추적·재코팅'],
      ['AI 신뢰도·미검/과검·검사 CT 기준과 품질 승인·부적합 격리·수동 복구 및 재학습 절차를 설계합니다.','검사시간·미검출률·부적합 이력 완전성']
    ],
    samples:[['field-sample-ai','대표 품질검사·불량 LOT',[['product','품번·LOT'],['date','검사일시'],['ctq','CTQ 기준'],['value','측정·검사/불량'],['defect','불량·처리'],['source','공정조건·증빙']]]]
  },
  pdm: {
    title: '예지보전·설비관리',
    goal: '고정밀 CNC 연삭기의 복합 고장모드 및 PVD 설비의 상태를 파악해 사후 대응에서 상태기반 예방과 예지보전으로 발전시킵니다.',
    source: '신청서 3~5쪽 · 고정밀 연삭기 예지보전의 한계 및 사전 개선',
    input: [
      ['downtime','돌발정지 합계','시간','number','동일 설비군·관측기간의 비계획 정지합계'],
      ['observed','관측 설비시간','시간','number','동일 설비군 관측 가능 시간 합계 (돌발정지 포함)'],
      ['warning','실제 검증된 경보 선행시간','시간','series','예: 2.5, 4, 8 · 동일 고장모드의 유효 사전경보']
    ],
    metrics: [
      {name:'돌발정지시간', unit:'시간', direction:'low', formula:'동일 설비군·관측기간의 돌발정지시간 합계', type:'downtime', field:'downtime', exposure:'observed'},
      {name:'이상경보 평균 선행시간', unit:'시간', direction:'high', formula:'실제 고장 전 유효 경보와 고장 시점 간 시간의 평균', type:'mean', field:'warning'}
    ],
    actions: [
      ['설비대장과 고장·정지·품질손실을 연결해 중요 설비 및 상위 고장모드를 시범 대상으로 선정합니다.','돌발정지시간·설비 가동률·품질 손실'],
      ['알람·수리작업지시·정지사유·부품·원인·복구시각을 표준화하고 정상 정지와 고장을 구분합니다.','고장 분류·정비시간·MTBF/MTTR'],
      ['설비별 신호 취득 가능성·단위·RPM/시간 동기화 및 샘플링 요구를 검증합니다.','신호 가용성·고장모드 검출·선행시간'],
      ['품목·가공조건·숫돌 교환/드레싱별 정상 기준선을 정하고 운전 조건 변화와 이상을 구분합니다.','오경보 감소·고장 검출 안정성'],
      ['PVD 진공·펌프·온도·전원·사이클 신호와 배치/정비/검사 이력을 연계합니다.','PVD 배치 중단·돌발정지·코팅 품질'],
      ['추가 센서·수집기 설치는 설비 보증·운전·OT 보안 승인을 거쳐 신호 정확도와 수집주기를 확인합니다.','수집 누락·진단 신뢰도·가동 영향'],
      ['경보 등급·보전 담당·원인 분석·조치·재가동 확인과 수동 복구를 보전업무에 연결합니다.','경보 대응 시간·복구시간·오경보 처리'],
      ['실제 고장 사례를 기반으로 검출률·오경보·유효 선행시간과 정지손실을 PoC 검증 기준으로 합의합니다.','검증된 경보 선행시간·정지시간·보전 비용']
    ],
    samples:[['field-sample-pdm','대표 설비 고장·정비 사건',[['equipment','설비ID/모델'],['event','알람·고장'],['condition','운전조건'],['signals','신호·주기'],['maintenance','정비·정지시간'],['evidence','연계·증빙']]]]
  },
  amr: {
    title: 'AMR 공정물류',
    goal: '작업자의 대차·파렛트 수동 이동과 공정 대기, LOT당 노출 절삭날의 안전 위험을 조사하고 공정물류 자동화·실행연계를 검토합니다.',
    source: '신청서 3쪽 · 수동 공정 물류 비효율, 안전 위험 및 실행 연계 한계',
    input: [
      ['moves','전체 운반 요청 수','건','count','동일 이송경로·적재·운영 조건의 운반 요청'],
      ['delivered','정상 인수 완료 요청 수','건','count','대상 요청의 정상 인수 완료 수'],
      ['transport','반출 요청부터 인수까지 시간','분/LOT','series','예: 7.5, 9, 12 · 완료된 동일 경로 LOT의 경과시간']
    ],
    metrics: [
      {name:'공정간 이송 P90', unit:'분/LOT', direction:'low', formula:'반출 요청→인수 완료 시간의 P90 (최근접 순위)', type:'p90', field:'transport'},
      {name:'운반 성공률', unit:'%', direction:'high', formula:'정상 인수 완료 요청 ÷ 전체 운반 요청 × 100', type:'ratio', numerator:'delivered', denominator:'moves'}
    ],
    actions: [
      ['실제 요청·픽업·인수·대기 및 피크 운반량을 실측하여 우선 AMR 적용 경로를 정합니다.','이송 P90·공정간 대기·운반공수'],
      ['제품 보호·날끝 노출 방지·적재중량과 표준 용기를 정의하고 손상 방지 인계 방식을 검증합니다.','안전 위험·제품 손상·운반 품질'],
      ['LOT/품번·WIP 위치·반출/인수 상태·분할/병합의 MES 기록을 정합화합니다.','LOT 위치 추적·오인수·재고 정확도'],
      ['통로·교차점·지게차/보행자 혼재·비상정지·회전공간의 위험평가와 현장 실증을 실시합니다.','안전·운반 성공률·혼재에 의한 지연'],
      ['적재/하역·도킹 허용오차·작업대 인계 및 완료 확인 신호를 실제 트레이로 검증합니다.','도킹 시간·인수 성공·공구 손상'],
      ['피크 요청·대기열·충전·교행·긴급순위를 고려해 배차/관제 및 필요 대수 시나리오를 검증합니다.','대기열·이송 P90·차량 활용률'],
      ['MES 운반 요청–배차–적재–이동–인수 완료의 상태와 예외/재시도·수동운반 절차를 연결합니다.','운반 성공률·이력 누락·오인수'],
      ['동일 대표 경로의 안전 필수 조건 및 적재·도킹·LOT·실측 시간·운영비를 기준으로 PoC를 검수합니다.','운반공수·안전 위험·이송 성능·운영비']
    ],
    samples:[['field-sample-amr','대표 운반 경로',[['route','출발/도착 경로'],['load','LOT·적재량'],['time','이송 시간'],['frequency','이송 빈도·거리'],['safety','현장 안전'],['evidence','인계·자료']]]]
  },
  twin: {
    title: '디지털트윈·통합 최적화',
    goal: '생산계획 변경 및 설비 고장의 파급효과를 가상 시뮬레이션으로 검증하고 1~3년 데이터 표준화, 3~5년 AI·디지털트윈, 5년 이상 자율형 운영을 단계적으로 추진합니다.',
    source: '신청서 2~5·6쪽 · 가상 검증, 납기 영향 예측 및 자율형 공장 로드맵',
    input: [
      ['observed','실제 기준기간 양품 처리량','ea','count','동일 기간·품목군의 실제 모델 검증용 처리량'],
      ['model','시뮬레이션 모델 처리량','ea','number','동일 시간·품목군 조건의 모사 처리량'],
      ['good','비교기간 양품 완료 제품수','ea','count','현행 또는 동일 조건 개선안의 양품 완료 수'],
      ['days','비교기간 생산일 수','일','number','동일 운영시간·품목군 기준의 생산일']
    ],
    metrics: [
      {name:'처리량 재현오차', unit:'%', direction:'low', formula:'|모델 처리량 − 실제 처리량| ÷ 실제 처리량 × 100', type:'replay', actual:'observed', model:'model'},
      {name:'일평균 양품 처리량', unit:'ea/일', direction:'high', formula:'동일 조건 양품 완료 제품수 ÷ 생산일 수', type:'division', numerator:'good', denominator:'days'}
    ],
    actions: [
      ['경영진의 실제 의사결정 목표·대표 병목·긴급오더·고장/투자 시나리오를 우선 선정하고 모델 범위를 구체화합니다.','납기 위험 예측·투자 판단·처리량'],
      ['기존 ERP/MES/POP·시각화·모델의 구축 범위와 재사용 가능성을 확인하여 데이터/모델 중복 투자를 줄입니다.','기존 자산 활용·추가 연계비·운영 일관성'],
      ['대표 제품의 실제 라우팅·공정/설비·CT·셋업·PVD 배치·물류 제약으로 이산사건 모델을 정의합니다.','병목 검증·공정 대기·처리량 재현'],
      ['품번·작업지시·LOT·설비·검사·운반 이벤트와 공통 시각 및 누락·중복을 표준화합니다.','데이터 완전성·실적 재현 정확도'],
      ['기준기간의 실제 처리량·WIP·리드타임을 재현하고 독립 기간 검증으로 모델 보정 및 허용오차를 확정합니다.','처리량 재현오차·WIP/리드타임 정합성'],
      ['긴급주문·CNC 고장·PVD 배치·AMR·설비 증설을 동일 검증 모델에서 What-if 비교합니다.','납기·처리량·WIP·투자 시나리오 효과'],
      ['트윈 권고안의 현장 승인·APS/관제/품질·보전 실행 연계 및 실적 피드백과 장애 복구 절차를 검토합니다.','실행계획 수용성·모델 갱신·의사결정 시간'],
      ['모델 보정·변경 관리·데이터/모델 소유·AAS 및 담당 조직을 정하고 단계별 자율형 공장 확산계획을 마련합니다.','모델 운영 지속성·확장성·표준화·자율화']
    ],
    samples:[['field-sample-twin','대표 시나리오·실적 재현',[['decision','의사결정 목적'],['period','대표 품목/기간'],['model','기존 모델·제약'],['actual','실제 KPI'],['scenario','검증 시나리오'],['evidence','자료·검수']]]]
  }
};

(() => {
  const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<','&lt;')
    .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  function label(key, title, placeholder, kind, unit = '') {
    const field = kind === 'series' || kind === 'textarea' ?
      '<textarea rows="2" data-work-field="' + key + '" placeholder="' + esc(placeholder) + '"></textarea>' :
      kind === 'select' ?
      '<select data-work-field="' + key + '"><option value="">미정 / 미기재</option>' +
        placeholder.map(item => '<option>' + esc(item) + '</option>').join('') + '</select>' :
      '<input data-work-field="' + key + '" type="' + (kind === 'number' || kind === 'count' ? 'number' : 'text') +
        '" ' + (kind === 'number' || kind === 'count' ? 'min="0" step="' + (kind === 'count' ? '1' : 'any') + '"' : '') +
        ' placeholder="' + esc(placeholder) + '">';
    return '<label class="work-field"><span>' + esc(title + (unit ? ' (' + unit + ')' : '')) + '</span>' + field + '</label>';
  }
  function measurementSide(key, inputs) {
    return '<div class="analysis-measure-side"><h4>' + (key === 'before' ? 'AS-IS · 현행 기준' : 'TO-BE · 비교값') + '</h4>' +
      label(key + '-reference', '측정기간·품목군·설비/경로·자료 근거', '실제 기간 및 동일 비교조건·출처', 'textarea') +
      inputs.map(([id,title,unit,kind,hint])=>label(key+'-'+id,title,hint,kind,unit)).join('') + '</div>';
  }
  for (const container of document.querySelectorAll('[data-raw-metrics]')) {
    const key = container.dataset.rawMetrics;
    const config = widinAnalysisConfig[key];
    if (!config) continue;
    container.innerHTML = '<h3>개선효과 산출용 실적 입력</h3><p class="work-muted">원자료를 입력하면 KPI를 산식에 따라 자동 계산합니다. 비교값 성격·기간·측정조건을 먼저 확인하세요. 미입력·유효하지 않은 값은 분석을 보류합니다.</p>' +
      '<div class="work-record analysis-measure-record" data-record="field-metric-' + key + '" data-record-title="' + esc(config.title) + ' 개선효과 원자료">' +
      '<div class="work-fields">' +
      label('kind','비교값의 성격',['협의 목표','가설 시나리오','PoC 실측','구축 후 실측'],'select') +
      label('matched','전후 비교조건',['동일 비교조건 확인','조건 차이 있음','추가 확인 필요'],'select') +
      '</div><div class="analysis-measure-grid">' + measurementSide('before',config.input) + measurementSide('after',config.input) + '</div>' +
      label('notes','품목·표본·측정기준·추가 검증사항','분모, 동일 기간/측정조건, 자료 참조번호, 차이점','textarea') +
      '</div><div class="analysis-inline" data-analysis-inline="' + key + '"></div>';
  }
})();
