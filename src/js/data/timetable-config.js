/* 時刻表模型參數：first/last=起訖站發車（分）；peak/off/late=班距（分）；per=每站行駛偏移（分） */
  const TIMETABLE_ORDER=["BR","R","G","O","BL","Y","A","LB"];
  /* first/last=起訖站發車（分）；peak/off/late=班距（分）；per=每站行駛偏移（分） */
  const TIMETABLE_CFG={
    BR:{first:360,last:1440,peak:[4,3],off:7,late:12,per:2},
    R:{first:360,last:1440,peak:[4,3],off:7,late:12,per:2},
    G:{first:360,last:1440,peak:[5],off:8,late:12,per:2},
    O:{first:360,last:1440,peak:[5,6],off:8,late:12,per:2},
    BL:{first:360,last:1440,peak:[4,3],off:7,late:12,per:2},
    Y:{first:360,last:1440,peak:[6],off:10,late:15,per:2.2},
    A:{first:330,last:1380,peak:[6],off:10,late:15,per:3.5},
    /* 機場直達車（推算）：約 15 分鐘一班；offsets=自 A1 起各停靠站行駛分鐘，
       A1→A13 共 38 分（實際約 35–39 分）；僅停 A1/A3/A8/A12/A13（本站範圍） */
    Aexpress:{first:330,last:1380,peak:[15],off:15,late:15,per:9.5,
      offsets:{A1:0,A3:11,A8:25,A12:35,A13:38}},
    LB:{first:360,last:1440,peak:[6],off:10,late:15,per:2.5}
  };
