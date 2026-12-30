function mkStations(raw,lineCode){
  return raw.map(([code,zh,en],i)=>{
    const badges=(TB[zh]||[]).filter(b=>b[0]!==lineCode);
    const names=badges.map(b=>b[1]);
    return {code,zh,en,ja:zh,ko:zh,
      transfer:names.length?"轉乘"+names.join("、"):"",
      transferEn:names.length?"transfer at this station":"",
      door:(i===0||i===raw.length-1)?"right":"left",_badges:badges};
  });
}
function branchLabel(label){
  var m={"主線":"branchMain","新北投支線":"branchXinbeitou","小碧潭支線":"branchXiaobitan","往迴龍":"branchHuilong","往蘆洲":"branchLuzhou"};
  return m[label]?T(m[label],label):label;
}
function refreshLineLabels(){
  var code=state.lineCode||"BL",L=LINES[code];if(!L)return;
  var first=STATIONS[0],last=STATIONS[STATIONS.length-1];
  $("brand-badge").textContent=code;
  $("brand-sub").textContent=lineNameOf(L)+(curLang()==="en"||curLang()==="ja"||curLang()==="ko"?"":" "+L.en)+" · "+T("lcdEdition","車廂 LCD 版");
  $("lcd-line-name").textContent=lineNameOf(L);
  $("route-badge").textContent=code;
  $("route-title").textContent=lineNameOf(L);
  $("route-sub").textContent=curLang()==="en"?L.zh:L.en;
  $("station-count").textContent=T("allStations","全部車站（{n} 站）",{n:STATIONS.length});
  els.dirWest.textContent=T("toFmt","往 {s}",{s:stationNameOf(last)});
  els.dirEast.textContent=T("toFmt","往 {s}",{s:stationNameOf(first)});
  document.querySelectorAll("#branch-switch button").forEach(function(b){if(b.dataset.label)b.textContent=branchLabel(b.dataset.label);});
}
function loadLine(code,branchIdx){
  const L=LINES[code];if(!L)return;
  branchIdx=branchIdx||0;
  stopAuto();state.seq++;clearTimers();setNextBusy(false);
  stopSpeech();
  state.lineCode=code;state.branch=branchIdx;state.operator=L.operator;
  if(code==="BL"){STATIONS=BL_STATIONS;TRANSFER_BADGES=BL_BADGES;}
  else{
    STATIONS=mkStations(L.paths[branchIdx][1],code);
    TRANSFER_BADGES={};
    STATIONS.forEach(s=>{if(s._badges.length)TRANSFER_BADGES[s.code]=s._badges;});
  }
  const first=STATIONS[0],last=STATIONS[STATIONS.length-1];
  TERMINALS={west:{zh:last.zh,en:last.en},east:{zh:first.zh,en:first.en}};
  state.direction="west";state.phase="dwell";
  const si=STATIONS.findIndex(s=>s.code===L.start);
  state.index=si>=0?si:Math.floor(STATIONS.length/2);
  const root=document.documentElement.style;
  root.setProperty("--blue",L.color);root.setProperty("--blue-dark",L.dark);root.setProperty("--blue-soft",L.soft);
  refreshLineLabels();
  const bs=$("branch-switch");
  if(L.paths.length>1){
    bs.hidden=false;bs.innerHTML="";
    L.paths.forEach(([label],i)=>{
      const b=document.createElement("button");
      b.type="button";b.className="dir-btn"+(i===branchIdx?" active":"");b.dataset.label=label;b.textContent=branchLabel(label);
      b.addEventListener("click",()=>loadLine(code,i));
      bs.appendChild(b);
    });
  }else bs.hidden=true;
  buildRoute();
  render(announcement("next"));
}
buildRoute();
