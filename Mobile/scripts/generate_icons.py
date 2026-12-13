"""Generate ORION launcher/splash icons from frontend/public/logo.png."""

from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "frontend" / "public" / "logo.png"
OUT = Path(__file__).resolve().parents[1] / "assets"
NAVY = (23, 38, 61, 255)  # #17263D


def content_bbox(img: Image.Image) -> tuple[int, int, int, int]:
    px = img.load()
    w, h = img.size
    xs: list[int] = []
    ys: list[int] = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 20 and (r + g + b) > 40:
                xs.append(x)
                ys.append(y)
    return min(xs), min(ys), max(xs), max(ys)


def fit_on_canvas(
    img: Image.Image,
    size: int,
    bg: tuple[int, int, int, int] | None,
    pad_ratio: float = 0.18,
) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), bg if bg is not None else (0, 0, 0, 0))
    max_side = int(size * (1 - 2 * pad_ratio))
    iw, ih = img.size
    scale = min(max_side / iw, max_side / ih)
    nw, nh = max(1, int(iw * scale)), max(1, int(ih * scale))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    x = (size - nw) // 2
    y = (size - nh) // 2
    canvas.alpha_composite(resized, (x, y))
    return canvas


def to_monochrome(img: Image.Image) -> Image.Image:
    gray = img.convert("L")
    out = Image.new("RGBA", img.size, (0, 0, 0, 0))
    gp = gray.load()
    op = out.load()
    ap = img.split()[-1]
    for y in range(img.size[1]):
        for x in range(img.size[0]):
            if ap.getpixel((x, y)) < 20:
                continue
            v = gp[x, y]
            a = 0 if v < 18 else min(255, int((v - 18) * 1.2))
            op[x, y] = (255, 255, 255, a)
    return out


def main() -> None:
    src = Image.open(SRC).convert("RGBA")
    cminx, cminy, cmaxx, cmaxy = content_bbox(src)
    ch = cmaxy - cminy
    # Keep the circular emblem only (wordmark is unreadable at launcher size).
    emblem_bottom = cminy + int(ch * 0.65)
    emblem = src.crop((cminx, cminy, cmaxx, emblem_bottom))

    OUT.mkdir(parents=True, exist_ok=True)

    fit_on_canvas(emblem, 1024, NAVY, pad_ratio=0.14).convert("RGB").save(OUT / "icon.png", "PNG")
    fit_on_canvas(emblem, 1024, (0, 0, 0, 0), pad_ratio=0.22).save(
        OUT / "android-icon-foreground.png", "PNG"
    )
    Image.new("RGB", (1024, 1024), NAVY[:3]).save(OUT / "android-icon-background.png", "PNG")
    fit_on_canvas(to_monochrome(emblem), 1024, (0, 0, 0, 0), pad_ratio=0.22).save(
        OUT / "android-icon-monochrome.png", "PNG"
    )
    fit_on_canvas(emblem, 1024, NAVY, pad_ratio=0.22).convert("RGB").save(
        OUT / "splash-icon.png", "PNG"
    )
    fit_on_canvas(emblem, 48, NAVY, pad_ratio=0.12).save(OUT / "favicon.png", "PNG")

    for name in (
        "icon.png",
        "android-icon-foreground.png",
        "android-icon-background.png",
        "android-icon-monochrome.png",
        "splash-icon.png",
        "favicon.png",
    ):
        im = Image.open(OUT / name)
        print(f"{name}: {im.size} {im.mode}")


if __name__ == "__main__":
    main()
