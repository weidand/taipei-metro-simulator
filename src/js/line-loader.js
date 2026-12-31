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
  var m={"主線":"branchMain","新北投支線":"branchXinbeitou","小碧潭支線":"branchXiaobitan","往迴龍":"branchHuilong","往蘆洲":"branchLuzhou","普通車":"branchCommuter","直達車":"branchExpress"};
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
  /* 同線切換支線／車種（主線↔新北投、小碧潭、迴龍／蘆洲、普通／直達）：
     以板南線為基準——方向定義不變（west=往陣列末站、站序條左端，
     east=往陣列首站、右端），各 path 站序朝向已與主線對齊，
     切換時保留目前車站與行車方向，不跳站、不反向。
     目前站在新 path 沒有的獨有站時，落到舊站序上最近的共同站
     （新北投→北投、小碧潭→七張、支線獨有站→大橋頭、普通車獨有站→最近直達停靠站）。 */
  const sameLine=state.lineCode===code&&STATIONS&&STATIONS[state.index];
  const prevCodes=sameLine?STATIONS.map(s=>s.code):null;
  const prevIndex=sameLine?state.index:-1;
  const prevDirection=sameLine?state.direction:null;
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
  state.phase="dwell";state.enroute=false;
  if(sameLine){
    const newCodes=STATIONS.map(s=>s.code);
    /* 保險：若新舊 path 共同段站序相反，翻轉方向標籤保持實際行車方向；
       現行資料各 path 朝向一致，正常切換不會觸發。 */
    const commonOld=prevCodes.filter(c=>newCodes.includes(c));
    const commonNew=newCodes.filter(c=>prevCodes.includes(c));
    const reversed=commonOld.length>1&&commonOld.join()!==commonNew.join();
    state.direction=reversed?(prevDirection==="west"?"east":"west"):prevDirection;
    let idx=newCodes.indexOf(prevCodes[prevIndex]);
    if(idx<0){
      for(let d=1;d<prevCodes.length&&idx<0;d++){
        for(const j of [prevIndex+d,prevIndex-d]){
          if(j>=0&&j<prevCodes.length&&newCodes.includes(prevCodes[j])){idx=newCodes.indexOf(prevCodes[j]);break;}
        }
      }
    }
    state.index=idx>=0?idx:Math.floor(STATIONS.length/2);
  }else{
    state.direction="west";
    const si=STATIONS.findIndex(s=>s.code===L.start);
    state.index=si>=0?si:Math.floor(STATIONS.length/2);
  }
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
