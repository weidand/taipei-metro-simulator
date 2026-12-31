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
  /* ===== 路網圖：運營商篩選 / 圖例高亮 / 縮放（含雙指捏合）/ 點擊板南線 ===== */
  (function(){
    const inner=$("map-inner"),scroller=$("map-scroll"),svg=$("network-svg");
    const defaultZoom=()=>100; /* 桌面/手機預設皆 100% */
    let zoom=defaultZoom();
    const level=$("map-zoom-level");
    function applyZoom(){inner.style.width=zoom+"%";if(level)level.textContent=Math.round(zoom)+"%";}
    applyZoom();
    /* 首次打開/還原時居中到中央區（台北車站 720,1470 / 畫布 -140..1780 x 2560） */
    let mapCentered=false;
    function centerMap(smooth){
      if(!scroller.clientWidth)return;
      const left=inner.scrollWidth*860/1920-scroller.clientWidth/2;
      const top=inner.scrollHeight*1470/2560-scroller.clientHeight/2;
      scroller.scrollTo({left:Math.max(0,left),top:Math.max(0,top),behavior:smooth?"smooth":"auto"});
      mapCentered=true;
    }
    requestAnimationFrame(()=>{if(!$("map-view").hidden)centerMap(false);});
    function setZoom(next,cx,cy){
      const old=zoom;zoom=Math.max(70,Math.min(320,next));
      if(zoom===old){applyZoom();return;}
      const f=zoom/old,sl=scroller.scrollLeft,st=scroller.scrollTop;
      applyZoom();
      if(cx!=null){scroller.scrollLeft=(sl+cx)*f-cx;scroller.scrollTop=(st+cy)*f-cy;}
    }
    $("map-zoom-in").addEventListener("click",()=>setZoom(zoom+35,scroller.clientWidth/2,scroller.clientHeight/2));
    $("map-zoom-out").addEventListener("click",()=>setZoom(zoom-35,scroller.clientWidth/2,scroller.clientHeight/2));
    $("map-zoom-reset").addEventListener("click",()=>{zoom=defaultZoom();applyZoom();
      requestAnimationFrame(()=>centerMap(true));});
    /* 按線路顏色標記 SVG 元素（線、站點圓、站名、線路徽章），供篩選淡化 */
    const COLOR_LINE={"#c48c31":"BR","#e3002c":"R","#f2a7bb":"R","#008659":"G","#f8b61c":"O",
      "#0070bd":"BL","#bfe0f5":"BL","#e6c200":"Y","#5ba8cf":"LB","#d94f3d":"V","#7ab648":"K",
      "#5d9c46":"GONDOLA","#8246af":"A"};
    const LINE_OP={BR:"taipei",R:"taipei",G:"taipei",O:"taipei",BL:"taipei",
      Y:"newtaipei",LB:"newtaipei",V:"newtaipei",K:"newtaipei",GONDOLA:"newtaipei",A:"taoyuan"};
    const tagged=[];
    if(svg){
      let lastLine=null;
      [...svg.children].forEach(el=>{
        const tag=el.tagName.toLowerCase();
        const x=parseFloat(el.getAttribute("x")),y=parseFloat(el.getAttribute("y"));
        if(x>=1170&&y<=700){lastLine=null;return;} /* 圖例區不參與淡化 */
        if(el.getAttribute("data-lines")){tagged.push(el);lastLine=null;return;} /* 轉乘站組：依所屬全部線路判斷 */
        let line=COLOR_LINE[(el.getAttribute("stroke")||"").toLowerCase()]
              ||COLOR_LINE[(el.getAttribute("fill")||"").toLowerCase()]||null;
        if(!line&&tag==="text"&&lastLine)line=lastLine; /* 站名跟隨前一個站點圓 */
        if(line){
          el.setAttribute("data-line",line);
          el.setAttribute("data-operator",LINE_OP[line]);
          tagged.push(el);lastLine=line;
        }else if(tag!=="text"){lastLine=null;}
      });
    }
    let opFilter="all",lineFilter=null;
    const hit=$("map-bl-hit");
    function applyFilter(){
      tagged.forEach(el=>{
        const lines=(el.getAttribute("data-lines")||el.getAttribute("data-line")||"").split(" ").filter(Boolean);
        const operators=(el.getAttribute("data-operators")||el.getAttribute("data-operator")||"").split(" ").filter(Boolean);
        const dim=(opFilter!=="all"&&!operators.includes(opFilter))
               ||(lineFilter&&!lines.includes(lineFilter));
        el.classList.toggle("map-dim",!!dim);
      });
      if(hit)hit.style.pointerEvents=
        ((opFilter!=="all"&&opFilter!=="taipei")||(lineFilter&&lineFilter!=="BL"))?"none":"";
      document.querySelectorAll("[data-operator-filter]").forEach(b=>{
        const on=b.getAttribute("data-operator-filter")===opFilter;
        b.classList.toggle("active",on);b.setAttribute("aria-pressed",String(on));});
      document.querySelectorAll("[data-line-filter]").forEach(b=>{
        const on=b.getAttribute("data-line-filter")===lineFilter;
        b.classList.toggle("active",on);b.setAttribute("aria-pressed",String(on));});
    }
    document.querySelectorAll("[data-operator-filter]").forEach(b=>{
      b.addEventListener("click",()=>{
        const op=b.getAttribute("data-operator-filter");
        /* 再點一次已選中的運營商 → 回到「全部路線」；點「全部路線」保持全部 */
        opFilter=(op!=="all"&&opFilter===op)?"all":op;
        lineFilter=null;applyFilter();
      });
    });
    document.querySelectorAll("[data-line-filter]").forEach(b=>{
      b.addEventListener("click",()=>{
        const code=b.getAttribute("data-line-filter");
        lineFilter=(lineFilter===code)?null:code;
        if(lineFilter)opFilter="all";
        applyFilter();
      });
    });
    applyFilter();
    /* 拖拽平移 + 雙指捏合縮放（Pointer Events 統一處理） */
    const pointers=new Map();
    let drag=null,moved=false,pinch=null;
    scroller.addEventListener("pointerdown",e=>{
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      try{scroller.setPointerCapture(e.pointerId);}catch(_){}
      if(pointers.size===2){
        const [a,b]=[...pointers.values()];
        pinch={d:Math.hypot(a.x-b.x,a.y-b.y),zoom};
        drag=null;moved=true;
      }else if(pointers.size===1){
        drag={x:e.clientX,y:e.clientY,sl:scroller.scrollLeft,st:scroller.scrollTop,
          onBl:e.target&&e.target.id==="map-bl-hit"};
        moved=false;
      }
      scroller.classList.add("dragging");
    });
    scroller.addEventListener("pointermove",e=>{
      if(!pointers.has(e.pointerId))return;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pinch&&pointers.size>=2){
        const [a,b]=[...pointers.values()];
        const d=Math.hypot(a.x-b.x,a.y-b.y);
        if(pinch.d>0){
          const r=scroller.getBoundingClientRect();
          setZoom(pinch.zoom*d/pinch.d,(a.x+b.x)/2-r.left,(a.y+b.y)/2-r.top);
        }
        return;
      }
      if(!drag)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.abs(dx)+Math.abs(dy)>6)moved=true;
      scroller.scrollLeft=drag.sl-dx;scroller.scrollTop=drag.st-dy;
    });
    const endPointer=e=>{
      const wasPinch=!!pinch;
      pointers.delete(e.pointerId);
      if(pointers.size<2)pinch=null;
      if(pointers.size===0){
        const goBl=drag&&drag.onBl&&!moved&&!wasPinch;
        drag=null;scroller.classList.remove("dragging");
        if(goBl){loadLine("BL");showSim();}
      }else if(pointers.size===1&&!pinch){
        const [pt]=[...pointers.values()];
        drag={x:pt.x,y:pt.y,sl:scroller.scrollLeft,st:scroller.scrollTop,onBl:false};
        moved=true; /* 捏合後剩一指不觸發點擊 */
      }
    };
    scroller.addEventListener("pointerup",endPointer);
    scroller.addEventListener("pointercancel",endPointer);
    if(hit)hit.addEventListener("click",e=>{if(moved){e.preventDefault();return;}loadLine("BL");showSim();});
    $("nav-map").addEventListener("click",()=>{showView("map");
      if(!mapCentered)requestAnimationFrame(()=>centerMap(false));});
    $("nav-fare").addEventListener("click",()=>showView("fare"));
  })();
  })();
