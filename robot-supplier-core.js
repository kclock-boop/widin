// Shared candidate list and actual supplier evaluation criteria for the WIDIN worksheet.
const robotSupplierCore = (() => {
  "use strict";
  const storagePrefix = "widin:consulting-workbook:robot-supplier-";
  const supplierNames = {
  "current": "기존 구축 공급사(업체명 확인)",
  "ls": "LS티라유텍",
  "yujin": "유진로봇",
  "yc": "영창로보테크 + HD현대로보틱스",
  "rainbow": "레인보우로보틱스",
  "doosan": "두산로보틱스",
  "neuro": "뉴로메카",
  "sambo": "삼보테크놀로지",
  "point": "포인트",
  "roboe": "로보에테크놀로지",
  "thira": "티라로보틱스"
};
  const candidates = {
  "material": [
    "current",
    "ls",
    "yujin"
  ],
  "cut": [
    "yc",
    "rainbow",
    "doosan"
  ],
  "centerless": [
    "yc",
    "neuro",
    "rainbow"
  ],
  "multigrind": [
    "yc",
    "neuro",
    "doosan"
  ],
  "cnc": [
    "yc",
    "rainbow",
    "neuro",
    "doosan"
  ],
  "wash": [
    "yc",
    "sambo",
    "point"
  ],
  "edge": [
    "sambo",
    "yc",
    "point"
  ],
  "pvd": [
    "yc",
    "sambo",
    "ls"
  ],
  "inspection": [
    "doosan",
    "sambo",
    "rainbow"
  ],
  "mark": [
    "current",
    "doosan",
    "sambo"
  ],
  "pack": [
    "roboe",
    "yc",
    "doosan"
  ],
  "outsource": [
    "ls",
    "yujin",
    "thira"
  ],
  "amr": [
    "current",
    "yujin",
    "thira",
    "ls"
  ]
};
  const criteria = [
    { key: "technical", label: "공정 기술·품질", weight: 30 },
    { key: "references", label: "유사 실적·PoC", weight: 25 },
    { key: "integration", label: "기존 자산·데이터", weight: 20 },
    { key: "operations", label: "구축·안전·유지보수", weight: 15 },
    { key: "handover", label: "문서·운영 지속성", weight: 10 },
  ];

  function recordKey(process, candidate, field) {
    return storagePrefix + process + "-" + candidate + ":" + field;
  }

  function evaluate(process, candidate, read) {
    const values = Object.fromEntries(["lead", "scope-detail", "scope", "poc", "evidence", "action"]
      .map(key => [key, read(key).trim()]));
    const scores = criteria.map(criterion => {
      const value = read(criterion.key).trim();
      const parsed = Number(value);
      return value !== "" && Number.isInteger(parsed) && parsed >= 0 && parsed <= criterion.weight ? parsed : null;
    });
    const complete = scores.every(score => score !== null);
    const total = complete ? scores.reduce((sum, score) => sum + score, 0) : null;
    const qualified = complete && values.lead !== "" && values["scope-detail"] !== "" &&
      values.scope === "동일 신규 범위 및 책임 확인" && values.poc === "PoC 기술·안전·품질 통과";
    return { process, candidate, name: supplierNames[candidate], values, scores, complete, total, qualified, rank: null };
  }

  function rankGroup(results) {
    for (const result of results) result.rank = null;
    const ranked = results.filter(result => result.qualified).sort((a, b) => b.total - a.total);
    if (ranked.length > 1) {
      ranked.forEach((result, index) => {
        result.rank = index && result.total === ranked[index - 1].total ? ranked[index - 1].rank : index + 1;
      });
    }
    return ranked;
  }

  function readProcess(process, readStorage) {
    const results = candidates[process].map(candidate =>
      evaluate(process, candidate, field => readStorage(recordKey(process, candidate, field))));
    const ranked = rankGroup(results);
    return { process, results, ranked };
  }

  return { storagePrefix, supplierNames, candidates, criteria, evaluate, rankGroup, readProcess };
})();
