/* 台北捷運板南線報站模擬器 v2 — 全部原創實現
   提示音/環境音：WebAudio 合成；語音：瀏覽器 TTS。無任何官方錄音或第三方素材。
   站序：南港展覽館 BL23 → 頂埔 BL01。door 為開門側示意。 */
let STATIONS=[
{code:"BL23",zh:"南港展覽館",en:"Taipei Nangang Exhibition Center",ja:"南港展覧館",ko:"난강전람관",transfer:"轉乘文湖線",transferEn:"transfer to the Wenhu Line",door:"right"},
{code:"BL22",zh:"南港",en:"Nangang",ja:"南港",ko:"난강",transfer:"轉乘台鐵、高鐵",transferEn:"transfer to Taiwan Railways and High Speed Rail",door:"left"},
{code:"BL21",zh:"昆陽",en:"Kunyang",ja:"昆陽",ko:"쿤양",transfer:"",transferEn:"",door:"left"},
{code:"BL20",zh:"後山埤",en:"Houshanpi",ja:"後山埤",ko:"허우산피",transfer:"",transferEn:"",door:"right"},
{code:"BL19",zh:"永春",en:"Yongchun",ja:"永春",ko:"융춘",transfer:"",transferEn:"",door:"left"},
{code:"BL18",zh:"市政府",en:"Taipei City Hall",ja:"市政府",ko:"타이베이 시청",transfer:"市府轉運站",transferEn:"Taipei City Hall Bus Station",door:"left"},
{code:"BL17",zh:"國父紀念館",en:"Sun Yat-Sen Memorial Hall",ja:"国父紀念館",ko:"국부기념관",transfer:"",transferEn:"",door:"left"},
{code:"BL16",zh:"忠孝敦化",en:"Zhongxiao Dunhua",ja:"忠孝敦化",ko:"중샤오둔화",transfer:"",transferEn:"",door:"left"},
{code:"BL15",zh:"忠孝復興",en:"Zhongxiao Fuxing",ja:"忠孝復興",ko:"중샤오푸싱",transfer:"轉乘文湖線",transferEn:"transfer to the Wenhu Line",door:"left"},
{code:"BL14",zh:"忠孝新生",en:"Zhongxiao Xinsheng",ja:"忠孝新生",ko:"중샤오신성",transfer:"轉乘中和新蘆線",transferEn:"transfer to the Zhonghe-Xinlu Line",door:"left"},
{code:"BL13",zh:"善導寺",en:"Shandao Temple",ja:"善導寺",ko:"선도사",transfer:"",transferEn:"",door:"left"},
{code:"BL12",zh:"台北車站",en:"Taipei Main Station",ja:"台北駅",ko:"타이베이역",transfer:"轉乘淡水信義線、台鐵、高鐵、桃園機場捷運",transferEn:"transfer to the Tamsui-Xinyi Line, Taiwan Railways, High Speed Rail and Taoyuan Airport MRT",door:"left"},
{code:"BL11",zh:"西門",en:"Ximen",ja:"西門",ko:"시먼",transfer:"轉乘松山新店線",transferEn:"transfer to the Songshan-Xindian Line",door:"left"},
{code:"BL10",zh:"龍山寺",en:"Longshan Temple",ja:"龍山寺",ko:"용산사",transfer:"",transferEn:"",door:"left"},
{code:"BL09",zh:"江子翠",en:"Jiangzicui",ja:"江子翠",ko:"장쯔추이",transfer:"",transferEn:"",door:"left"},
{code:"BL08",zh:"新埔",en:"Xinpu",ja:"新埔",ko:"신푸",transfer:"步行轉乘環狀線新埔民生站",transferEn:"walk to Xinpu Minsheng Station for the Circular Line",door:"left"},
{code:"BL07",zh:"板橋",en:"Banqiao",ja:"板橋",ko:"반차오",transfer:"轉乘環狀線、台鐵、高鐵",transferEn:"transfer to the Circular Line, Taiwan Railways and High Speed Rail",door:"left"},
{code:"BL06",zh:"府中",en:"Fuzhong",ja:"府中",ko:"푸중",transfer:"",transferEn:"",door:"left"},
{code:"BL05",zh:"亞東醫院",en:"Far Eastern Hospital",ja:"亜東医院",ko:"아동병원",transfer:"",transferEn:"",door:"left"},
{code:"BL04",zh:"海山",en:"Haishan",ja:"海山",ko:"하이산",transfer:"",transferEn:"",door:"left"},
{code:"BL03",zh:"土城",en:"Tucheng",ja:"土城",ko:"투청",transfer:"",transferEn:"",door:"left"},
{code:"BL02",zh:"永寧",en:"Yongning",ja:"永寧",ko:"융닝",transfer:"",transferEn:"",door:"left"},
{code:"BL01",zh:"頂埔",en:"Dingpu",ja:"頂埔",ko:"딩푸",transfer:"轉乘三鶯線",transferEn:"transfer to the Sanying Line",door:"right"}];
let TERMINALS={west:{zh:"頂埔",en:"Dingpu"},east:{zh:"南港展覽館",en:"Taipei Nangang Exhibition Center"}};

/* ===== 線路圖與站名卡 ===== */
/* 線路條左右調轉：頂埔 BL01 在左、南港展覽館 BL23 在右（往頂埔向左行駛、往南港展覽館向右行駛） */
/* 轉乘徽章：[代碼, 路線名, 底色, 是否站外轉乘] */
let TRANSFER_BADGES={
  BL01:[["LB","三鶯線","#5aa7cf"]],
  BL23:[["BR","文湖線","#a67c52"]],
  BL22:[["台鐵","台鐵","#005bac"],["高鐵","高鐵","#f26522"]],
  BL18:[["轉運","市府轉運站","#6b7c8c"]],
  BL15:[["BR","文湖線","#a67c52"]],
  BL14:[["O","中和新蘆線","#e8a100"]],
  BL12:[["R","淡水信義線","#e3002c"],["A","機場捷運","#8246af"],["台鐵","台鐵","#005bac"],["高鐵","高鐵","#f26522"]],
  BL11:[["G","松山新店線","#008659"]],
  BL08:[["Y","站外轉乘環狀線新埔民生","#f8d200",true]],
  BL07:[["Y","環狀線","#d9b400"],["台鐵","台鐵","#005bac"],["高鐵","高鐵","#f26522"]]
};
