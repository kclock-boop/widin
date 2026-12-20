// Client-side editable PPTX export from the same presentation model as the web viewer.
window.widinExecutivePptx = (() => {
  const W = 13.333333;
  const H = 7.5;
  const palette = { navy:"173C5A", blue:"245987", teal:"126F60", ink:"213D51", gray:"547387", pale:"EFF5F9", line:"C8DBE5", ochre:"916125", white:"FFFFFF" };
  const fontFace = "Malgun Gothic";
  const statusColor = { reviewed:palette.teal, recorded:"2A6091", empty:"EDF1F4" };
  async function coverPhoto() {
    try {
      const response = await fetch("assets/widin-headquarters.jpg");
      if (!response.ok) return "";
      return await new Promise((resolve, reject) => {
        response.blob().then(blob => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        }, reject);
      });
    } catch { return ""; }
  }
  function text(slide, value, x, y, w, h, options = {}) {
    slide.addText(String(value ?? ""), { x, y, w, h, fontFace, fontSize:17, color:palette.ink,
      margin:0, valign:"top", breakLine:false, fit:"shrink", ...options });
  }
  function rect(slide, x, y, w, h, color) {
    slide.addShape("rect", { x, y, w, h, line:{color, transparency:100}, fill:{color} });
  }
  function heading(slide, data) {
    text(slide,data.title,.60,.36,12.1,.64,{fontSize:31,bold:true,color:palette.navy,objectName:"Title"});
    text(slide,data.subtitle,.62,1.04,12.05,.35,{fontSize:15,color:palette.gray,objectName:"Subtitle"});
  }
  function footer(slide, data, position, length) {
    text(slide, data.footer + " · " + data.notice, .62,7.12,10.7,.20,
      {fontSize:10,color:data.example ? palette.ochre : palette.gray,objectName:"Source"});
    text(slide,String(position + 1).padStart(2,"0") + " / " + length,11.65,7.12,1.05,.20,
      {fontSize:10,color:palette.gray,align:"right"});
  }
  function cover(slide, data, image) {
    slide.background = {color:palette.navy};
    if (image) slide.addImage({ data:image, x:0,y:0,w:W,h:3.7,altText:"위딘 창원 본사 회사소개 전경" });
    else rect(slide,0,0,W,3.7,palette.blue);
    rect(slide,0,3.7,W,H-3.7,palette.navy);
    text(slide,"2026년 경남형 스마트공장 컨설팅지원사업",.66,4.05,12,.34,{fontSize:16,color:"D8EAF5"});
    text(slide,data.title,.62,4.44,12.1,1.15,{fontSize:39,bold:true,color:palette.white,objectName:"Title"});
    text(slide,data.subtitle,.66,5.65,12,.48,{fontSize:22,bold:true,color:"D8EAF5"});
    text(slide,"수행기록 기간  " + data.period + " · 컨설턴트  " + data.consultants,.66,6.26,12,.45,{fontSize:14,color:"D8EAF5"});
    text(slide,data.status,.66,6.78,12,.35,{fontSize:14,bold:true,color:data.example?"FFE1AA":"D8EAF5"});
    slide.addNotes("위딘 본사 사진: 기존 위딘 대시보드 회사소개 전경 자료. " + data.status);
  }
  function panels(slide, data) {
    const notes = [];
    for (const [i, panel] of data.panels.entries()) {
      const x = .62 + i * 6.20, w = data.panels.length === 1 ? 12.08 : 5.89;
      rect(slide,x,1.62,w,.045,i===0 ? palette.blue : palette.teal);
      text(slide,panel.heading,x,1.82,w,.61,{fontSize:21,bold:true,color:palette.navy,objectName:"Panel heading "+(i+1)});
      text(slide,panel.text,x,2.53,w,3.72,
        {fontSize:18,color:panel.missing ? palette.ochre : palette.ink,bold:panel.missing,paraSpaceAfterPt:5,objectName:"Editable content "+(i+1)});
      const source = panel.source + (panel.text.endsWith("…") ? " · 원문은 발표자 노트·최종 보고서" : "");
      text(slide,source,x,6.45,w,.48,{fontSize:10.5,color:palette.gray,objectName:"Panel source "+(i+1)});
      notes.push(panel.heading + "\n" + panel.source + "\n" + panel.fullText);
    }
    slide.addNotes(notes.join("\n\n") + "\n\n" + data.notice);
  }
  function metrics(slide, data) {
    data.metrics.forEach((metric,i) => {
      const x=.62+i*4.14, w=3.88;
      rect(slide,x,1.64,w,1.42,palette.pale);
      rect(slide,x,1.64,.07,1.42,palette.blue);
      text(slide,metric.value,x+.19,1.84,w-.38,.61,{fontSize:32,bold:true,color:palette.navy});
      text(slide,metric.label,x+.19,2.56,w-.38,.33,{fontSize:15,color:palette.gray});
    });
    data.progress.forEach((entry,i) => {
      const x=.62+i*1.033, color=statusColor[entry.status];
      rect(slide,x,3.42,.93,.59,color);
      text(slide,entry.number+"회",x+.06,3.60,.81,.23,{fontSize:12,bold:true,align:"center",color:entry.status==="empty"?palette.gray:palette.white});
    });
    [["reviewed","검토·제출 표시"],["recorded","기록 입력"],["empty","미입력"]].forEach(([key,label],i) => {
      const x=.62+i*2.25;
      rect(slide,x,4.26,.18,.18,statusColor[key]);
      text(slide,label,x+.27,4.20,1.9,.27,{fontSize:12,color:palette.gray});
    });
    text(slide,"확인된 입력 근무시간  "+data.hours,.62,4.84,5.85,.55,{fontSize:18,bold:true,color:palette.navy});
    text(slide,"수행기록 기간  "+data.period,6.80,4.84,5.90,.55,{fontSize:17,color:palette.navy});
    rect(slide,.62,5.64,12.08,.92,"EAF4F1");
    rect(slide,.62,5.64,.055,.92,palette.teal);
    text(slide,data.dataAlert,.81,5.84,11.72,.55,{fontSize:16,bold:true,color:palette.teal});
    slide.addNotes("회차별 실제 저장값을 기준으로 입력 및 검토 표시를 집계. 근무시간은 날짜와 종료>시작 시각이 확인된 회차의 합계. " + data.notice);
  }
  function timeline(slide, data) {
    data.groups.forEach((group,i) => {
      const x=.62+i*4.14,w=3.87;
      text(slide,group.title,x,1.62,w,.44,{fontSize:17,bold:true,color:palette.navy});
      rect(slide,x,2.11,w,.035,palette.blue);
      group.rows.forEach((row,j) => {
        const y=2.28+j*1.09;
        rect(slide,x,y,.045,.88,statusColor[row.reviewed?"reviewed":row.recorded?"recorded":"empty"]);
        text(slide,row.number+"회차  "+row.title,x+.14,y+.02,w-.2,.59,{fontSize:14.5,bold:true,color:palette.navy});
        text(slide,row.date+" · "+row.status,x+.14,y+.66,w-.2,.25,{fontSize:11.5,color:palette.gray});
        rect(slide,x,y+.97,w,.012,palette.line);
      });
    });
    slide.addNotes("수행계획 주제는 대시보드 개정 12회차 계획이며 날짜와 상태는 선택한 실제/가상 입력값에서 자동 반영. "+data.notice);
  }
  async function create(model) {
    const pptx = new PptxGenJS();
    pptx.layout = "LAYOUT_WIDE";
    pptx.author = "㈜위딘 스마트공장 컨설팅";
    pptx.title = model.title;
    pptx.subject = model.subtitle;
    pptx.lang = "ko-KR";
    pptx.theme = { headFontFace:fontFace,bodyFontFace:fontFace,lang:"ko-KR" };
    pptx.defineSlideMaster({title:"WIDIN_BODY",background:{color:palette.white},objects:[
      {rect:{x:.62,y:7.00,w:12.08,h:.012,line:{color:palette.line,transparency:100},fill:{color:palette.line}}}
    ]});
    const photo = await coverPhoto();
    for (const [i,data] of model.slides.entries()) {
      const slide = data.type==="cover" ? pptx.addSlide() : pptx.addSlide({masterName:"WIDIN_BODY"});
      if (data.type==="cover") cover(slide,data,photo);
      else {
        heading(slide,data);
        if(data.type==="panels") panels(slide,data);
        else if(data.type==="metrics") metrics(slide,data);
        else if(data.type==="timeline") timeline(slide,data);
        footer(slide,data,i,model.slides.length);
      }
    }
    const output = await pptx.write({outputType:"blob",compression:true});
    return output instanceof Blob ? output : new Blob([output], {type:"application/vnd.openxmlformats-officedocument.presentationml.presentation"});
  }
  return { create };
})();
