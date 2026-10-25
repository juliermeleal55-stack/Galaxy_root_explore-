#!/usr/bin/env python3
"""Gera ícones e splash screens simples, sem dependências externas de imagem.

Uso opcional: python3 -m pip install Pillow
               python3 scripts/generate_android_assets.py
"""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
RES = ROOT / "android" / "app" / "src" / "main" / "res"
BACKGROUND = "#101312"
SURFACE = "#171B19"
ACCENT = "#C8F57A"
TEXT = "#EDF1E9"


def orbit_mark(size: int, transparent: bool = True, rounded: bool = False) -> Image.Image:
    scale = 4
    side = size * scale
    image = Image.new("RGBA", (side, side), (0, 0, 0, 0) if transparent else BACKGROUND)
    draw = ImageDraw.Draw(image)
    if not transparent:
        if rounded:
            draw.rounded_rectangle((0, 0, side - 1, side - 1), radius=side * 0.2, fill=BACKGROUND)
        else:
            draw.rectangle((0, 0, side, side), fill=BACKGROUND)

    ring = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    ring_draw = ImageDraw.Draw(ring)
    ring_draw.ellipse(
        (side * 0.18, side * 0.29, side * 0.82, side * 0.71),
        outline=ACCENT,
        width=max(2, round(side * 0.026)),
    )
    ring = ring.rotate(-38, resample=Image.Resampling.BICUBIC, center=(side / 2, side / 2))
    image.alpha_composite(ring)
    draw = ImageDraw.Draw(image)
    draw.ellipse((side * 0.41, side * 0.41, side * 0.59, side * 0.59), fill=ACCENT)
    draw.ellipse((side * 0.69, side * 0.19, side * 0.77, side * 0.27), fill=TEXT)
    return image.resize((size, size), Image.Resampling.LANCZOS)


def centered_mark(size: tuple[int, int], kind: str) -> Image.Image:
    width, height = size
    if kind == "foreground":
        canvas = Image.new("RGBA", size, (0, 0, 0, 0))
        mark_size = round(min(size) * 0.58)
        mark = orbit_mark(mark_size)
    else:
        canvas = Image.new("RGBA", size, BACKGROUND)
        draw = ImageDraw.Draw(canvas)
        if kind == "round":
            draw.ellipse((0, 0, width - 1, height - 1), fill=BACKGROUND)
        elif kind == "square":
            draw.rounded_rectangle((0, 0, width - 1, height - 1), radius=min(size) * 0.19, fill=BACKGROUND)
        mark_size = round(min(size) * 0.68)
        mark = orbit_mark(mark_size)
    canvas.alpha_composite(mark, ((width - mark_size) // 2, (height - mark_size) // 2))
    return canvas


def generate_launchers() -> None:
    for directory in sorted(RES.glob("mipmap-*dpi")):
        for filename, kind in (
            ("ic_launcher.png", "square"),
            ("ic_launcher_round.png", "round"),
            ("ic_launcher_foreground.png", "foreground"),
        ):
            path = directory / filename
            if not path.exists():
                continue
            with Image.open(path) as existing:
                size = existing.size
            centered_mark(size, kind).save(path, optimize=True)


def generate_splashes() -> None:
    paths = list(RES.glob("drawable*/splash.png"))
    for path in paths:
        with Image.open(path) as existing:
            size = existing.size
        width, height = size
        image = Image.new("RGB", size, BACKGROUND)
        draw = ImageDraw.Draw(image)
        radius = min(size) * 0.34
        draw.ellipse(
            (width / 2 - radius, height / 2 - radius, width / 2 + radius, height / 2 + radius),
            outline=SURFACE,
            width=max(1, round(min(size) * 0.002)),
        )
        mark_size = max(48, round(min(size) * 0.17))
        mark = orbit_mark(mark_size)
        image.paste(mark, ((width - mark_size) // 2, (height - mark_size) // 2), mark)
        image.save(path, optimize=True)


if __name__ == "__main__":
    generate_launchers()
    generate_splashes()
    print(f"Assets atualizados em {RES}")
