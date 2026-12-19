/* Progressive enhancement of the existing tracker. No external runtime dependencies. */
(function(){
  'use strict';
  const C=window.TrainingCore;if(!C)return;
  const $=id=>document.getElementById(id),esc=escapeHtml;
  let planActual=false,trendKey='',trendMetric='reps',editor=null,previousFocus=null;
  const equipmentNames={bodyweight:'徒手',dumbbell:'哑铃',barbell:'杠铃',band:'弹力带',bench:'训练凳',support:'稳固支撑','pull-up-bar':'单杠','parallel-bars':'双杠','parallel-pull-up-bar':'对握单杠',cable:'拉力器',machine:'器械',other:'其他'};
  let muscleFilter='',equipmentFilter='',typeFilter='';
  const lib=()=>getExerciseLibrary();
  const actionFor=key=>lib().find(a=>a.exerciseKey===key);
  const notify=message=>{if($('te-status'))$('te-status').textContent=message;else alert(message);};
  function backup(){C.persistBackup(localStorage,Object.keys(localStorage));}
  function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function refresh(){renderPlanMap();renderStats();renderSessionCard();renderSavedEntries();}
  let historyDock,planMapDock;
  function refreshHistory(){historyDock?.sync();renderStats();renderSavedEntries();}
  function selectViewTab(button,dock){
    for(const tab of button.closest('.view-switch').querySelectorAll('.view-tab')){
      const active=tab===button;
      tab.classList.toggle('active',active);
      tab.setAttribute('aria-pressed',String(active));
      if(active)tab.setAttribute('aria-current','page');
      else tab.removeAttribute('aria-current');
    }
    dock.sync({animate:true});
  }
  function selectPlanMapView(button){
    selectViewTab(button,planMapDock);
    planActual=button.dataset.value==='actual';
    renderPlanMap();
  }
  function selectHistoryView(button){
    const stats=$('te-statistics'),showStats=button.dataset.value==='stats';
    selectViewTab(button,historyDock);
    $('te-logs').hidden=showStats;
    stats.hidden=!showStats;
    if(showStats)renderStats();
  }
  // One half of each anatomical view. Paired regions share a single hit target
  // and tab stop, even when drawn as several separate muscle bellies.
  const figureOutline = [
    'M150 9 C130 9 121 21 122 43 Q117 40 120 52 Q121 59 126 60 L131 72',
    'L130 85 Q127 91 114 96 L93 102 C69 100 56 110 53 132 L52 148',
    'C46 162 43 179 43 191 L39 204 C29 218 29 232 27 246 L20 273',
    'C18 280 10 288 9 295 L4 309 Q5 315 10 309 L15 300',
    'L13 318 L14 331 Q18 335 19 328 L20 313 L21 336 Q24 341 27 336 L27 314',
    'L30 333 Q33 336 35 331 L34 312 L38 326 Q42 330 43 324 L40 304',
    'C40 295 35 287 38 278 L53 247 Q66 222 65 211 C69 199 76 190 79 176',
    'Q82 164 82 156 Q84 176 92 191 L98 221 Q99 230 94 245 L88 267',
    'C79 292 76 328 78 349 Q80 372 88 397 L92 420 Q91 429 94 443',
    'C94 459 87 476 92 500 L101 549 Q103 556 101 563 L96 574',
    'L85 583 Q80 589 87 591 Q100 595 114 592 C123 590 119 585 120 580',
    'Q125 574 123 564 L121 554 C121 531 136 502 134 478 L127 446',
    'Q131 432 129 419 L134 395 C142 373 146 345 147 319 Q147 314 150 313'
  ].join(' ');
  const frontRegions = {
    trapezius:'M128 90 Q111 99 96 103 L135 108Z',
    deltoids:'M91 104 C68 101 56 114 55 133 L54 149 Q62 141 76 136 C89 130 89 115 91 104Z',
    chest:'M147 115 Q130 108 96 105 C93 122 89 132 79 139 Q86 143 94 157 C104 170 130 167 144 157 Q150 150 147 115Z',
    biceps:'M75 138 C66 141 59 155 55 171 Q52 187 58 199 C70 193 77 178 80 159 Q81 147 75 138Z M53 152 Q60 144 64 144 C54 160 50 175 51 191 L45 200 Q44 174 53 152Z',
    triceps:'M78 174 Q76 194 64 204 L63 197 Q71 191 78 174Z',
    forearm:'M48 191 C34 210 30 219 29 244 L22 272 C36 246 54 221 48 191Z M52 197 Q57 201 62 208 C63 226 47 240 37 270 L35 277 L27 275 Q42 241 52 197Z M60 230 Q56 241 42 266 L48 246Z',
    serratus:'M84 151 L98 162 L109 169 L97 175 Q88 166 84 151Z M90 171 L100 176 L112 174 L101 188 Q93 181 90 171Z M95 186 L103 190 L115 183 L106 201Z M101 199 L107 203 L117 195 L110 214Z',
    abs:'M147 164 Q139 163 122 171 C116 175 118 185 120 188 Q131 183 147 184Z M147 188 Q131 187 120 192 L121 210 Q137 206 147 208Z M147 212 Q136 210 121 214 Q120 226 124 233 Q136 229 147 232Z M147 236 Q136 233 124 237 C126 259 134 277 145 286 Q149 270 147 236Z',
    obliques:'M111 170 L119 169 Q109 185 118 205 L118 221 C119 236 124 250 129 265 L100 244 Q105 229 100 210 L97 199 L111 217 L115 209 L104 188Z M99 249 L132 273 L140 290 Q119 277 99 249Z',
    'hip-flexors':'M96 249 Q104 266 119 280 L112 298 L93 273Z M90 269 Q93 297 87 320 L82 331 Q82 295 90 269Z',
    adductors:'M122 283 Q137 294 146 314 Q145 340 137 363 Q134 328 114 302Z M121 310 C135 329 138 357 135 377 L128 398 C130 362 128 345 121 310Z',
    quadriceps:'M98 287 C111 296 121 321 119 345 C118 366 109 391 112 408 C95 391 92 359 94 332 Q94 308 98 287Z M92 303 C89 338 88 376 102 407 Q91 402 86 385 C77 352 80 330 92 303Z M122 342 C122 362 112 391 115 405 Q121 417 127 411 Q131 406 127 386Z M94 278 C117 303 130 348 130 374 Q126 330 94 278Z',
    calves:'M121 448 C140 481 130 507 121 524 Q122 487 116 473Z M99 450 Q88 474 95 501 L103 539Z',
    tibialis:'M103 447 C111 458 111 493 111 511 L109 552 C103 520 96 474 103 447Z M114 459 Q123 483 117 529 L114 549Z'
  };
  const backRegions = {
    trapezius:'M148 76 L133 76 C132 94 116 97 92 104 Q100 114 121 125 L131 152 Q137 170 148 184Z',
    deltoids:'M89 104 Q55 104 55 141 Q70 132 86 127 L103 118Z',
    'upper-back':'M107 120 L84 131 Q92 141 122 149 L118 130Z M83 135 L124 154 Q131 170 143 185 Q124 175 107 161 Q93 149 83 148Z M85 153 C104 159 121 185 146 190 C137 212 117 222 103 235 L96 195 C89 179 85 168 85 153Z',
    triceps:'M75 134 C59 140 51 153 49 175 L45 198 Q53 183 62 179 Q72 159 75 134Z M78 137 C86 158 72 190 63 201 Q65 190 66 181 L71 163Z M60 183 Q59 195 55 203 L50 202Z',
    forearm:'M45 200 Q34 209 31 229 L22 272 L32 244 Q43 218 45 200Z M51 207 C50 231 35 244 26 274 L33 276 Q41 250 51 236 Q59 219 51 207Z M58 205 Q70 216 43 258 L55 232Z',
    'lower-back':'M147 197 C142 211 124 222 115 230 Q120 243 133 257 L147 277Z M103 238 L112 232 L123 254 Q111 248 101 248Z',
    gluteal:'M98 251 C114 248 131 258 145 279 L147 301 Q136 319 116 314 Q96 310 87 296 Q89 267 98 251Z M90 299 Q103 315 126 318 Q99 325 86 309Z',
    adductors:'M142 312 L134 319 Q130 340 134 365 Q144 345 145 309Z',
    quadriceps:'M84 311 C78 342 82 381 94 401 L98 390 C88 358 86 329 92 319Z',
    hamstring:'M97 320 L119 321 C112 348 102 380 103 415 Q97 394 92 371 Q88 343 97 320Z M123 321 L132 318 C128 343 122 365 124 388 L125 416 Q108 386 111 371Z M129 348 Q139 362 129 394 L127 375Z',
    calves:'M103 437 Q94 450 92 475 Q92 495 104 500 C111 489 113 455 103 437Z M119 436 Q131 458 132 478 Q133 505 115 512 C111 493 111 454 119 436Z M96 499 Q106 506 108 521 L109 549Z M128 504 Q118 531 117 550 L115 520Z'
  };
  const frontDetail = 'M131 72 Q143 85 150 84 M129 82 L143 107 L148 110 M95 107 Q108 103 126 109 M95 158 Q117 171 143 154 M82 145 Q105 154 129 147 M64 160 Q58 176 61 186 M35 278 L29 299 M33 297 L35 309 M22 284 L17 295 M105 258 Q123 280 137 305 M105 312 Q113 345 105 372 M99 414 Q111 409 120 417 L116 432 Q108 437 103 431Z M95 426 Q96 437 103 445 M123 427 L116 447 M106 445 L113 479 M106 554 L101 575 L94 582 M116 555 L114 578 M93 591 L96 587 M100 592 L103 585 M108 592 L109 585';
  const backDetail = 'M131 74 Q139 68 150 69 M131 86 L144 105 M113 114 Q132 119 140 130 M90 163 Q110 185 131 189 M101 241 L122 236 M54 205 L59 205 M22 280 L17 307 M28 282 L25 307 M33 282 L34 305 M97 273 Q116 264 136 277 M118 318 Q106 363 105 396 M99 403 L106 429 L116 439 M125 413 L116 426 L101 443 M107 501 L111 552 M112 552 L107 576 Q110 585 118 578 M99 569 L96 584';

  const groupColors=['#83cbb3','#38a689','#08745e'];
  const auxiliaryColor='#b0e3d6',unknownColor='#839ab4';
  function muscleFill({primary,secondary},planned){
    if(!primary) return secondary ? auxiliaryColor : unknownColor;
    return groupColors[planned || primary>=8 ? 2 : primary>=4 ? 1 : 0];
  }
  function pairedPath(d){
    return `<path d="${d}"/><path transform="translate(300 0) scale(-1 1)" d="${d}"/>`;
  }
  function bodySVG({muscles,planned,back,selected}){
    const regions=back?backRegions:frontRegions;
    const groups=Object.entries(regions).filter(([key])=>muscles[key]).map(([key,d])=>
      `<g data-muscle="${key}" tabindex="0" role="button" aria-pressed="${selected===key}" aria-label="${esc(C.REGIONS[key])}" fill="${muscleFill(muscles[key],planned)}"><title>${esc(C.REGIONS[key])}</title>${pairedPath(d)}</g>`);
    return `<svg class="te-body" viewBox="0 0 300 600" role="group" aria-label="${back?'背面':'正面'}${planned?'计划涉及':'实际训练'}肌肉图" stroke-linejoin="round" stroke-linecap="round">
      <g fill="#e1e8ef" stroke="#acbccc" stroke-width="1.4">${pairedPath(figureOutline)}</g>
      <g stroke="#f8fafc" stroke-width="2">${groups.join('')}</g>
      <g fill="none" stroke="#2e475c" stroke-opacity=".26" stroke-width="1.35" pointer-events="none">
        ${pairedPath(back?backDetail:frontDetail)}
        <path d="${back?'M150 89V255 M150 279V302':'M150 121V145 M150 206v4'}"/>
      </g></svg>`;
  }
  function showMuscleSide(root){
    const map=root._teMap;
    map.back=!map.back;
    root.querySelector('.te-body').outerHTML=bodySVG(map);
    root.querySelector('[data-te="flip"]').textContent=map.back?'查看正面':'查看背面';
  }
  function selectMuscle(target){
    const root=target.closest('#te-plan-map,#te-statistics'),key=target.dataset.muscle;
    const map=root?._teMap;
    if(!map?.muscles[key])return;
    map.selected=key;
    if(!(key in (map.back?backRegions:frontRegions))) showMuscleSide(root);
    for(const el of root.querySelectorAll('[data-muscle]')){
      const active=el.dataset.muscle===key;
      el.setAttribute('aria-pressed',String(active));
      if(active && el.tagName==='BUTTON'){
        const list=el.parentElement;
        const delta=el.getBoundingClientRect().top-list.getBoundingClientRect().top;
        if(delta<0 || delta+el.offsetHeight>list.clientHeight) list.scrollTop+=delta-(list.clientHeight-el.offsetHeight)/2;
      }
    }
    root.querySelector('.te-trace').outerHTML=traceHTML(map);
  }
  function mapHTML(root,data,planned=false){
    // TrainingCore initializes all regions. Keep one filtered view for the
    // diagram, list, legend and drill-down. Older logs may lack a set count.
    const ordered=Object.entries(data.muscles)
      .filter(([,m])=>m.primary>0 || m.secondary>0 || m.unknown>0)
      .sort(([,a],[,b])=>b.primary-a.primary || b.secondary-a.secondary);
    if(!ordered.length){
      root._teMap=null;
      return `<div class="te-empty">${planned?'当天计划暂无涉及的肌群':'暂无可统计的肌群'}</div>`;
    }
    const muscles=Object.fromEntries(ordered),previous=root._teMap;
    const selected=muscles[previous?.selected]?previous.selected:null;
    const front=ordered.some(([key])=>key in frontRegions),rear=ordered.some(([key])=>key in backRegions);
    const back=rear && (!front || !!previous?.back);
    const map=root._teMap={muscles,planned,back,selected};
    const buttons=ordered.map(([key,m])=>{
      const value=planned?(m.primary?'主练':'辅助'):[
        m.primary && `${m.primary}主`,m.secondary && `${m.secondary}辅`,m.unknown && '组数未详'
      ].filter(Boolean).join(' / ');
      return `<button type="button" data-muscle="${key}" aria-pressed="${selected===key}"><span>${esc(C.REGIONS[key])}</span><span>${value}</span></button>`;
    }).join('');
    const colors=new Set(ordered.map(([,m])=>muscleFill(m,planned)));
    const legend=planned?[[groupColors[2],'主练'],[auxiliaryColor,'辅助']]:
      [[groupColors[0],'1–3'],[groupColors[1],'4–7'],[groupColors[2],'8+'],[auxiliaryColor,'仅辅助'],[unknownColor,'组数未详']];
    const flip=front&&rear?`<button class="mini-btn" data-te="flip">查看${back?'正面':'背面'}</button>`:'';
    return `<div class="te-map-tools">${flip}
      <div class="te-legend" aria-label="${planned?'计划涉及':'主练组数'}">${legend.filter(([color])=>colors.has(color)).map(([color,label])=>`<span><i style="background:${color}"></i>${label}</span>`).join('')}</div></div>
      <div class="te-map-layout">${bodySVG(map)}<div class="te-list-frame"><div class="te-muscle-list">${buttons}</div></div></div>
      ${traceHTML(map)}`;
  }
  function traceHTML({muscles,selected}){
    if(!selected) return '<div class="te-trace"></div>';
    const rows=muscles[selected].rows,unique=Array.from(new Map(rows.map(r=>[r.date+':'+r.exerciseKey+':'+r.role,r])).values());
    return `<div class="te-trace"><b>${esc(C.REGIONS[selected])}</b>${unique.map(r=>`<button data-te="trace" data-date="${r.date||''}" data-key="${esc(r.exerciseKey)}">${esc(r.date||'计划')} · ${esc(r.name)} · ${r.role==='primary'?'主练':'辅助'}</button>`).join('')}</div>`;
  }
  function renderPlanMap(){
    const root=$('te-plan-map');if(!root)return;
    const day=getPlanDays()[activePlanDay],date=day?getDateForPlanDayInCurrentWeek(day.day,activePlanDay):C.dayKey(new Date());
    let data;
    if(planActual)data=C.stats(getDailyLogs(),lib(),{from:date,to:date});
    else{
      const noteOnly=getPlanDayType(day)==='note_only';
      const entries=C.list(day?.items)
        .filter(text=>!/^\s*(?:记录|热身[：:])/.test(text) && (!noteOnly || isTrackablePlanProgressItemText(text)))
        .flatMap(text=>String(text).split(/[+＋]/).filter(Boolean))
        .map((part,i)=>{
          const action=getExerciseActionForPlanItem(part.split('或')[0]);
          return {id:'planned_'+i,exerciseKey:action.exerciseKey,displayNameSnapshot:action.displayName,
            sets:[{id:'planned_set_'+i,status:'completed',phase:'work'}]};
        });
      data=C.stats({[date]:{exerciseEntries:entries}},lib(),null);
    }
    $('planMapDate').textContent=date;
    $('planMapContent').innerHTML=mapHTML(root,data,!planActual);
  }
  function renderStats(){
    const root=$('te-statistics');if(!root||root.hidden||!$('history').classList.contains('active'))return;
    // Date controls stay mounted while the browser commits a value on blur.
    const range=$('te-range');
    range.closest('.te-period').classList.toggle('custom',range.value==='custom');
    const period=C.range(range.value,new Date(),$('te-from').value,$('te-to').value);
    const data=C.stats(getDailyLogs(),lib(),period);
    $('te-stat-results').innerHTML=`${period.from&&period.to&&period.from>period.to?'<div class="te-warning">起始日期不能晚于截止日期。</div>':''}<div class="te-note">${esc(period.from||'请选择起始日期')} — ${esc(period.to||'请选择截止日期')}</div><div class="te-metrics">${[[data.trainingDays,'力量训练天'],[data.groups,'正式组'],[data.reps,'实际总次数'],[data.seconds,'计时动作秒数']].map(([n,t])=>`<div class="te-metric"><strong>${n}</strong><span>${t}</span></div>`).join('')}</div><div class="te-note">逐组明细 ${data.detail} 条 · 旧记录 ${data.legacy} 条 · 恢复活动 ${data.recoveryDays} 天。勾选完成会按固定数量打卡。区间目标需填实际值，历史缺失值不会自动补记。${data.unknown?` ${data.unknown} 条记录待分类。`:''}</div>${data.conflicts?`<div class="te-warning">有 ${data.conflicts} 组存在同步冲突，已暂时排除统计。请在下方已保存记录中选择保留的版本。</div>`:''}<h3 style="margin-top:22px">训练日历</h3>${calendarHTML(data,period)}<div class="te-note">绿色：力量训练；蓝色边框：恢复活动；灰色：无记录。</div><h3 style="margin-top:24px">肌肉分布</h3>${mapHTML(root,data)}<h3 style="margin-top:24px">动作进步</h3>${trendHTML(data)}<div class="te-note">仅统计已保存记录。</div>${localStorage.getItem('gain-training-v3-backup')?'<button class="btn-outline full" style="margin-top:12px" data-te="export-before">导出首次升级前备份</button>':''}`;
  }
  function calendarHTML(data,period){
    if(!period.from||!period.to||period.from>period.to)return '<div class="te-empty">请选择有效日期范围。</div>';
    const first=new Date(period.from+'T12:00:00'),last=new Date(period.to+'T12:00:00');
    if(!Number.isFinite(first.getTime())||!Number.isFinite(last.getTime()))return '';
    const count=Math.min(370,Math.round((last-first)/86400000)+1),offset=(first.getDay()+6)%7;
    let html=Array.from({length:7},(_,i)=>`<div class="te-weekday">${'一二三四五六日'[i]}</div>`).join('')+'<span></span>'.repeat(offset);
    for(let i=0;i<count;i++){const d=new Date(first);d.setDate(first.getDate()+i);const key=C.dayKey(d),x=data.days[key];html+=`<button data-te="day" data-date="${key}" data-level="${x?.strength?(x.groups>=8?3:x.groups>=4?2:1):0}" data-recovery="${!!x?.recovery}" aria-label="${key} ${x?.strength?'力量训练':x?.recovery?'恢复活动':'无记录'}">${d.getDate()===1?`${d.getMonth()+1}/1`:d.getDate()}</button>`;}
    return `<div class="te-calendar">${html}</div>${count>=370?'<div class="te-note">日历最多展示370天；汇总仍按完整范围计算。</div>':''}`;
  }
  function trendHTML(data){
    const actions=Object.values(data.actions);if(!actions.length)return '<div class="te-empty">暂无动作趋势。</div>';
    if(!data.actions[trendKey])trendKey=actions[0].key;
    const a=data.actions[trendKey],metrics={reps:'单组总次数',seconds:'单组保持秒数',load:'外加总重量 kg',totalReps:'当天总次数',volume:'当天外加重量训练量 kg·次'};
    const points=Object.values(a.points).sort((x,y)=>x.date.localeCompare(y.date)).filter(p=>p[trendMetric]!==null&&p[trendMetric]!==undefined);
    const max=Math.max(1,...points.map(p=>p[trendMetric])),min=Math.min(0,...points.map(p=>p[trendMetric]));
    const xy=points.map((p,i)=>[36+(i/Math.max(1,points.length-1))*325,130-((p[trendMetric]-min)/(max-min||1))*110]);
    const chart=points.length?`<svg class="te-chart" viewBox="0 0 400 165" role="img" aria-label="${esc(a.name)} ${metrics[trendMetric]}趋势"><path d="M35 15V132H365" fill="none" stroke="var(--line)"/><polyline points="${xy.map(p=>p.join(',')).join(' ')}" fill="none" stroke="#137b62" stroke-width="2.5"/>${xy.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="4" fill="#137b62"><title>${points[i].date}：${points[i][trendMetric]}</title></circle>`).join('')}<text x="5" y="20">${max}</text><text x="35" y="155">${points[0].date.slice(5)}</text><text x="320" y="155">${points[points.length-1].date.slice(5)}</text></svg>`:'<div class="te-empty">该指标暂无记录。</div>';
    return `<div class="te-toolbar"><label>动作 <select id="te-trend-key">${actions.map(x=>`<option value="${esc(x.key)}" ${trendKey===x.key?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label><label>指标 <select id="te-trend-metric">${Object.entries(metrics).map(([k,n])=>`<option value="${k}" ${trendMetric===k?'selected':''}>${n}</option>`).join('')}</select></label></div>${chart}<details><summary class="te-note">查看曲线数据</summary><table class="te-trend-table"><thead><tr><th>日期</th><th>${metrics[trendMetric]}</th></tr></thead><tbody>${points.map(p=>`<tr><td>${p.date}</td><td>${p[trendMetric]}</td></tr>`).join('')}</tbody></table></details><div class="te-records">${[[a.bestReps,'最高单组总次数','次'],[a.bestSeconds,'最长保持','秒'],[a.bestLoad,'最高外加总重量','kg']].filter(([n])=>n!==null).map(([n,label,unit])=>`<div class="te-record-row"><span>${label}</span><b>${n} ${unit}</b></div>`).join('')}</div><div class="te-note">以上纪录限当前日期范围；第一条逐组数据是首次记录，不能据此声称打破历史纪录。单侧动作次数为左右总和。</div>`;
  }
  function ensureSession(dayIndex,date){
    let session=getTrainingSession();
    if(session&&session.date!==date)throw new Error(`还有 ${session.date} 的会话草稿，请先保存或放弃。`);
    if(!session){const day=getPlanDays()[dayIndex]||{},isPlanned=date===getDateForPlanDayInCurrentWeek(day.day,dayIndex);session={id:C.uid('session'),status:'active',dayIndex,date,dayName:isPlanned?(day.day||'训练'):'自由训练 / 补记',focus:isPlanned?(day.focus||''):'',items:isPlanned?C.list(day.items):[],events:[],startedAt:new Date().toISOString()};}
    session.setEntries=C.list(session.setEntries);return session;
  }
  function planGroupContext(dayIndex,text,key='',logs=getDailyLogs(),snapshotDate=''){
    const day=getPlanDays()[dayIndex];if(!day)throw new Error('找不到训练日');
    const itemIndex=key?Number(key.match(/_i(\d+)$/)?.[1]):day.items.indexOf(text);
    if(itemIndex<0||!Number.isInteger(itemIndex))throw new Error('找不到计划动作');
    const date=snapshotDate||getDateForPlanDayInCurrentWeek(day.day,dayIndex);
    const saved=logs[date];
    const log=saved?.allItems?.length&&Array.isArray(saved.planProgressItems)?saved:buildDailyLogShell(date,saved||{});
    const p=log.planProgressItems.find(p=>p.planCheckKey==='d'+dayIndex+'_i'+itemIndex);
    if(/^(不进行|不做|避免|禁止|暂停训练)/.test(text.trim())&&!C.list(log.exerciseEntries).some(e=>e.planItemId===p?.itemId&&C.activeSets(e).length)){
      return {dayIndex,text,date,log,p:null,specs:[]};
    }
    if(!p&&log.dayType==='note_only'&&log.allItems[itemIndex]===text&&!isTrackablePlanProgressItemText(text)){
      return {dayIndex,text,date,log,p:null,specs:[]};
    }
    if(!p||p.snapshotItemText!==text)throw new Error('计划快照已变化，请重新打开训练计划');
    // A plus block contains multiple exercises; "or" names an alternative, not extra work.
    const alternatives=/或/.test(text),parts=C.planGroupParts(text),specs=[];
    for(const part of parts){
      // Match the specific movement before short aliases such as 臂屈伸 or 俯卧撑.
      const original=alternatives?part.split('或')[0]:part;
      const segment=original.replace(/双杠辅助臂屈伸/g,'双杠臂屈伸').replace(/折刀俯卧撑/g,'下犬式俯卧撑');
      const matches=lib().filter(a=>a.exerciseType!=='choice').flatMap(a=>[a.displayName,...C.list(a.aliases)].filter(Boolean).map(name=>({a,name}))).filter(x=>segment.includes(x.name)).sort((a,b)=>b.name.length-a.name.length);
      const action={...(matches[0]?.a||getExerciseActionForPlanItem(segment))},dose=C.planDose(part);
      if(dose.amount&&dose.unit!=='次')action.recordingMode='time';
      if(dose.perSide)action.laterality='unilateral';
      const parsed=parsePlanItemTrainingDose(part);
      const groups=dose.groups||Number(parsed.plannedSets)||
        (dose.amount||parsed.plannedDurationText||parsed.plannedRepsText?1:Number(parsePlanItemTrainingDose(text).plannedSets)||1);
      // Keep an existing linked entry addressable when aliases evolve.
      const prior=C.list(p.simpleSetTargets)[specs.length];
      const linked=prior&&C.list(log.exerciseEntries).find(e=>e.planItemId===p.itemId&&e.exerciseKey===prior.exerciseKey&&C.activeSets(e).length);
      if(original!==segment&&linked&&linked.exerciseKey!==action.exerciseKey){
        action.exerciseKey=linked.exerciseKey;
        action.displayName=linked.displayNameSnapshot;
      }
      const occurrence=specs.filter(s=>s.action.exerciseKey===action.exerciseKey).length;
      const entries=C.list(log.exerciseEntries).filter(e=>e.planItemId===p.itemId&&e.exerciseKey===action.exerciseKey&&(e.occurrence||0)===occurrence);
      const recorded=entries.reduce((n,e)=>n+C.projection(e).groups,0);
      // Keep the measurement type of historical entries when the library changes.
      if(entries[0]?.mode)action.recordingMode=entries[0].mode;
      if(entries[0]?.laterality)action.laterality=entries[0].laterality;
      specs.push({action,occurrence,plannedGroups:groups,count:recorded,recorded,dose,sets:C.workSets(entries)});
    }
    return {dayIndex,text,date,log,p,specs,alternatives};
  }
  let quickContext=null,timerHome=null;
  // Move the live tool, including its input state, audio and hold handlers.
  function returnTimer(){
    if(!timerHome)return;
    stopTimerHoldAdjust();
    timerHome.replaceWith($('timerTool'));
    timerHome=null;
    quickContext=null;
  }
  function quickSet(spec,i,j){
    const fields=C.setFields(spec.action),timed=spec.action.recordingMode==='time',paired=fields.length===2;
    const set=spec.sets[j],unit=timed?'秒':'次';
    return `<div class="te-quick-set"><span>第${j+1}组 · ${unit}</span><div>${fields.map((field,k)=>{
      const value=set?set[field]:C.prescribedValue(spec,j);
      const side=paired?['左','右'][k]:'';
      return `<label>${side}<input type="number" inputmode="${timed?'decimal':'numeric'}" min="${paired||timed?0:1}" step="${timed?'any':1}" data-quantity="${i}-${j}-${k}" value="${esc(String(value??''))}" placeholder="未记" aria-label="${esc(spec.action.displayName)}第${j+1}组${side}${unit}"></label>`;
    }).join('')}</div></div>`;
  }
  function refreshQuickSets(input){
    const i=Number(input.dataset.quickCount),spec=quickContext.specs[i];
    const count=input.validity.valid?Number(input.value):0;
    const host=input.closest('.te-quick-count').querySelector('.te-quick-values');
    const size=Math.min(200,Math.max(count,spec.plannedGroups));
    while(host.children.length<size)host.insertAdjacentHTML('beforeend',quickSet(spec,i,host.children.length));
    Array.from(host.children).forEach((node,j)=>{
      node.hidden=j>=size;
      node.classList.toggle('is-recorded',j<count);
    });
    return Array.from(host.children).slice(0,count);
  }
  function quickCounter(spec,i){
    const name=esc(spec.action.displayName)+(spec.occurrence?'（'+(spec.occurrence+1)+'）':'');
    return `<div class="te-quick-count">
      <div class="te-quick-label">
        <label for="quick-count-${i}">${name}</label>
        <div class="te-note">计划 ${spec.plannedGroups} 组${spec.dose.amount?' × '+(spec.dose.perSide?'每侧':'')+spec.dose.amount+spec.dose.unit:''}${spec.recorded?` · 已记 ${spec.recorded} 组`:''}</div>
      </div>
      <div class="te-quick-input" role="group" aria-label="${name}组数">
        <button type="button" data-te="step-groups" data-step="-1" aria-label="${name}减少一组">${renderStepIcon(false)}</button>
        <input id="quick-count-${i}" data-quick-count="${i}" type="number" inputmode="numeric" min="0" max="200" step="1" value="${spec.count}" aria-label="${name}完成组数">
        <button type="button" class="btn" data-te="step-groups" data-step="1" aria-label="${name}增加一组">${renderStepIcon(true)}</button>
      </div>
      <div class="te-quick-values"></div>
    </div>`;
  }
  function stepGroups(button){
    const q=quickContext;
    if(!q||$('te-overlay').hidden)return;
    const input=button.parentElement.querySelector('[data-quick-count]');
    const index=Number(input.dataset.quickCount),step=Number(button.dataset.step);
    if(!input.validity.valid)throw Error('组数请输入 0–200 的整数');
    const before=Number(input.value);
    input.value=stepCounter(before,step,Number(input.max));
    refreshQuickSets(input);
    $('te-status').textContent='';
    // Only the tap that reaches the target submits. Manual edits and extra sets stay editable.
    if(step!==1||before+1!==q.specs[index].plannedGroups)return;
    const inputs=$('te-overlay').querySelectorAll('[data-quick-count]');
    if(q.specs.every((spec,i)=>inputs[i].validity.valid&&Number(inputs[i].value)>=spec.plannedGroups))saveQuickGroups();
  }
  function openPlan(dayIndex,text,key=''){
    const q=planGroupContext(dayIndex,text,key);
    if(!q.p){alert('这项提醒无需记录组数，勾选即可打卡。');return;}
    editor=null;
    openSheet(`<div class="te-head"><h2>${esc(q.specs.length===1?q.specs[0].action.displayName:'组合动作')}</h2><button class="te-close" data-te="close" aria-label="关闭">×</button></div><div class="te-note">${esc(q.date)} · 先核对每组数量，再点「+」。达标自动保存，只保存已完成组，留空只记组数。</div>`,
      `<p class="te-note te-quick-plan">${esc(text)}</p>${q.alternatives?'<p class="te-note">当前记录计划中的第一个备选动作。</p>':''}
      ${q.specs.map(quickCounter).join('')}
      <div id="te-status" class="te-status" role="status"></div>
      <div id="quickTimerSlot"></div>
      <p class="te-note te-quick-help">${q.specs.length>1?'全部动作达标后自动打卡。':''}也可手动保存部分组数，填 0 撤回。</p>`,
      '<button class="btn-outline" data-te="close">取消</button><button class="btn" data-te="save-quick-groups">保存组数</button>');
    quickContext=q;
    $('te-overlay').querySelectorAll('[data-quick-count]').forEach(input=>{
      refreshQuickSets(input);
      input.oninput=()=>refreshQuickSets(input);
    });
    const timer=$('timerTool');
    timerHome=document.createComment('timerTool');
    timer.before(timerHome);
    $('quickTimerSlot').append(timer);
  }
  function saveQuickGroups(){
    if(!quickContext)return;
    const q=quickContext,inputs=[...$('te-overlay').querySelectorAll('[data-quick-count]')];
    // Read fresh saved facts so a stale panel cannot overwrite another edit.
    const logs=getDailyLogs(),fresh=planGroupContext(q.dayIndex,q.text,q.p.planCheckKey,logs);
    if(fresh.date!==q.date||fresh.p?.itemId!==q.p.itemId||fresh.p.snapshotItemText!==q.p.snapshotItemText)throw new Error('计划已修改，请关闭后重新记录');
    if(fresh.specs.length!==q.specs.length||fresh.specs.some((s,i)=>s.action.exerciseKey!==q.specs[i].action.exerciseKey||s.recorded!==q.specs[i].recorded||s.sets.some((set,j)=>set.revisionId!==q.specs[i].sets[j]?.revisionId)||s.plannedGroups!==q.specs[i].plannedGroups))throw Error('记录已变化，请关闭后重新记录');
    const specs=fresh.specs.map((s,i)=>{
      const input=inputs[i];
      if(!input.validity.valid||!input.value)throw Error('组数请输入 0–200 的整数');
      const values=refreshQuickSets(input).map(row=>Array.from(row.querySelectorAll('input'),el=>{
        if(!el.validity.valid){el.reportValidity();throw Error('请核对每组数量');}
        return el.value===''?null:Number(el.value);
      }));
      return {...s,count:Number(input.value),values};
    });
    const log=C.recordPlanGroups(fresh.log,fresh.p.itemId,specs);
    logs[q.date]=log;
    commitTrainingEntries(logs,{},{planDates:[q.date]});
    closeSheet();
  }
  function savePlanChecks(keys,done,{requireEmpty=false}={}){
    const logs=getDailyLogs(),dates=new Set(),noteChecks={},days=getPlanDays();
    for(const key of keys){
      const index=parsePlanCheckKey(key);
      const text=index&&days[index.dayIndex]?.items[index.itemIndex];
      if(text==null)throw Error('计划已变化');
      const q=planGroupContext(index.dayIndex,text,key,logs);
      dates.add(q.date);
      if(!q.p){
        noteChecks[key]=done;
        logs[q.date]=q.log;
        continue;
      }
      if(requireEmpty&&q.specs.some(s=>s.recorded))throw Error('已有逐组记录，请逐项确认。');
      const specs=done?q.specs:q.specs.map(s=>({...s,count:0}));
      logs[q.date]=C.recordPlanGroups(q.log,q.p.itemId,specs,{complete:done,source:'plan_check'});
    }
    if(dates.size)commitTrainingEntries(logs,{},{planDates:[...dates],noteChecks});
  }
  function toggleQuickPlanCheck(key){
    try{savePlanChecks([key],!getPlanChecks()[key]);}catch(e){alert('组数未保存：'+e.message);}
  }
  function checkBatch(keys){
    savePlanChecks(keys,true,{requireEmpty:true});
  }
  function completeQuickDay(dayIndex){
    try{
      const day=getPlanDays()[dayIndex];if(!day)return;
      savePlanChecks(day.items.map((_,i)=>'d'+dayIndex+'_i'+i),true);
    }catch(e){alert('组数未保存：'+e.message);}
  }
  function openDetailedPlan(dayIndex,text){
    const segments=String(text).split(/[+＋]|或|\/(?!\d)/).filter(Boolean),actions=[];
    for(const segment of segments){
      const matches=lib().filter(a=>a.exerciseType!=='choice').flatMap(a=>[a.displayName,...C.list(a.aliases)].filter(Boolean).map(name=>({a,name}))).filter(x=>segment.includes(x.name)).sort((a,b)=>b.name.length-a.name.length);
      const resolved=matches[0]?.a || getExerciseActionForPlanItem(segment);
      if(!actions.some(a=>a.exerciseKey===resolved.exerciseKey))actions.push(resolved);
    }
    if(!actions.length)actions.push(getExerciseActionForPlanItem(text));
    openBoundPlanAction(actions[0],{dayIndex,text,actions});
  }
  function openBoundPlanAction(action,plan){
    const {dayIndex,text}=plan,day=getPlanDays()[dayIndex],date=getDateForPlanDayInCurrentWeek(day.day,dayIndex);
    try{
      backup();
      const session=ensureSession(dayIndex,date),log=ensureDailyLogSnapshot(date),p=C.list(log?.planProgressItems).find(x=>x.snapshotItemText===text);
      let entry=session.setEntries.find(e=>e.planText===text&&e.exerciseKey===action.exerciseKey);
      if(!entry){entry=makeEntry(action,date);entry.planItemId=/[+＋]/.test(text)?null:p?.itemId||null;entry.planCheckKey=p?.planCheckKey||null;entry.planText=text;entry.planBlockDayIndex=dayIndex;entry.defaultPhase='work';entry.legacyChoice=(p?.completedAmount>0)?'pending':'additional';session.setEntries.push(entry);}
      setTrainingSession(session);openEditor(entry,date,false,plan);
    }catch(e){alert(e.message);}
  }
  function makeEntry(a,date){return {id:C.uid('entry'),exerciseKey:a.exerciseKey,displayNameSnapshot:a.displayName,exerciseRevision:'2026-11-07',date,mode:a.recordingMode||'reps',laterality:a.laterality||'bilateral',source:'manual',linkedFactIds:[],sets:[],reconciliationState:'pending',createdAt:new Date().toISOString()};}
  function openPicker(date=C.dayKey(new Date()),dayIndex=activePlanDay){
    openSheet(`<h2>添加训练动作</h2>`,`<label class="te-field">训练日期<input type="date" id="te-picker-date" value="${esc(date)}"></label><label class="te-field" style="margin-top:12px">搜索动作<input id="te-picker-search" placeholder="中文或英文名称"></label><label class="te-field" style="margin-top:12px">选择动作<select id="te-picker-action">${pickerOptions('')}</select></label><p class="te-note">保存前为草稿。</p><div id="te-status" class="te-status" role="status"></div>`,`<button class="btn-outline" data-te="close">返回</button><button class="btn" data-te="picker-add" data-day="${dayIndex}">开始逐组记录</button>`);
  }
  function pickerOptions(q){return '<option value="">请选择实际完成的动作</option>'+lib().filter(a=>a.exerciseType!=='choice'&&`${a.displayName} ${a.englishName||''}`.toLowerCase().includes(q.toLowerCase())).map(a=>`<option value="${esc(a.exerciseKey)}">${esc(a.displayName)}</option>`).join('');}
  function openEditor(entry,date,saved,plan=null){
    // The action switcher belongs to a single plan block, never to manual or saved entries.
    editor={entry:C.copy(entry),original:JSON.stringify(entry),date,saved,plan};
    renderEditor();
  }
  function renderEditor(){
    if(!editor)return;const e=editor.entry,a=actionFor(e.exerciseKey)||{},x=C.projection(e);
    const active=C.activeSets(e),all=C.list(e.sets),conflicts=all.filter(s=>s.conflictVersions);
    const planned=getDailyLogs()[editor.date]?.planProgressItems?.find(p=>p.itemId===e.planItemId);
    openSheet(`<div class="te-head"><h2>${esc(e.displayNameSnapshot)}</h2><button class="te-close" data-te="close" aria-label="关闭">×</button></div><div class="te-note">${esc(editor.date)} · ${editor.saved?'已保存记录，修改后需保存':'会话草稿，结束保存后进入统计'}</div>`,
      `${e.planText?`<div class="te-note">计划：${esc(e.planText)}</div>`:''}${editor.plan?.actions.length>1?`<div class="te-block-actions"><span class="te-note">本框内的动作</span>${editor.plan.actions.map(a=>`<button class="btn-outline" data-te="bound-action" data-key="${esc(a.exerciseKey)}" aria-pressed="${a.exerciseKey===e.exerciseKey}">${esc(a.displayName)}</button>`).join('')}</div><p class="te-note">组合动作分别记录。</p>`:''}${planned&&e.legacyChoice==='pending'?'<div class="te-warning">当天已有该计划的完成记录。本次是补齐已有记录，还是另外新做的训练？<br><button class="btn-outline" data-te="legacy-choice" data-value="replace">补齐已有记录</button><button class="btn-outline" data-te="legacy-choice" data-value="additional">另外新做的训练</button></div>':''}<div class="te-toolbar"><button class="btn-outline" data-te="toggle-load">${e.showLoad?'隐藏':'填写'}外加重量</button><button class="btn-outline" data-te="guide" data-key="${esc(e.exerciseKey)}">动作说明</button></div>${all.filter(s=>!s.deletedAt&&!s.conflictVersions).map((s,i)=>setHTML(s,i,e)).join('')||'<div class="te-empty">还没有组记录。添加一组，填写实际完成量。</div>'}${all.some(s=>s.deletedAt&&!s.conflictVersions)?'<button class="btn-outline" data-te="undo-delete">撤销最近一次删除</button>':''}${conflicts.map(s=>`<div class="te-warning">这组有不同设备的修改，选择要保留的版本：${s.conflictVersions.map((v,i)=>`<button class="btn-outline" data-te="resolve" data-id="${esc(s.id)}" data-version="${i}">${v.deletedAt?'删除此组':`${v.reps??v.durationSeconds??'—'}${e.mode==='time'?'秒':'次'} · ${v.externalLoadKg??'未填'}kg`}<br>${esc(v.updatedAt||'')}</button>`).join('')}</div>`).join('')}<button class="btn-outline full" data-te="add-set">＋ 添加一组</button><div class="te-toolbar"><label class="te-note"><input type="checkbox" id="te-rest-auto" ${localStorage.getItem('gain-set-rest-auto')==='1'?'checked':''}> 完成一组后启动现有休息计时器</label></div><div class="softbox">本次预览：正式 ${x.groups} 组 · ${x.reps} 次 · ${x.seconds} 秒${active.some(s=>s.phase==='warmup')?'；热身另计':''}</div>${e.planItemId?'<div class="te-note">剂量不符时保留真实训练，计划待核对，不自动修改周模板。</div>':''}<div id="te-status" class="te-status" role="status"></div>`,
      `<button class="btn-outline" data-te="close">返回训练</button><button class="btn" data-te="${editor.saved?'save-edit':'finish'}">${editor.saved?'保存修改':'保存本次训练'}</button>`);
  }
  function setHTML(s,i,e){
    const input=(field,label,type='number',extra='')=>`<label>${label}<input data-field="${field}" type="${type}" inputmode="decimal" min="0" value="${s[field]??''}" ${extra}></label>`;
    const fields=e.mode==='time'?(e.laterality==='unilateral'?input('leftSeconds','左侧保持（秒）')+input('rightSeconds','右侧保持（秒）'):input('durationSeconds','实际保持（秒）')):(e.laterality==='unilateral'?input('leftReps','左侧次数','number','step="1"')+input('rightReps','右侧次数','number','step="1"'):input('reps','实际次数','number','step="1"'));
    const load=e.showLoad?`${input('loadInputKg',e.laterality==='unilateral'?'单侧使用重量（kg）':'外加重量（kg）','number','step="0.1"')}<label>重量口径<select data-field="loadInputMode"><option value="total" ${s.loadInputMode!=='perDumbbell'?'selected':''}>合计 / 单侧所用器械重量</option>${e.laterality!=='unilateral'?`<option value="perDumbbell" ${s.loadInputMode==='perDumbbell'?'selected':''}>双哑铃，每只重量</option>`:''}</select></label>`:'';
    return `<div class="te-set" data-set-id="${esc(s.id)}" data-completed="${s.status==='completed'}"><div class="te-set-head"><strong>第 ${i+1} 组 · ${s.status==='completed'?'已完成':'待记录'}</strong><div><button class="te-inline-button" data-te="copy-set" data-id="${s.id}">复制</button> <button class="te-inline-button" data-te="delete-set" data-id="${s.id}">删除</button></div></div><div class="te-set-fields">${fields}${load}</div>${s.countOnly?'<p class="te-note">已记录组数，次数和重量可选填。</p>':''}<button class="btn-outline full" style="margin-top:9px" data-te="complete-set" data-id="${s.id}">${s.status==='completed'?'已完成 · 可修改后重记':'完成该组'}</button></div>`;
  }
  function storeEditorDraft(){
    if(!editor||editor.saved)return;
    const session=getTrainingSession();if(!session)throw new Error('训练会话已变化，请重新打开');
    const i=C.list(session.setEntries).findIndex(e=>e.id===editor.entry.id);if(i<0)throw new Error('找不到草稿');
    editor.entry.updatedAt=new Date().toISOString();session.setEntries[i]=C.copy(editor.entry);session.updatedAt=new Date().toISOString();setTrainingSession(session);
  }
  function updateRow(el){
    const node=el.closest('[data-set-id]');if(!node||!editor)return;
    const s=editor.entry.sets.find(x=>x.id===node.dataset.setId),patch={status:'pending',countOnly:false,phase:'work'};
    node.querySelectorAll('[data-field]').forEach(input=>{patch[input.dataset.field]=input.value;});
    if(C.setFields({recordingMode:editor.entry.mode,laterality:editor.entry.laterality}).includes(el.dataset.field))patch.quantitySource='entered';
    patch.effort=s.effort||null;
    Object.assign(s,C.editSet(s,patch));
    storeEditorDraft();
    node.dataset.completed='false';node.querySelector('strong').textContent=node.querySelector('strong').textContent.replace('已完成','待记录');
    const b=node.querySelector('[data-te="complete-set"]');if(b)b.textContent='完成该组';
  }
  function prepareEntry(log,entry){
    const e=C.copy(entry),p=C.list(log.planProgressItems).find(p=>p.itemId===e.planItemId);e.updatedAt=new Date().toISOString();
    if(p){
      if(e.legacyChoice==='pending')throw new Error('请先选择补齐已有记录或另外新做的训练。');
      if(!p.setRecordManaged){p.setRecordBaseAmount=e.legacyChoice==='replace'?0:Number(p.completedAmount)||0;p.setRecordManaged=true;}
      const dose=getPlanProgressItemDose(p),sets=C.activeSets(e).filter(s=>s.phase!=='warmup');
      const repRange=String(dose.plannedRepsText||'').match(/(\d+)\s*[-–—~～至]\s*(\d+)/),quantity=C.planDose(p.snapshotItemText).amount,targets=quantity.includes('/')?quantity.split('/').map(Number):null;
      const plannedSets=p.unit==='组'?sets.slice(0,Number(p.targetAmount)||sets.length):sets;
      let mismatched=plannedSets.some((s,i)=>{
        const reps=e.laterality==='unilateral'?(Number(s.leftReps)+Number(s.rightReps))/2:Number(s.reps);
        const unit=dose.durationUnit==='分钟'?60:1,seconds=e.laterality==='unilateral'?Number(s.durationSeconds)/2:Number(s.durationSeconds);
        return !s.countOnly&&((dose.repsPerSet&&reps!==dose.repsPerSet)||(repRange&&(reps<Number(repRange[1])||reps>Number(repRange[2])))||(targets&&i<targets.length&&reps!==targets[i])||(dose.duration&&seconds&&(seconds/unit<Number(dose.durationMin||dose.duration)||seconds/unit>Number(dose.durationMax||dose.duration))));
      });
      if(p.plannedSetDetails?.length)mismatched=sets.some(s=>{
        const old=e.acceptedSetDoses?.[s.id];
        return !old||old.reps!==s.reps||old.durationSeconds!==s.durationSeconds||old.leftReps!==s.leftReps||old.rightReps!==s.rightReps;
      });
      if(mismatched&&!e.acceptActualDose){e.reconciliationState='needs_confirmation';}
      else e.reconciliationState='accepted';
      if(e.acceptActualDose){
        p.plannedSetDetails=sets.map(s=>({reps:s.reps,seconds:s.durationSeconds,leftReps:s.leftReps,rightReps:s.rightReps}));
        p.snapshotItemText=`${p.snapshotDisplayName} ${p.targetAmount}组（各组剂量按已确认实际记录）`;
        p.plannedRepsText='';p.plannedDurationText='';p.doseRevisionSource=e.id;
        if(Number.isInteger(p.sourcePlanItemIndex)&&C.list(log.allItems).length)log.allItems[p.sourcePlanItemIndex]=p.snapshotItemText;
        log.snapshotVersion=(Number(log.snapshotVersion)||1)+1;
        e.acceptedSetDoses=Object.fromEntries(sets.map(s=>[s.id,{reps:s.reps,durationSeconds:s.durationSeconds,leftReps:s.leftReps,rightReps:s.rightReps}]));
      }
      delete e.acceptActualDose;
      if(e.legacyChoice==='replace'){
        e.replacedLegacyProgress=true;
        e.linkedFactIds=C.list(e.linkedFactIds);
        for(const record of C.list(log.records))if(!record.revoked&&record.planItemId===p.itemId)e.linkedFactIds.push(record.recordId);
        for(const record of C.list(log.aiCaptureRecords))if(!record.revoked&&record.structuredWrite?.itemId===p.itemId)e.linkedFactIds.push(record.id);
        for(const event of C.list(log.extraTrainingEvents))if(C.list(e.linkedFactIds).includes(event.sourceMessageId))e.linkedFactIds.push(event.id);
      }
    }
    return e;
  }
  function saveEntries(entries,date,extra){
    const logs=getDailyLogs();let log=logs[date];
    if(!log)log={schemaVersion:3,date,dayType:'training',planProgressItems:[],extraTrainingEvents:[],aiCaptureRecords:[]};
    log=C.copy(log);log.schemaVersion=3;
    const prepared=entries.map(e=>prepareEntry(log,e));
    log.exerciseEntries=C.mergeEntries(C.list(log.exerciseEntries),prepared);
    C.rebuildSetProgress(log);
    log.updatedAtIso=new Date().toISOString();logs[date]=log;
    const planDates=prepared.some(e=>e.planItemId)?[date]:[];
    commitTrainingEntries(logs,extra,{planDates});return prepared;
  }
  function finishWithSets(session,options){
    if(options.save===false){setTrainingSession(null);closeSheet();refresh();return {status:'discarded'};}
    try{
      if(editor&&!editor.saved)storeEditorDraft();
      const current=getTrainingSession(),entries=current.setEntries.filter(e=>C.activeSets(e).length);
      if(!entries.length)throw new Error('尚无完成组。可继续记录，或放弃本次会话。');
      const prepared=saveEntries(entries.map(e=>({...e,sessionId:current.id})),current.date,{[TRAINING_SESSION_KEY]:null});
      editor=null;closeSheet();refresh();
      const pending=prepared.filter(e=>e.reconciliationState==='needs_confirmation');
      if(pending.length)showPending(pending,current.date);
      return {status:'finished',entries:prepared};
    }catch(e){notify('未完成保存：'+e.message+'。草稿已保留，可导出备份后重试。');return {status:'error',error:e.message};}
  }
  function showPending(entries,date){
    openSheet('<h2>训练已保存，计划待核对</h2>',`<p class="te-note">实际组数和次数已进入训练统计。以下动作与当天计划剂量不同；周计划模板不会自动变化。</p>${entries.map(e=>`<div class="te-warning"><b>${esc(e.displayNameSnapshot)}</b><p>保留实际记录，计划暂不增加完成量。也可以明确确认：以这些实际组的剂量修订当天计划。</p><button class="btn-outline" data-te="accept-dose" data-id="${e.id}" data-date="${date}">按本次实际修订当天计划剂量</button></div>`).join('')}<div id="te-status" class="te-status" role="status"></div>`,`<button class="btn" data-te="close">保留实际记录，暂不修订计划</button>`);
  }
  function renderSessionCard(){
    const root=$('te-session-card');if(!root)return;const s=getTrainingSession();
    root.innerHTML=`<div class="te-head"><h2>${s?'继续本次训练':'逐组记录'}</h2><button class="btn-outline" data-te="add-exercise">添加动作</button></div>${s?`<p class="te-note">${esc(s.date||'')} · ${esc(s.dayName||'训练')} · 会话草稿</p><div class="te-session-items">${C.list(s.setEntries).map(e=>`<button class="btn-outline" data-te="draft-entry" data-id="${e.id}">${esc(e.displayNameSnapshot)} · ${C.projection(e).groups}组</button>`).join('')}</div><div class="te-toolbar"><button class="btn" data-te="finish">结束并保存</button><button class="btn-outline" data-te="discard">放弃会话草稿</button><button class="btn-outline" data-te="export-data">导出备份</button></div>`:''}`;
  }
  // Tombstones must remain in storage for sync. Only show actionable rows in history.
  function visibleEntries(log){
    return C.list(log?.exerciseEntries).filter(e=>C.list(e.sets).some(s=>!s.deletedAt||s.conflictVersions));
  }
  function renderSavedEntries(){
    const root=$('te-saved-entries');if(!root)return;
    const logs=getDailyLogs(),dates=Object.keys(logs).sort().reverse();
    const html=dates.map(date=>{
      const entries=visibleEntries(logs[date]);if(!entries.length)return '';
      const buttons=entries.map(e=>`<button class="btn-outline" data-te="edit-entry" data-date="${date}" data-id="${esc(e.id)}">${esc(e.displayNameSnapshot)} · ${C.projection(e).groups}正式组${e.reconciliationState==='needs_confirmation'?' · 计划待核对':''}${e.sets.some(s=>s.conflictVersions)?' · 同步冲突':''}</button>`).join('');
      return `<details><summary>${date} · ${entries.length}个动作</summary>${buttons}</details>`;
    }).join('');
    root.innerHTML='<h2>已保存的逐组记录</h2>'+(html||'<div class="te-note">暂无逐组记录。</div>');
  }
  function showDay(date){
    const log=getDailyLogs()[date],data=C.stats({[date]:log||{}},lib(),{from:date,to:date});
    const counts=new Map(),rows=[];
    for(const r of data.rows){
      const label=r.name+(r.phase==='warmup'?' · 热身':'');
      if(r.source==='sets'&&r.reps==null&&r.seconds==null){
        const key=JSON.stringify([r.entryId,r.phase]);
        if(!counts.has(key)){
          const row={label,groups:0};counts.set(key,row);rows.push(row);
        }
        counts.get(key).groups++;
      }else{
        rows.push({label,value:r.reps!=null?r.reps+'次':r.seconds!=null?r.seconds+'秒':r.groups?r.groups+'组':'量未详'});
      }
    }
    const detail=rows.map(r=>`<div class="te-record-row"><span>${esc(r.label)}</span><b>${esc(r.value||r.groups+'组')}</b></div>`).join('');
    const edit=visibleEntries(log).map(e=>`<button class="btn-outline full" data-te="edit-entry" data-date="${date}" data-id="${esc(e.id)}">编辑 ${esc(e.displayNameSnapshot)}</button>`).join('');
    openSheet(`<h2>${date} 训练记录</h2>`,(detail||'<div class="te-empty">当天没有已保存训练记录。</div>')+edit,`<button class="btn-outline" data-te="close">关闭</button><button class="btn" data-te="day-add" data-date="${date}">补记动作</button>`);
  }
  function openSheet(head,body,foot){
    const overlay=$('te-overlay');if(!overlay)return;
    returnTimer();
    const wasOpen=!overlay.hidden;
    if(!wasOpen){previousFocus=document.activeElement;document.body.dataset.teOldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';}
    overlay.hidden=false;overlay.querySelector('.te-sheet-head').innerHTML=head;overlay.querySelector('.te-sheet-body').innerHTML=body;overlay.querySelector('.te-sheet-foot').innerHTML=foot;
    overlay.querySelector('.te-sheet-body').scrollTop=0;
    if(!wasOpen)requestAnimationFrame(()=>{if(!overlay.hidden&&!overlay.contains(document.activeElement))overlay.querySelector('button,input,select')?.focus({preventScroll:true});});
  }
  function closeSheet(){
    const overlay=$('te-overlay');if(!overlay||overlay.hidden)return;
    if(editor?.saved&&editor.original!==JSON.stringify(editor.entry)&&!confirm('放弃尚未保存的逐组修改？'))return;
    if(editor&&!editor.saved){try{storeEditorDraft();}catch(e){notify(e.message);return;}}
    returnTimer();
    overlay.hidden=true;document.body.style.overflow=document.body.dataset.teOldOverflow||'';editor=null;previousFocus?.focus?.();
  }
  function showGuide(a){
    const box=$('planGuideModalContent');if(!box)return;
    const names=keys=>C.list(keys).map(k=>C.REGIONS[k]||k).join('、')||'待分类';
    box.innerHTML=`<div class="te"><h2>${esc(a.displayName)}</h2><p class="te-note">${esc(a.englishName||'')}</p><div>${C.list(a.equipment).map(k=>`<span class="te-badge">${esc(equipmentNames[k]||k)}</span>`).join('')}<span class="te-badge">${a.recordingMode==='time'?'计时动作':'次数动作'}${a.laterality==='unilateral'?' · 分左右侧':''}</span></div>${a.media?.path?renderGuideMediaCard(a.media,{fallbackLabel:a.displayName}):'<div class="te-empty">暂无精确配图，请按下方文字步骤操作。</div>'}${a.media?.path&&a.mediaMatch!=='exact'?'<p class="te-note">现有媒体为轨迹参考，具体变式以下方文字为准。</p>':''}<p>${esc(a.description||'')}</p><div class="softbox">主练：${esc(names(a.primaryMuscles))}<br>辅助：${esc(names(a.secondaryMuscles))}</div>${a.instructions?.length?`<ol class="te-guide-steps">${a.instructions.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:`<div class="guide-diagram">${esc(a.guide?.diagram||'')}</div>`}<h3>动作提示与注意事项</h3><ul class="te-guide-steps">${C.list(a.guide?.cautions).map(x=>`<li>${esc(x)}</li>`).join('')}</ul><p class="te-note">别名：${esc(C.list(a.aliases).join('、'))}</p>${a.provenance?`<details class="te-source"><summary>来源与修订</summary><p>${esc(a.provenance.note||'本地中文审校')} · ${esc(a.provenance.checkedAt||'')}</p>${a.provenance.url?`<a href="${esc(a.provenance.url)}" target="_blank" rel="noopener noreferrer">查看动作来源</a>`:''}<p>${esc(a.provenance.commit||'')}<br>${esc(a.provenance.license||'')}</p></details>`:''}</div>`;
    $('planGuideModal').style.zIndex='10020';$('planGuideModal').style.display='flex';
  }
  function filterLibrary(actions){return actions.filter(a=>(!muscleFilter||C.list(a.primaryMuscles).includes(muscleFilter)||C.list(a.secondaryMuscles).includes(muscleFilter))&&(!equipmentFilter||C.list(a.equipment).includes(equipmentFilter))&&(!typeFilter||a.recordingMode===typeFilter||(typeFilter==='recovery'&&a.category==='recovery')));}
  function guardIntent(intent){
    if(!intent||intent.action!=='write'||intent.recordType!=='training_fact'||intent.sourceType==='set_records')return null;
    if(/另外|又做|再做|加做|新增|额外/.test(intent.originalText||intent.currentValue?.text||''))return null;
    const a=actionFor(intent.currentValue?.exerciseKey)||readExerciseLibraryAction(intent.currentValue?.exercise),date=intent.date||C.dayKey(new Date());if(!a)return null;
    const entries=C.list(getDailyLogs()[date]?.exerciseEntries).filter(e=>e.exerciseKey===a.exerciseKey&&C.activeSets(e).length);
    if(!entries.length)return null;
    const totals=entries.reduce((x,e)=>{const p=C.projection(e);x.groups+=p.groups;x.reps+=p.reps;return x;},{groups:0,reps:0});
    const v=intent.currentValue||{},same=(v.sets&&Number(v.sets)===totals.groups)||(!v.sets&&v.reps&&Number(v.reps)===totals.reps)||(!v.sets&&!v.reps&&intent.completedExplicit);
    const prompt=`${date} 的${a.displayName}已有 ${totals.groups} 组。这是在补充已有记录，还是另外新做的训练？修改旧组请打开“历史 → 已保存的逐组记录”；新增训练请明确说“额外”并给出数量。`;
    pushTrainingCaptureCard({kind:'warn',title:'已有逐组记录，未重复累计',message:prompt,canUndo:false,canModify:false});
    return {status:same?'duplicate':'pending_confirmation',reason:'existing_set_details',prompt,entryIds:entries.map(e=>e.id)};
  }
  function mount(){
    const plan=$('planContainer')?.closest('.card');if(!plan)return;
    planMapDock=createLiquidDock($('planMapNav'),'.view-tab',selectPlanMapView,{allowVerticalScroll:true});
    const record=document.createElement('div');record.id='te-session-card';record.className='card te';$('record').prepend(record);
    historyDock=createLiquidDock($('historyNav'),'.view-tab',selectHistoryView,{allowVerticalScroll:true});
    const toolbar=document.createElement('div');toolbar.className='te te-toolbar';toolbar.innerHTML=`<label>肌群 <select id="te-library-muscle"><option value="">全部</option>${Object.entries(C.REGIONS).map(([k,n])=>`<option value="${k}">${n}</option>`).join('')}</select></label><label>器材 <select id="te-library-equipment"><option value="">全部</option>${Object.entries(equipmentNames).map(([k,n])=>`<option value="${k}">${n}</option>`).join('')}</select></label><label>类型 <select id="te-library-type"><option value="">全部</option><option value="reps">次数</option><option value="time">计时</option><option value="recovery">恢复活动</option></select></label>`;$('exerciseLibrarySearch').parentElement.after(toolbar);
    const overlay=document.createElement('div');overlay.id='te-overlay';overlay.className='te te-overlay';overlay.hidden=true;overlay.innerHTML='<div class="te-sheet" role="dialog" aria-modal="true" aria-label="训练记录"><div class="te-sheet-head"></div><div class="te-sheet-body"></div><div class="te-sheet-foot"></div></div>';document.body.append(overlay);
  }
  window.TrainingEnhancements={finishWithSets,checkBatch,refresh,refreshPlan:renderPlanMap,refreshHistory,refreshSession:renderSessionCard,filterLibrary,showGuide,guardIntent,openEditor,openPlan,openDetailedPlan,togglePlanCheck:toggleQuickPlanCheck,completeDay:completeQuickDay};
  document.addEventListener('input',event=>{
    try{if(event.target.matches('#te-overlay [data-field]'))updateRow(event.target);if(event.target.id==='te-picker-search')$('te-picker-action').innerHTML=pickerOptions(event.target.value);}catch(e){notify('草稿保存失败：'+e.message);}
  });
  document.addEventListener('change',event=>{
    const t=event.target;
    if(t.closest('.te-period'))renderStats();
    if(t.id==='te-trend-key'){trendKey=t.value;renderStats();}if(t.id==='te-trend-metric'){trendMetric=t.value;renderStats();}
    if(t.id==='te-library-muscle')muscleFilter=t.value;if(t.id==='te-library-equipment')equipmentFilter=t.value;if(t.id==='te-library-type')typeFilter=t.value;if(t.id.startsWith('te-library-'))renderExerciseLibrary();
    if(t.id==='te-rest-auto')localStorage.setItem('gain-set-rest-auto',t.checked?'1':'0');
  });
  document.addEventListener('keydown',event=>{
    if($('timerDoneModal')?.style.display==='flex'){
      if(event.key==='Tab'){event.preventDefault();$('stopAlarmBtn').focus();}
      return;
    }
    if($('te-overlay')?.hidden||$('planGuideModal')?.style.display==='flex')return;if(event.key==='Escape'){event.preventDefault();closeSheet();}
    if(event.key==='Tab'){const nodes=Array.from($('te-overlay').querySelectorAll('button,input,select,summary,a')).filter(x=>!x.disabled&&x.getClientRects().length);const first=nodes[0],last=nodes[nodes.length-1];if(event.shiftKey&&document.activeElement===first){last?.focus();event.preventDefault();}else if(!event.shiftKey&&document.activeElement===last){first?.focus();event.preventDefault();}}
  });
  document.addEventListener('click',event=>{
    const muscle=event.target.closest('[data-muscle]');if(muscle){event.preventDefault();selectMuscle(muscle);return;}
    const b=event.target.closest('[data-te]');
    // The dock handles pointer release, keyboard and assistive clicks itself.
    if(!b||b.classList.contains('view-tab'))return;
    event.preventDefault();event.stopPropagation();
    try{
      const cmd=b.dataset.te;
      if(cmd==='flip')showMuscleSide(b.closest('#te-plan-map,#te-statistics'));
      if(cmd==='open-plan')openPlan(Number(b.dataset.day),b.dataset.text,b.dataset.item);
      if(cmd==='step-groups')stepGroups(b);
      if(cmd==='save-quick-groups')saveQuickGroups();
      if(cmd==='bound-action'){
        const plan=editor?.plan,action=plan?.actions.find(a=>a.exerciseKey===b.dataset.key);
        if(action){storeEditorDraft();openBoundPlanAction(action,plan);}
      }
      if(cmd==='add-exercise')openPicker(getTrainingSession()?.date||C.dayKey(new Date()));
      if(cmd==='day-add')openPicker(b.dataset.date);
      if(cmd==='picker-add'){
        const date=$('te-picker-date').value;if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error('请选择有效日期');
        const a=actionFor($('te-picker-action').value);if(!a)throw new Error('请选择动作');
        const session=ensureSession(Number(b.dataset.day),date),entry=makeEntry(a,date);session.setEntries.push(entry);setTrainingSession(session);openEditor(entry,date,false);
      }
      if(cmd==='draft-entry'){const s=getTrainingSession(),e=s.setEntries.find(e=>e.id===b.dataset.id);openEditor(e,s.date,false);}
      if(cmd==='edit-entry'){const e=getDailyLogs()[b.dataset.date]?.exerciseEntries.find(e=>e.id===b.dataset.id);if(e)openEditor(e,b.dataset.date,true);}
      if(cmd==='add-set'){editor.entry.sets.push({id:C.uid('set'),revisionId:C.uid('rev'),revision:1,status:'pending',phase:'work',updatedAt:new Date().toISOString()});storeEditorDraft();renderEditor();}
      if(cmd==='complete-set'){
        const s=editor.entry.sets.find(s=>s.id===b.dataset.id);if(s.status==='completed')return;
        const result=C.validateSet(s,editor.entry.mode,editor.entry.laterality);if(!result.ok)throw new Error(result.errors.join('；'));
        Object.assign(s,C.editSet(s,{...result.set,status:'completed'}));storeEditorDraft();
        if(localStorage.getItem('gain-set-rest-auto')==='1'){const btn=$('timerStartBtn')||$('portableTimerStartBtn');if(btn)btn.click();}
        renderEditor();
      }
      if(cmd==='delete-set'){const s=editor.entry.sets.find(s=>s.id===b.dataset.id);Object.assign(s,C.editSet(s,{deletedAt:new Date().toISOString()}));storeEditorDraft();renderEditor();}
      if(cmd==='undo-delete'){const s=[...editor.entry.sets].reverse().find(s=>s.deletedAt&&!s.conflictVersions);if(s)Object.assign(s,C.editSet(s,{deletedAt:null}));storeEditorDraft();renderEditor();}
      if(cmd==='copy-set'){const s=editor.entry.sets.find(s=>s.id===b.dataset.id);editor.entry.sets.push({...C.copy(s),id:C.uid('set'),revisionId:C.uid('rev'),revision:1,baseRevisionId:null,status:'pending',deletedAt:null});storeEditorDraft();renderEditor();}
      if(cmd==='toggle-load'){editor.entry.showLoad=!editor.entry.showLoad;storeEditorDraft();renderEditor();}
      if(cmd==='legacy-choice'){editor.entry.legacyChoice=b.dataset.value;storeEditorDraft();renderEditor();}
      if(cmd==='finish')finishTrainingSession();
      if(cmd==='save-edit'){const pending=saveEntries([editor.entry],editor.date),date=editor.date;editor=null;closeSheet();if(pending.some(e=>e.reconciliationState==='needs_confirmation'))showPending(pending,date);}
      if(cmd==='accept-dose'){const e=C.copy(getDailyLogs()[b.dataset.date].exerciseEntries.find(e=>e.id===b.dataset.id));e.acceptActualDose=true;saveEntries([e],b.dataset.date);closeSheet();}
      if(cmd==='resolve'){
        const s=editor.entry.sets.find(s=>s.id===b.dataset.id),chosen=C.copy(s.conflictVersions[Number(b.dataset.version)]),ids=s.conflictVersions.map(v=>v.revisionId);
        Object.assign(s,C.editSet(s,chosen),{id:s.id,revisionId:C.uid('rev'),resolvedRevisionIds:ids,conflictResolvedAt:new Date().toISOString()});delete s.conflictVersions;renderEditor();
      }
      if(cmd==='discard'){if(confirm('放弃未保存的逐组草稿？以前已保存的训练不会删除。'))finishTrainingSession({save:false});}
      if(cmd==='close')closeSheet();
      if(cmd==='guide')openExerciseLibraryGuideModal(b.dataset.key);
      if(cmd==='trace'){if(b.dataset.date&&getDailyLogs()[b.dataset.date])showDay(b.dataset.date);else openExerciseLibraryGuideModal(b.dataset.key);}
      if(cmd==='day')showDay(b.dataset.date);
      if(cmd==='export-data')download('training-backup-'+C.dayKey(new Date())+'.json',getLocalSnapshot());
      if(cmd==='export-before'){
        const backup=JSON.parse(localStorage.getItem('gain-training-v3-backup')||'null');if(!backup?.values)throw new Error('没有可用的升级前备份');
        const values={...backup.values},storage={getItem:k=>values[k]??null,setItem:(k,v)=>{values[k]=v;},removeItem:k=>delete values[k]};
        download('training-before-upgrade.json',createAppState({storage}).exportSnapshot());
      }
    }catch(e){notify(e.message);}
  },true);
  document.addEventListener('keydown',event=>{const m=event.target.closest('[data-muscle]');if(m&&(event.key==='Enter'||event.key===' ')){event.preventDefault();selectMuscle(m);}});
  mount();
  if(typeof location!=='undefined' && location.search && new URLSearchParams(location.search).get('mcp')==='1' && window.top===window.self){
    window.TrainingLiveAdapter={planGroupContext,prepareEntry,editing:()=>!!editor||!!quickContext};
    loadExternalScript('./mcp-live.js?v=1').then(()=>loadExternalScript('./mcp-page.js?v=3'))
      .catch(()=>{document.title='MCP 加载失败 · 一周训练记录'});
  }
})();
