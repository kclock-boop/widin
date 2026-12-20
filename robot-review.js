(() => {
  const capacity = document.querySelector('[data-record="robot-capacity"]');
  if (!capacity) return;
  const fmt = new Intl.NumberFormat('ko-KR', {maximumFractionDigits:2});
  function numeric(key) {
    const field=capacity.querySelector('[data-work-field="'+key+'"]');
    if (!field.value || !field.validity.valid || !Number.isFinite(field.valueAsNumber)) return null;
    const n=field.valueAsNumber;
    return n>=0?n:null;
  }
  function capacityState() {
    const calc=(peakKey,cycleKey,availabilityKey,minutes)=>{
      const peak=numeric(peakKey),cycle=numeric(cycleKey),availability=numeric(availabilityKey);
      if(cycle===null||cycle<=0||availability===null||availability<=0||availability>100)return {rate:null,count:null};
      const rate=minutes/cycle*(availability/100);
      const count=peak===null?null:Math.ceil(peak/rate);
      return {rate,count};
    };
    const pick=calc('peak-picks','pick-cycle','pick-availability',3600);
    const amr=calc('peak-missions','mission-cycle','amr-availability',60);
    document.querySelector('[data-pick-rate]').textContent=pick.rate===null?'미산출':fmt.format(pick.rate)+' 건/h';
    document.querySelector('[data-amr-rate]').textContent=amr.rate===null?'미산출':fmt.format(amr.rate)+' 건/h';
    document.querySelector('[data-pick-count]').textContent=pick.count===null?'필요 대수 미산출':'수요 기준 필요 대수 '+pick.count+'대 (검토용)';
    document.querySelector('[data-amr-count]').textContent=amr.count===null?'필요 대수 미산출':'수요 기준 필요 대수 '+amr.count+'대 (검토용)';
    return {pick,amr};
  }
  document.addEventListener('input',event=>{if(event.target.closest('[data-record="robot-capacity"]'))capacityState();});
  window.addEventListener('pageshow',capacityState);
  window.addEventListener('storage',event=>{if(event.key===null||event.key.startsWith('widin:consulting-workbook:robot-'))capacityState();});
  document.querySelector('[data-robot-export]')?.addEventListener('click',()=>{
    const c=capacityState();
    const fields=[
      ['로봇 피크 작업 요청량','peak-picks','건/h'],['로봇 작업 사이클','pick-cycle','초'],['로봇 가용 비율','pick-availability','%'],
      ['AMR 피크 운반 요청량','peak-missions','건/h'],['AMR 운반 사이클','mission-cycle','분'],['AMR 가용 비율','amr-availability','%']
    ];
    const rows=[['검토 항목','단위','값'],...fields.map(([label,key,unit])=>[label,unit,capacity.querySelector('[data-work-field="'+key+'"]').value]),
      ['로봇 유효 처리능력','건/h',c.pick.rate],['로봇 필요 대수','대',c.pick.count],
      ['AMR 유효 처리능력','건/h',c.amr.rate],['AMR 필요 대수','대',c.amr.count]];
    const cell=value=>{const text=String(value??'');return '"'+(/^[\s]*[=+\-@]/u.test(text)?"'"+text:text).replaceAll('"','""')+'"';};
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    link.download='위딘_로봇_처리용량_검토.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  });
  capacityState();
})();

