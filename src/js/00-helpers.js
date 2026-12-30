"use strict";
/* i18n 動態文案助手：i18n 引擎在檔尾載入，未就緒時先用繁體，apply() 後會重渲染 */
function T(k,zh,v){if(window.I18N&&I18N.t)return I18N.t(k,v);var out=zh;if(v)for(var n in v)out=out.replace("{"+n+"}",v[n]);return out;}
function curLang(){return window.I18N?I18N.lang:"zh-Hant";}
function lineNameOf(L){var l=curLang();return (l==="en"||l==="ja"||l==="ko")?L.en:(window.I18N?I18N.conv(L.zh):L.zh);}
function stationNameOf(st){var l=curLang();return l==="en"?st.en:(window.I18N?I18N.conv(st.zh):st.zh);}
var BADGE_KEYS={"文湖線":"lnBR","淡水信義線":"lnR","松山新店線":"lnG","中和新蘆線":"lnO","板南線":"lnBL","環狀線":"lnY","三鶯線":"lnLB","桃園機場捷運":"lnA","台鐵":"badgeTRA","高鐵":"badgeHSR","市府轉運站":"badgeBus","站外轉乘環狀線新埔民生":"badgeOutY","新北投支線":"branchXinbeitou","小碧潭支線":"branchXiaobitan"};
function badgeName(n){return BADGE_KEYS[n]?T(BADGE_KEYS[n],n):n;}
function transferText(st){if(!st.transfer)return"";var l=curLang();
  if(l==="en")return "🔀 "+(st.transferEn||st.transfer);
  var names=st.transfer.replace(/^轉乘/,"");
  return "🔀 "+T("transferWord","轉乘")+(l==="zh-Hans"&&window.I18N?I18N.conv(names):names);}
