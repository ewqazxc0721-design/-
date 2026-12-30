// Shared by the training screens and the standalone setup guide.
function setCollapsibleCardState(btn, body, collapsed){
  if(body) body.classList.toggle("collapsed", collapsed);
  if(btn){
    btn.textContent = collapsed ? "展开" : "收起";
    btn.setAttribute("aria-expanded", String(!collapsed));
  }
}

function bindDefaultCollapsedCard(btnId, bodyId, onExpand){
  const btn = document.getElementById(btnId);
  const body = document.getElementById(bodyId);
  if(!btn || !body) return;
  setCollapsibleCardState(btn, body, true);
  btn.onclick = () => {
    const collapsed = !body.classList.contains("collapsed");
    setCollapsibleCardState(btn, body, collapsed);
    if(!collapsed) onExpand?.();
  };
}

// Install after the dock. Its pointerup handler commits the tab synchronously.
// Keep only counters in this window. No timers or frame callbacks while idle.
function installTabSmoothnessCheck(nav, host){
  if(!nav || !host || !host.hidden) return;
  const selected = () => nav.querySelector(".tab.active")?.dataset.tab;
  const totals = () => ({ switches:0, intervals:0, slow:0, peak:0, waiting:0, fallback:0, lost:0, replaced:0 });
  let first, rapid, sequence, gesture, frame, restarted = false;
  let previousCanvas, wasReady = false;
  function add(parent, tag, cls, text){
    const el = document.createElement(tag);
    el.className = cls;
    el.textContent = text;
    parent.appendChild(el);
    return el;
  }
  add(host,"p","help","冷启动后先切一次页面，再快速横滑底栏切换至少 3 次，间隔小于 750 毫秒。最后回到这里查看。");
  const single = add(host,"p","help","");
  const multiple = add(host,"p","help","");
  add(host,"p","help","仅在本机统计按下到首帧的等待和后续帧间隔，松手约 360 毫秒后停止。未就绪和兜底时可显示原生控件。只检查底栏玻璃标记，不能直接判定屏幕闪动。");
  const row = add(host,"div","tool-row","");
  const reset = add(row,"button","btn-outline","重新计数");
  const copy = add(row,"button","btn-outline","复制结果");
  reset.type = copy.type = "button";
  const message = add(host,"div","help","");
  message.setAttribute("role","status");
  host.hidden = false;

  function format(label, s){
    if(!s) return label + " · 暂无样本";
    const time = s.intervals ? `最长 ${s.peak.toFixed(1)} 毫秒，超过 25 毫秒 ${s.slow}/${s.intervals} 次` : "帧间隔样本不足";
    return `${label} · ${s.switches} 次切页，${time}。底栏玻璃未就绪 ${s.waiting} 帧，原生兜底 ${s.fallback} 帧，就绪后中断 ${s.lost} 帧，画布更换 ${s.replaced} 次。`;
  }
  function render(){
    if(!host.open) return;
    single.textContent = format(restarted ? "重计后首切" : "首次切页", first);
    multiple.textContent = format("最近连续切页", rapid);
    copy.disabled = !first;
    message.textContent = "";
  }
  host.addEventListener("toggle",render);
  copy.onclick = async () => {
    try{
      await navigator.clipboard.writeText([single.textContent,multiple.textContent].join("\n"));
      message.textContent = "已复制本机测量结果";
    }catch{ message.textContent = "请长按上方结果手动复制"; }
  };

  function sample(state){
    const canvas = nav.querySelector("canvas[data-lg-canvas]");
    const native = nav.hasAttribute("data-lg-fallback");
    const ready = !native && canvas && canvas.width > 1 && canvas.height > 1 &&
      nav.hasAttribute("data-lg-entered") && (nav.hasAttribute("data-lg-native-labels") || nav.hasAttribute("data-lg-labels") || nav.hasAttribute("data-lg-lifted"));
    if(canvas && previousCanvas && canvas !== previousCanvas) state.replaced++;
    if(canvas) previousCanvas = canvas;
    if(ready) wasReady = true;
    else if(native) state.fallback++;
    else if(!wasReady) state.waiting++;
    if(wasReady && !ready) state.lost++;
  }
  function finish(){
    cancelAnimationFrame(frame);
    const s = gesture;
    gesture = null;
    if(!s?.switches) return;
    first ??= s;
    if(!sequence || s.up - sequence.up >= 750) sequence = totals();
    for(const key of ["switches","intervals","slow","waiting","fallback","lost","replaced"]) sequence[key] += s[key];
    sequence.peak = Math.max(sequence.peak,s.peak);
    sequence.up = s.up;
    if(sequence.switches >= 3) rapid = sequence;
    render();
  }
  function interrupt(){
    cancelAnimationFrame(frame);
    gesture = sequence = null;
  }
  reset.onclick = () => {
    interrupt();
    first = rapid = null;
    previousCanvas = null;
    wasReady = false;
    restarted = true;
    render();
  };
  function tick(t){
    const s = gesture;
    if(!s || document.hidden) return interrupt();
    if(t > s.last){
      const dt = t - s.last;
      s.intervals++;
      if(dt > 25) s.slow++;
      s.peak = Math.max(s.peak,dt);
      s.last = t;
    }
    sample(s);
    if(t >= s.until) finish();
    else frame = requestAnimationFrame(tick);
  }
  nav.addEventListener("pointerdown", e => {
    if(!e.isTrusted || !e.isPrimary || e.button !== 0 || document.hidden || !e.target.closest(".tab")) return;
    // A delayed first callback is part of the gesture. A same-frame rAF
    // timestamp may precede pointerdown, so tick only moves time forward.
    const last = gesture?.last ?? performance.now();
    if(gesture) finish();
    gesture = {...totals(), id:e.pointerId, page:selected(), last, until:performance.now()+3000};
    frame = requestAnimationFrame(tick);
  }, {passive:true});
  nav.addEventListener("pointerup", e => {
    if(!e.isTrusted || gesture?.id !== e.pointerId) return;
    const page = selected();
    if(!page || page === gesture.page) return interrupt();
    gesture.page = page;
    gesture.switches = 1;
    gesture.up = performance.now();
    gesture.until = gesture.up + 360;
  }, {passive:true});
  for(const type of ["pointercancel","lostpointercapture"]){
    nav.addEventListener(type,e => {
      if(e.isTrusted && gesture?.id === e.pointerId && !gesture.switches) interrupt();
    }, {passive:true});
  }
  window.addEventListener("blur",interrupt);
  window.addEventListener("pagehide",interrupt);
  document.addEventListener("visibilitychange",interrupt);
}
