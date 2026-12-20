// Editable Open XML document export, entirely within the browser.
window.widinReportDocx = (() => {
  const encoder = new TextEncoder();
  const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const word = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
  const relationships = "http://schemas.openxmlformats.org/package/2006/relationships";
  const officeRelationships = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const escape = value => String(value ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  function textRun(value, bold = false, white = false) {
    const properties = (bold ? "<w:b/>" : "") + (white ? '<w:color w:val="FFFFFF"/>' : "");
    const text = String(value ?? "").split(/\r\n|\r|\n/).map(line =>
      '<w:t xml:space="preserve">' + escape(line) + "</w:t>").join("<w:br/>");
    return "<w:r>" + (properties ? "<w:rPr>" + properties + "</w:rPr>" : "") + text + "</w:r>";
  }
  function paragraph(value, style = "Normal", bold = false, white = false) {
    return '<w:p><w:pPr><w:pStyle w:val="' + style + '"/></w:pPr>' + textRun(value, bold, white) + "</w:p>";
  }
  function tableXml(item) {
    const allRows = item.headers ? [item.headers, ...item.rows] : item.rows;
    const count = allRows[0].length;
    const widths = count === 2 && !item.headers ? [2500, 6850] : Array.from({length:count}, () => Math.floor(9350/count));
    const grid = widths.map(width => '<w:gridCol w:w="' + width + '"/>').join("");
    const rows = allRows.map((cells, index) => {
      const header = Boolean(item.headers && index === 0);
      const cellsXml = cells.map((value, i) => {
        const label = !item.headers && i === 0;
        const shade = header ? "245987" : label ? "EDF4F8" : "";
        return '<w:tc><w:tcPr><w:tcW w:w="' + widths[i] + '" w:type="dxa"/>' +
          (shade ? '<w:shd w:fill="' + shade + '"/>' : "") + "</w:tcPr>" +
          paragraph(value, "TableText", header || label, header) + "</w:tc>";
      }).join("");
      return "<w:tr>" + (header ? "<w:trPr><w:tblHeader/></w:trPr>" : "") + cellsXml + "</w:tr>";
    }).join("");
    const borders = ["top", "left", "bottom", "right", "insideH", "insideV"].map(side =>
      '<w:' + side + ' w:val="single" w:sz="5" w:color="C8D9E3"/>').join("");
    return '<w:tbl><w:tblPr><w:tblW w:w="9350" w:type="dxa"/><w:tblBorders>' + borders +
      '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="90" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' +
      grid + "</w:tblGrid>" + rows + "</w:tbl>";
  }
  function documentXml(model) {
    const sections = model.sections.map(section => paragraph(section.heading, "Heading1") + section.items.map(item =>
      item.type === "table" ? tableXml(item) + paragraph("", "Spacer") :
        (item.label ? paragraph(item.label, "Heading2") : "") + paragraph(item.value)).join("")).join("");
    return declaration + '<w:document xmlns:w="' + word + '" xmlns:r="' + officeRelationships + '"><w:body>' +
      paragraph(model.title, "Title") + paragraph(model.subtitle, "Subtitle") + sections +
      paragraph(model.footer || "자동작성 검토용 초안 · 실제 증빙 기준 · 제출 전 확인", "Subtitle") +
      '<w:sectPr>' + (model.footer ? '<w:headerReference w:type="default" r:id="rId2"/>' : "") +
      '<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1278" w:bottom="1134" w:left="1278" w:header="425" w:footer="425" w:gutter="0"/></w:sectPr></w:body></w:document>';
  }
  function stylesXml() {
    const font = '<w:rFonts w:ascii="Malgun Gothic" w:hAnsi="Malgun Gothic" w:eastAsia="Malgun Gothic"/>';
    function style(id, name, size, color, after, before = 0, bold = false, keep = false) {
      return '<w:style w:type="paragraph" w:styleId="' + id + '"><w:name w:val="' + name + '"/>' +
        (id === "Normal" ? "" : '<w:basedOn w:val="Normal"/>') +
        '<w:pPr>' + (keep ? "<w:keepNext/>" : "") +
        '<w:spacing w:before="' + before + '" w:after="' + after + '" w:line="300" w:lineRule="auto"/></w:pPr>' +
        '<w:rPr>' + font + (bold ? "<w:b/>" : "") + '<w:color w:val="' + color +
        '"/><w:sz w:val="' + size + '"/><w:szCs w:val="' + size + '"/></w:rPr></w:style>';
    }
    return declaration + '<w:styles xmlns:w="' + word + '">' +
      style("Normal", "Normal", 21, "243D50", 80) +
      style("Title", "Title", 34, "173F5A", 100, 0, true, true) +
      style("Subtitle", "Subtitle", 20, "527085", 160) +
      style("Heading1", "Heading 1", 26, "1E5474", 100, 220, true, true) +
      style("Heading2", "Heading 2", 22, "215670", 60, 100, true, true) +
      style("TableText", "Table Text", 19, "243D50", 0) +
      style("Spacer", "Spacer", 10, "243D50", 30) + "</w:styles>";
  }

  // Open Packaging Convention uses ZIP. Store entries uncompressed to keep the
  // export independent of third-party scripts and available offline.
  const crcTable = Array.from({length:256}, (_, value) => {
    let crc = value;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    return crc >>> 0;
  });
  function checksum(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
    return (crc ^ 0xffffffff) >>> 0;
  }
  function zip(files) {
    const chunks = [];
    const central = [];
    let offset = 0;
    let directorySize = 0;
    for (const [filename, text] of files) {
      const name = encoder.encode(filename);
      const data = encoder.encode(text);
      const crc = checksum(data);
      const local = new Uint8Array(30);
      const l = new DataView(local.buffer);
      l.setUint32(0, 0x04034b50, true);
      l.setUint16(4, 20, true);
      l.setUint16(12, 33, true);
      l.setUint32(14, crc, true);
      l.setUint32(18, data.length, true);
      l.setUint32(22, data.length, true);
      l.setUint16(26, name.length, true);
      chunks.push(local, name, data);
      const index = new Uint8Array(46);
      const c = new DataView(index.buffer);
      c.setUint32(0, 0x02014b50, true);
      c.setUint16(4, 20, true);
      c.setUint16(6, 20, true);
      c.setUint16(14, 33, true);
      c.setUint32(16, crc, true);
      c.setUint32(20, data.length, true);
      c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true);
      c.setUint32(42, offset, true);
      central.push(index, name);
      directorySize += index.length + name.length;
      offset += local.length + name.length + data.length;
    }
    const end = new Uint8Array(22);
    const e = new DataView(end.buffer);
    e.setUint32(0, 0x06054b50, true);
    e.setUint16(8, files.length, true);
    e.setUint16(10, files.length, true);
    e.setUint32(12, directorySize, true);
    e.setUint32(16, offset, true);
    return new Blob([...chunks, ...central, end], { type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  function create(model) {
    const headerType = model.footer ? '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>' : "";
    const headerRelation = model.footer ? '<Relationship Id="rId2" Type="' + officeRelationships + '/header" Target="header1.xml"/>' : "";
    const files = [
      ["[Content_Types].xml", declaration + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' + headerType + '</Types>'],
      ["_rels/.rels", declaration + '<Relationships xmlns="' + relationships + '"><Relationship Id="rId1" Type="' + officeRelationships + '/officeDocument" Target="word/document.xml"/></Relationships>'],
      ["word/_rels/document.xml.rels", declaration + '<Relationships xmlns="' + relationships + '"><Relationship Id="rId1" Type="' + officeRelationships + '/styles" Target="styles.xml"/>' + headerRelation + '</Relationships>'],
      ["word/document.xml", documentXml(model)],
      ["word/styles.xml", stylesXml()]
    ];
    if (model.footer) files.push(["word/header1.xml", declaration + '<w:hdr xmlns:w="' + word + '">' +
      paragraph("교육용 가상 예시 · 제출용 자료 아님", "TableText", true) + "</w:hdr>"]);
    return zip(files);
  }
  return { create };
})();
