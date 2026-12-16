"""Generate the original welcome-screen plaque and control art."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter


ROOT = Path(__file__).resolve().parents[3]
OUTPUT = ROOT / "public/assets/ui"
SUPERSAMPLE = 2
PALE_JADE = ((236, 244, 241), (251, 253, 252), (194, 214, 205))
MIST_PAPER = ((230, 242, 236), (248, 251, 249), (212, 227, 221))
DEEP_JADE = ((68, 117, 105), (46, 84, 76), (25, 51, 46))


def path(canvas, commands, *, fill=None, outline=None, width=1):
    contours = []
    for command, *coordinates in commands:
        vertices = list(zip(coordinates[::2], coordinates[1::2]))
        if command == "M":
            contours.append(vertices)
        elif command == "L":
            contours[-1].extend(vertices)
        elif command == "C":
            start = contours[-1][-1]
            control1, control2, end = vertices
            for step in range(1, 25):
                t = step / 24
                u = 1 - t
                contours[-1].append(tuple(
                    u ** 3 * a + 3 * u ** 2 * t * b + 3 * u * t ** 2 * c + t ** 3 * d
                    for a, b, c, d in zip(start, control1, control2, end)
                ))
        elif command == "Z":
            contours[-1].append(contours[-1][0])
    draw = ImageDraw.Draw(canvas)
    for contour in contours:
        points = [(round(x * SUPERSAMPLE), round(y * SUPERSAMPLE)) for x, y in contour]
        if fill is not None:
            draw.polygon(points, fill=fill)
        if outline:
            draw.line(points, fill=outline, width=round(width * SUPERSAMPLE), joint="curve")


def plaque_outline(width, height, inset, tip, curve):
    left = inset
    top = inset
    right = width - inset
    bottom = height - inset
    middle = height / 2
    return [
        ("M", left + tip, top),
        ("L", right - tip, top),
        ("C", right - tip + curve, top, right - tip, middle - curve, right, middle),
        ("C", right - tip, middle + curve, right - tip + curve, bottom, right - tip, bottom),
        ("L", left + tip, bottom),
        ("C", left + tip - curve, bottom, left + tip, middle + curve, left, middle),
        ("C", left + tip, middle - curve, left + tip - curve, top, left + tip, top),
        ("Z",),
    ]


def note_outline(width, height, inset):
    left = inset
    top = inset
    right = width - inset
    bottom = height - inset
    cut = 32
    return [
        ("M", left + cut, top),
        ("L", right - cut, top),
        ("C", right - cut + 1, top + 20, right - 16, top + 31, right, top + cut),
        ("L", right, bottom - cut),
        ("C", right - 16, bottom - 31, right - cut + 1, bottom - 20, right - cut, bottom),
        ("L", left + cut, bottom),
        ("C", left + cut - 1, bottom - 20, left + 16, bottom - 31, left, bottom - cut),
        ("L", left, top + cut),
        ("C", left + 16, top + 31, left + cut - 1, top + 20, left + cut, top),
        ("Z",),
    ]


def render_base(size, outline, stops):
    width, height = size
    shape = outline(8)
    dimensions = tuple(side * SUPERSAMPLE for side in size)
    mask = Image.new("L", dimensions)
    path(mask, shape, fill=255)

    canvas = Image.new("RGBA", dimensions)
    draw = ImageDraw.Draw(canvas)
    for y in range(dimensions[1]):
        ratio = y / dimensions[1]
        interval = min(1, int(ratio * 2))
        amount = ratio * 2 - interval
        color = tuple(round(start + (end - start) * amount) for start, end in zip(stops[interval], stops[interval + 1]))
        draw.line((0, y, dimensions[0], y), fill=color)

    glow = Image.new("RGBA", dimensions)
    glow_draw = ImageDraw.Draw(glow)
    glow_draw.ellipse((width * .06 * SUPERSAMPLE, 0, width * .94 * SUPERSAMPLE, height * .7 * SUPERSAMPLE),
                      fill=(245, 255, 253, 45))
    canvas = Image.alpha_composite(canvas, glow.filter(ImageFilter.GaussianBlur(height * .2 * SUPERSAMPLE)))
    canvas.putalpha(mask)
    path(canvas, shape, outline="#536c63", width=2)
    path(canvas, outline(12), outline="#f0f9f4", width=1.6)
    path(canvas, outline(19), outline="#91ada1", width=1)
    return canvas


CLOUD = [
    ("M", 0, 26), ("C", 19, 11, 29, 28, 40, 17), ("C", 48, 7, 35, 3, 35, 11),
    ("C", 33, 18, 48, 18, 56, 9), ("C", 65, -1, 85, 2, 88, 12),
    ("C", 91, 25, 72, 26, 70, 18), ("C", 66, 10, 79, 7, 80, 15),
    ("M", 21, 32), ("C", 48, 25, 57, 35, 67, 32), ("C", 76, 31, 80, 26, 100, 29),
]


def ornament(canvas, x, y, sx, sy, color, width=1.3):
    transformed = []
    for command, *points in CLOUD:
        pairs = zip(points[::2], points[1::2])
        transformed.append((command, *(p for dx, dy in pairs for p in (x + dx * sx, y + dy * sy))))
    path(canvas, transformed, outline=color, width=width)


def horizon(canvas, edge, baseline, width, height, direction, colors):
    for shift, color in enumerate(colors):
        peak = baseline - height * (1 - shift * .3)
        initial = edge + width * direction * shift * .08
        path(canvas, [
            ("M", initial, baseline),
            ("C", initial + width * direction * .2, peak + height * .3,
             initial + width * direction * .2, peak, initial + width * direction * .35, peak),
            ("C", initial + width * direction * .42, peak, initial + width * direction * .53, baseline - height * .35,
             initial + width * direction, baseline),
            ("Z",),
        ], fill=color)


def gem(canvas, x, y, width, height, color):
    shape = [("M", x, y - height), ("L", x + width, y), ("L", x, y + height), ("L", x - width, y), ("Z",)]
    path(canvas, shape, fill=color, outline="#d2e7df", width=1)
    path(canvas, [("M", x - width, y), ("L", x, y - height), ("L", x, y)], outline="#effbf6", width=.8)


def title():
    size = (960, 270)
    canvas = render_base(size, lambda inset: plaque_outline(*size, inset, 104, 44), PALE_JADE)
    for x, direction in ((50, 1), (910, -1)):
        horizon(canvas, x + 34 * direction, 228, 242, 67, direction, ("#b9d0c6", "#c8ddd4", "#dae9e2"))
        ornament(canvas, x + 32 * direction, 41, direction * 2.4, 1.15, "#94b1a5")
        ornament(canvas, x + 40 * direction, 187, direction * 1.6, .85, "#a4beb3")
        gem(canvas, x, 135, 16, 29, "#6a9a89")
    for y in (23, 247):
        gem(canvas, 480, y, 13, 7, "#6a9a89")
    return canvas.resize(size, Image.Resampling.LANCZOS)


def notes():
    size = (780, 500)
    canvas = render_base(size, lambda inset: note_outline(*size, inset), MIST_PAPER)
    for x, direction in ((25, 1), (755, -1)):
        for y, vertical in ((28, 1), (472, -1)):
            ornament(canvas, x, y, direction * 1.65, vertical * .8, "#a1bdb1")
            gem(canvas, x + 23 * direction, y + 17 * vertical, 7, 11, "#79a498")
        horizon(canvas, x + 8 * direction, 467, 198, 45, direction, ("#c4dace", "#d0e3da", "#dce9e3"))
    return canvas.resize(size, Image.Resampling.LANCZOS)


def button():
    size = (620, 126)
    canvas = render_base(size, lambda inset: plaque_outline(*size, inset, 49, 27), DEEP_JADE)
    for x, direction in ((37, 1), (583, -1)):
        gem(canvas, x, 63, 9, 16, "#8ebcae")
        ornament(canvas, x + 7 * direction, 25, direction * .89, .79, "#86ad9f")
        ornament(canvas, x + 7 * direction, 101, direction * .89, -.79, "#7ca092")
    return canvas.resize(size, Image.Resampling.LANCZOS)


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for name, generator in (("frame", title), ("notes", notes), ("button", button)):
        asset = generator()
        asset.save(OUTPUT / f"welcome-{name}.webp", "WEBP", quality=91, method=6, exact=True)


if __name__ == "__main__":
    main()
