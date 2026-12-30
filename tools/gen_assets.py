# -*- coding: utf-8 -*-
"""Generate super-resolved sprites/backgrounds/UI images for SnakeEX2 (贪吃蛇EX2).

Source: original Snake EX2 (Nokia) resource dump in ../轻鸿蒙开发/SnakeEX-逆向分析.
All runtime PNGs are written to entry/src/main/js/MainAbility/common/.
"""
import json
import math
import os
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.dirname(HERE)
COMMON = os.path.join(PROJ, "entry", "src", "main", "js", "MainAbility", "common")
DOCS_ROOT = os.path.dirname(os.path.dirname(PROJ))
ANA = os.path.join(DOCS_ROOT, "轻鸿蒙开发", "SnakeEX-逆向分析")

CREAM = (238, 221, 187)
GREEN = (88, 184, 48)
DARK_GREEN = (22, 48, 26)
GOLD = (244, 190, 72)
WHITE = (255, 255, 255)

# 3x3 obstacle patterns from b.ua (index 0..8)
UA = [
    [0, 0, 0, 4, 5, 6, 0, 0, 0],
    [0, 1, 0, 0, 2, 0, 0, 3, 0],
    [0, 0, 0, 0, 7, 6, 0, 3, 0],
    [0, 1, 0, 4, 10, 0, 0, 0, 0],
    [0, 1, 0, 4, 15, 6, 0, 3, 0],
    [0, 4, 8, 0, 0, 2, 0, 4, 10],
    [0, 1, 0, 0, 2, 0, 4, 12, 6],
    [1, 0, 1, 9, 5, 10, 0, 0, 0],
    [0, 7, 6, 0, 2, 0, 4, 12, 0],
]

MAZE_MAPS = [
    [
        "755555555555555555558",
        "200000000000000000002",
        "200000000000000000002",
        "200000000000000000002",
        "200000000000000000002",
        "200000000000000000002",
        "200000000000000000002",
        "200000000000000000002",
        "200000000000000000002",
        "200000000000000000002",
        "200000000000000000002",
        "200000000000000000002",
        "200000000000000000002",
        "200000000000000000002",
        "200000000000000000002",
        "200000000000000000002",
        "200000000000000000002",
        "95555555555555555555a",
    ],
    [
        "760000000000000000048",
        "300000000000000000003",
        "000000000000000000000",
        "000000000000000000000",
        "000000000000000000000",
        "000004555555555600000",
        "000000000000000000000",
        "000000000000000000000",
        "000000000000000000000",
        "000000000000000000000",
        "000000000000000000000",
        "000000000000000000000",
        "000004555555555600000",
        "000000000000000000000",
        "000000000000000000000",
        "000000000000000000000",
        "100000000000000000001",
        "96000000000000000004a",
    ],
    [
        "000000000000002000000",
        "000000000000002000000",
        "000000000000002000000",
        "000000000000002000000",
        "000000000000002000000",
        "555555555600002000000",
        "000000000000002000000",
        "000000000000003000000",
        "000000000000000000000",
        "000000000000000000000",
        "000000100000000000000",
        "000000200000000000000",
        "000000200004555555555",
        "000000200000000000000",
        "000000200000000000000",
        "000000200000000000000",
        "000000200000000000000",
        "000000200000000000000",
    ],
    [
        "755555555555555555558",
        "200000000000000000002",
        "200000000000000000002",
        "200001000000000100002",
        "200002000000000200002",
        "200002045555560200002",
        "300002000000000200003",
        "000003000000000300000",
        "000000000000000000000",
        "000000000000000000000",
        "000001000000000100000",
        "100002000000000200001",
        "200002045555560200002",
        "200002000000000200002",
        "200003000000000300002",
        "200000000000000000002",
        "200000000000000000002",
        "95555555555555555555a",
    ],
    [
        "7600045b5555555555555",
        "200000020000000000000",
        "300000020000000000000",
        "000000020000000000000",
        "000000020000000000000",
        "000000020000000000000",
        "000000020000000000000",
        "5555555a0045555555555",
        "000000000000000000000",
        "000000000000000000000",
        "000000000000000000000",
        "55555555555b555555555",
        "000000000002000000000",
        "000000000002000000000",
        "000000000002000000000",
        "000000000002000000000",
        "000000000002000000000",
        "000000000002000000000",
    ],
]


def load_maps():
    path = os.path.join(ANA, "analysis", "maps.json")
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def map_image(maps, idx):
    mp = maps[idx]
    w, h = mp["w"], mp["h"]
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = im.load()
    for k, v in enumerate(mp["px"]):
        if (v >> 12) & 0xF:
            # black (0xF000) is real ink here (outlines / eyes), transparent is alpha nibble == 0
            px[k % w, k // w] = (((v >> 8) & 15) * 17, ((v >> 4) & 15) * 17, (v & 15) * 17, 255)
    return im


def up_premult(im, size, sharpen=True, radius=1.1, percent=55):
    """Alpha-premultiplied Lanczos upscale + light unsharp to keep crisp rounded px-art edges."""
    src = im.convert("RGBA")
    out = src.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")
    if sharpen:
        r, g, b, a = out.split()
        rgb = Image.merge("RGB", (r, g, b)).filter(ImageFilter.UnsharpMask(radius=radius, percent=percent, threshold=2))
        out = Image.merge("RGBA", (rgb.split()[0], rgb.split()[1], rgb.split()[2], a))
    return out


def save_opt(im, path, palette=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if palette:
        im = im.convert("RGB").quantize(colors=128, method=Image.MEDIANCUT, dither=Image.NONE)
    im.save(path, optimize=True)


def load_strip():
    strip = Image.open(os.path.join(ANA, "extracted2", "img7_strip.png")).convert("RGBA")
    return [strip.crop((i * 6, 0, i * 6 + 6, 6)) for i in range(20)]


def compose_wall_logical(cells, rows, cols, strip):
    im = Image.new("RGBA", (cols * 6, rows * 6), CREAM + (255,))
    for r in range(rows):
        for c in range(cols):
            v = cells[r][c]
            if isinstance(v, str):
                v = int(v, 16)
            if v:
                im.alpha_composite(strip[v - 1], (c * 6, r * 6))
    return im


def make_backgrounds(strip):
    shapes = [("f", 18), ("r", 16)]
    preview_rows = []
    for pref, cell in shapes:
        blank = Image.new("RGBA", (21 * cell, 18 * cell), CREAM + (255,))
        save_opt(blank, os.path.join(COMMON, "%s_blank.png" % pref), palette=True)
        for mi, rows in enumerate(MAZE_MAPS):
            logical = compose_wall_logical(rows, 18, 21, strip)
            big = up_premult(logical, (21 * cell, 18 * cell), sharpen=False)
            save_opt(big, os.path.join(COMMON, "%s_bg%d.png" % (pref, mi)), palette=True)
            if pref == "f":
                preview_rows.append(big.convert("RGB"))
        # no-maze = blank
        save_opt(blank, os.path.join(COMMON, "%s_bgm.png" % pref), palette=True)
        # 3x3 obstacle blocks
        for k, pat in enumerate(UA):
            grid = []
            for r in range(3):
                grid.append([pat[r * 3 + c] for c in range(3)])
            logical = compose_wall_logical(grid, 3, 3, strip)
            big = up_premult(logical, (3 * cell, 3 * cell), sharpen=False)
            save_opt(big, os.path.join(COMMON, "%s_k%d.png" % (pref, k)), palette=True)
    # preview sheet 2 cols x 3 rows
    if preview_rows:
        pw, ph = preview_rows[0].size
        sheet = Image.new("RGB", (2 * pw + 12, 3 * ph + 18), (20, 30, 20))
        for i, im in enumerate(preview_rows):
            sheet.paste(im, ((i % 2) * (pw + 12), (i // 2) * (ph + 9)))
        sheet.save(os.path.join(PROJ, "frames", "maze_sheet.png"))


def make_sprites(maps):
    for pref, cell in [("f", 18), ("r", 16)]:
        for idx in range(0, 36):
            src = map_image(maps, idx)
            if idx >= 30:
                size = int(round(9 * cell / 6.0))
                big = up_premult(src, (size, size), sharpen=True, radius=1.0, percent=35)
            else:
                size = cell
                # plain Lanczos keeps 6x6 body/tail tiles free of ringing halos on the cream board
                big = up_premult(src, (size, size), sharpen=False)
            save_opt(big, os.path.join(COMMON, "%s_s%02d.png" % (pref, idx)))
        for idx in range(42, 57):
            src = map_image(maps, idx)
            size = int(round(8 * cell / 6.0))
            big = up_premult(src, (size, size), sharpen=True, radius=0.9, percent=45)
            save_opt(big, os.path.join(COMMON, "%s_i%d.png" % (pref, idx)))
        src = map_image(maps, 57)
        size = int(round(10 * cell / 6.0))
        big = up_premult(src, (size, size), sharpen=True, radius=1.0, percent=40)
        save_opt(big, os.path.join(COMMON, "%s_i57.png" % pref))
        # on-board power-up marker: original SnakeCanvas.C = map 58 (same star for all 10 effects)
        src = map_image(maps, 58)
        size = int(round(8 * cell / 6.0))
        big = up_premult(src, (size, size), sharpen=True, radius=0.9, percent=45)
        save_opt(big, os.path.join(COMMON, "%s_i58.png" % pref))
    make_fx_icons()
    # shared big sprites
    save_opt(up_premult(map_image(maps, 59), (152, 168), True, 2.2, 45), os.path.join(COMMON, "trophy.png"))
    save_opt(up_premult(map_image(maps, 42), (72, 72), True, 1.6, 55), os.path.join(COMMON, "ic_seed.png"))
    save_opt(up_premult(map_image(maps, 58), (88, 88), True, 1.8, 55), os.path.join(COMMON, "ic_star.png"))
    # tongue 11x11 -> 4 directions, upscaled 6x (66px)
    f_img = Image.open(os.path.join(ANA, "extracted2", "img6_f.png")).convert("RGBA")
    big = up_premult(f_img, (66, 66), True, 1.4, 50)
    big.save(os.path.join(COMMON, "tongue_r.png"), optimize=True)
    for name, deg in [("d", 90), ("l", 180), ("u", 270)]:
        rot = big.rotate(deg, expand=False)
        rot.save(os.path.join(COMMON, "tongue_%s.png" % name), optimize=True)
    # help illustrations (144x144)
    make_help(maps)


def supersampled(size, draw_fn, scale=4):
    big = Image.new("RGBA", (size * scale, size * scale), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    draw_fn(d, size * scale, scale)
    return big.resize((size, size), Image.LANCZOS)


def paste_scaled(dst, src, cx, cy, max_w, max_h):
    im = src.copy()
    scale = min(float(max_w) / im.width, float(max_h) / im.height)
    if abs(scale - 1.0) > 1e-6:
        im = im.resize((max(1, int(round(im.width * scale))), max(1, int(round(im.height * scale)))), Image.LANCZOS)
    dst.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height / 2)))


def make_help(maps):
    size = 144
    # 0 goal: seed in a gold ring
    im = supersampled(size, lambda d, S, k: (
        d.ellipse((8 * k, 8 * k, (size - 8) * k, (size - 8) * k), fill=(30, 58, 32, 255)),
        d.ellipse((13 * k, 13 * k, (size - 13) * k, (size - 13) * k), outline=GOLD + (255,), width=3 * k),
    ))
    paste_scaled(im, map_image(maps, 42), 72, 72, 84, 84)
    im.save(os.path.join(COMMON, "help_0.png"), optimize=True)
    # 1 controls: green snake head + swipe arrows
    def d1(d, S, k):
        pts = [(72 * k, 24 * k), (108 * k, 72 * k), (72 * k, 120 * k), (36 * k, 72 * k)]
        d.polygon(pts, fill=(30, 58, 32, 255), outline=GOLD + (255,))
        # arrows left/right
        d.line((22 * k, 72 * k, 52 * k, 72 * k), fill=GOLD + (255,), width=5 * k)
        d.polygon([(50 * k, 63 * k), (50 * k, 81 * k), (64 * k, 72 * k)], fill=GOLD + (255,))
        d.line((122 * k, 72 * k, 92 * k, 72 * k), fill=GOLD + (255,), width=5 * k)
        d.polygon([(94 * k, 63 * k), (94 * k, 81 * k), (80 * k, 72 * k)], fill=GOLD + (255,))
        # up/down arrows
        d.line((72 * k, 8 * k, 72 * k, 30 * k), fill=(140, 220, 110, 255), width=4 * k)
        d.line((72 * k, 136 * k, 72 * k, 114 * k), fill=(140, 220, 110, 255), width=4 * k)
    im = supersampled(size, d1)
    paste_scaled(im, map_image(maps, 30), 72, 72, 64, 64)
    im.save(os.path.join(COMMON, "help_1.png"), optimize=True)
    # 2 crash head
    im = supersampled(size, lambda d, S, k: d.ellipse((8 * k, 8 * k, (size - 8) * k, (size - 8) * k), fill=(58, 28, 24, 255)))
    paste_scaled(im, map_image(maps, 36), 72, 72, 112, 112)
    im.save(os.path.join(COMMON, "help_2.png"), optimize=True)
    # 3 bonus cake + clock hint
    im = supersampled(size, lambda d, S, k: (
        d.ellipse((8 * k, 8 * k, (size - 8) * k, (size - 8) * k), fill=(30, 58, 32, 255)),
        d.ellipse((13 * k, 13 * k, (size - 13) * k, (size - 13) * k), outline=GOLD + (255,), width=3 * k),
    ))
    paste_scaled(im, map_image(maps, 43), 72, 72, 92, 92)
    im.save(os.path.join(COMMON, "help_3.png"), optimize=True)
    # 4 four effect icons (original E strip frames 1/3/8/10, blue screen keyed out)
    im = supersampled(size, lambda d, S, k: d.rounded_rectangle((4 * k, 4 * k, (size - 4) * k, (size - 4) * k), radius=22 * k, fill=(30, 58, 32, 255)))
    for i, fxi in enumerate([1, 3, 8, 10]):
        cx = 44 + (i % 2) * 56
        cy = 44 + (i // 2) * 56
        fx_im = Image.open(os.path.join(COMMON, "fx_%d.png" % fxi)).convert("RGBA")
        paste_scaled(im, fx_im, cx, cy, 48, 48)
    im.save(os.path.join(COMMON, "help_4.png"), optimize=True)
    # 5 portal
    im = supersampled(size, lambda d, S, k: d.ellipse((8 * k, 8 * k, (size - 8) * k, (size - 8) * k), fill=(20, 40, 28, 255)))
    paste_scaled(im, map_image(maps, 57), 72, 72, 104, 104)
    im.save(os.path.join(COMMON, "help_5.png"), optimize=True)
    # 6 trophy
    im = supersampled(size, lambda d, S, k: d.ellipse((8 * k, 8 * k, (size - 8) * k, (size - 8) * k), fill=(30, 58, 32, 255)))
    paste_scaled(im, map_image(maps, 59), 72, 72, 116, 126)
    im.save(os.path.join(COMMON, "help_6.png"), optimize=True)
    # 7 tongue + head
    im = supersampled(size, lambda d, S, k: d.ellipse((8 * k, 8 * k, (size - 8) * k, (size - 8) * k), fill=(30, 58, 32, 255)))
    f_img = Image.open(os.path.join(ANA, "extracted2", "img6_f.png")).convert("RGBA")
    paste_scaled(im, f_img, 86, 72, 104, 104)
    paste_scaled(im, map_image(maps, 30), 48, 72, 78, 78)
    im.save(os.path.join(COMMON, "help_7.png"), optimize=True)


def make_fx_icons():
    strip = Image.open(os.path.join(ANA, "extracted2", "img5_E.png")).convert("RGBA")
    for i in range(10):
        fr = strip.crop((i * 13, 0, i * 13 + 13, 13))
        px = fr.load()
        for y in range(13):
            for x in range(13):
                r, g, b, a = px[x, y]
                # original icons sit on a pure blue LCD background; key it out for our green HUD
                if b > 150 and b > r + 90 and b > g + 90:
                    px[x, y] = (0, 0, 0, 0)
                elif b > 110 and b > r + 40 and b > g + 40:
                    px[x, y] = (r, g, b, 90)
        big = up_premult(fr, (52, 52), True, 1.0, 40)
        big.save(os.path.join(COMMON, "fx_%d.png" % (i + 1)), optimize=True)


def make_ui_icons():
    # gear
    def gear(d, S, k):
        cx = cy = S / 2.0
        r_out, r_in, r_hole = 40 * k, 30 * k, 14 * k
        for i in range(8):
            ang = i * math.pi / 4.0
            x1 = cx + math.cos(ang) * (r_in - 2 * k)
            y1 = cy + math.sin(ang) * (r_in - 2 * k)
            x2 = cx + math.cos(ang) * r_out
            y2 = cy + math.sin(ang) * r_out
            d.line((x1, y1, x2, y2), fill=GOLD + (255,), width=11 * k)
        d.ellipse((cx - r_in, cy - r_in, cx + r_in, cy + r_in), fill=GOLD + (255,))
        d.ellipse((cx - r_hole, cy - r_hole, cx + r_hole, cy + r_hole), fill=(24, 44, 28, 255))
    supersampled(96, gear).save(os.path.join(COMMON, "ic_gear.png"), optimize=True)
    # back chevron
    def back(d, S, k):
        d.line((62 * k, 16 * k, 28 * k, 48 * k), fill=(245, 235, 211, 255), width=10 * k, joint="curve")
        d.line((28 * k, 48 * k, 62 * k, 80 * k), fill=(245, 235, 211, 255), width=10 * k, joint="curve")
    supersampled(96, back).save(os.path.join(COMMON, "ic_back.png"), optimize=True)
    # pause
    def pause(d, S, k):
        d.rounded_rectangle((26 * k, 18 * k, 42 * k, 78 * k), radius=5 * k, fill=(245, 235, 211, 255))
        d.rounded_rectangle((54 * k, 18 * k, 70 * k, 78 * k), radius=5 * k, fill=(245, 235, 211, 255))
    supersampled(96, pause).save(os.path.join(COMMON, "ic_pause.png"), optimize=True)
    # play triangle (for game over overlay)
    def play(d, S, k):
        d.polygon([(34 * k, 20 * k), (34 * k, 76 * k), (78 * k, 48 * k)], fill=(255, 255, 255, 255))
    supersampled(96, play).save(os.path.join(COMMON, "ic_play.png"), optimize=True)
    # tiny leaf for decorative use
    def leaf(d, S, k):
        d.ellipse((18 * k, 20 * k, 80 * k, 76 * k), fill=GREEN + (255,))
        d.polygon([(18 * k, 74 * k), (80 * k, 26 * k), (70 * k, 54 * k), (32 * k, 82 * k)], fill=DARK_GREEN + (255,))
    supersampled(96, leaf).save(os.path.join(COMMON, "ic_leaf.png"), optimize=True)


def make_app_icons():
    hero_path = os.path.join(COMMON, "hero.png")
    hero = Image.open(hero_path).convert("RGBA")
    S = 1024
    canvas = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas)
    # outer dark ring, green ring, cream disc
    d.ellipse((10, 10, S - 10, S - 10), fill=(18, 36, 20, 255))
    d.ellipse((40, 40, S - 40, S - 40), fill=(88, 184, 48, 255))
    d.ellipse((82, 82, S - 82, S - 82), fill=(238, 221, 187, 255))
    d.ellipse((112, 112, S - 112, S - 112), outline=(196, 164, 94, 255), width=10)
    hi = hero.copy()
    hi.thumbnail((760, 720), Image.LANCZOS)
    canvas.alpha_composite(hi, ((S - hi.width) // 2, (S - hi.height) // 2 + 8))
    # circular alpha mask
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).ellipse((8, 8, S - 8, S - 8), fill=255)
    canvas.putalpha(mask)
    desktop_icon = os.path.join(DOCS_ROOT, "轻鸿蒙开发", "交付-贪吃蛇EX2-v1.1.0", "应用图标.png")
    # release icon is saved next to deliverables later; keep canonical copy in frames/
    canvas.save(os.path.join(PROJ, "frames", "app_icon_1024.png"), optimize=True)
    for name, sz in [
        ("AppScope/res/media/app_icon.png", 92),
        ("AppScope/res/media/app_icon_80.png", 80),
        ("AppScope/res/media/icon_small.png", 92),
        ("entry/src/main/resources/base/media/icon.png", 92),
        ("entry/src/main/resources/base/media/icon_small.png", 92),
    ]:
        out = os.path.join(PROJ, name)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        canvas.resize((sz, sz), Image.LANCZOS).save(out, optimize=True)


def main():
    os.makedirs(COMMON, exist_ok=True)
    maps = load_maps()
    strip = load_strip()
    make_sprites(maps)
    make_backgrounds(strip)
    make_ui_icons()
    make_app_icons()
    files = [f for f in os.listdir(COMMON) if f.lower().endswith(".png")]
    total = sum(os.path.getsize(os.path.join(COMMON, f)) for f in files)
    print("generated %d common pngs, %.1f KB" % (len(files), total / 1024.0))


if __name__ == "__main__":
    main()
