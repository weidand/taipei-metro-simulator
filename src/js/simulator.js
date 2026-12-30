const state={index:STATIONS.findIndex(s=>s.code==="BL12"),direction:"west",auto:false,voice:true,
  six:false,ambient:false,phase:"dwell",seq:0,timers:[],nextBusy:false,nextLabel:""};
const $=id=>document.getElementById(id);
const els={dirWest:$("dir-west"),dirEast:$("dir-east"),dest:$("lcd-dest"),pill:$("status-pill"),clock:$("lcd-clock"),
  label:$("lcd-label"),zh:$("lcd-zh"),en:$("lcd-en"),code:$("lcd-code"),next:$("lcd-next"),marquee:$("marquee"),
  doorFrame:$("door-frame"),doorCaption:$("door-caption"),doorLeft:$("door-left"),doorRight:$("door-right"),
  langLines:$("lang-lines"),btnPrev:$("btn-prev"),btnNext:$("btn-next"),btnAuto:$("btn-auto"),
  btnVoice:$("btn-voice"),btnSix:$("btn-six"),btnAmbient:$("btn-ambient"),btnReplay:$("btn-replay"),voiceSelect:$("voice-select"),
  routeTrack:$("route-track"),stationGrid:$("station-grid"),routeDir:$("route-dir")};
const step=()=>state.direction==="west"?1:-1;
const cur=()=>STATIONS[state.index];
const atTerminal=()=>state.direction==="west"?state.index===STATIONS.length-1:state.index===0;
const nextSt=()=>atTerminal()?null:STATIONS[state.index+step()];

/* ===== LED 點陣屏：離屏 canvas 採樣文字 → 北捷橙紅圓點 + 琥珀輝光，停頓後橫向滾動 ===== */
const LedMarquee=(()=>{
  const cv=$("marquee"),sr=$("marquee-text"),ctx=cv&&cv.getContext("2d");
  const ROWS=16,COLOR="#ff6a00",SPEED=65,PAUSE_MS=1000; // 北捷橙紅；65px/秒；新訊息先停頓1秒再滾動
  let cols=[],total=0,text="",pos=0,raf=0,last=0,holdUntil=0,visible=true,pitch=3.4,W=0,H=0,bg=null;
  const reduced=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  // 輝光精靈（預渲染，避免逐點 shadowBlur）
  const sprite=document.createElement("canvas");sprite.width=sprite.height=32;
  (()=>{const g=sprite.getContext("2d"),gr=g.createRadialGradient(16,16,0,16,16,16);
    gr.addColorStop(0,"rgba(255,196,128,1)");gr.addColorStop(.28,"rgba(255,106,0,.95)");
    gr.addColorStop(.55,"rgba(255,90,0,.28)");gr.addColorStop(1,"rgba(255,90,0,0)");
    g.fillStyle=gr;g.fillRect(0,0,32,32);})();
  function build(t){
    const off=document.createElement("canvas"),o=off.getContext("2d");
    const font="700 16px 'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif";
    o.font=font;try{o.letterSpacing="1px";}catch(e){}
    const w=Math.max(1,Math.ceil(o.measureText(t).width)+2);
    off.width=w;off.height=ROWS;
    o.font=font;try{o.letterSpacing="1px";}catch(e){}
    o.fillStyle="#fff";o.textBaseline="middle";o.fillText(t,1,ROWS/2+0.5);
    const d=o.getImageData(0,0,w,ROWS).data;cols=new Array(w).fill(0);
    for(let x=0;x<w;x++){let m=0;for(let y=0;y<ROWS;y++)if(d[(y*w+x)*4+3]>110)m|=1<<y;cols[x]=m;}
    total=w;
  }
  function resize(){
    if(!ctx)return;
    const r=cv.getBoundingClientRect();if(r.width<10)return;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    W=r.width;H=r.height;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);pitch=H/(ROWS+7); // 字高約條高70%，上下留白不裁切
    bg=document.createElement("canvas");bg.width=cv.width;bg.height=cv.height;
    const b=bg.getContext("2d");b.setTransform(dpr,0,0,dpr,0,0);
    b.fillStyle="#030303";b.fillRect(0,0,W,H);b.fillStyle="rgba(255,110,20,.07)";
    const r0=Math.max(.7,pitch*.16),y0=(H-ROWS*pitch)/2+pitch/2;
    for(let x=pitch/2;x<W;x+=pitch)for(let y=0;y<ROWS;y++){
      b.beginPath();b.arc(x,y0+y*pitch,r0,0,6.2832);b.fill();}
  }
  function draw(){
    if(!ctx||!W)return;
    if(bg)ctx.drawImage(bg,0,0,W,H);else{ctx.fillStyle="#030303";ctx.fillRect(0,0,W,H);}
    const y0=(H-ROWS*pitch)/2+pitch/2;
    if(!total)return;
    const visCols=Math.ceil(W/pitch),size=pitch*2.6;
    for(let i=0;i<visCols;i++){
      const idx=Math.floor(i+pos-visCols);
      if(idx<0||idx>=total)continue;
      const m=cols[idx];if(!m)continue;
      const x=(i-(pos%1))*pitch+pitch/2;
      for(let y=0;y<ROWS;y++)if(m>>y&1)
        ctx.drawImage(sprite,x-size/2,y0+y*pitch-size/2,size,size);
    }
  }
  function frame(ts){
    raf=0;if(!visible||document.hidden)return;
    if(last&&ts>=holdUntil)pos+=SPEED/pitch*Math.min(.05,(ts-last)/1000);
    last=ts;
    const cycle=total+Math.ceil(W/pitch)+8;
    if(pos>=cycle){pos=Math.ceil(W/pitch);holdUntil=ts+PAUSE_MS;} // 訊息重播：先停頓再滾動
    draw();raf=requestAnimationFrame(frame);
  }
  function start(){if(!raf&&visible&&!document.hidden&&!reduced){last=0;raf=requestAnimationFrame(frame);}}
  function stop(){if(raf)cancelAnimationFrame(raf);raf=0;}
  function setText(t){
    if(t===text)return;text=t;if(sr)sr.textContent=t;
    build(t);resize();pos=Math.ceil(W/pitch)||0;holdUntil=performance.now()+PAUSE_MS; // 新訊息從左緣顯示，先停頓1秒
    if(reduced)draw();else start();
  }
  if(ctx){
    resize();build(sr?sr.textContent:"歡迎搭乘台北捷運");pos=Math.ceil(W/pitch)||0;holdUntil=performance.now()+PAUSE_MS;draw();start();
    if(window.ResizeObserver)new ResizeObserver(()=>{resize();draw();}).observe(cv);
    if(window.IntersectionObserver)new IntersectionObserver(es=>{
      visible=es[0].isIntersecting;visible?start():stop();}).observe(cv);
    document.addEventListener("visibilitychange",()=>document.hidden?stop():start());
  }
  return{setText};
})();

/* ===== 報站文案（台北捷運廣播語感，繁體） ===== */
function announcement(kind){ // kind: next | arrive
  const c=cur(),n=nextSt(),term=TERMINALS[state.direction];
  if(kind==="arrive"&&atTerminal()){
    return{marquee:`終點站 ${c.zh} · 請所有旅客下車 · Terminal station ${c.en}`,lines:[
      {tag:"中文",cls:"",lang:"zh-TW",text:`終點站，${c.zh}到了，請所有旅客下車。謝謝您搭乘${state.operator||"台北捷運"}。`},
      {tag:"English",cls:"en",lang:"en-US",text:`This is the terminal station, ${c.en}. All passengers, please exit the train. Thank you for traveling with us.`},
      {tag:"日本語",cls:"",lang:"ja-JP",text:`終点、${c.ja}です。すべてのお客様はお降りください。`},
      {tag:"한국어",cls:"",lang:"ko-KR",text:`종착역 ${c.ko}입니다. 모든 승객께서는 내려 주시기 바랍니다.`},
      {tag:"台語",cls:"",lang:"nan-Hant-TW",text:`終點站，${c.zh}到矣，請所有旅客落車。多謝你坐台北捷運。`},
      {tag:"客語",cls:"",lang:"hak-TW",text:`終點站，${c.zh}到了，請所有旅客下車。承蒙你坐台北捷運。`}]};
  }
  if(kind==="next"&&n){
    const tr=n.transfer?`，${n.transfer}的旅客，請在本站換車`:"";
    const trEn=n.transferEn?` Passengers ${n.transferEn}, please change trains at this station.`:"";
    return{marquee:`下一站 ${n.zh} ${n.code}${n.transfer?" · "+n.transfer:""} · Next station ${n.en}`,lines:[
      {tag:"中文",cls:"",lang:"zh-TW",text:`往${term.zh}的列車，下一站，${n.zh}${tr}。`},
      {tag:"English",cls:"en",lang:"en-US",text:`The train bound for ${term.en}. Next station, ${n.en}.${trEn}`},
      {tag:"日本語",cls:"",lang:"ja-JP",text:`次は、${n.ja}です。`},
      {tag:"한국어",cls:"",lang:"ko-KR",text:`다음 역은 ${n.ko}입니다.`},
      {tag:"台語",cls:"",lang:"nan-Hant-TW",text:`後一站，${n.zh}。`},
      {tag:"客語",cls:"",lang:"hak-TW",text:`下一站，${n.zh}。`}]};
  }
  const tr=c.transfer?`，${c.transfer}的旅客，請在本站換車`:"";
  const trEn=c.transferEn?` Passengers ${c.transferEn}, please change trains at this station.`:"";
  return{marquee:`${c.zh} 到了${c.transfer?" · "+c.transfer:""} · ${c.en}`,lines:[
    {tag:"中文",cls:"",lang:"zh-TW",text:`${c.zh}到了${tr}。下車時請注意月台與列車之間的間隙。`},
    {tag:"English",cls:"en",lang:"en-US",text:`We have arrived at ${c.en}.${trEn} Please mind the gap between the train and the platform.`},
    {tag:"日本語",cls:"",lang:"ja-JP",text:`${c.ja}に到着しました。お降りの際は、ホームと列車の間にお気をつけください。`},
    {tag:"한국어",cls:"",lang:"ko-KR",text:`${c.ko}에 도착했습니다. 내리실 때 승강장과 열차 사이를 조심해 주십시오.`},
    {tag:"台語",cls:"",lang:"nan-Hant-TW",text:`${c.zh}到矣。落車的時陣，請注意月台佮列車中間的空縫。`},
    {tag:"客語",cls:"",lang:"hak-TW",text:`${c.zh}到了。下車時節，請注意月台同列車之間个間隙。`}]};
}

/* ===== WebAudio 合成提示音（原創合成，非官方錄音） ===== */
let audioCtx=null,ambientNodes=null;
function ensureAudio(){
  if(!audioCtx){try{audioCtx=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return null;}}
  /* iOS Safari 可能回報 interrupted；Android Chrome 切換 App 後常為 suspended。
     resume() 回傳 Promise，未經使用者手勢時可能被拒，必須吞掉避免未處理拒絕。 */
  if(audioCtx.state==="suspended"||audioCtx.state==="interrupted"){
    try{const p=audioCtx.resume();if(p&&p.catch)p.catch(()=>{});}catch(e){}
  }
  return audioCtx;
}
function tone(freq,start,dur,peak){
  const ctx=audioCtx,t=ctx.currentTime+start;
  [1,2,3].forEach((h,i)=>{
    const o=ctx.createOscillator(),g=ctx.createGain();
    o.type="sine";o.frequency.value=freq*h;
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(peak/(i*2+1),t+0.02);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+dur+0.05);
  });
}
function chime(kind){ // arrive: 雙音下行；depart: 單音；close: 快速雙音警告
  if(!state.voice||!ensureAudio())return 0;
  if(kind==="arrive"){tone(1046.5,0,1.1,.16);tone(784,0.34,1.3,.16);return 900;}
  if(kind==="close"){tone(1318.5,0,.5,.1);tone(1318.5,0.28,.6,.1);return 650;}
  tone(880,0,.9,.12);return 550;
}
/* 車廂環境音：低頻行車噪聲 + 軌道節奏（合成，低音量） */
function setAmbient(on){
  if(on){
    if(ambientNodes){ensureAudio();return;} // 防連點／切回前景時疊加多組環境音
    if(!ensureAudio())return;
    const ctx=audioCtx,len=ctx.sampleRate*2,buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);
    let last=0;for(let i=0;i<len;i++){const w=Math.random()*2-1;last=(last+0.03*w)/1.03;d[i]=last*3.2;}
    const src=ctx.createBufferSource();src.buffer=buf;src.loop=true;
    const lp=ctx.createBiquadFilter();lp.type="lowpass";lp.frequency.value=320;
    const g=ctx.createGain();g.gain.value=0.05;
    const lfo=ctx.createOscillator();lfo.frequency.value=1.7;
    const lfoG=ctx.createGain();lfoG.gain.value=0.018;
    lfo.connect(lfoG).connect(g.gain);
    const rumble=ctx.createOscillator();rumble.type="sine";rumble.frequency.value=52;
    const rg=ctx.createGain();rg.gain.value=0.012;
    src.connect(lp).connect(g).connect(ctx.destination);
    rumble.connect(rg).connect(ctx.destination);
    src.start();lfo.start();rumble.start();
    ambientNodes={src,lfo,rumble,g,rg};
  }else if(ambientNodes){
    const n=ambientNodes;ambientNodes=null;
    try{n.g.gain.linearRampToValueAtTime(0,audioCtx.currentTime+0.4);
      n.rg.gain.linearRampToValueAtTime(0,audioCtx.currentTime+0.4);
      setTimeout(()=>{try{n.src.stop();n.lfo.stop();n.rumble.stop();}catch(e){}
        try{n.src.disconnect();n.lfo.disconnect();n.rumble.disconnect();n.g.disconnect();n.rg.disconnect();}catch(e){}},500);}catch(e){}
  }
}

/* ===== TTS：台灣中文女聲優先，避免 zh-CN 口音；語速 0.90、音調 1.0 =====
   相容性重點：
   - getVoices() 在 Chrome／Android 常先回空陣列，之後才觸發 voiceschanged
   - cancel() 後立刻 speak() 在部分 Android Chrome 會吞掉第一句，故短暫延遲
   - 用序號避免舊 utterance 的 onend 清掉新一句的高亮 */
let cachedVoices=[],speechSeq=0;
function refreshVoices(){
  try{cachedVoices=("speechSynthesis" in window&&window.speechSynthesis.getVoices())||[];}
  catch(e){cachedVoices=[];}
  return cachedVoices;
}
const normLang=v=>String(v||"").replace(/_/g,"-").toLowerCase();
function voiceScore(v,lang){
  const vl=normLang(v.lang),name=String(v.name||""),target=normLang(lang);
  let score=0;
  if(vl===target)score+=120;
  if(target==="zh-tw"){
    if(vl.startsWith("zh-tw")||vl.startsWith("zh-hant-tw"))score+=120;
    else if(vl.startsWith("zh-hant")||vl.startsWith("zh-hk")||vl.startsWith("zh-mo"))score+=45;
    else if(vl.startsWith("zh-cn")||vl.startsWith("zh-hans"))score-=90; // 避免大陸口音蓋過台灣聲音
    if(/taiwan|臺灣|台灣|mei-jia|meijia|ya-ting|yating|hsiao-?chen|hsiao-?yu|ting-ting|yu-shu/i.test(name))score+=90;
    if(/mainland|china|putonghua|普通話|大陆|大陸/i.test(name))score-=90;
  }
  if(/female|woman|mei|ting|hsiao|yating|yu-shu|女/i.test(name))score+=25;
  if(v.localService)score+=8;
  return score;
}
function pickVoice(lang){
  const voices=cachedVoices.length?cachedVoices:refreshVoices();
  const base=lang.split("-")[0].toLowerCase();
  const cands=voices.filter(v=>normLang(v.lang).startsWith(base));
  if(!cands.length)return null;
  if(lang.toLowerCase().startsWith("zh")){
    try{
      const saved=localStorage.getItem("tm-voice-zh");
      const chosen=saved&&cands.find(v=>v.name+"|"+v.lang===saved);
      if(chosen)return chosen;
    }catch(e){}
  }
  return cands.slice().sort((a,b)=>voiceScore(b,lang)-voiceScore(a,lang))[0];
}
function populateVoiceSelect(){
  if(!els.voiceSelect)return;
  const voices=refreshVoices().filter(v=>normLang(v.lang).startsWith("zh"))
    .sort((a,b)=>voiceScore(b,"zh-TW")-voiceScore(a,"zh-TW"));
  let saved="";try{saved=localStorage.getItem("tm-voice-zh")||"";}catch(e){}
  els.voiceSelect.innerHTML='<option value="">🎙️ 中文聲音：自動（台灣優先）</option>';
  voices.forEach(v=>{
    const o=document.createElement("option");
    o.value=v.name+"|"+v.lang;
    o.textContent="🎙️ "+v.name+"（"+v.lang+"）";
    if(o.value===saved)o.selected=true;
    els.voiceSelect.appendChild(o);
  });
}
function stopSpeech(){
  speechSeq++;
  try{if("speechSynthesis" in window)window.speechSynthesis.cancel();}catch(e){}
  highlightLine(-1);
}
function speakLines(lines){
  if(!state.voice||!("speechSynthesis" in window))return;
  const seq=++speechSeq;
  try{
    window.speechSynthesis.cancel();
    if(window.speechSynthesis.resume)window.speechSynthesis.resume();
    const speakable=state.six?lines:lines.slice(0,2);
    setTimeout(()=>{
      if(seq!==speechSeq||!state.voice||document.hidden)return;
      speakable.forEach((line,i)=>{
        const voice=pickVoice(line.lang);
        if(!voice&&(line.lang.startsWith("nan")||line.lang.startsWith("hak")))return; // 無台/客語語音只顯示文字
        const u=new SpeechSynthesisUtterance(line.text);
        u.lang=line.lang;if(voice)u.voice=voice;
        u.rate=line.lang.startsWith("zh")?0.9:0.92;u.pitch=1.0;
        u.onstart=()=>{if(seq===speechSeq)highlightLine(i);};
        u.onend=u.onerror=()=>{if(seq===speechSeq)highlightLine(-1);};
        window.speechSynthesis.speak(u);
      });
    },70);
  }catch(e){/* 無 TTS 或被瀏覽器拒絕時靜默降級，只顯示文字 */}
}
function highlightLine(i){
  els.langLines.querySelectorAll(".lang-line").forEach((n,j)=>n.classList.toggle("speaking",j===i));
}

/* ===== 渲染 ===== */
const PHASE_KEYS={running:["phaseRunning","行駛中"],approaching:["phaseApproaching","即將到站"],dwell:["phaseDwell","停靠中"],closing:["phaseClosing","車門關閉中"]};
function refreshControls(){
  els.btnAuto.textContent=state.auto?T("autoStop","⏸ 停止自動運行"):T("auto","▶ 自動運行");
  els.btnVoice.textContent=state.voice?T("voiceOn","🔊 語音報站：開"):T("voiceOff","🔇 語音報站：關");
  els.btnSix.textContent=state.six?T("sixOn","🌐 六語模式：開"):T("sixOff","🌐 六語模式：關");
  els.btnAmbient.textContent=state.ambient?T("ambOn","🚇 車廂環境音：開"):T("ambOff","🚇 車廂環境音：關");
  if(!state.nextBusy)els.btnNext.textContent=T("next","下一站 ⏭");
}
function render(ann){
  const c=cur(),n=nextSt(),term=TERMINALS[state.direction];
  els.dirWest.classList.toggle("active",state.direction==="west");
  els.dirEast.classList.toggle("active",state.direction==="east");
  els.dest.innerHTML=T("toFmt","往 {s}",{s:stationNameOf(term)})+`<small>${curLang()==="en"?term.zh:"To "+term.en}</small>`;
  els.routeDir.className="route-dir "+state.direction;
  els.routeDir.innerHTML=state.direction==="west"
    ?`<span class="dir-arrow">◀</span><span>${term.zh}</span><small>${term.en}</small>`
    :`<span class="dir-arrow">▶</span><span>${term.zh}</span><small>${term.en}</small>`;
  els.pill.textContent=T((PHASE_KEYS[state.phase]||PHASE_KEYS.dwell)[0],(PHASE_KEYS[state.phase]||PHASE_KEYS.dwell)[1]);
  els.pill.classList.toggle("dwell",state.phase==="dwell");
  els.label.textContent=state.phase==="running"||state.phase==="approaching"?T("nextStation","下一站"):T("thisStation","本站");
  const shown=(state.phase==="running"||state.phase==="approaching")&&n?n:c;
  els.zh.textContent=(window.I18N&&I18N.lang==="en")?shown.en:(window.I18N?I18N.conv(shown.zh):shown.zh);els.en.textContent=(window.I18N&&I18N.lang==="en")?shown.zh:shown.en;els.code.textContent=shown.code;
  els.next.innerHTML=n
    ?`<span>${T("nextStation","下一站")}</span><span class="next-arrow">${state.direction==="west"?"◀":"▶"}</span><b>${stationNameOf(n)} ${n.code}</b><span>${curLang()==="en"?n.zh:n.en}</span>${n.transfer?`<span>${transferText(n)}</span>`:""}<span class="note">${T("terminus","終點站")} ${stationNameOf(term)}</span>`
    :`<b>${T("terminus","終點站")} ${stationNameOf(c)}</b><span>${T("alightAll","請所有旅客下車")}</span>`;
  if(ann){
    LedMarquee.setText(ann.marquee);
    const lines=state.six?ann.lines:ann.lines.slice(0,2);
    els.langLines.innerHTML=lines.map(l=>
      `<div class="lang-line ${l.cls}"><span class="tag">${l.tag}</span><span class="txt">${l.text}</span></div>`).join("");
  }
  const doorOpen=state.phase==="dwell";
  els.doorFrame.classList.toggle("open",doorOpen);
  els.doorCaption.textContent=doorOpen?T("doorOpen","車門開啟"):(state.phase==="closing"?T("doorClosing","車門關閉中，請勿靠近車門"):T("doorClosed","車門關閉"));
  els.doorLeft.classList.toggle("on",doorOpen&&c.door==="left");
  els.doorRight.classList.toggle("on",doorOpen&&c.door==="right");
  document.querySelectorAll(".route-station").forEach(node=>{
    const i=+node.dataset.index;
    node.classList.toggle("current",i===state.index);
    node.classList.toggle("passed",state.direction==="west"?i<state.index:i>state.index);
  });
  document.querySelectorAll(".station-card").forEach((node,i)=>node.classList.toggle("current",i===state.index));
  refreshControls();
  const node=els.routeTrack.querySelector(`[data-index="${state.index}"]`);
  if(node)node.scrollIntoView({behavior:"smooth",inline:"center",block:"nearest"});
}
function announce(kind,chimeKind){
  const ann=announcement(kind);
  render(ann);
  const wait=chime(chimeKind||(kind==="arrive"?"arrive":"depart"));
  setTimeout(()=>speakLines(ann.lines),wait);
  return ann;
}

/* ===== 狀態機 ===== */
function clearTimers(){state.timers.forEach(clearTimeout);state.timers=[];}
function later(fn,ms,seq){state.timers.push(setTimeout(()=>{if(seq===state.seq)fn();},ms));}
function setNextBusy(busy){
  if(busy&&!state.nextBusy)state.nextLabel=els.btnNext.textContent;
  state.nextBusy=busy;els.btnNext.disabled=busy;
  if(busy){const t={"zh-Hant":"🚇 行駛中…","zh-Hans":"🚇 行驶中…",en:"🚇 Running…",ja:"🚇 走行中…",ko:"🚇 운행 중…"};
    els.btnNext.textContent=t[window.I18N?I18N.lang:"zh-Hant"]||t["zh-Hant"];}
  else if(state.nextLabel)els.btnNext.textContent=state.nextLabel;
}
function arriveHere(){
  state.phase="dwell";setNextBusy(false);
  announce("arrive","arrive");
}
function departCycle(seq){ // 自動運行一站：關門→行駛→進站→停靠→循環
  if(atTerminal()){stopAuto();arriveHere();return;}
  state.phase="closing";render(announcement("next"));chime("close");
  later(()=>{
    state.phase="running";announce("next","depart");
    later(()=>{
      state.phase="approaching";render(announcement("next"));
      later(()=>{
        state.index+=step();state.phase="dwell";announce("arrive","arrive");
        later(()=>{if(state.auto)departCycle(seq);},4200,seq);
      },1700,seq);
    },3000,seq);
  },1200,seq);
}
function goNext(){
  if(state.nextBusy)return; // 連點/連按方向鍵不疊加
  stopAuto();state.seq++;clearTimers();
  if(atTerminal()){arriveHere();return;}
  setNextBusy(true); // 立即反饋：按鈕禁用+文案變化，LCD 同步切「下一站/行駛中」
  state.phase="running";announce("next","depart");
  const seq=state.seq;
  later(()=>{state.phase="approaching";render(announcement("next"));
    later(()=>{state.index+=step();arriveHere();},650,seq);},750,seq); // 總計約1.4秒到站
}
function goPrev(){
  stopAuto();state.seq++;clearTimers();
  const t=state.index-step();
  if(t<0||t>=STATIONS.length)return;
  state.index=t;arriveHere();
}
function jumpTo(i){stopAuto();state.seq++;clearTimers();state.index=i;arriveHere();}
function setDirection(d){
  if(state.direction===d)return;
  stopAuto();state.seq++;clearTimers();state.direction=d;state.phase="dwell";setNextBusy(false);
  announce(atTerminal()?"arrive":"next","depart");
}
function startAuto(){
  if(atTerminal()){arriveHere();return;}
  state.auto=true;state.seq++;clearTimers();setNextBusy(false);
  refreshControls();els.btnAuto.setAttribute("aria-pressed","true");
  ensureAudio();
  departCycle(state.seq);
}
function stopAuto(){
  if(state.auto){state.seq++;clearTimers();}
  state.auto=false;
  refreshControls();els.btnAuto.setAttribute("aria-pressed","false");
  if(state.phase!=="dwell"){state.phase="dwell";render(null);}
}

function buildRoute(){
els.routeTrack.innerHTML="";els.stationGrid.innerHTML="";
STATIONS.map((s,i)=>({s,i})).reverse().forEach(({s,i})=>{
  const badges=TRANSFER_BADGES[s.code]||[];
  const node=document.createElement("button");
  node.type="button";node.className="route-station"+(badges.length?" transfer":"");
  node.dataset.index=i;
  node.title=`${s.code} ${s.zh} ${s.en}`+(badges.length?" · "+T("transferWord","轉乘")+badges.map(b=>badgeName(b[1])).join("、"):"");
  node.innerHTML=`<span class="route-en">${s.en}</span><span class="route-dot"></span>`+
    `<span class="route-name">${s.zh}</span><span class="route-code">${s.code}</span>`+
    `<span class="route-badges">`+badges.map(b=>
      `<span class="t-badge${b[3]?" out":""}" style="background:${b[2]}"><span class="t-code">${b[0]}</span>${badgeName(b[1])}</span>`).join("")+`</span>`;
  node.addEventListener("click",()=>jumpTo(i));
  els.routeTrack.appendChild(node);
});
STATIONS.forEach((s,i)=>{
  const card=document.createElement("button");
  card.type="button";card.className="station-card";
  card.innerHTML=`<span class="s-code">${s.code}</span><span class="s-zh">${s.zh}</span><span class="s-en">${s.en}</span>`+
    (s.transfer?`<span class="s-transfer">${transferText(s)}</span>`:"");
  card.addEventListener("click",()=>jumpTo(i));
  els.stationGrid.appendChild(card);
});
}

/* ===== 事件 ===== */
els.dirWest.addEventListener("click",()=>setDirection("west"));
els.dirEast.addEventListener("click",()=>setDirection("east"));
els.btnNext.addEventListener("click",goNext);
els.btnPrev.addEventListener("click",goPrev);
els.btnAuto.addEventListener("click",()=>state.auto?stopAuto():startAuto());
els.btnVoice.addEventListener("click",()=>{
  state.voice=!state.voice;
  refreshControls();
  els.btnVoice.setAttribute("aria-pressed",String(state.voice));
  if(!state.voice)stopSpeech();
});
els.btnSix.addEventListener("click",()=>{
  state.six=!state.six;
  refreshControls();
  els.btnSix.setAttribute("aria-pressed",String(state.six));
  announce(state.phase==="dwell"?"arrive":"next","depart");
});
els.btnAmbient.addEventListener("click",()=>{
  state.ambient=!state.ambient;
  refreshControls();
  els.btnAmbient.setAttribute("aria-pressed",String(state.ambient));
  setAmbient(state.ambient);
});
els.btnReplay.addEventListener("click",()=>{ensureAudio();announce("arrive","arrive");});
if(els.voiceSelect)els.voiceSelect.addEventListener("change",()=>{
  try{
    if(els.voiceSelect.value)localStorage.setItem("tm-voice-zh",els.voiceSelect.value);
    else localStorage.removeItem("tm-voice-zh");
  }catch(e){}
  ensureAudio();
  speakLines([{tag:"中文",cls:"",lang:"zh-TW",text:"下一站，台北車站。"}]);
});
document.addEventListener("keydown",e=>{
  if(document.getElementById("sim-view").hidden)return;
  if(e.key==="ArrowRight")goNext();
  if(e.key==="ArrowLeft")goPrev();
  if(e.key===" "){e.preventDefault();state.auto?stopAuto():startAuto();}
});
function tickClock(){const d=new Date();
  els.clock.textContent=String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");}
tickClock();setInterval(tickClock,20000);
populateVoiceSelect();
if("speechSynthesis" in window&&"onvoiceschanged" in window.speechSynthesis)
  window.speechSynthesis.addEventListener("voiceschanged",populateVoiceSelect);
/* 行動瀏覽器要求使用者手勢才能啟動 WebAudio／TTS：
   第一次點按或按鍵時先解鎖，之後點線路卡報站就不會被攔。 */
function unlockAudioOnce(){if(state.voice||state.ambient)ensureAudio();populateVoiceSelect();}
document.addEventListener("pointerdown",unlockAudioOnce,{once:true,passive:true});
document.addEventListener("keydown",unlockAudioOnce,{once:true});
/* 切到背景／鎖屏時停掉語音並暫停環境音，避免回前景後多句重疊；
   回前景只恢復環境音，報站等下一次操作或自動運行節點。 */
document.addEventListener("visibilitychange",()=>{
  if(document.hidden){
    stopSpeech();
    if(audioCtx&&audioCtx.state==="running"){try{const p=audioCtx.suspend();if(p&&p.catch)p.catch(()=>{});}catch(e){}}
  }else if(state.ambient){
    ensureAudio();
  }
});
render(announcement("next")); // 首次載入不自動播音，等使用者操作
