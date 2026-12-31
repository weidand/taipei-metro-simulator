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
    if(window.__lazyInit&&window.__lazyInit[name])window.__lazyInit[name]();
    if(name==="map"&&onMapShown)requestAnimationFrame(onMapShown);
  }
  let onMapShown=null; /* 路網圖 IIFE 註冊：首次顯示時定寬+居中 */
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
    const inner=$("map-inner"),scroller=$("map-scroll");
    let svg=null,hit=null; /* 路網 SVG 首次打開地圖頁才注入（見 ensureMapSvg） */
    const defaultZoom=()=>100; /* 桌面/手機預設皆 100% */
    let zoom=defaultZoom();
    const level=$("map-zoom-level");
    /* 100% 的基準寬度（px）：手機 900、桌面 1050，固定值不隨容器寬變。
       舊版取 max(容器寬,1050)：隱藏時容器寬為 0 按 1050 算、顯示後 resize
       又按放寬後的容器寬（1600+）算，同一張圖打開方式不同寬度就不同，
       且寬度=容器寬時高度達 2100px+，居中台北車站必然截掉頂部。
       固定基準寬後 70%–320% 捏合全程有效，窄於容器時靠 margin 水平居中。 */
    const baseWidth=()=>(window.innerWidth<=640)?900:1050;
    function applyZoom(){inner.style.width=(baseWidth()*zoom/100)+"px";
      if(level)level.textContent=Math.round(zoom)+"%";}
    applyZoom();
    /* 首次打開/還原：水平居中中央區（台北車站 x=720，畫布 -140..1780）；
       桌面垂直錨點取「頂部不截斷」上限（可視頂約畫布 y=90，淡水端完整
       可見、板南線在底部），手機維持居中台北車站（y=1470）方便閱讀。 */
    let mapCentered=false;
    function centerMap(smooth){
      if(!scroller.clientWidth||!scroller.clientHeight)return;
      applyZoom(); /* 顯示後再定寬，避免隱藏時量到的尺寸 */
      const w=inner.offsetWidth,h=inner.offsetHeight;
      const scale=w/1920;
      const anchorY=(window.innerWidth<=640)?1470
        :Math.min(1470,scroller.clientHeight/2/scale+90);
      const left=inner.offsetLeft+w*860/1920-scroller.clientWidth/2;
      const top=h*anchorY/2560-scroller.clientHeight/2;
      scroller.scrollTo({
        left:Math.max(0,Math.min(left,scroller.scrollWidth-scroller.clientWidth)),
        top:Math.max(0,Math.min(top,scroller.scrollHeight-scroller.clientHeight)),
        behavior:smooth?"smooth":"auto"});
      mapCentered=true;
    }
    /* 任何入口（導覽點擊、直達 #/map、瀏覽器返回）首次顯示都定寬+居中；
       之後返回保留用戶平移/縮放位置，不再動 scroll */
    onMapShown=()=>{ensureMapSvg();if(!mapCentered)centerMap(false);};
    requestAnimationFrame(()=>{if(!$("map-view").hidden)onMapShown();});
    /* 以 (cx,cy)（容器內座標）為錨縮放；panX/panY 為錨點本身的位移（雙指中點移動） */
    function setZoom(next,cx,cy,panX,panY){
      const old=zoom;zoom=Math.max(70,Math.min(320,next));
      const f=zoom/old,sl=scroller.scrollLeft,st=scroller.scrollTop;
      applyZoom();
      if(cx!=null){scroller.scrollLeft=(sl+cx-(panX||0))*f-cx;
        scroller.scrollTop=(st+cy-(panY||0))*f-cy;}
    }
    /* 按鈕縮放才加寬度過渡動畫；捏合時絕不能有 transition，
       否則實際寬度落後於錨點計算，畫面抖動/跳變 */
    let zoomAnimTimer=null;
    function buttonZoom(next){
      inner.classList.add("zoom-anim");
      setZoom(next,scroller.clientWidth/2,scroller.clientHeight/2);
      clearTimeout(zoomAnimTimer);
      zoomAnimTimer=setTimeout(()=>inner.classList.remove("zoom-anim"),300);
    }
    $("map-zoom-in").addEventListener("click",()=>buttonZoom(zoom+35));
    $("map-zoom-out").addEventListener("click",()=>buttonZoom(zoom-35));
    $("map-zoom-reset").addEventListener("click",()=>{zoom=defaultZoom();applyZoom();
      requestAnimationFrame(()=>centerMap(true));});
    /* resize 跨手機/桌面斷點時基準寬會變：按可視中心內容比例還原位置，
       不跳回左上；未居中過（地圖還沒打開）只定寬 */
    window.addEventListener("resize",()=>{
      if(!mapCentered||!scroller.clientWidth){applyZoom();return;}
      const cx=(scroller.scrollLeft+scroller.clientWidth/2-inner.offsetLeft)/inner.offsetWidth;
      const cy=(scroller.scrollTop+scroller.clientHeight/2)/inner.offsetHeight;
      applyZoom();
      scroller.scrollLeft=inner.offsetLeft+cx*inner.offsetWidth-scroller.clientWidth/2;
      scroller.scrollTop=cy*inner.offsetHeight-scroller.clientHeight/2;
    });
    /* 按線路顏色標記 SVG 元素（線、站點圓、站名、線路徽章），供篩選淡化 */
    const COLOR_LINE={"#c48c31":"BR","#e3002c":"R","#f2a7bb":"R","#008659":"G","#f8b61c":"O",
      "#0070bd":"BL","#e6c200":"Y","#5ba8cf":"LB","#d94f3d":"V","#7ab648":"K",
      "#5d9c46":"GONDOLA","#8246af":"A"};
    const LINE_OP={BR:"taipei",R:"taipei",G:"taipei",O:"taipei",BL:"taipei",
      Y:"newtaipei",LB:"newtaipei",V:"newtaipei",K:"newtaipei",GONDOLA:"taipei",A:"taoyuan"};
    const tagged=[];
    /* 懶渲染：首頁/模擬器時 DOM 裡沒有路網圖的 ~440 個 SVG 節點；
       首次打開地圖頁才注入並標記，注入後釋放字串、保留 DOM
       （保留平移/縮放/篩選狀態，避免每次返回重解析）。 */
    function ensureMapSvg(){
      if(svg||typeof NETWORK_SVG==="undefined"||!NETWORK_SVG)return;
      inner.innerHTML=NETWORK_SVG;
      NETWORK_SVG=null; /* 釋放 SVG 字串，只留 DOM */
      svg=$("network-svg");hit=$("map-bl-hit");
      /* 注入時補上當前語言（i18n 初始化時 SVG 還不在 DOM） */
      if(window.I18N)svg.querySelectorAll("[data-i18n]").forEach(el=>{
        const t=window.I18N.t(el.getAttribute("data-i18n"));
        if(t&&t!==el.getAttribute("data-i18n"))el.textContent=t;
      });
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
      if(hit)hit.addEventListener("click",e=>{if(moved){e.preventDefault();return;}loadLine("BL");showSim();});
      applyFilter();
    }
    let opFilter="all",lineFilter=null;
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
        pinch={d:Math.hypot(a.x-b.x,a.y-b.y),zoom,
          mx:(a.x+b.x)/2,my:(a.y+b.y)/2};
        inner.classList.remove("zoom-anim"); /* 捏合中禁止寬度過渡 */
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
        const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
        if(pinch.d>0){
          const r=scroller.getBoundingClientRect();
          /* 以雙指中點為錨，並把中點位移一併平移，縮放+移動不跳 */
          setZoom(pinch.zoom*d/pinch.d,mx-r.left,my-r.top,mx-pinch.mx,my-pinch.my);
        }
        pinch.mx=mx;pinch.my=my;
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
        /* pointercancel（系統接管手勢）不觸發板南線點擊 */
        const goBl=e.type==="pointerup"&&drag&&drag.onBl&&!moved&&!wasPinch;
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
    /* iOS Safari 專有手勢事件：阻止整頁縮放搶走捏合 */
    ["gesturestart","gesturechange"].forEach(t=>
      scroller.addEventListener(t,e=>e.preventDefault(),{passive:false}));
    $("nav-map").addEventListener("click",()=>showView("map"));
    $("nav-fare").addEventListener("click",()=>showView("fare"));
  })();
  })();
