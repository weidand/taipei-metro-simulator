#!/usr/bin/env python3
"""Regenerate the schematic network-map SVG in src/index.template.html.

Original octilinear schematic (horizontal / vertical / 45-degree segments,
even station spacing where topology allows) — not traced from any official
map. Station order and transfer relationships are preserved; transfer
stations share one coordinate across lines.

Usage: python3 tools/generate_network_map.py && python3 build.py
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEMPLATE = ROOT / "src" / "index.template.html"

# label side: L R U D (left/right/above/below the station dot)
# Each line: (code, color, width, font, [(name, x, y, side), ...], bends)
# bends: {index_of_station_after_bend: [(x, y), ...]} extra polyline vertices.
LINES = [
    ("A", "#8246af", 5, 15, [
        ("機場第二航廈A13", 150, 410, "L"), ("機場第一航廈A12", 150, 500, "L"),
        ("坑口A11", 150, 590, "L"), ("山鼻A10", 150, 680, "L"),
        ("林口A9", 150, 770, "L"), ("長庚醫院A8", 150, 860, "L"),
        ("體育大學A7", 150, 950, "L"), ("泰山貴和A6", 150, 1040, "L"),
        ("泰山A5", 150, 1130, "L"), ("新莊副都心A4", 150, 1220, "L"),
        ("新北產業園區", 230, 1300, "U"), ("三重", 430, 1410, "D"),
        ("台北車站", 720, 1470, "U"),
    ], {11: [(320, 1300)], 12: [(660, 1410)]}),  # 水平至 (320,1300) 後 45° 斜下三重，再水平東行
    ("V", "#d94f3d", 4, 15, [
        ("紅樹林", 240, 270, "L"), ("竿蓁林V02", 330, 270, "U"),
        ("淡金鄧公V03", 420, 270, "D"), ("淡江大學V04", 510, 270, "U"),
        ("淡金北新V05", 600, 270, "D"), ("新市一路V06", 690, 270, "U"),
        ("淡水行政中心V07", 780, 270, "D"), ("濱海義山V08", 870, 270, "U"),
        ("濱海沙崙V09", 870, 360, "L"), ("淡海新市鎮V10", 870, 450, "R"),
        ("崁頂V11", 870, 540, "R"),
    ], {}),
    ("V", "#d94f3d", 4, 15, [
        ("濱海沙崙V09", 870, 360, "L"), ("淡水漁人碼頭V26", 990, 360, "U"),
    ], {}),  # single horizontal branch V09 -> V26 (90 degrees to vertical main line)
    ("R", "#e3002c", 7, 19, [
        ("淡水", 240, 180, "L"), ("紅樹林", 240, 270, "L"),
        ("竹圍", 240, 360, "R"), ("關渡", 240, 450, "R"),
        ("忠義", 330, 540, "D"), ("復興崗", 420, 540, "D"),
        ("北投", 510, 540, "D"), ("奇岩", 600, 630, "R"),
        ("唭哩岸", 660, 690, "R"), ("石牌", 720, 750, "R"),
        ("明德", 720, 830, "R"), ("芝山", 720, 910, "R"),
        ("士林", 720, 990, "R"), ("劍潭", 720, 1070, "R"),
        ("圓山", 720, 1150, "R"), ("民權西路", 720, 1230, "D"),
        ("雙連", 720, 1310, "R"), ("中山", 720, 1390, "L"),
        ("台北車站", 720, 1470, "U"), ("台大醫院", 720, 1520, "R"),
        ("中正紀念堂", 720, 1600, "D"), ("東門", 810, 1600, "D"),
        ("大安森林公園", 900, 1600, "U"), ("大安", 990, 1600, "D"),
        ("信義安和", 1080, 1600, "U"), ("台北101/世貿", 1170, 1600, "D"),
        ("象山", 1260, 1600, "U"), ("廣慈／奉天宮", 1350, 1600, "U"),
    ], {}),
    ("R", "#f2a7bb", 5, 19, [
        ("北投", 510, 540, "D"), ("新北投", 600, 450, "R"),
    ], {}),
    ("G", "#008659", 7, 19, [
        ("松山", 1350, 1390, "U"), ("南京三民", 1260, 1390, "U"),
        ("台北小巨蛋", 1170, 1390, "D"), ("南京復興", 990, 1390, "U"),
        ("松江南京", 900, 1390, "U"), ("中山", 720, 1390, "L"),
        ("北門", 640, 1390, "L"), ("西門", 640, 1470, "L"),
        ("小南門", 640, 1560, "L"), ("中正紀念堂", 720, 1600, "D"),
        ("古亭", 810, 1690, "R"), ("台電大樓", 882, 1762, "L"),
        ("公館", 954, 1834, "L"), ("萬隆", 1026, 1906, "L"),
        ("景美", 1098, 1978, "L"), ("大坪林", 1170, 2050, "R"),
        ("七張", 1260, 2140, "R"), ("新店區公所", 1350, 2230, "R"),
        ("新店", 1440, 2320, "R"),
    ], {9: [(640, 1600)]}),  # 古亭—台電大樓—公館—萬隆—景美—大坪林同一條 45° 斜線連續順下（站距 72，景美不再水平段、在環狀線水平段上方不共點）；大坪林—七張—新店區公所—新店同一條 45° 斜線直達終點
    ("G", "#008659", 5, 19, [
        ("七張", 1260, 2140, "R"), ("小碧潭", 1170, 2140, "L"),
    ], {}),
    ("O", "#f8b61c", 7, 19, [
        ("蘆洲", 180, 800, "R"), ("三民高中", 270, 890, "L"),
        ("徐匯中學", 360, 980, "L"), ("三和國中", 450, 1070, "L"),
        ("三重國小", 540, 1160, "L"), ("大橋頭", 610, 1230, "D"),
        ("民權西路", 720, 1230, "D"), ("中山國小", 810, 1230, "U"),
        ("行天宮", 900, 1230, "R"), ("松江南京", 900, 1390, "U"),
        ("忠孝新生", 900, 1470, "D"), ("東門", 810, 1600, "D"),
        ("古亭", 810, 1690, "R"), ("頂溪", 720, 1870, "R"),
        ("永安市場", 720, 1960, "R"), ("景安", 720, 2050, "L"),
        ("南勢角", 720, 2140, "L"),
    ], {9: [(900, 1300)], 11: [(810, 1560)], 13: [(720, 1780)]}),  # 下半部斜線轉豎直直線：古亭 45° 斜下後轉豎直，頂溪／永安市場／景安／南勢角站距均勻 90 一條直線到底
    ("O", "#f8b61c", 7, 19, [
        ("大橋頭", 610, 1230, "D"), ("台北橋", 550, 1290, "L"),
        ("菜寮", 490, 1350, "R"), ("三重", 430, 1410, "D"),
        ("先嗇宮", 340, 1500, "D"), ("頭前庄", 230, 1500, "L"),
        ("新莊", 160, 1570, "L"), ("輔大", 90, 1640, "L"),
        ("丹鳳", 20, 1710, "L"), ("迴龍", -50, 1780, "L"),
    ], {}),  # 下半部斜線加直線：大橋頭—三重—先嗇宮一條 45° 斜線，短水平直線進頭前庄，再一條 45° 斜線共線至迴龍
    ("BL", "#0070bd", 9, 19, [
        ("頂埔", 320, 2230, "L"), ("永寧", 320, 2140, "L"),
        ("土城", 320, 2050, "L"), ("海山", 320, 1960, "L"),
        ("亞東醫院", 320, 1870, "L"), ("府中", 320, 1780, "L"),
        ("板橋", 320, 1690, "L"), ("新埔", 380, 1630, "L"),
        ("江子翠", 460, 1550, "L"), ("龍山寺", 540, 1470, "D"),
        ("西門", 640, 1470, "L"), ("台北車站", 720, 1470, "U"),
        ("善導寺", 810, 1470, "D"), ("忠孝新生", 900, 1470, "D"),
        ("忠孝復興", 990, 1470, "D"), ("忠孝敦化", 1080, 1470, "D"),
        ("國父紀念館", 1170, 1470, "D"), ("市政府", 1260, 1470, "D"),
        ("永春", 1350, 1470, "D"), ("後山埤", 1440, 1380, "R"),
        ("昆陽", 1530, 1290, "R"), ("南港", 1620, 1200, "R"),
        ("南港展覽館", 1620, 1110, "L"),
    ], {}),  # 江子翠 45° 斜上龍山寺再水平進西門，無直角折
    ("BR", "#c48c31", 7, 19, [
        ("南港展覽館", 1620, 1110, "L"), ("南港軟體園區", 1620, 1020, "L"),
        ("東湖", 1620, 930, "L"), ("葫洲", 1620, 840, "L"),
        ("大湖公園", 1530, 750, "U"), ("內湖", 1440, 750, "U"),
        ("文德", 1350, 750, "U"), ("港墘", 1260, 750, "U"),
        ("西湖", 1170, 750, "U"), ("劍南路", 1080, 750, "U"),
        ("大直", 990, 750, "L"), ("松山機場", 990, 930, "L"),
        ("中山國中", 990, 1110, "R"), ("南京復興", 990, 1390, "U"),
        ("忠孝復興", 990, 1470, "D"), ("大安", 990, 1600, "D"),
        ("科技大樓", 990, 1690, "L"), ("六張犁", 1080, 1780, "D"),
        ("麟光", 1170, 1870, "R"), ("辛亥", 1260, 1960, "R"),
        ("萬芳醫院", 1350, 2050, "D"), ("萬芳社區", 1440, 2050, "D"),
        ("木柵", 1530, 2050, "D"), ("動物園", 1620, 2050, "D"),
    ], {}),  # 文湖線倒 U：大直—劍南路—內湖—大湖公園頂部水平（站距 90），大湖公園 45° 斜下葫洲再豎直經東湖至南港展覽館；西端大直—松山機場—中山國中—南京復興豎直向下；科技大樓 45° 直線斜下萬芳醫院再水平進動物園
    ("Y", "#e6c200", 7, 19, [
        ("新北產業園區", 230, 1300, "U"), ("幸福", 230, 1390, "L"),
        ("頭前庄", 230, 1500, "L"), ("新埔民生", 230, 1600, "R"),
        ("板橋", 320, 1690, "L"), ("板新", 400, 1770, "R"),
        ("中原", 480, 1850, "R"), ("橋和", 560, 1930, "L"),
        ("中和", 640, 2010, "L"), ("景安", 720, 2050, "L"),
        ("景平", 810, 2050, "D"), ("秀朗橋", 900, 2050, "D"),
        ("十四張", 990, 2050, "U"), ("大坪林", 1170, 2050, "R"),
    ], {9: [(680, 2050)]}),  # 新埔民生 45° 斜線直達板橋；中和斜進景安；十四張—大坪林一條水平直線，景美在線上方不共點
    ("LB", "#5ba8cf", 7, 19, [
        ("頂埔", 320, 2230, "L"), ("媽祖田", 230, 2320, "L"),
        ("長壽山", 230, 2400, "L"), ("橫溪", 320, 2400, "D"),
        ("龍埔", 410, 2400, "D"), ("三峽", 500, 2400, "D"),
        ("臺北大學", 590, 2400, "D"), ("鶯歌車站", 680, 2400, "D"),
        ("陶瓷老街", 770, 2400, "D"), ("國華", 860, 2400, "D"),
        ("永吉公園", 950, 2400, "D"), ("鶯桃福德", 1040, 2400, "D"),
    ], {}),
    ("K", "#7ab648", 4, 15, [
        ("十四張", 990, 2050, "D"), ("新和國小K2", 990, 2140, "L"),
        ("陽光運動公園K3", 990, 2230, "L"), ("安康K4", 990, 2320, "L"),
        ("景文科大K5", 1080, 2410, "U"), ("玫瑰中國城K6", 1140, 2410, "D"),
        ("台北小城K7", 1200, 2410, "U"), ("耕莘安康院區K8", 1260, 2410, "D"),
        ("雙城K9", 1320, 2410, "U"),
    ], {}),
    ("GONDOLA", "#5d9c46", 4, 15, [
        ("動物園", 1620, 2050, "D"), ("動物園站", 1620, 2140, "R"),
        ("動物園南站", 1620, 2230, "R"), ("指南宮站", 1620, 2320, "R"),
        ("貓空站", 1620, 2410, "R"),
    ], {}),
]

TRANSFER = {
    "紅樹林", "北投", "民權西路", "中山", "台北車站", "中正紀念堂", "東門",
    "大安", "南京復興", "松江南京", "北門", "西門", "古亭", "大坪林",
    "七張", "忠孝新生", "頭前庄", "景安", "新北產業園區", "三重", "板橋",
    "頂埔", "忠孝復興", "南港展覽館", "十四張", "動物園", "大橋頭",
}
LINE_OPERATOR = {
    "BR": "taipei", "R": "taipei", "G": "taipei", "O": "taipei", "BL": "taipei",
    "Y": "newtaipei", "LB": "newtaipei", "V": "newtaipei", "K": "newtaipei",
    "GONDOLA": "newtaipei", "A": "taoyuan",
}
TERMINI = {
    "淡水", "廣慈／奉天宮", "新北投", "松山", "新店", "小碧潭", "蘆洲",
    "迴龍", "南勢角", "頂埔", "南港展覽館", "動物園", "新北產業園區",
    "大坪林", "鶯桃福德", "機場第二航廈A13", "崁頂V11", "淡水漁人碼頭V26",
    "雙城K9", "貓空站",
}
BADGES = [  # (text, x, y, fill) line-code chips near termini
    ("R", 240, 112, "#e3002c"), ("BL", 320, 2298, "#0070bd"),
    ("G", 1440, 2388, "#008659"), ("O", -50, 1848, "#f8b61c"),
    ("O", 720, 2208, "#f8b61c"),  # 南勢角終點下方第二枚 O 徽章（兩分支終點各一）
    ("BR", 1620, 1982, "#c48c31"), ("A", 150, 342, "#8246af"),
    ("LB", 1040, 2472, "#5ba8cf"), ("Y", 240, 1232, "#e6c200"),
]


def label_pos(x, y, side, font):
    gap = 14
    if side == "L":
        return x - gap, y + font * 0.35, "end"
    if side == "R":
        return x + gap, y + font * 0.35, "start"
    if side == "U":
        return x, y - gap, "middle"
    return x, y + gap + font * 0.8, "middle"


def build_svg(legend_block):
    coords = {}
    for code, color, width, font, stations, bends in LINES:
        for name, x, y, side in stations:
            if name in coords and coords[name] != (x, y):
                raise SystemExit(f"transfer coord mismatch: {name} {coords[name]} vs {(x, y)}")
            coords[name] = (x, y)

    out = []
    out.append('<svg id="network-svg" viewBox="-140 0 1920 2560" role="img" '
               'aria-label="台北捷運路網示意圖（原創示意排版，非官方）">')
    out.append('<rect x="-140" y="0" width="1920" height="2560" fill="#fbfdff"/>')

    # Line polylines (Bannan gets a pale halo + wide invisible hit area).
    for code, color, width, font, stations, bends in LINES:
        pts = []
        for i, (name, x, y, side) in enumerate(stations):
            pts.extend(bends.get(i, []))
            pts.append((x, y))
        point_str = " ".join(f"{x},{y}" for x, y in pts)
        if code == "BL":
            out.append(f'<polyline points="{point_str}" fill="none" stroke="#bfe0f5" '
                       f'stroke-width="17" stroke-linejoin="round" stroke-linecap="round"/>')
        out.append(f'<polyline points="{point_str}" fill="none" stroke="{color}" '
                   f'stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round"/>')
        if code == "BL":
            out.append(f'<polyline id="map-bl-hit" points="{point_str}" fill="none" '
                       f'stroke="rgba(0,112,189,0)" stroke-width="38" stroke-linejoin="round" '
                       f'stroke-linecap="round"><title data-i18n="mapBlTitle">板南線 — 點擊進入報站模擬器</title></polyline>')


    # Non-transfer stations grouped by line so colour tagging follows labels.
    drawn = set()
    for code, color, width, font, stations, bends in LINES:
        for name, x, y, side in stations:
            if name in drawn or name in TRANSFER:
                continue
            drawn.add(name)
            bold = ' font-weight="700"' if name in TERMINI else ""
            out.append(f'<circle cx="{x}" cy="{y}" r="6" fill="#fff" stroke="{color}" stroke-width="3"/>')
            lx, ly, anchor = label_pos(x, y, side, font)
            out.append(f'<text x="{lx:g}" y="{ly:g}" font-size="{font}"{bold} fill="#223" '
                       f'text-anchor="{anchor}">{name}</text>')

    # Line-code badges (tagged by fill colour).
    for text, x, y, fill in BADGES:
        out.append(f'<rect x="{x - 26}" y="{y - 18}" width="52" height="36" rx="9" fill="{fill}"/>'
                   f'<text x="{x}" y="{y + 7}" font-size="19" font-weight="700" fill="#fff" '
                   f'text-anchor="middle">{text}</text>')

    out.append(legend_block)
    # North arrow, clear of the Danhai line and legend.
    out.append('<circle cx="1120" cy="380" r="40" fill="none" stroke="#89a" stroke-width="3"/>'
               '<path d="M1120 352 L1137 404 L1120 391 L1103 404 Z" fill="#567"/>'
               '<text x="1120" y="332" font-size="24" font-weight="700" fill="#456" text-anchor="middle">N</text>')

    # Transfer stations last, grouped with every line/operator serving
    # them so filters dim unrelated transfer pills and labels too.
    label_side = {}
    station_lines = {}
    for code, color, width, font, stations, bends in LINES:
        for name, x, y, side in stations:
            label_side.setdefault(name, (side, font))
            codes = station_lines.setdefault(name, [])
            if code not in codes:
                codes.append(code)
    # 大橋頭/民權西路 labels sit centred below their station pills
    # on one baseline, clear of the orange horizontal (y=1230); the text
    # halo masks the red vertical behind 民權西路 glyphs.
    # Central labels offset into blank quadrants so no line crosses the
    # glyphs: 北門/中山 above the green horizontal (y=1390), 西門/台北車站
    # below the blue horizontal (y=1470); 雙連 (right) and 善導寺 (below)
    # already clear their lines.
    label_side_override = {"台北車站": "L"}
    label_offset = {"景安": (0, -24), "三重": (38, 0), "南京復興": (54, -18),
                    "北門": (0, -28), "中山": (0, -28),
                    "西門": (0, 28), "台北車站": (0, 28)}
    for name in sorted(TRANSFER, key=lambda n: (coords[n][1], coords[n][0])):
        x, y = coords[name]
        side, font = label_side[name]
        side = label_side_override.get(name, side)
        codes = station_lines[name]
        operators = []
        for code in codes:
            operator = LINE_OPERATOR[code]
            if operator not in operators:
                operators.append(operator)
        lx, ly, anchor = label_pos(x, y, side, 19)
        dx, dy = label_offset.get(name, (0, 0))
        lx, ly = lx + dx, ly + dy
        if side in ("L", "R"):
            lx += -6 if side == "L" else 6
        out.append(f'<g class="transfer-station" data-station="{name}" '
                   f'data-lines="{" ".join(codes)}" data-operators="{" ".join(operators)}">'
                   f'<rect x="{x - 17}" y="{y - 12}" width="34" height="24" rx="12" '
                   f'fill="#fff" stroke="#333" stroke-width="3"/>'
                   f'<text x="{lx:g}" y="{ly:g}" font-size="19" font-weight="700" fill="#223" '
                   f'text-anchor="{anchor}">{name}</text></g>')

    out.append("</svg>")
    return "\n".join(out), coords


def main():
    html = TEMPLATE.read_text(encoding="utf-8")
    start = html.index('<svg id="network-svg"')
    end = html.index("</svg>", start) + len("</svg>")
    old = html[start:end]
    # Preserve the existing in-SVG legend block verbatim.
    legend_start = old.index('<rect x="1180"')
    legend_end = old.index('<circle cx="880"') if '<circle cx="880"' in old else old.index("legendUnofficial")
    if '<circle cx="880"' not in old:
        legend_end = old.index("</text>", legend_end) + len("</text>")
    legend = old[legend_start:legend_end].strip()
    svg, coords = build_svg(legend)
    TEMPLATE.write_text(html[:start] + svg + html[end:], encoding="utf-8")
    print(f"network map regenerated: {len(coords)} stations")


if __name__ == "__main__":
    main()
