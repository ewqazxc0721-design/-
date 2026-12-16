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
