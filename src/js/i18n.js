/* ===== i18n 五語切換 ===== */
(function(){
var D=I18N_D,MAP=I18N_MAP;
for(var _l in I18N_X)for(var _k in I18N_X[_l])D[_l][_k]=I18N_X[_l][_k];
var lang="zh-Hant";try{lang=localStorage.getItem("tm-lang")||lang;}catch(e){}
if(!D[lang])lang="zh-Hant";
function conv(s){if(lang!=="zh-Hans")return s;return String(s).split("").map(function(c){return MAP[c]||c;}).join("");}
window.I18N={get lang(){return lang;},conv:conv,
 t:function(k,v){var out=(D[lang]&&D[lang][k])||(D["zh-Hant"]&&D["zh-Hant"][k])||k;
   if(v)for(var n in v)out=out.replace("{"+n+"}",v[n]);return out;}};
function apply(l){if(!D[l])return;lang=l;try{localStorage.setItem("tm-lang",l);}catch(e){}
 document.documentElement.lang=l;
 document.querySelectorAll("[data-i18n]").forEach(function(el){var k=el.getAttribute("data-i18n");if(D[l][k])el.textContent=D[l][k];});
 document.querySelectorAll("[data-i18n-html]").forEach(function(el){var k=el.getAttribute("data-i18n-html");if(D[l][k])el.innerHTML=D[l][k];});
 document.querySelectorAll("[data-i18n-ph]").forEach(function(el){var k=el.getAttribute("data-i18n-ph");if(D[l][k])el.placeholder=D[l][k];});
 document.querySelectorAll("[data-i18n-aria]").forEach(function(el){var k=el.getAttribute("data-i18n-aria");if(D[l][k])el.setAttribute("aria-label",D[l][k]);});
 document.querySelectorAll("[data-i18n-title]").forEach(function(el){var k=el.getAttribute("data-i18n-title");if(D[l][k])el.title=D[l][k];});
 document.title=(window.__docTitles&&window.__docTitles[l])||({"zh-Hant":"北捷播報站｜台北捷運報站模擬器、路網圖、票價時刻表線上體驗","zh-Hans":"北捷播报站｜台北捷运报站模拟器、路网图、票价时刻表在线体验","en":"Taipei Metro Announcement Station | Taipei Metro Announcement Simulator, Network Map, Fares & Timetable","ja":"北捷アナウンス駅｜台北メトロ案内放送シミュレーター・路線図・運賃・時刻表","ko":"베이제 안내방송역｜타이베이 MRT 안내방송 시뮬레이터·노선도·요금·시간표"})[l]||document.title;
 document.querySelectorAll(".lang-menu button").forEach(function(b){b.classList.toggle("on",b.getAttribute("data-lang")===l);});
 var NAMES={"zh-Hant":"繁體中文","zh-Hans":"简体中文","en":"English","ja":"日本語","ko":"한국어"};
 var cur=document.getElementById("lang-current");if(cur)cur.textContent=NAMES[l]||l;
 document.querySelectorAll(".lc-zh").forEach(function(el){if(!el.dataset.orig)el.dataset.orig=el.textContent;
   el.textContent=(l==="en"||l==="ja"||l==="ko")?(el.dataset.en||el.dataset.orig):conv(el.dataset.orig);});
 var rd=document.getElementById("sf-run");if(rd&&D[l].footRun){var days=Math.max(1,Math.floor((Date.now()-new Date(2026,11,31).getTime())/86400000)+1);rd.innerHTML=D[l].footRun.replace("{d}","<b>"+days+"</b>");}
 var _y=new Date().getFullYear(),_yr=_y>2026?"© 2026–"+_y:"© 2026";document.querySelectorAll(".sf-copy,.about-sign").forEach(function(el){el.textContent=el.textContent.replace(/© 2026(?:–\d{4})?/,_yr);});
 if(typeof refreshLineLabels==="function")try{refreshLineLabels();}catch(e){}
 if(typeof buildRoute==="function")try{buildRoute();}catch(e){}
 if(typeof render==="function")try{render(typeof announcement==="function"?announcement(state.phase==="dwell"?"arrive":"next"):null);}catch(e){}
 (window.__i18nHooks||[]).forEach(function(fn){try{fn();}catch(e){}});}
var langSwitch=document.getElementById("lang-switch"),langToggle=document.getElementById("lang-toggle");
function closeLangMenu(){langSwitch.classList.remove("open");langToggle.setAttribute("aria-expanded","false");}
langToggle.addEventListener("click",function(e){e.stopPropagation();var open=langSwitch.classList.toggle("open");langToggle.setAttribute("aria-expanded",open?"true":"false");});
document.querySelectorAll(".lang-menu button").forEach(function(b){b.addEventListener("click",function(){apply(b.getAttribute("data-lang"));closeLangMenu();});});
document.addEventListener("click",function(e){if(!langSwitch.contains(e.target))closeLangMenu();});
document.addEventListener("keydown",function(e){if(e.key==="Escape")closeLangMenu();});
apply(lang);
})();
document.addEventListener("DOMContentLoaded",function(){var ov=document.getElementById("changelog-overlay");if(!ov)return;
function open(){ov.hidden=false;}function close(){ov.hidden=true;}
var b2=document.getElementById("btn-changelog-about");if(b2)b2.addEventListener("click",open);
var c=document.getElementById("cl-close");if(c)c.addEventListener("click",close);
ov.addEventListener("click",function(e){if(e.target===ov)close();});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!ov.hidden)close();});});

/* 黑夜模式：預設跟隨系統，點擊切換並記住 */
(function(){
  var btn=document.getElementById("theme-toggle");if(!btn)return;
  function sync(){var dark=document.documentElement.dataset.theme==="dark";btn.textContent=dark?"☀️":"🌙";btn.setAttribute("aria-pressed",String(dark));btn.setAttribute("aria-label",dark?"切換淺色模式":"切換黑夜模式");}
  sync();
  btn.addEventListener("click",function(){
    var next=document.documentElement.dataset.theme==="dark"?"light":"dark";
    document.documentElement.dataset.theme=next;
    try{localStorage.setItem("tm-theme",next);}catch(e){}
    sync();
  });
})();
