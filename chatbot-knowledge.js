const suggestedQuestions = ['수요기업 준비자료는?', 'APS와 물류 자동화는?', '예지보전과 품질 AI는?', '자율형 공장 로드맵은?', '공급사 선정은 언제?'];
const meetingTopics = [
  { terms: /공급사|공급기업|솔루션사|공급업체|우선협상|rfi|rfp|tco/iu, paragraphs: ["5회차부터 공급사 후보 조사와 RFI를 시작하고 6회차에 1차 적격 검토를 진행합니다. 7~8회차에 RFP와 제안 비교, 9회차 PoC 평가, 10회차 투자성과 TCO 검토, 11회차 공급사 선정(안), 12회차 기업 경영진 합의를 계획합니다. 상세 평가 기준은 기술·연계, 유사 실적·PoC, 구축·운영 지원, 비용과 데이터·계약 조건입니다."], links: [["12회차 수행계획 및 공급사 선정", "#schedule"]] },
  { terms: /자료|준비|제공/iu, paragraphs: ["최근 3개월 대표 재고형/비재고형 품목의 수주·납기·계획·MES 실적, CNC/PVD 설비·알람·정비 목록, 검사·품질 데이터, WIP·운반 동선과 ERP/MES/POP 연계 구조를 준비합니다. 제공 범위, 담당자, 기한은 회의에서 합의합니다."], links: [["수요기업 준비사항", "#prep"]] },
  { terms: /aps|스케줄|납기|병목|주문|긴급/iu, paragraphs: ["신청서에 비재고 판매 비중이 30%로 제시됩니다. 긴급 오더 삽입, 유한능력, 품목별 셋업, 코팅 배치 제약, WIP 대기를 분석해 납기 영향과 리드타임을 비교합니다. APS는 대표 데이터로 재계획과 운영 수용 기준을 검증합니다."], links: [["신청 목적", "#purpose"]] },
  { terms: /물류|운반|amr|agv|로봇|안전/iu, paragraphs: ["대차·팔레트 이동, 공정간 대기, 절삭날 노출 및 이송 용기를 확인합니다. AMR/AGV 후보 구간은 통로·교차점, 이송량, LOT 스캔, 적재·인계 인터페이스와 위험 평가가 필요합니다. 2027년 로봇활용 과제와 연계를 검토합니다."], links: [["현장순회", "#diagnosis"]] },
  { terms: /ai|품질|불량|검사|ctq|spc/iu, paragraphs: ["품질 측정 기준, CTQ, 품목/LOT·설비·가공조건·검사 시각을 연결합니다. AI PoC는 불량 라벨과 측정 신뢰도, 재현율·오경보·미검출 비용을 확인합니다. 신청서의 불량률 개선 목표는 −0.2%p입니다."], links: [["측정 KPI 및 로드맵", "#schedule"]] },
  { terms: /설비|정비|예지|oee|cnc|pvd/iu, paragraphs: ["CNC 연삭기와 PVD 코팅기의 설비ID, 가동·정지·알람·수리·가공조건을 대조하고 수집 가능 신호와 고장모드를 확인합니다. 상태기반 보전과 예지보전은 데이터 확보 후 검증합니다."], links: [["현장순회", "#diagnosis"]] },
  { terms: /lot|로트|배치|추적|mes|erp|pop|데이터/iu, paragraphs: ["대표 재고형 및 비재고 주문의 작업지시, LOT, 품목코드, 설비ID, 작업시각과 검사·출고를 같은 키로 연결합니다. 기준정보와 시각 동기화·데이터 누락 및 중복을 진단합니다."], links: [["현장순회", "#diagnosis"]] },
  { terms: /로드맵|디지털트윈|자율|dt|계획|단계/iu, paragraphs: ["신청서 비전은 1~3년 데이터 표준화와 MES-ERP 연계, 3~5년 AI 품질 예측·예지보전·디지털트윈, 5년 이상 AI 학습 기반 자율형 공장입니다. 조직·역량·투자 검증이 포함됩니다."], links: [["12회차 계획", "#schedule"]] },
  { terms: /정부|지원사업|협약|2027|중견/iu, paragraphs: ["2027년 스마트공장·로봇활용 등 지원사업과 기존 과제의 연계를 검토합니다. 사업별 중견기업 자격, 기존 수혜 이력, 중복 지원, 지원한도 및 자부담은 공식 공고에서 확인합니다."], links: [["스마트공장 자료실", "#library"]] },
  { terms: /제품|엔드밀|드릴|리머|탭|카탈로그|회사/iu, paragraphs: ["위딘 주요 생산품은 솔리드형 초경 절삭공구로 엔드밀, 드릴, 탭, 리머, 센터링 툴입니다. 신청서상 약 2만 품목, 품목별 평균 생산량 50ea 미만이며 ERP·MES·POP를 운영합니다."], links: [["기업소개", "#company"]] },
  { terms: /일지|증빙|결과/iu, paragraphs: ["실제 일시와 참석자, 진단 확인 내용, 결정사항, 담당자·기한, 증빙과 차기 계획을 기록합니다. 수행결과 안건의 메모 저장과 다운로드를 사용할 수 있습니다."], links: [["수행일지와 증빙", "#records"]] },
  { terms: /합의|방문|일정|킥오프|회의/iu, paragraphs: ["2026년 12월 21일(월) 10시 창원 본사 킥오프 예정입니다. 대표 제품·LOT, 우선 진단 범위, KPI, 데이터 제공 및 2차 방문 범위를 합의합니다."], links: [["오늘 합의할 사항", "#decisions"]] }
];
function getChatReply(question, previousTopic) {
  const followup = /^(출처|자세히|정리|예시|다시)/u.test(question.trim());
  const topic = meetingTopics.find(({ terms }) => terms.test(question.toLowerCase())) || (followup ? previousTopic : null);
  if (topic) return { ...topic, topic };
  return {
    topic: previousTopic,
    paragraphs: ['이 회의자료에서 다루는 수요기업 준비자료, APS, 물류 자동화, AI 품질, 예지보전, 공급사 선정, 자율형 공장 로드맵과 합의사항을 질문해 주세요.'],
    links: [['회의 안건 전체', '#agenda']],
  };
}
