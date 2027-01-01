#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
탑골 장기왕 : 진짜 장기의 시작 — Android 런처 아이콘(적응형 포함) + 스플래시 생성기
  입력 : android-app/store-assets/icon_512.png  (원본: ../store-assets/icon_512.png)
  출력 : android/app/src/main/res/mipmap-*/ic_launcher*.png
         android/app/src/main/res/values/ic_launcher_background.xml
         android/app/src/main/res/drawable*/splash.png

실행: python3 scripts/make_android_assets.py
"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES = os.path.join(ROOT, 'android', 'app', 'src', 'main', 'res')
ICON_PATH = os.path.join(ROOT, 'store-assets', 'icon_512.png')

BG = (20, 4, 2)            # #140402 — 아이콘 모서리 색과 동일한 다크 레드브라운
TITLE = '탑골 장기왕'
SUBTITLE = '진짜 장기의 시작'
FONT_KO = '/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.ttf'
FONT_EN = '/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf'

DENSITIES = {'mdpi': 1.0, 'hdpi': 1.5, 'xhdpi': 2.0, 'xxhdpi': 3.0, 'xxxhdpi': 4.0}
SPLASH_PORT = {'mdpi': (320, 480), 'hdpi': (480, 800), 'xhdpi': (720, 1280), 'xxhdpi': (960, 1600), 'xxxhdpi': (1280, 1920)}
SPLASH_LAND = {'mdpi': (480, 320), 'hdpi': (800, 480), 'xhdpi': (1280, 720), 'xxhdpi': (1600, 960), 'xxxhdpi': (1920, 1280)}


def rounded(img, radius_ratio=0.12, circle=False):
    """RGBA 이미지에 둥근 모서리(또는 원형) 마스크 적용"""
    w, h = img.size
    mask = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(mask)
    if circle:
        d.ellipse((0, 0, w - 1, h - 1), fill=255)
    else:
        r = max(1, int(min(w, h) * radius_ratio))
        d.rounded_rectangle((0, 0, w - 1, h - 1), radius=r, fill=255)
    out = img.convert('RGBA')
    out.putalpha(mask)
    return out


def fit_font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


def make_launcher(icon):
    bg_hex = '#%02X%02X%02X' % BG
    # 적응형 아이콘 배경색
    os.makedirs(os.path.join(RES, 'values'), exist_ok=True)
    with open(os.path.join(RES, 'values', 'ic_launcher_background.xml'), 'w', encoding='utf-8') as f:
        f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
                f'    <color name="ic_launcher_background">{bg_hex}</color>\n</resources>\n')

    for name, scale in DENSITIES.items():
        d = os.path.join(RES, 'mipmap-' + name)
        os.makedirs(d, exist_ok=True)
        legacy = int(round(48 * scale))
        fg = int(round(108 * scale))

        # 1) 레거시 런처 아이콘 (정사각 전체 이미지)
        icon.resize((legacy, legacy), Image.LANCZOS).convert('RGB').save(os.path.join(d, 'ic_launcher.png'), optimize=True)
        # 2) 원형 런처 아이콘
        rounded(icon.resize((legacy, legacy), Image.LANCZOS), circle=True).save(os.path.join(d, 'ic_launcher_round.png'), optimize=True)
        # 3) 적응형 전경 — 로고(원형 엠블럼·타이틀)가 안전 영역 안에 들어오도록 캔버스의 56% 크기로 중앙 배치
        canvas = Image.new('RGBA', (fg, fg), (0, 0, 0, 0))
        side = int(round(fg * 0.56))
        fg_icon = rounded(icon.resize((side, side), Image.LANCZOS), radius_ratio=0.10)
        off = (fg - side) // 2
        canvas.alpha_composite(fg_icon, (off, off))
        canvas.save(os.path.join(d, 'ic_launcher_foreground.png'), optimize=True)
    print('[assets] launcher icons updated (mipmap-* + ic_launcher_background)')


def make_splash(icon):
    def render(w, h):
        img = Image.new('RGB', (w, h), BG)
        d = ImageDraw.Draw(img)
        base = min(w, h)
        icon_side = int(round(base * (0.42 if h >= w else 0.40)))
        ic = rounded(icon.resize((icon_side, icon_side), Image.LANCZOS), radius_ratio=0.12)
        cx, cy = w // 2, int(h * (0.42 if h >= w else 0.40))
        img.paste(ic, (cx - icon_side // 2, cy - icon_side // 2), ic)

        t_size = max(14, int(round(base * (0.072 if h >= w else 0.085))))
        s_size = max(10, int(round(base * (0.030 if h >= w else 0.038))))
        f_title = fit_font(FONT_KO, t_size)
        f_sub = fit_font(FONT_EN, s_size)

        ty = cy + icon_side // 2 + int(base * 0.05)
        try:
            tw = d.textlength(TITLE, font=f_title)
            d.text((cx - tw / 2, ty), TITLE, font=f_title, fill=(250, 226, 160), stroke_width=max(1, t_size // 22), stroke_fill=(250, 226, 160))
            sy = ty + t_size + int(base * 0.022)
            sw = d.textlength(SUBTITLE, font=f_sub)
            d.text((cx - sw / 2, sy), SUBTITLE, font=f_sub, fill=(226, 188, 120))
        except Exception:
            pass
        return img

    os.makedirs(os.path.join(RES, 'drawable'), exist_ok=True)
    render(480, 320).save(os.path.join(RES, 'drawable', 'splash.png'), optimize=True)
    for name, (w, h) in SPLASH_PORT.items():
        dd = os.path.join(RES, 'drawable-port-' + name)
        os.makedirs(dd, exist_ok=True)
        render(w, h).save(os.path.join(dd, 'splash.png'), optimize=True)
    for name, (w, h) in SPLASH_LAND.items():
        dd = os.path.join(RES, 'drawable-land-' + name)
        os.makedirs(dd, exist_ok=True)
        render(w, h).save(os.path.join(dd, 'splash.png'), optimize=True)
    print('[assets] splash screens updated (drawable + drawable-port/land-*)')


def main():
    icon = Image.open(ICON_PATH).convert('RGB')
    if icon.size != (512, 512):
        icon = icon.resize((512, 512), Image.LANCZOS)
    make_launcher(icon)
    make_splash(icon)


if __name__ == '__main__':
    main()
