"""Render a polished ORION UML use-case diagram PNG + SVG-friendly export."""
from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT_DIR = Path(__file__).resolve().parent
PNG_PATH = OUT_DIR / "fig_usecase_updated.png"
# Canvas matches original proportions with extra left margin for Customer actor
W, H = 1680, 1320
SCALE = 2  # supersample for crisp export
CW, CH = W * SCALE, H * SCALE

# Palette
BG = (250, 251, 252)
BOUNDARY_FILL = (255, 250, 235)
BOUNDARY_STROKE = (196, 163, 90)
INK = (30, 41, 59)
MUTED = (100, 116, 139)
LINE = (71, 85, 105)

TEAL_FILL = (204, 251, 241)
TEAL_STROKE = (15, 118, 110)
TEAL_ACTOR = (13, 148, 136)

AMBER_FILL = (254, 243, 199)
AMBER_STROKE = (217, 119, 6)

BLUE_FILL = (219, 234, 254)
BLUE_STROKE = (37, 99, 235)
BLUE_ACTOR = (37, 99, 235)

GREEN_FILL = (209, 250, 229)
GREEN_STROKE = (5, 150, 105)
GREEN_ACTOR = (5, 150, 105)

ROSE_FILL = (255, 228, 230)
ROSE_STROKE = (225, 29, 72)
ROSE_ACTOR = (225, 29, 72)

SLATE_ACTOR = (71, 85, 105)


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    size *= SCALE
    candidates = [
        "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/calibri.ttf",
    ]
    if bold:
        candidates = [
            "C:/Windows/Fonts/segoeuib.ttf",
            "C:/Windows/Fonts/arialbd.ttf",
            "C:/Windows/Fonts/calibrib.ttf",
        ] + candidates
    for path in candidates:
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            continue
    return ImageFont.load_default()


def wrap_text(draw: ImageDraw.ImageDraw, text: str, fnt: ImageFont.ImageFont, max_w: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    cur = ""
    for w in words:
        trial = f"{cur} {w}".strip()
        if draw.textlength(trial, font=fnt) <= max_w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines or [text]


def draw_rounded_rect(draw: ImageDraw.ImageDraw, box, fill, outline, width=2, radius=18):
    draw.rounded_rectangle(box, radius=radius * SCALE, fill=fill, outline=outline, width=width * SCALE)


def draw_actor(base: Image.Image, draw: ImageDraw.ImageDraw, cx: int, cy: int, label: str, color, label_above=False):
    """UML stick figure. cx,cy = head center (logical coords)."""
    cx, cy = cx * SCALE, cy * SCALE
    r = 11 * SCALE
    stroke = 2.5 * SCALE
    # head
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=color, width=int(stroke), fill=(255, 255, 255))
    # body
    body_end = cy + r + 28 * SCALE
    draw.line([(cx, cy + r), (cx, body_end)], fill=color, width=int(stroke))
    # arms
    arm_y = cy + r + 10 * SCALE
    draw.line([(cx - 18 * SCALE, arm_y), (cx + 18 * SCALE, arm_y)], fill=color, width=int(stroke))
    # legs
    draw.line([(cx, body_end), (cx - 14 * SCALE, body_end + 22 * SCALE)], fill=color, width=int(stroke))
    draw.line([(cx, body_end), (cx + 14 * SCALE, body_end + 22 * SCALE)], fill=color, width=int(stroke))

    fnt = font(12, bold=True)
    lines = label.split("\n")
    line_h = int(fnt.size * 1.2)
    if label_above:
        y0 = cy - r - 10 * SCALE - line_h * len(lines)
    else:
        y0 = body_end + 26 * SCALE
    for i, line in enumerate(lines):
        tw = draw.textlength(line, font=fnt)
        draw.text((cx - tw / 2, y0 + i * line_h), line, fill=INK, font=fnt)


def oval_bbox(cx, cy, rx, ry):
    return [cx - rx, cy - ry, cx + rx, cy + ry]


def draw_uc_shadow(shadow_layer: Image.Image, cx, cy, rx, ry):
    s = ImageDraw.Draw(shadow_layer)
    offset = 3 * SCALE
    s.ellipse(
        [cx * SCALE - rx * SCALE + offset, cy * SCALE - ry * SCALE + offset,
         cx * SCALE + rx * SCALE + offset, cy * SCALE + ry * SCALE + offset],
        fill=(15, 23, 42, 55),
    )


def draw_uc(draw: ImageDraw.ImageDraw, cx, cy, rx, ry, text, fill, stroke):
    cx, cy, rx, ry = cx * SCALE, cy * SCALE, rx * SCALE, ry * SCALE
    draw.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=fill, outline=stroke, width=2 * SCALE)
    fnt = font(11)
    max_w = int(rx * 1.7)
    lines = wrap_text(draw, text, fnt, max_w)
    line_h = int(fnt.size * 1.15)
    total_h = line_h * len(lines)
    y0 = cy - total_h / 2 + 2 * SCALE
    for i, line in enumerate(lines):
        tw = draw.textlength(line, font=fnt)
        draw.text((cx - tw / 2, y0 + i * line_h), line, fill=INK, font=fnt)


def line(draw, a, b, width=1.5, color=LINE, dashed=False):
    ax, ay = a[0] * SCALE, a[1] * SCALE
    bx, by = b[0] * SCALE, b[1] * SCALE
    w = max(1, int(width * SCALE))
    if not dashed:
        draw.line([(ax, ay), (bx, by)], fill=color, width=w)
        return
    # dashed
    dx, dy = bx - ax, by - ay
    length = math.hypot(dx, dy) or 1
    ux, uy = dx / length, dy / length
    dash, gap = 8 * SCALE, 6 * SCALE
    t = 0.0
    while t < length:
        t2 = min(t + dash, length)
        draw.line(
            [(ax + ux * t, ay + uy * t), (ax + ux * t2, ay + uy * t2)],
            fill=color,
            width=w,
        )
        t += dash + gap


def open_arrow(draw, a, b, color=LINE):
    """Draw open arrowhead at b pointing from a->b."""
    ax, ay = a[0] * SCALE, a[1] * SCALE
    bx, by = b[0] * SCALE, b[1] * SCALE
    ang = math.atan2(by - ay, bx - ax)
    size = 10 * SCALE
    p1 = (bx - size * math.cos(ang - 0.4), by - size * math.sin(ang - 0.4))
    p2 = (bx - size * math.cos(ang + 0.4), by - size * math.sin(ang + 0.4))
    draw.line([(bx, by), p1], fill=color, width=2 * SCALE)
    draw.line([(bx, by), p2], fill=color, width=2 * SCALE)


def hollow_triangle(draw, tip, base_dir_from_tip, color=INK):
    """Generalization arrowhead (hollow triangle) at tip, pointing toward tip."""
    tx, ty = tip[0] * SCALE, tip[1] * SCALE
    ang = math.atan2(base_dir_from_tip[1], base_dir_from_tip[0])
    size = 14 * SCALE
    # tip points along -ang (toward parent)
    # triangle points: tip, and two base corners along ang
    b1 = (tx + size * math.cos(ang - 0.45), ty + size * math.sin(ang - 0.45))
    b2 = (tx + size * math.cos(ang + 0.45), ty + size * math.sin(ang + 0.45))
    draw.polygon([(tx, ty), b1, b2], outline=color, fill=BG)
    draw.line([(tx, ty), b1, b2, (tx, ty)], fill=color, width=2 * SCALE)


def edge_point(cx, cy, rx, ry, toward):
    """Point on ellipse perimeter toward a target point."""
    dx = toward[0] - cx
    dy = toward[1] - cy
    if dx == 0 and dy == 0:
        return (cx + rx, cy)
    # parametric for ellipse
    ang = math.atan2(dy / ry, dx / rx)
    return (cx + rx * math.cos(ang), cy + ry * math.sin(ang))


def label_mid(draw, a, b, text, bg=BG):
    mx = (a[0] + b[0]) / 2 * SCALE
    my = (a[1] + b[1]) / 2 * SCALE
    fnt = font(10)
    tw = draw.textlength(text, font=fnt)
    th = fnt.size
    pad = 3 * SCALE
    box = [mx - tw / 2 - pad, my - th / 2 - pad, mx + tw / 2 + pad, my + th / 2 + pad]
    draw.rectangle(box, fill=bg)
    draw.text((mx - tw / 2, my - th / 2), text, fill=MUTED, font=fnt)


def main():
    img = Image.new("RGB", (CW, CH), BG)
    shadow = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Offset: original SVG had Customer at x~28 with negative drawio coords.
    # Logical layout (from original SVG, +138 x so Customer fits with margin)
    OX = 138

    # System boundary (original rect at x=398..1298, y=1..1241 in SVG viewBox 1537)
    # After OX: 398+138=536 ... keep similar visual
    bx0, by0 = 260 + OX, 20
    bw, bh = 920, 1260
    draw_rounded_rect(
        draw,
        [bx0 * SCALE, by0 * SCALE, (bx0 + bw) * SCALE, (by0 + bh) * SCALE],
        BOUNDARY_FILL,
        BOUNDARY_STROKE,
        width=3,
        radius=16,
    )

    title_fnt = font(16, bold=True)
    title = "ORION: AI-Powered Customer Care Voice Agent"
    tw = draw.textlength(title, font=title_fnt)
    draw.text(
        ((bx0 + bw / 2) * SCALE - tw / 2, (by0 + 14) * SCALE),
        title,
        fill=INK,
        font=title_fnt,
    )

    # Use cases: (id, cx, cy, text, fill, stroke) — coords from original SVG + OX
    RX, RY = 108, 30
    ucs = {
        "c10": (538 + OX, 68, "UC-01 Start Web Chat Session", TEAL_FILL, TEAL_STROKE),
        "c11": (538 + OX, 148, "UC-02 Send Text Message", TEAL_FILL, TEAL_STROKE),
        "c12": (538 + OX, 228, "UC-03 Send Voice Input in Chat", TEAL_FILL, TEAL_STROKE),
        "c13": (538 + OX, 398, "UC-05 Place Phone Call", TEAL_FILL, TEAL_STROKE),
        "c14": (538 + OX, 488, "UC-10 Request Callback", TEAL_FILL, TEAL_STROKE),
        "c16": (538 + OX, 628, "UC-09 Request Human Assistance", TEAL_FILL, TEAL_STROKE),
        "c15": (538 + OX, 728, "UC-06 Receive Knowledge-Based Answer", TEAL_FILL, TEAL_STROKE),
        "c17": (538 + OX, 828, "UC-11 End Conversation", TEAL_FILL, TEAL_STROKE),
        "c18": (848 + OX, 354, "UC-26 Process Speech Turn", AMBER_FILL, AMBER_STROKE),
        "c21": (848 + OX, 478, "UC-25 Escalate Conversation", AMBER_FILL, AMBER_STROKE),
        "c20": (848 + OX, 654, "UC-08 Verify Answer Evidence", AMBER_FILL, AMBER_STROKE),
        "c19": (848 + OX, 728, "UC-07 Retrieve Business Knowledge", AMBER_FILL, AMBER_STROKE),
        "c24": (838 + OX, 238, "UC-14 Take Over Live Chat", AMBER_FILL, AMBER_STROKE),
        "c22": (1138 + OX, 98, "UC-12 Log In", BLUE_FILL, BLUE_STROKE),
        "c23": (1138 + OX, 238, "UC-13 Handle Escalation Case", BLUE_FILL, BLUE_STROKE),
        "c25": (1138 + OX, 326, "UC-15 Process Callback Request", BLUE_FILL, BLUE_STROKE),
        "c27": (1138 + OX, 412, "UC-04 Manage Telephony and Live Calls", BLUE_FILL, BLUE_STROKE),
        "c26": (1138 + OX, 498, "UC-16 View Conversation History", BLUE_FILL, BLUE_STROKE),
        "c28": (1138 + OX, 584, "UC-17 Manage Knowledge Documents", GREEN_FILL, GREEN_STROKE),
        "c29": (1138 + OX, 670, "UC-18 Configure Agent Settings", GREEN_FILL, GREEN_STROKE),
        "c30": (1138 + OX, 756, "UC-19 Manage Staff Accounts", GREEN_FILL, GREEN_STROKE),
        "c31": (1138 + OX, 842, "UC-20 View Operational Analytics", GREEN_FILL, GREEN_STROKE),
        "c32": (1138 + OX, 928, "UC-24 Manage Evaluation Datasets and Scorecards", ROSE_FILL, ROSE_STROKE),
        "c33": (1138 + OX, 1014, "UC-21 Run Benchmark Experiment", ROSE_FILL, ROSE_STROKE),
        "c34": (1138 + OX, 1100, "UC-22 Review Conversation Scorecard", ROSE_FILL, ROSE_STROKE),
        "c35": (1138 + OX, 1186, "UC-23 View Confidence and Task Completion Report", ROSE_FILL, ROSE_STROKE),
    }

    # Actors (head centers from original SVG + OX)
    actors = {
        "web": (218 + OX, 141, "Web Chat\nCustomer", TEAL_ACTOR, False),
        "phone": (308 + OX, 391, "Phone Caller", TEAL_ACTOR, False),
        "cust": (28 + OX, 653, "Customer", TEAL_ACTOR, False),
        "staff": (1508 + OX - 40, 81, "Staff User", SLATE_ACTOR, True),  # nudge inward
        "support": (1408 + OX - 20, 291, "Support\nOperator", BLUE_ACTOR, False),
        "biz": (1408 + OX - 20, 691, "Business\nAdministrator", GREEN_ACTOR, False),
        "eval": (1408 + OX - 20, 1051, "Evaluation\nAdministrator", ROSE_ACTOR, False),
    }
    # Fix staff x to fit canvas
    # Original staff at 1508 in 1537 viewBox; with OX=138 that overflows 1680.
    # Place staff column just outside boundary right edge.
    actors["staff"] = (bx0 + bw + 70, 81, "Staff User", SLATE_ACTOR, True)
    actors["support"] = (bx0 + bw + 70, 291, "Support\nOperator", BLUE_ACTOR, False)
    actors["biz"] = (bx0 + bw + 70, 691, "Business\nAdministrator", GREEN_ACTOR, False)
    actors["eval"] = (bx0 + bw + 70, 1051, "Evaluation\nAdministrator", ROSE_ACTOR, False)

    # Left actors: keep original relative positions but ensure margin
    actors["cust"] = (70, 653, "Customer", TEAL_ACTOR, False)
    actors["web"] = (170, 141, "Web Chat\nCustomer", TEAL_ACTOR, False)
    actors["phone"] = (170, 391, "Phone Caller", TEAL_ACTOR, False)

    def actor_port(key, side="right"):
        cx, cy = actors[key][0], actors[key][1]
        if side == "right":
            return (cx + 22, cy + 10)
        if side == "left":
            return (cx - 22, cy + 10)
        if side == "top":
            return (cx, cy - 14)
        return (cx, cy + 55)

    def uc_port(uid, toward):
        cx, cy = ucs[uid][0], ucs[uid][1]
        return edge_point(cx, cy, RX, RY, toward)

    # --- Relationships (drawn under ovals) ---
    # Generalization: Web Chat Customer, Phone Caller -> Customer
    line(draw, actor_port("web", "left"), (actors["cust"][0], actors["web"][1] + 10), width=1.5, color=INK)
    line(draw, (actors["cust"][0], actors["web"][1] + 10), (actors["cust"][0], actors["cust"][1] - 45), width=1.5, color=INK)
    line(draw, actor_port("phone", "left"), (actors["cust"][0], actors["phone"][1] + 10), width=1.5, color=INK)
    line(draw, (actors["cust"][0], actors["phone"][1] + 10), (actors["cust"][0], actors["cust"][1] - 45), width=1.5, color=INK)
    hollow_triangle(draw, (actors["cust"][0], actors["cust"][1] - 42), (0, -1), INK)

    # Staff generalization: Support/Biz/Eval -> Staff User
    sx = actors["staff"][0] + 40
    for key in ("support", "biz", "eval"):
        start = actor_port(key, "right")
        line(draw, start, (sx, start[1]), width=1.5, color=INK)
        line(draw, (sx, start[1]), (sx, actors["staff"][1] + 55), width=1.5, color=INK)
    hollow_triangle(draw, (sx, actors["staff"][1] + 52), (0, 1), INK)
    # short link from triangle stem to staff body
    line(draw, (sx, actors["staff"][1] + 52), actor_port("staff", "right"), width=1.5, color=INK)

    # Associations — customer side
    for uid in ("c10", "c11", "c12"):
        a = actor_port("web", "right")
        b = uc_port(uid, a)
        line(draw, a, b, width=2)
    for uid in ("c13", "c14"):
        a = actor_port("phone", "right")
        b = uc_port(uid, a)
        line(draw, a, b, width=2)
    for uid in ("c16", "c15", "c17"):
        a = actor_port("cust", "right")
        b = uc_port(uid, a)
        line(draw, a, b, width=2)

    # Staff associations
    a = actor_port("staff", "left")
    b = uc_port("c22", a)
    line(draw, a, b, width=2)

    for uid in ("c23", "c25", "c27", "c26"):
        a = actor_port("support", "left")
        b = uc_port(uid, a)
        line(draw, a, b, width=2)
    for uid in ("c26", "c27", "c28", "c29", "c30", "c31"):
        a = actor_port("biz", "left")
        b = uc_port(uid, a)
        line(draw, a, b, width=2)
    for uid in ("c32", "c33", "c34", "c35"):
        a = actor_port("eval", "left")
        b = uc_port(uid, a)
        line(draw, a, b, width=2)

    # Include / extend
    def dashed_rel(src, dst, label):
        a = (ucs[src][0], ucs[src][1])
        b = (ucs[dst][0], ucs[dst][1])
        p1 = edge_point(a[0], a[1], RX, RY, b)
        p2 = edge_point(b[0], b[1], RX, RY, a)
        line(draw, p1, p2, width=1.4, dashed=True, color=MUTED)
        open_arrow(draw, p1, p2, MUTED)
        label_mid(draw, p1, p2, label, bg=BOUNDARY_FILL)

    dashed_rel("c13", "c18", "<<include>>")
    dashed_rel("c15", "c19", "<<include>>")
    dashed_rel("c15", "c20", "<<include>>")
    dashed_rel("c16", "c21", "<<include>>")
    dashed_rel("c21", "c20", "<<extend>>")
    dashed_rel("c14", "c21", "<<extend>>")
    dashed_rel("c24", "c23", "<<extend>>")

    # Shadows then ovals
    for uid, (cx, cy, text, fill, stroke) in ucs.items():
        draw_uc_shadow(shadow, cx, cy, RX, RY)
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=2.5 * SCALE))
    img = Image.alpha_composite(img.convert("RGBA"), shadow).convert("RGB")
    draw = ImageDraw.Draw(img)

    for uid, (cx, cy, text, fill, stroke) in ucs.items():
        draw_uc(draw, cx, cy, RX, RY, text, fill, stroke)

    # Actors on top
    for key, (cx, cy, label, color, above) in actors.items():
        draw_actor(img, draw, cx, cy, label, color, label_above=above)

    # Legend
    legend_y = by0 + bh - 42
    legend_x = bx0 + 24
    items = [
        (TEAL_FILL, TEAL_STROKE, "Customer"),
        (AMBER_FILL, AMBER_STROKE, "System / internal"),
        (BLUE_FILL, BLUE_STROKE, "Support"),
        (GREEN_FILL, GREEN_STROKE, "Business admin"),
        (ROSE_FILL, ROSE_STROKE, "Evaluation"),
    ]
    lf = font(10)
    x = legend_x * SCALE
    y = legend_y * SCALE
    for fill, stroke, name in items:
        draw.ellipse([x, y, x + 16 * SCALE, y + 12 * SCALE], fill=fill, outline=stroke, width=2 * SCALE)
        draw.text((x + 20 * SCALE, y - 1 * SCALE), name, fill=MUTED, font=lf)
        x += int(draw.textlength(name, font=lf) + 40 * SCALE)

    # Downscale for crisp result
    out = img.resize((W, H), Image.Resampling.LANCZOS)
    out.save(PNG_PATH, "PNG", optimize=True)
    print(f"Wrote {PNG_PATH} ({PNG_PATH.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
