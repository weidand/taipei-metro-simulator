/* ===== 時刻表（推算）：首末班 + 尖峰/離峰/深夜班距，站序位置偏移 =====
   形式參考 Eric Yu 台北捷運時刻表 https://ericyu.org/TaipeiMetroTime/ ，時刻為本站自行推算 */
(function(){
  const ORDER=TIMETABLE_ORDER,CFG=TIMETABLE_CFG;
  const state={code:"BL",dir:1,station:"BL12",holiday:null,service:"commuter"};
  function linePaths(code){
    if(code==="BL")return [BL_STATIONS.map(s=>[s.code,s.zh,s.en])];
    /* 機場捷運依車種只取該 path（普通 A1–A13／直達 A1、A3、A8、A12、A13），
       避免步數圖被另一車種的捷徑污染；其他線維持全部 path（支線計步） */
    if(code==="A")return [LINES.A.paths[state.service==="express"?1:0][1]];
    return LINES[code].paths.map(p=>p[1]);
  }
  function lineStations(code){
    const seen=new Map();
    for(const path of linePaths(code))for(const [c,zh,en] of path)
      if(!seen.has(c))seen.set(c,{code:c,zh,en});
    return [...seen.values()];
  }
  /* 站距步數：以各路徑相鄰站建圖，BFS 自起點站（支線自動經轉乘站計步） */
  function stepsFrom(code,originCode){
    const adj=new Map();
    for(const path of linePaths(code))for(let i=0;i<path.length;i++){
      const c=path[i][0];if(!adj.has(c))adj.set(c,[]);
      if(i>0)adj.get(c).push(path[i-1][0]);
      if(i<path.length-1)adj.get(c).push(path[i+1][0]);
    }
    const dist=new Map([[originCode,0]]),q=[originCode];
    while(q.length){const c=q.shift();
      for(const n of adj.get(c)||[])if(!dist.has(n)){dist.set(n,dist.get(c)+1);q.push(n);}}
    return dist;
  }
  function headway(cfg,t,holiday,i){
    if(t>=1380)return cfg.late;                       /* 23:00 後 */
    if(!holiday&&((t>=420&&t<540)||(t>=1020&&t<1170))) /* 尖峰 07–09、17–19:30 */
      return cfg.peak[i%cfg.peak.length];
    return cfg.off;
  }
  function genTimes(code,dirIdx,stationCode,holiday){
    if(code==="A"&&typeof TT_REAL_A!=="undefined"){
      const mainA=linePaths(code)[0],termA=[mainA[0],mainA[mainA.length-1]];
      const key=state.service+"|"+dirIdx+"|"+(holiday?1:0)+"|"+stationCode;
      if(TT_REAL_A[key])return{times:TT_REAL_A[key],dest:termA[dirIdx],origin:termA[1-dirIdx],offset:0};
    }
    if(typeof TT_REAL!=="undefined"){
      const rk=code+"|"+dirIdx+"|"+(holiday?1:0)+"|"+stationCode,rv=TT_REAL[rk];
      if(rv){const main=linePaths(code)[0],term=[main[0],main[main.length-1]];
        const times=[rv[0]];for(const ch of rv[1])times.push(times[times.length-1]+ch.charCodeAt(0)-35);
        return{times,dest:term[dirIdx],origin:term[1-dirIdx],offset:0};}
    }
    const cfg=(code==="A"&&state.service==="express")?CFG.Aexpress:CFG[code];
    const main=linePaths(code)[0];
    const termini=[main[0],main[main.length-1]];
    const dest=termini[dirIdx],origin=termini[1-dirIdx];
    /* 直達車用各停靠站實際行駛偏移（A1→A13 約 38 分），其餘按站距步數 */
    const offset=cfg.offsets
      ?Math.abs((cfg.offsets[stationCode]??0)-(cfg.offsets[origin[0]]??0))
      :Math.round((stepsFrom(code,origin[0]).get(stationCode)??0)*cfg.per);
    const times=[];let t=cfg.first,i=0;
    while(t<=cfg.last){times.push(t+offset);t+=headway(cfg,t,holiday,i++);}
    /* 首末班用 TDX 官方 FirstLastTimetable 校準端點，中間班次仍推算 */
    if(typeof TT_FIRSTLAST!=="undefined"){
      const fl=TT_FIRSTLAST[code+"|"+dirIdx+"|"+stationCode];
      if(fl){const mid=times.filter(x=>x>fl[0]&&x<fl[1]);
        return{times:[fl[0],...mid,fl[1]],dest,origin,offset};}
    }
    return{times,dest,origin,offset};
  }
  function taipeiNow(){
    const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Taipei",hour12:false,
      weekday:"short",hour:"2-digit",minute:"2-digit"}).formatToParts(new Date());
    const get=k=>parts.find(p=>p.type===k).value;
    return{min:(+get("hour")%24)*60+(+get("minute")),
      holiday:["Sat","Sun"].includes(get("weekday"))};
  }
  const fmt=t=>String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0");
  const SIMP={"廣":"广","宮":"宫","臺":"台","車":"车","門":"门","國":"国","紀":"纪","館":"馆","義":"义","東":"东","萬":"万","蘆":"芦","迴":"回","龍":"龙","鶯":"莺","峽":"峡","場":"场","機":"机","園":"园","區":"区","業":"业","產":"产","莊":"庄","頭":"头","橋":"桥","鐵":"铁","運":"运","線":"线","環":"环","灣":"湾","雙":"双","連":"连","權":"权","圓":"圆","劍":"剑","關":"关","圍":"围","樹":"树","復":"复","崗":"岗","巖":"岩","陽":"阳","貿":"贸","廈":"厦","學":"学","醫":"医","長":"长","體":"体","鳳":"凤","輔":"辅","慶":"庆","賢":"贤","靈":"灵","龜":"龟","埔":"埔","唭":"唭"};
  const norm=q=>[...String(q).trim().toLowerCase()].map(c=>SIMP[c]||c).join("").replace(/[\s\/／·・-]/g,"");

  state.holiday=taipeiNow().holiday;
  const linesEl=$("tt-lines"),dirEl=$("tt-dir"),dayEl=$("tt-day"),
        serviceField=$("tt-service-field"),serviceEl=$("tt-service"),
        input=$("tt-station"),drop=$("tt-drop"),card=$("tt-card");
  function buildLineBtns(){linesEl.innerHTML=ORDER.map(c=>'<button type="button" data-code="'+c+'">'+
    '<span class="line-badge" style="background:'+LINES[c].color+'">'+c+'</span><span class="tt-line-name">'+lineNameOf(LINES[c])+'</span></button>').join("");
  linesEl.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{
    state.code=b.dataset.code;state.dir=1;
    state.station=LINES[state.code].start;render();
  }));}
  dayEl.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{
    state.holiday=b.dataset.day==="holiday";render();
  }));
  /* 車種切換（僅機場捷運顯示）：切直達時非停靠站吸附到最近直達站 */
  function snapStationToService(){
    const stops=lineStations(state.code).map(s=>s.code);
    if(stops.includes(state.station))return;
    const all=LINES.A.paths[0][1].map(s=>s[0]);
    const idx=all.indexOf(state.station);
    state.station=stops.reduce((best,c)=>
      Math.abs(all.indexOf(c)-idx)<Math.abs(all.indexOf(best)-idx)?c:best,stops[0]);
  }
  if(serviceEl)serviceEl.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{
    state.service=b.dataset.service;
    if(state.code==="A")snapStationToService();
    render();
  }));
  function stationObj(){return lineStations(state.code).find(s=>s.code===state.station);}
  function showDrop(showAll){
    const q=showAll?"":norm(input.value);
    const hits=lineStations(state.code).filter(st=>!q||
      (norm(st.zh)+norm(st.en)+st.code.toLowerCase()).includes(q));
    drop.innerHTML=hits.length?hits.map(st=>
      '<button type="button" data-code="'+st.code+'">'+
      '<span class="line-badge" style="background:'+LINES[state.code].color+'">'+st.code+'</span>'+
      '<span>'+st.zh+'</span><span class="fd-en">'+st.en+'</span></button>').join("")
      :'<button type="button" disabled>'+T("notFound","找不到車站")+'</button>';
    drop.hidden=false;
    drop.querySelectorAll("button[data-code]").forEach(b=>b.addEventListener("click",()=>{
      state.station=b.dataset.code;drop.hidden=true;render();
    }));
  }
  input.addEventListener("focus",()=>{input.select();showDrop(true);});
  input.addEventListener("input",()=>showDrop(false));
  input.addEventListener("keydown",e=>{if(e.key==="Escape")drop.hidden=true;});
  input.addEventListener("blur",()=>setTimeout(()=>{drop.hidden=true;
    const st=stationObj();if(st)input.value=st.zh;},180));

  function render(){
    if(state.code==="A")snapStationToService();
    if(serviceField)serviceField.hidden=state.code!=="A";
    if(serviceEl)serviceEl.querySelectorAll("button").forEach(b=>
      b.classList.toggle("active",b.dataset.service===state.service));
    const L=LINES[state.code],st=stationObj();
    card.style.setProperty("--ttc",L.color);card.style.setProperty("--tts",L.soft);
    linesEl.querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.code===state.code));
    const main=linePaths(state.code)[0];
    const termini=[main[0],main[main.length-1]];
    dirEl.innerHTML=termini.map((t,i)=>'<button type="button" data-dir="'+i+'"'+
      (i===state.dir?' class="active"':'')+'>'+T("toFmt","往 {s}",{s:curLang()==="en"?t[2]:t[1]})+'</button>').join("");
    dirEl.querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{
      state.dir=+b.dataset.dir;render();}));
    dayEl.querySelectorAll("button").forEach(b=>
      b.classList.toggle("active",(b.dataset.day==="holiday")===state.holiday));
    if(st&&document.activeElement!==input)input.value=st.zh;

    const{times,dest}=genTimes(state.code,state.dir,state.station,state.holiday);
    const now=taipeiNow(),isToday=now.holiday===state.holiday;
    const nextT=isToday?times.find(t=>t>now.min):undefined;
    $("tt-first").textContent=fmt(times[0]);
    $("tt-last").textContent=fmt(times[times.length-1]);
    $("tt-now").textContent=fmt(now.min);
    $("tt-next").innerHTML=!isToday?'<small>'+T("ttSwitchTo","切換至{d}查看",{d:T(now.holiday?"ttHoliday":"ttWeekday",now.holiday?"假日":"平日")})+'</small>'
      :nextT!==undefined?fmt(nextT)+'<small>'+T("ttInMin"," · 約 {n} 分鐘後",{n:nextT-now.min})+'</small>'
      :'<small>'+T("ttEnded","今日班次已結束")+'</small>';
    $("tt-head").textContent=T("ttHead","{l} {s} {c} 站 · 往{d} · {day}時刻表（共 {n} 班）",
      {l:lineNameOf(L)+(state.code==="A"?" "+T(state.service==="express"?"branchExpress":"branchCommuter",state.service==="express"?"直達車":"普通車"):""),s:st?(curLang()==="en"?st.en:st.zh):"",c:st?st.code:"",
       d:curLang()==="en"?dest[2]:dest[1],
       day:T(state.holiday?"ttHoliday":"ttWeekday",state.holiday?"假日":"平日"),n:times.length});
    const byHour=new Map();
    for(const t of times){const h=Math.floor(t/60);
      if(!byHour.has(h))byHour.set(h,[]);byHour.get(h).push(t);}
    $("tt-grid").innerHTML=[...byHour.entries()].map(([h,ts])=>
      '<div class="tt-row"><div class="tt-hour">'+h+'</div><div class="tt-mins">'+
      ts.map(t=>'<span class="tt-min'+(t===nextT?" next":isToday&&t<=now.min?" past":"")+
        '"'+(t===nextT?' id="tt-next-chip" title="'+T("ttNextTitle","下一班 {t}",{t:fmt(t)})+'"':"")+'>'+
        String(t%60).padStart(2,"0")+"</span>").join("")+"</div></div>").join("");
  }
  /* 懶初始化：首次進時刻表頁才建線路按鈕並渲染整表
     （首頁時 DOM 裡沒有 ~200 個分鐘格子） */
  let ttReady=false;
  function initTimetable(){
    if(ttReady)return;ttReady=true;
    buildLineBtns();render();
  }
  (window.__lazyInit=window.__lazyInit||{}).timetable=initTimetable;
  if(!$("timetable-view").hidden)initTimetable(); /* 直達 #/timetable 載入 */
  (window.__i18nHooks=window.__i18nHooks||[]).push(function(){if(ttReady){buildLineBtns();render();}});
  setInterval(()=>{if(ttReady&&!$("timetable-view").hidden)render();},60000);
})();
