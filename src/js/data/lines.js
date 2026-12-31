/* ===== 全線路數據與通用化載入 ===== */
const BL_STATIONS=STATIONS, BL_BADGES=TRANSFER_BADGES;
/* 轉乘徽章庫：站名 -> [[代碼,路線名,底色,站外?],...]，載入時排除本線 */
const TB={
"南港展覽館":[["BR","文湖線","#a67c52"],["BL","板南線","#0070bd"]],
"忠孝復興":[["BR","文湖線","#a67c52"],["BL","板南線","#0070bd"]],
"南京復興":[["BR","文湖線","#a67c52"],["G","松山新店線","#008659"]],
"大安":[["BR","文湖線","#a67c52"],["R","淡水信義線","#e3002c"]],
"動物園":[["纜車","貓空纜車","#7ab648"]],
"松山機場":[["機場","松山機場","#6b7c8c"]],
"東門":[["R","淡水信義線","#e3002c"],["O","中和新蘆線","#e8a100"]],
"中正紀念堂":[["R","淡水信義線","#e3002c"],["G","松山新店線","#008659"]],
"台北車站":[["R","淡水信義線","#e3002c"],["BL","板南線","#0070bd"],["A","機場捷運","#8246af"],["台鐵","台鐵","#005bac"],["高鐵","高鐵","#f26522"]],
"中山":[["R","淡水信義線","#e3002c"],["G","松山新店線","#008659"]],
"民權西路":[["R","淡水信義線","#e3002c"],["O","中和新蘆線","#e8a100"]],
"紅樹林":[["V","淡海輕軌","#d94f3d"]],
"北投":[["R","新北投支線","#e3002c"]],
"西門":[["G","松山新店線","#008659"],["BL","板南線","#0070bd"]],
"松江南京":[["G","松山新店線","#008659"],["O","中和新蘆線","#e8a100"]],
"古亭":[["G","松山新店線","#008659"],["O","中和新蘆線","#e8a100"]],
"大坪林":[["G","松山新店線","#008659"],["Y","環狀線","#d9b400"]],
"七張":[["G","小碧潭支線","#008659"]],
"松山":[["台鐵","台鐵","#005bac"]],
"忠孝新生":[["O","中和新蘆線","#e8a100"],["BL","板南線","#0070bd"]],
"頭前庄":[["O","中和新蘆線","#e8a100"],["Y","環狀線","#d9b400"]],
"景安":[["O","中和新蘆線","#e8a100"],["Y","環狀線","#d9b400"]],
"新北產業園區":[["Y","環狀線","#d9b400"],["A","機場捷運","#8246af"]],
"板橋":[["Y","環狀線","#d9b400"],["BL","板南線","#0070bd"],["台鐵","台鐵","#005bac"],["高鐵","高鐵","#f26522"]],
"新埔民生":[["BL","站外轉乘板南線新埔","#0070bd",true]],
"十四張":[["K","安坑輕軌","#8a6d3b"]],
"三重":[["O","站外轉乘中和新蘆線三重","#e8a100",true]],
"頂埔":[["LB","三鶯線","#5aa7cf"],["BL","板南線","#0070bd"]],
"鶯歌車站":[["台鐵","台鐵","#005bac"]],
"南港":[["台鐵","台鐵","#005bac"],["高鐵","高鐵","#f26522"]]
};
/* 站序格式 [站號,中文,英文]，由一端終點排到另一端（west=陣列末站方向）。
   朝向以板南線為基準：陣列首站=東／東南行終點（站序條右端），
   末站=西／西北行終點（左端）；同一線各 path（含支線）朝向一致，
   切換支線／車種不翻轉方向。 */
const RAW={
BR:[["BR24","南港展覽館","Taipei Nangang Exhibition Center"],["BR23","南港軟體園區","Nangang Software Park"],["BR22","東湖","Donghu"],["BR21","葫洲","Huzhou"],["BR20","大湖公園","Dahu Park"],["BR19","內湖","Neihu"],["BR18","文德","Wende"],["BR17","港墘","Gangqian"],["BR16","西湖","Xihu"],["BR15","劍南路","Jiannan Road"],["BR14","大直","Dazhi"],["BR13","松山機場","Songshan Airport"],["BR12","中山國中","Zhongshan Junior High School"],["BR11","南京復興","Nanjing Fuxing"],["BR10","忠孝復興","Zhongxiao Fuxing"],["BR09","大安","Daan"],["BR08","科技大樓","Technology Building"],["BR07","六張犁","Liuzhangli"],["BR06","麟光","Linguang"],["BR05","辛亥","Xinhai"],["BR04","萬芳醫院","Wanfang Hospital"],["BR03","萬芳社區","Wanfang Community"],["BR02","木柵","Muzha"],["BR01","動物園","Taipei Zoo"]],
R:[["R01","廣慈/奉天宮","Guangci/Fengtian Temple"],["R02","象山","Xiangshan"],["R03","台北101/世貿","Taipei 101/World Trade Center"],["R04","信義安和","Xinyi Anhe"],["R05","大安","Daan"],["R06","大安森林公園","Daan Park"],["R07","東門","Dongmen"],["R08","中正紀念堂","Chiang Kai-Shek Memorial Hall"],["R09","台大醫院","NTU Hospital"],["R10","台北車站","Taipei Main Station"],["R11","中山","Zhongshan"],["R12","雙連","Shuanglian"],["R13","民權西路","Minquan West Road"],["R14","圓山","Yuanshan"],["R15","劍潭","Jiantan"],["R16","士林","Shilin"],["R17","芝山","Zhishan"],["R18","明德","Mingde"],["R19","石牌","Shipai"],["R20","唭哩岸","Qilian"],["R21","奇岩","Qiyan"],["R22","北投","Beitou"],["R23","復興崗","Fuxinggang"],["R24","忠義","Zhongyi"],["R25","關渡","Guandu"],["R26","竹圍","Zhuwei"],["R27","紅樹林","Hongshulin"],["R28","淡水","Tamsui"]],
Rbranch:[["R01","廣慈/奉天宮","Guangci/Fengtian Temple"],["R02","象山","Xiangshan"],["R03","台北101/世貿","Taipei 101/World Trade Center"],["R04","信義安和","Xinyi Anhe"],["R05","大安","Daan"],["R06","大安森林公園","Daan Park"],["R07","東門","Dongmen"],["R08","中正紀念堂","Chiang Kai-Shek Memorial Hall"],["R09","台大醫院","NTU Hospital"],["R10","台北車站","Taipei Main Station"],["R11","中山","Zhongshan"],["R12","雙連","Shuanglian"],["R13","民權西路","Minquan West Road"],["R14","圓山","Yuanshan"],["R15","劍潭","Jiantan"],["R16","士林","Shilin"],["R17","芝山","Zhishan"],["R18","明德","Mingde"],["R19","石牌","Shipai"],["R20","唭哩岸","Qilian"],["R21","奇岩","Qiyan"],["R22","北投","Beitou"],["R22A","新北投","Xinbeitou"]],
G:[["G19","松山","Songshan"],["G18","南京三民","Nanjing Sanmin"],["G17","台北小巨蛋","Taipei Arena"],["G16","南京復興","Nanjing Fuxing"],["G15","松江南京","Songjiang Nanjing"],["G14","中山","Zhongshan"],["G13","北門","Beimen"],["G12","西門","Ximen"],["G11","小南門","Xiaonanmen"],["G10","中正紀念堂","Chiang Kai-Shek Memorial Hall"],["G09","古亭","Guting"],["G08","台電大樓","Taipower Building"],["G07","公館","Gongguan"],["G06","萬隆","Wanlong"],["G05","景美","Jingmei"],["G04","大坪林","Dapinglin"],["G03","七張","Qizhang"],["G02","新店區公所","Xindian District Office"],["G01","新店","Xindian"]],
Gbranch:[["G19","松山","Songshan"],["G18","南京三民","Nanjing Sanmin"],["G17","台北小巨蛋","Taipei Arena"],["G16","南京復興","Nanjing Fuxing"],["G15","松江南京","Songjiang Nanjing"],["G14","中山","Zhongshan"],["G13","北門","Beimen"],["G12","西門","Ximen"],["G11","小南門","Xiaonanmen"],["G10","中正紀念堂","Chiang Kai-Shek Memorial Hall"],["G09","古亭","Guting"],["G08","台電大樓","Taipower Building"],["G07","公館","Gongguan"],["G06","萬隆","Wanlong"],["G05","景美","Jingmei"],["G04","大坪林","Dapinglin"],["G03","七張","Qizhang"],["G03A","小碧潭","Xiaobitan"]],
O_huilong:[["O01","南勢角","Nanshijiao"],["O02","景安","Jingan"],["O03","永安市場","Yongan Market"],["O04","頂溪","Dingxi"],["O05","古亭","Guting"],["O06","東門","Dongmen"],["O07","忠孝新生","Zhongxiao Xinsheng"],["O08","松江南京","Songjiang Nanjing"],["O09","行天宮","Xingtian Temple"],["O10","中山國小","Zhongshan Elementary School"],["O11","民權西路","Minquan West Road"],["O12","大橋頭","Daqiaotou"],["O13","台北橋","Taipei Bridge"],["O14","菜寮","Cailiao"],["O15","三重","Sanchong"],["O16","先嗇宮","Xianse Temple"],["O17","頭前庄","Touqianzhuang"],["O18","新莊","Xinzhuang"],["O19","輔大","Fu Jen University"],["O20","丹鳳","Danfeng"],["O21","迴龍","Huilong"]],
O_luzhou:[["O01","南勢角","Nanshijiao"],["O02","景安","Jingan"],["O03","永安市場","Yongan Market"],["O04","頂溪","Dingxi"],["O05","古亭","Guting"],["O06","東門","Dongmen"],["O07","忠孝新生","Zhongxiao Xinsheng"],["O08","松江南京","Songjiang Nanjing"],["O09","行天宮","Xingtian Temple"],["O10","中山國小","Zhongshan Elementary School"],["O11","民權西路","Minquan West Road"],["O12","大橋頭","Daqiaotou"],["O50","三重國小","Sanchong Elementary School"],["O51","三和國中","Sanhe Junior High School"],["O52","徐匯中學","St. Ignatius High School"],["O53","三民高中","Sanmin Senior High School"],["O54","蘆洲","Luzhou"]],
Y:[["Y07","大坪林","Dapinglin"],["Y08","十四張","Shisizhang"],["Y09","秀朗橋","Xiulang Bridge"],["Y10","景平","Jingping"],["Y11","景安","Jingan"],["Y12","中和","Zhonghe"],["Y13","橋和","Qiaohe"],["Y14","中原","Zhongyuan"],["Y15","板新","Banxin"],["Y16","板橋","Banqiao"],["Y17","新埔民生","Xinpu Minsheng"],["Y18","頭前庄","Touqianzhuang"],["Y19","幸福","Xingfu"],["Y20","新北產業園區","New Taipei Industrial Park"]],
A:[["A1","台北車站","Taipei Main Station"],["A2","三重","Sanchong"],["A3","新北產業園區","New Taipei Industrial Park"],["A4","新莊副都心","Xinzhuang Fuduxin"],["A5","泰山","Taishan"],["A6","泰山貴和","Taishan Guihe"],["A7","體育大學","National Taiwan Sport University"],["A8","長庚醫院","Chang Gung Memorial Hospital"],["A9","林口","Linkou"],["A10","山鼻","Shanbi"],["A11","坑口","Kengkou"],["A12","機場第一航廈","Airport Terminal 1"],["A13","機場第二航廈","Airport Terminal 2"]],
Aexpress:[["A1","台北車站","Taipei Main Station"],["A3","新北產業園區","New Taipei Industrial Park"],["A8","長庚醫院","Chang Gung Memorial Hospital"],["A12","機場第一航廈","Airport Terminal 1"],["A13","機場第二航廈","Airport Terminal 2"]],
LB:[["LB12","鶯桃福德","Yingtao Fude"],["LB11","永吉公園","Yongji Park"],["LB10","國華","Guohua"],["LB09","陶瓷老街","Ceramics Old Street"],["LB08","鶯歌車站","Yingge Station"],["LB07","臺北大學","National Taipei University"],["LB06","三峽","Sanxia"],["LB05","龍埔","Longpu"],["LB04","橫溪","Hengxi"],["LB03","長壽山","Changshoushan"],["LB02","媽祖田","Mazutian"],["LB01","頂埔","Dingpu"]]
};
const LINES={
BR:{zh:"文湖線",en:"Wenhu Line",color:"#b07d2b",dark:"#8a5f1d",soft:"#f7efe0",operator:"台北捷運",start:"BR10",paths:[["主線",RAW.BR]]},
R:{zh:"淡水信義線",en:"Tamsui–Xinyi Line",color:"#e3002c",dark:"#b30022",soft:"#fde8ec",operator:"台北捷運",start:"R10",paths:[["主線",RAW.R],["新北投支線",RAW.Rbranch]]},
G:{zh:"松山新店線",en:"Songshan–Xindian Line",color:"#008659",dark:"#006644",soft:"#e2f2ea",operator:"台北捷運",start:"G12",paths:[["主線",RAW.G],["小碧潭支線",RAW.Gbranch]]},
O:{zh:"中和新蘆線",en:"Zhonghe–Xinlu Line",color:"#e8a100",dark:"#b97d00",soft:"#fdf3da",operator:"台北捷運",start:"O07",paths:[["往迴龍",RAW.O_huilong],["往蘆洲",RAW.O_luzhou]]},
BL:{zh:"板南線",en:"Bannan Line",color:"#0070bd",dark:"#00558f",soft:"#e8f3fb",operator:"台北捷運",start:"BL12",paths:[["主線",null]]},
Y:{zh:"環狀線",en:"Circular Line",color:"#c9a400",dark:"#9c7f00",soft:"#fbf3cf",operator:"新北捷運",start:"Y16",paths:[["主線",RAW.Y]]},
A:{zh:"桃園機場捷運",en:"Taoyuan Airport MRT",color:"#8246af",dark:"#63337f",soft:"#f0e8f7",operator:"桃園機場捷運",start:"A3",paths:[["普通車",RAW.A],["直達車",RAW.Aexpress]]},
LB:{zh:"三鶯線",en:"Sanying Line",color:"#4a94c2",dark:"#35719a",soft:"#e6f1f8",operator:"新北捷運",start:"LB06",paths:[["主線",RAW.LB]]}
};
