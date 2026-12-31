/* ===== 票價邏輯 ===== */
(function(){
  function fareForKm(km){for(const [limit,price] of FARE_TIERS)if(km<=limit)return price;return 65;}
  function airportFare(km){return Math.max(20,Math.round((20+3.45*km)/5)*5);}
  // 建圖：同名站合併為轉乘節點（懶初始化：首次進票價頁才建，
  // 首頁/模擬器時不佔這份站點索引與鄰接表）
  const FARE_STATIONS=new Map(),FARE_GRAPH=new Map();
  let fareGraphBuilt=false;
  function ensureFareGraph(){
    if(fareGraphBuilt)return;fareGraphBuilt=true;
  for(const [key,line] of Object.entries(NET)){
    for(const path of line.paths){
      path.forEach(([code,zh,en],i)=>{
        if(!FARE_STATIONS.has(zh))FARE_STATIONS.set(zh,{zh,en,codes:[],lines:[]});
        const st=FARE_STATIONS.get(zh);
        if(!st.codes.includes(code))st.codes.push(code);
        if(!st.lines.some(l=>l.key===key))st.lines.push({key,name:line.name,color:line.color});
        if(!FARE_GRAPH.has(zh))FARE_GRAPH.set(zh,[]);
        if(i<path.length-1){
          const next=path[i+1][1],km=path[i][3]*({BR:.95,R:.97,G:.9,O:.95,Y:.92,LB:1.05}[key]||1);
          FARE_GRAPH.get(zh).push({to:next,km,line:key});
          if(!FARE_GRAPH.has(next))FARE_GRAPH.set(next,[]);
          FARE_GRAPH.get(next).push({to:zh,km,line:key});
        }
      });
    }
  }
  }
  function shortestPath(from,to){
    // 狀態含目前路線，轉乘加 2km 等效懲罰，避免不合理多次轉乘捷徑；里程仍按實際累計
    const start=from+"|",dist=new Map([[start,0]]),kmOf=new Map([[start,0]]),prev=new Map(),done=new Set();
    let endState=null;
    while(true){
      let cur=null,best=Infinity;
      for(const [n,d] of dist)if(!done.has(n)&&d<best){best=d;cur=n;}
      if(cur===null)break;
      const node=cur.slice(0,cur.lastIndexOf("|")),line=cur.slice(cur.lastIndexOf("|")+1);
      if(node===to){endState=cur;break;}
      done.add(cur);
      for(const e of FARE_GRAPH.get(node)||[]){
        const ns=e.to+"|"+e.line,nd=best+e.km+(line&&line!==e.line?2:0);
        if(nd<(dist.get(ns)??Infinity)){dist.set(ns,nd);kmOf.set(ns,kmOf.get(cur)+e.km);prev.set(ns,{fromState:cur,from:node,km:e.km,line:e.line});}
      }
    }
    if(!endState)return null;
    const nodes=[to],edges=[];let cur=endState;
    while(prev.has(cur)){const p=prev.get(cur);edges.unshift({from:p.from,to:nodes[0],km:p.km,line:p.line});nodes.unshift(p.from);cur=p.fromState;}
    return{nodes,edges,km:kmOf.get(endState)};
  }
  function calcNetworkFare(from,to){
    ensureFareGraph();
    if(from===to)return{stops:0,km:0,price:0,transfers:0,summary:from+" → "+to+T("fareSame","（同一站）")};
    const r=shortestPath(from,to);if(!r)return null;
    let metroKm=0,airportKm=0;
    for(const e of r.edges){if(e.line==="A")airportKm+=e.km;else metroKm+=e.km;}
    let price=0;const parts=[];
    if(metroKm>0){price+=fareForKm(metroKm);parts.push(T("fareMetro","捷運")+" NT$"+fareForKm(metroKm));}
    if(airportKm>0){price+=airportFare(airportKm);parts.push(T("fareAirport","機場捷運")+" NT$"+airportFare(airportKm));}
    // 路線概要：依線分段
    const segs=[];let curLine=null,segFrom=null;
    r.edges.forEach((e,i)=>{
      if(e.line!==curLine){if(curLine)segs.push({line:curLine,from:segFrom,to:e.from});curLine=e.line;segFrom=e.from;}
      if(i===r.edges.length-1)segs.push({line:curLine,from:segFrom,to:e.to});
    });
    const lnName=c=>T("ln"+c,NET[c].name);
    const summary=segs.map((s,i)=>(i===0?lnName(s.line)+" ":T("fareTransferAt","於{s}轉乘{l}",{s:s.from,l:lnName(s.line)})+" ")+s.from+"→"+s.to).join("；");
    return{stops:r.edges.length,km:Math.round(r.km*10)/10,price,transfers:segs.length-1,summary,parts};
  }
  const SIMP_MAP={"廣":"广","慈":"慈","宮":"宫","臺":"台","車":"车","門":"门","國":"国","紀":"纪","館":"馆","義":"义","東":"东","萬":"万","豐":"丰","蘆":"芦","迴":"回","龍":"龙","鶯":"莺","峽":"峡","場":"场","機":"机","園":"园","區":"区","業":"业","產":"产","莊":"庄","頭":"头","橋":"桥","埔":"埔","鐵":"铁","運":"运","線":"线","環":"环","灣":"湾","雙":"双","連":"连","權":"权","圓":"圆","劍":"剑","關":"关","圍":"围","樹":"树","復":"复","崗":"岗","唭":"唭","巖":"岩","陽":"阳","貿":"贸","廈":"厦","學":"学","醫":"医","長":"长","庚":"庚","體":"体","龜":"龟","鳳":"凤","輔":"辅","慶":"庆","賢":"贤","聖":"圣","靈":"灵","龜山":"龟山"};
  function normQuery(s){
    let out="";for(const ch of String(s).trim().toLowerCase())out+=SIMP_MAP[ch]||ch;
    return out.replace(/[\s\/／·・-]/g,"");
  }
  (function(){
    const inputs={from:$("fare-from"),to:$("fare-to")},drops={from:$("fare-from-drop"),to:$("fare-to-drop")};
    const selected={from:"台北車站",to:"板橋"};
    let all=[],fareReady=false;
    function badges(st){return st.lines.map(l=>'<span class="line-badge" style="background:'+l.color+'">'+l.key+'</span>').join("");}
    const activeIdx={from:-1,to:-1};
    function showDrop(which,showAll){
      initFare();
      const q=showAll?"":normQuery(inputs[which].value);
      const hits=all.filter(st=>{
        if(!q)return true;
        const hay=normQuery(st.zh)+normQuery(st.en)+st.codes.join("").toLowerCase();
        return hay.includes(q);
      });
      activeIdx[which]=-1;
      drops[which].innerHTML=hits.length?hits.map(st=>
        '<button type="button" data-zh="'+st.zh+'">'+badges(st)+'<span>'+st.zh+'</span><span class="fd-en">'+st.codes.join("/")+" "+st.en+'</span></button>'
      ).join(""):'<button type="button" disabled>'+T("notFound","找不到車站")+'</button>';
      drops[which].hidden=false;
      drops[which].querySelectorAll("button[data-zh]").forEach(b=>b.addEventListener("click",()=>{
        selected[which]=b.dataset.zh;inputs[which].value=b.dataset.zh;drops[which].hidden=true;updateFare();
      }));
    }
    function updateFare(){
      const r=calcNetworkFare(selected.from,selected.to);
      if(!r)return;
      $("fare-route").textContent=r.summary+(r.parts&&r.parts.length>1?"（"+r.parts.join("＋")+"，"+T("fareSplit","分段計費")+"）":"");
      $("fare-stops").textContent=T("fareStopsUnit","{n} 站",{n:r.stops});
      $("fare-km").innerHTML=r.km.toFixed(1)+"<small> "+T("fareKmUnit","公里")+"</small>";
      $("fare-transfers").textContent=T("fareTransfersUnit","{n} 次",{n:r.transfers});
      $("fare-price").innerHTML=r.price?"<small>NT$</small> "+r.price:"—";
    }
    for(const which of ["from","to"]){
      inputs[which].value=selected[which];
      inputs[which].addEventListener("focus",()=>{inputs[which].select();showDrop(which,true);});
      inputs[which].addEventListener("input",()=>showDrop(which));
      inputs[which].addEventListener("keydown",e=>{
        const btns=[...drops[which].querySelectorAll("button[data-zh]")];
        if(e.key==="Escape"){drops[which].hidden=true;return;}
        if(!btns.length)return;
        if(e.key==="ArrowDown"||e.key==="ArrowUp"){
          e.preventDefault();
          if(drops[which].hidden)showDrop(which,true);
          const list=[...drops[which].querySelectorAll("button[data-zh]")];
          activeIdx[which]=e.key==="ArrowDown"?Math.min(activeIdx[which]+1,list.length-1):Math.max(activeIdx[which]-1,0);
          list.forEach((b,i)=>b.classList.toggle("fd-active",i===activeIdx[which]));
          list[activeIdx[which]].scrollIntoView({block:"nearest"});
        }else if(e.key==="Enter"&&activeIdx[which]>=0&&btns[activeIdx[which]]){
          e.preventDefault();btns[activeIdx[which]].click();
        }
      });
      inputs[which].addEventListener("blur",()=>setTimeout(()=>{drops[which].hidden=true;inputs[which].value=selected[which];},180));
    }
    $("fare-swap").addEventListener("click",()=>{
      [selected.from,selected.to]=[selected.to,selected.from];
      inputs.from.value=selected.from;inputs.to.value=selected.to;updateFare();
    });
    const chips=["台北車站","西門","板橋","淡水","松山","動物園","頂埔","機場第二航廈"];
    function initFare(){
      if(fareReady)return;fareReady=true;
      ensureFareGraph();
      all=[...FARE_STATIONS.values()];
      $("fare-chips").innerHTML=chips.map(c=>'<button type="button" data-chip="'+c+'">'+c+'</button>').join("");
      $("fare-chips").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{
        selected.to=b.dataset.chip;inputs.to.value=selected.to;updateFare();
      }));
      updateFare();
    }
    (window.__lazyInit=window.__lazyInit||{}).fare=initFare;
    if(!$("fare-view").hidden)initFare(); /* 直達 #/fare 載入 */
    (window.__i18nHooks=window.__i18nHooks||[]).push(()=>{if(fareReady)updateFare();});
  })();
})();
