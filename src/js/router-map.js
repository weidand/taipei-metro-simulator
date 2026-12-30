/* ===== 主頁 ↔ 模擬器切換 ===== */
(function(){
  const views={home:$("home-view"),sim:$("sim-view"),map:$("map-view"),fare:$("fare-view"),timetable:$("timetable-view"),about:$("about-view")};
  const homeView=views.home,simView=views.sim,toast=$("toast");
  let currentView="home";
  function stopSimAudio(){
    stopAuto();state.seq++;clearTimers();setNextBusy(false);
    if(state.ambient){state.ambient=false;setAmbient(false);
      refreshControls();els.btnAmbient.setAttribute("aria-pressed","false");}
    stopSpeech();
  }
  function hashFor(name){
    if(name==="sim")return "#/line/"+(state.lineCode||"BL");
    if(name==="map")return "#/map";
    if(name==="fare")return "#/fare";
    if(name==="timetable")return "#/timetable";
    if(name==="about")return "#/about";
    return "#/";
  }
  function showView(name,opts){
    if(currentView==="sim"&&name!=="sim")stopSimAudio();
    Object.entries(views).forEach(([k,el])=>{el.hidden=k!==name;});
    currentView=name;
    if(!opts||opts.push!==false){
      const h=hashFor(name);
      if(location.hash!==h)history.pushState({view:name}, "", h);
    }
    window.scrollTo({top:0,behavior:"smooth"});
  }
  /* ===== History 路由：瀏覽器返回 / 滑鼠側鍵 ===== */
  let lastHash=null;
  function applyRoute(){
    const h=location.hash||"#/";
    if(h===lastHash&&currentView!=="home")return;
    lastHash=h;
    const m=h.match(/^#\/line\/([A-Za-z]+)$/);
    if(m&&LINES[m[1].toUpperCase()]){
      const code=m[1].toUpperCase();
      if(state.lineCode!==code)loadLine(code);
      showView("sim",{push:false});
    }else if(h==="#/map")showView("map",{push:false});
    else if(h==="#/fare")showView("fare",{push:false});
    else if(h==="#/timetable")showView("timetable",{push:false});
    else if(h==="#/about")showView("about",{push:false});
    else showView("home",{push:false});
  }
  window.addEventListener("popstate",applyRoute);
  window.addEventListener("hashchange",applyRoute);
  let toastTimer=null;
  function showToast(msg){
    toast.textContent=msg;toast.classList.add("show");
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),2600);
  }
  function showSim(){showView("sim");}
  function showHome(){showView("home");}
  document.querySelectorAll(".line-card").forEach(card=>{
    card.addEventListener("click",()=>{loadLine(card.dataset.code);showSim();});
  });
  $("btn-home").addEventListener("click",showHome);
  $("btn-home-map").addEventListener("click",showHome);
  $("btn-home-fare").addEventListener("click",showHome);
  $("btn-home-timetable").addEventListener("click",showHome);
  $("btn-home-about").addEventListener("click",showHome);
  applyRoute(); /* 首次載入按 hash 開對應視圖 */
  $("nav-about").addEventListener("click",()=>showView("about"));
  $("nav-timetable").addEventListener("click",()=>showView("timetable"));
  /* ===== 路網圖縮放 + 點擊板南線進入模擬器 ===== */
  (function(){
    const inner=$("map-inner"),scroller=$("map-scroll");
    const defaultZoom=()=>window.innerWidth<700?190:135;
    let zoom=defaultZoom();
    function applyZoom(){inner.style.width=zoom+"%";}
    applyZoom();
    $("map-zoom-in").addEventListener("click",()=>{zoom=Math.min(320,zoom+35);applyZoom();});
    $("map-zoom-out").addEventListener("click",()=>{zoom=Math.max(70,zoom-35);applyZoom();});
    $("map-zoom-reset").addEventListener("click",()=>{zoom=defaultZoom();applyZoom();
      scroller.scrollTo({left:0,top:0,behavior:"smooth"});});
    /* 拖拽平移（滑鼠/觸摸統一 Pointer Events） */
    let drag=null,moved=false;
    scroller.addEventListener("pointerdown",e=>{
      drag={x:e.clientX,y:e.clientY,sl:scroller.scrollLeft,st:scroller.scrollTop,
        onBl:e.target&&e.target.id==="map-bl-hit"};
      moved=false;scroller.classList.add("dragging");
      scroller.setPointerCapture(e.pointerId);
    });
    scroller.addEventListener("pointermove",e=>{
      if(!drag)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.abs(dx)+Math.abs(dy)>6)moved=true;
      scroller.scrollLeft=drag.sl-dx;scroller.scrollTop=drag.st-dy;
    });
    const endDrag=()=>{const goBl=drag&&drag.onBl&&!moved;drag=null;
      scroller.classList.remove("dragging");if(goBl){loadLine("BL");showSim();}};
    scroller.addEventListener("pointerup",endDrag);
    scroller.addEventListener("pointercancel",endDrag);
    const hit=$("map-bl-hit");
    if(hit)hit.addEventListener("click",e=>{if(moved){e.preventDefault();return;}loadLine("BL");showSim();});
    $("nav-map").addEventListener("click",()=>showView("map"));
    $("nav-fare").addEventListener("click",()=>showView("fare"));
  })();
  })();
