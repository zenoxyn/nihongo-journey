"""Regenerate favicon assets in public/ from the hiragana "あ" glyph.

Run: python scripts/generate-favicon.py
Requires Pillow + fontTools and a Japanese font (Yu Gothic Bold on Windows).
The SVG embeds the glyph as an outlined path, so browsers need no JP font.
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTCollection

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
CHAR = "あ"
GLYPH_NAME = "uni3042"  # あ
FONT_CANDIDATES = [
    r"C:\Windows\Fonts\YuGothB.ttc",
    r"C:\Windows\Fonts\msgothic.ttc",
]
GRADIENT_TOP = (59, 130, 246)  # #3B82F6
GRADIENT_BOTTOM = (29, 78, 216)  # #1D4ED8
CANVAS = 512
GLYPH_HEIGHT = 348  # px on a 512 canvas (~68%)


def find_font() -> Path:
    for candidate in FONT_CANDIDATES:
        path = Path(candidate)
        if path.exists():
            return path
    raise FileNotFoundError("No Japanese font found in C:\\Windows\\Fonts")


def glyph_path(font_file: Path) -> tuple[str, tuple[float, float, float, float]]:
    font = TTCollection(str(font_file)).fonts[0]
    glyph_set = font.getGlyphSet()
    glyph = glyph_set[GLYPH_NAME]

    bounds_pen = BoundsPen(glyph_set)
    glyph.draw(bounds_pen)

    path_pen = SVGPathPen(glyph_set)
    glyph.draw(path_pen)
    return path_pen.getCommands(), bounds_pen.bounds


def write_svg(font_file: Path) -> None:
    path_data, (x_min, y_min, x_max, y_max) = glyph_path(font_file)
    scale = GLYPH_HEIGHT / (y_max - y_min)
    cx, cy = (x_min + x_max) / 2, (y_min + y_max) / 2
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {CANVAS} {CANVAS}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#{GRADIENT_TOP[0]:02X}{GRADIENT_TOP[1]:02X}{GRADIENT_TOP[2]:02X}"/>
      <stop offset="1" stop-color="#{GRADIENT_BOTTOM[0]:02X}{GRADIENT_BOTTOM[1]:02X}{GRADIENT_BOTTOM[2]:02X}"/>
    </linearGradient>
  </defs>
  <rect width="{CANVAS}" height="{CANVAS}" rx="112" fill="url(#bg)"/>
  <path d="{path_data}" fill="#FFFFFF" transform="translate({CANVAS / 2} {CANVAS / 2}) scale({scale:.6f} {-scale:.6f}) translate({-cx:.1f} {-cy:.1f})"/>
</svg>
"""
    (PUBLIC / "favicon.svg").write_text(svg, encoding="utf-8", newline="\n")


def render_png(size: int, font_file: Path, rounded: bool = True) -> Image.Image:
    supersample = 4
    s = size * supersample

    gradient = Image.new("RGBA", (s, s))
    grad_draw = ImageDraw.Draw(gradient)
    for y in range(s):
        t = y / max(s - 1, 1)
        color = tuple(
            int(GRADIENT_TOP[i] + (GRADIENT_BOTTOM[i] - GRADIENT_TOP[i]) * t)
            for i in range(3)
        )
        grad_draw.line([(0, y), (s, y)], fill=color + (255,))

    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    if rounded:
        mask = Image.new("L", (s, s), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            [0, 0, s - 1, s - 1], radius=int(s * 0.22), fill=255
        )
        img.paste(gradient, (0, 0), mask)
    else:
        img.paste(gradient, (0, 0))

    draw = ImageDraw.Draw(img)
    # Size the font so the glyph bounding box is ~68% of the canvas height.
    font = ImageFont.truetype(str(font_file), int(s * 0.75), index=0)
    bbox = draw.textbbox((0, 0), CHAR, font=font)
    glyph_h = bbox[3] - bbox[1]
    target_h = s * GLYPH_HEIGHT / CANVAS
    font = ImageFont.truetype(
        str(font_file), max(1, round(font.size * target_h / glyph_h)), index=0
    )
    bbox = draw.textbbox((0, 0), CHAR, font=font)
    w, h = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text(
        ((s - w) / 2 - bbox[0], (s - h) / 2 - bbox[1]),
        CHAR,
        font=font,
        fill=(255, 255, 255, 255),
    )
    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    PUBLIC.mkdir(parents=True, exist_ok=True)
    font_file = find_font()

    write_svg(font_file)
    render_png(16, font_file).save(PUBLIC / "favicon-16x16.png")
    render_png(32, font_file).save(PUBLIC / "favicon-32x32.png")
    # iOS applies its own corner mask, so the apple icon must be full-bleed.
    render_png(180, font_file, rounded=False).save(PUBLIC / "apple-touch-icon.png")
    render_png(256, font_file).save(
        PUBLIC / "favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48)]
    )
    print(f"Wrote favicon assets to {PUBLIC} using {font_file.name}")


if __name__ == "__main__":
    main()
