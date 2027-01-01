#!/usr/bin/env python3
"""Generate og-image.png (1200x630) for 北捷播報站."""
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
BOLD = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"
REG = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
INK = (18, 38, 63)
MUTED = (71, 85, 105)

def font(size, bold=True):
    return ImageFont.truetype(BOLD if bold else REG, size, index=3)  # TC

img = Image.new("RGB", (W, H), (240, 247, 252))
d = ImageDraw.Draw(img, "RGBA")

# soft diagonal wash
for i in range(H):
    t = i / H
    d.line([(0, i), (W, i)], fill=(int(238 - 10 * t), int(246 - 8 * t), int(252 - 4 * t)))

# faint schematic lines in background
lines = [((760, 0), (760, 630), (147, 197, 253)), ((0, 120), (1200, 120), (252, 211, 153)),
         ((0, 520), (700, 520), (167, 243, 208)), ((980, 0), (980, 630), (221, 214, 254)),
         ((0, 630), (420, 210), (254, 205, 211))]
for a, b, c in lines:
    d.line([a, b], fill=c + (110,), width=10)
for x, y in [(760, 120), (980, 520), (760, 520)]:
    d.ellipse([x - 13, y - 13, x + 13, y + 13], fill=(255, 255, 255, 200), outline=(148, 163, 184, 160), width=4)

def rrect(box, r, fill, outline=None, width=1):
    d.rounded_rectangle(box, r, fill=fill, outline=outline, width=width)

def text(x, y, s, size, fill=INK, bold=True, anchor="la"):
    d.text((x, y), s, font=font(size, bold), fill=fill, anchor=anchor)

# logo tile
rrect([64, 64, 150, 150], 24, (255, 255, 255), (226, 232, 240), 2)
d.arc([80, 82, 116, 118], 200, 340, fill=(13, 148, 136), width=7)
d.arc([100, 96, 136, 132], 20, 160, fill=(37, 99, 235), width=7)

text(172, 66, "北捷播報站", 76)
text(66, 168, "探索台北軌道脈絡，體驗地道廣播", 33, MUTED, bold=False)

# feature pills
pills = [("六語報站模擬", (37, 99, 235), (255, 255, 255)), ("路網圖", (255, 255, 255), INK),
         ("票價計算", (255, 255, 255), INK), ("時刻表", (255, 255, 255), INK)]
x = 66
for label, bg, fg in pills:
    w = d.textlength(label, font=font(26)) + 44
    rrect([x, 226, x + w, 278], 26, bg, (203, 213, 225), 2)
    text(x + w / 2, 239, label, 26, fg, anchor="ma")
    x += w + 14

text(66, 306, "支援全網 8 條路線", 24, MUTED, bold=False)

# line chips: two rows, roomier
chips = [("BR 文湖線", (192, 138, 62)), ("R 淡水信義", (226, 46, 46)),
         ("G 松山新店", (34, 158, 86)), ("O 中和新蘆", (245, 166, 35)),
         ("BL 板南線", (0, 119, 200)), ("Y 環狀線", (250, 198, 0)),
         ("A 機場捷運", (130, 80, 190)), ("LB 三鶯線", (100, 160, 200))]
cw, ch, gap = 148, 52, 12
for i, (label, c) in enumerate(chips):
    cx = 66 + (i % 4) * (cw + gap)
    cy = 348 + (i // 4) * (ch + 14)
    rrect([cx, cy, cx + cw, cy + ch], 14, c)
    text(cx + cw / 2, cy + 12, label, 25, (255, 255, 255), anchor="ma")

# domain pill
rrect([66, 512, 286, 566], 27, (255, 255, 255), (203, 213, 225), 2)
d.ellipse([88, 532, 104, 548], fill=(34, 197, 94))
text(116, 526, "tpmetro.cc.cd", 26)
text(306, 528, "免下載 · 瀏覽器線上體驗", 24, MUTED, bold=False)

# right simulator card
card = [742, 56, 1144, 574]
d.rounded_rectangle([card[0] + 6, card[1] + 10, card[2] + 6, card[3] + 10], 28, fill=(15, 23, 42, 36))
rrect(card, 28, (255, 255, 255))
d.rounded_rectangle([card[0], card[1], card[2], card[1] + 74], 28, fill=(0, 92, 160))
d.rectangle([card[0], card[1] + 46, card[2], card[1] + 74], fill=(0, 92, 160))
rrect([766, 76, 822, 112], 10, (255, 255, 255))
text(794, 82, "BL", 24, (0, 92, 160), anchor="ma")
text(838, 80, "往 頂埔方向", 27, (255, 255, 255))
rrect([1038, 76, 1120, 112], 18, (245, 166, 35))
text(1079, 83, "停靠中", 22, (255, 255, 255), anchor="ma")

rrect([766, 158, 872, 220], 14, (0, 119, 200))
text(819, 172, "BL12", 34, (255, 255, 255), anchor="ma")
text(892, 156, "台北車站", 52)
text(894, 218, "Taipei Main Station", 22, MUTED, bold=False)

text(766, 268, "轉乘", 22, MUTED, bold=False)
rrect([824, 262, 962, 302], 10, (226, 46, 46))
text(893, 270, "R 淡水信義線", 22, (255, 255, 255), anchor="ma")
rrect([970, 262, 1120, 302], 10, (130, 80, 190))
text(1045, 271, "A 機場捷運", 22, (255, 255, 255), anchor="ma")

# LED strip
rrect([766, 326, 1120, 392], 14, (10, 10, 12))
text(786, 346, "▶ 本站：台北車站", 24, (255, 176, 0))
text(1100, 350, "Taipei Main", 19, (52, 255, 170), bold=False, anchor="ra")

# station strip
d.line([(800, 452), (1086, 452)], fill=(0, 119, 200), width=6)
stations = [("善導寺", 800, False), ("台北車站", 895, True), ("西門", 990, False), ("龍山寺", 1086, False)]
for name, sx, cur in stations:
    r = 13 if cur else 10
    d.ellipse([sx - r, 452 - r, sx + r, 452 + r], fill=(255, 255, 255),
              outline=(245, 166, 35) if cur else (0, 119, 200), width=6 if cur else 5)
    text(sx, 478, name, 23, INK if cur else MUTED, bold=cur, anchor="ma")

rrect([766, 516, 902, 556], 20, (240, 253, 244), (187, 247, 208), 2)
d.ellipse([784, 530, 798, 544], fill=(34, 197, 94))
text(808, 524, "左側開門", 22)
langs = ["國", "英", "日", "韓", "台", "客"]
for i, s in enumerate(langs):
    lx = 922 + i * 34
    rrect([lx, 518, lx + 30, 552], 8, (0, 92, 160) if i == 0 else (241, 245, 249))
    text(lx + 15, 524, s, 19, (255, 255, 255) if i == 0 else MUTED, anchor="ma")

img.save("og-image.png")
print("saved og-image.png", img.size)
