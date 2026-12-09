"""Generate placeholder 'portfolio' images for local seed data."""
import os
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(os.path.dirname(__file__), "..", "_dev", "uploads", "media", "seed")
OUT = os.path.abspath(OUT)
os.makedirs(OUT, exist_ok=True)

W, H = 1200, 900


def get_font(size: int):
    for path in [
        r"C:\Windows\Fonts\msyh.ttc",
        r"C:\Windows\Fonts\msyhbd.ttc",
        r"C:\Windows\Fonts\arial.ttf",
    ]:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                continue
    return ImageFont.load_default()


def gradient(c1, c2):
    img = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(img)
    for y in range(H):
        t = y / (H - 1)
        col = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
        d.line([(0, y), (W, y)], fill=col)
    return img


def decorate(img, label: str, sub: str, accent):
    d = ImageDraw.Draw(img, "RGBA")
    # soft light circle
    d.ellipse([-200, -260, 620, 460], fill=(255, 255, 255, 26))
    d.ellipse([760, 520, 1360, 1120], fill=(255, 255, 255, 18))
    # accent bar
    d.rectangle([80, H - 230, 88, H - 120], fill=accent)
    # text
    d.text((112, H - 238), label, font=get_font(58), fill=(255, 255, 255, 235))
    d.text((114, H - 156), sub, font=get_font(30), fill=(255, 255, 255, 165))
    return img


SPECS = [
    ("p1-1.jpg", (250, 214, 178), (196, 138, 110), "PORTRAIT · 01", "西湖 · 午后", (255, 186, 120)),
    ("p1-2.jpg", (236, 226, 208), (170, 148, 122), "PORTRAIT · 02", "老巷 · 逆光", (255, 205, 150)),
    ("p1-3.jpg", (222, 214, 232), (140, 128, 168), "PORTRAIT · 03", "天台 · 蓝调", (200, 180, 255)),
    ("p2-1.jpg", (246, 222, 220), (188, 138, 140), "WEDDING · 01", "仪式 · 晨光", (255, 170, 170)),
    ("p2-2.jpg", (240, 232, 220), (170, 156, 136), "WEDDING · 02", "晚宴 · 烛影", (255, 210, 160)),
    ("p2-3.jpg", (214, 222, 226), (126, 146, 156), "WEDDING · 03", "外景 · 阴天", (170, 210, 225)),
    ("p3-1.jpg", (226, 234, 220), (150, 178, 148), "FAMILY · 01", "西溪 · 草地", (180, 230, 170)),
    ("p3-2.jpg", (238, 230, 214), (178, 162, 128), "FAMILY · 02", "家中 · 窗边", (250, 220, 150)),
    ("p3-3.jpg", (220, 230, 238), (138, 160, 184), "FAMILY · 03", "雨天 · 屋檐", (170, 205, 240)),
]

for name, c1, c2, label, sub, accent in SPECS:
    img = gradient(c1, c2)
    img = decorate(img, label, sub, accent)
    img.save(os.path.join(OUT, name), quality=86, optimize=True)

print(f"generated {len(SPECS)} images -> {OUT}")
