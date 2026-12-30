  /* ===== 票價計算（全路網圖最短路徑） ===== */
  const FARE_TIERS=[[5,20],[8,25],[11,30],[14,35],[17,40],[20,45],[23,50],[27,55],[31,60],[Infinity,65]];
  // 站資料：[站號,站名,英文,到下一站km]；paths 為各營運路徑（支線另列）
  const NET={
  BR:{name:"文湖線",color:"#c48c31",paths:[[
    ["BR01","動物園","Taipei Zoo",1.0],["BR02","木柵","Muzha",1.1],["BR03","萬芳社區","Wanfang Community",1.2],
    ["BR04","萬芳醫院","Wanfang Hospital",1.0],["BR05","辛亥","Xinhai",1.1],["BR06","麟光","Linguang",1.0],
    ["BR07","六張犁","Liuzhangli",1.1],["BR08","科技大樓","Technology Building",0.9],["BR09","大安","Daan",1.2],
    ["BR10","忠孝復興","Zhongxiao Fuxing",1.1],["BR11","南京復興","Nanjing Fuxing",1.3],["BR12","中山國中","Zhongshan Junior High School",1.4],
    ["BR13","松山機場","Songshan Airport",1.6],["BR14","大直","Dazhi",1.5],["BR15","劍南路","Jiannan Road",1.2],
    ["BR16","西湖","Xihu",1.0],["BR17","港墘","Gangqian",1.0],["BR18","文德","Wende",1.1],
    ["BR19","內湖","Neihu",1.2],["BR20","大湖公園","Dahu Park",1.3],["BR21","葫洲","Huzhou",1.1],
    ["BR22","東湖","Donghu",1.4],["BR23","南港軟體園區","Nangang Software Park",1.2],["BR24","南港展覽館","Taipei Nangang Exhibition Center",0]]]},
  R:{name:"淡水信義線",color:"#e3002c",paths:[[
    ["R01","廣慈/奉天宮","Guangci/Fengtian Temple",1.4],["R02","象山","Xiangshan",0.9],["R03","台北101/世貿","Taipei 101/World Trade Center",1.0],
    ["R04","信義安和","Xinyi Anhe",0.9],["R05","大安","Daan",1.0],["R06","大安森林公園","Daan Park",1.0],
    ["R07","東門","Dongmen",0.9],["R08","中正紀念堂","Chiang Kai-Shek Memorial Hall",1.1],["R09","台大醫院","NTU Hospital",0.9],
    ["R10","台北車站","Taipei Main Station",1.0],["R11","中山","Zhongshan",1.0],["R12","雙連","Shuanglian",0.9],
    ["R13","民權西路","Minquan West Road",1.2],["R14","圓山","Yuanshan",1.3],["R15","劍潭","Jiantan",1.2],
    ["R16","士林","Shilin",1.1],["R17","芝山","Zhishan",1.2],["R18","明德","Mingde",1.2],
    ["R19","石牌","Shipai",1.3],["R20","唭哩岸","Qilian",1.2],["R21","奇岩","Qiyan",1.1],
    ["R22","北投","Beitou",1.6],["R23","復興崗","Fuxinggang",1.8],["R24","忠義","Zhongyi",1.9],
    ["R25","關渡","Guandu",2.1],["R26","竹圍","Zhuwei",1.8],["R27","紅樹林","Hongshulin",1.6],
    ["R28","淡水","Tamsui",0]],
    [["R22","北投","Beitou",1.2],["R22A","新北投","Xinbeitou",0]]]},
  G:{name:"松山新店線",color:"#008659",paths:[[
    ["G01","新店","Xindian",1.3],["G02","新店區公所","Xindian District Office",1.2],["G03","七張","Qizhang",1.4],
    ["G04","大坪林","Dapinglin",1.5],["G05","景美","Jingmei",1.3],["G06","萬隆","Wanlong",1.2],
    ["G07","公館","Gongguan",1.3],["G08","台電大樓","Taipower Building",1.0],["G09","古亭","Guting",0.9],
    ["G10","中正紀念堂","Chiang Kai-Shek Memorial Hall",1.0],["G11","小南門","Xiaonanmen",0.9],["G12","西門","Ximen",1.1],
    ["G13","北門","Beimen",1.0],["G14","中山","Zhongshan",1.1],["G15","松江南京","Songjiang Nanjing",1.2],
    ["G16","南京復興","Nanjing Fuxing",1.2],["G17","台北小巨蛋","Taipei Arena",1.1],["G18","南京三民","Nanjing Sanmin",1.1],
    ["G19","松山","Songshan",0]],
    [["G03","七張","Qizhang",1.9],["G03A","小碧潭","Xiaobitan",0]]]},
  O:{name:"中和新蘆線",color:"#f8b61c",paths:[[
    ["O01","南勢角","Nanshijiao",1.3],["O02","景安","Jingan",1.4],["O03","永安市場","Yongan Market",1.3],
    ["O04","頂溪","Dingxi",1.5],["O05","古亭","Guting",1.0],["O06","東門","Dongmen",1.1],
    ["O07","忠孝新生","Zhongxiao Xinsheng",1.2],["O08","松江南京","Songjiang Nanjing",1.3],["O09","行天宮","Xingtian Temple",1.1],
    ["O10","中山國小","Zhongshan Elementary School",1.0],["O11","民權西路","Minquan West Road",1.4],["O12","大橋頭","Daqiaotou",1.3],
    ["O13","台北橋","Taipei Bridge",1.4],["O14","菜寮","Cailiao",1.3],["O15","三重","Sanchong",1.2],
    ["O16","先嗇宮","Xianse Temple",1.4],["O17","頭前庄","Touqianzhuang",1.3],["O18","新莊","Xinzhuang",1.4],
    ["O19","輔大","Fu Jen University",1.6],["O20","丹鳳","Danfeng",1.8],["O21","迴龍","Huilong",0]],
    [["O12","大橋頭","Daqiaotou",1.5],["O50","三重國小","Sanchong Elementary School",1.3],["O51","三和國中","Sanhe Junior High School",1.2],
     ["O52","徐匯中學","St. Ignatius High School",1.3],["O53","三民高中","Sanmin Senior High School",1.4],["O54","蘆洲","Luzhou",0]]]},
  BL:{name:"板南線",color:"#0070bd",paths:[STATIONS.slice().reverse().map((s,i,arr)=>{
      const seg=[1.3,1.4,1.2,1.1,1.0,1.1,1.2,1.0,0.9,1.0,1.1,0.9,1.2,1.9,1.4,1.2,1.0,1.3,1.2,1.4,1.8,2.0].slice().reverse();
      return [s.code,s.zh,s.en,i<arr.length-1?seg[i]:0];})]},
  Y:{name:"環狀線",color:"#d9b800",paths:[[
    ["Y07","大坪林","Dapinglin",1.4],["Y08","十四張","Shisizhang",1.3],["Y09","秀朗橋","Xiulang Bridge",1.2],
    ["Y10","景平","Jingping",1.0],["Y11","景安","Jingan",1.3],["Y12","中和","Zhonghe",1.2],
    ["Y13","橋和","Qiaohe",1.1],["Y14","中原","Zhongyuan",1.3],["Y15","板新","Banxin",1.1],
    ["Y16","板橋","Banqiao",1.4],["Y17","新埔民生","Xinpu Minsheng",1.5],["Y18","頭前庄","Touqianzhuang",1.6],
    ["Y19","幸福","Xingfu",1.5],["Y20","新北產業園區","New Taipei Industrial Park",0]]]},
  LB:{name:"三鶯線",color:"#5ba8cf",paths:[[
    ["LB01","頂埔","Dingpu",1.5],["LB02","媽祖田","Mazutian",1.3],["LB03","長壽山","Changshoushan",1.2],
    ["LB04","橫溪","Hengxi",1.2],["LB05","龍埔","Longpu",1.2],["LB06","三峽","Sanxia",1.2],
    ["LB07","臺北大學","National Taipei University",1.1],["LB08","鶯歌車站","Yingge Station",1.3],
    ["LB09","陶瓷老街","Ceramics Old Street",1.0],["LB10","國華","Guohua",1.1],
    ["LB11","永吉公園","Yongji Park",1.2],["LB12","鶯桃福德","Yingtao Fude",0]]]},
  A:{name:"桃園機場捷運",color:"#8246af",paths:[[
    ["A1","台北車站","Taipei Main Station",4.5],["A2","三重","Sanchong",3.5],["A3","新北產業園區","New Taipei Industrial Park",3.0],
    ["A4","新莊副都心","Xinzhuang Fuduxin",3.5],["A5","泰山","Taishan",2.0],["A6","泰山貴和","Taishan Guihe",4.0],
    ["A7","體育大學","National Taiwan Sport University",5.0],["A8","長庚醫院","Chang Gung Memorial Hospital",4.0],
    ["A9","林口","Linkou",3.0],["A10","山鼻","Shanbi",3.5],["A11","坑口","Kengkou",2.8],
    ["A12","機場第一航廈","Airport Terminal 1",1.5],["A13","機場第二航廈","Airport Terminal 2",0]]]}
  };
