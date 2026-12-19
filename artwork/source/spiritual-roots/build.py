"""Render original spiritual root illustrations and their WebP size tiers."""

from math import cos, pi, sin
from pathlib import Path
from random import Random

from PIL import Image, ImageColor, ImageDraw, ImageFilter


SIZE = 720
SOURCE = Path(__file__).resolve().parent
PROJECT = SOURCE.parents[2]
OUTPUT = PROJECT / "artwork" / "archive" / "legacy-public" / "assets" / "roots"
VARIANTS = {"showcase": 384, "icon": 128, "chip": 48}
ROOTS = {
    "cloud": ("#264368", "#5798be", "#c2eef4"),
    "flame": ("#722b3c", "#d75947", "#ffdfaf"),
    "frost": ("#313e76", "#758ed2", "#d3f6ff"),
    "mountain": ("#695134", "#bb914e", "#fbefd0"),
    "heaven": ("#315e56", "#75a990", "#f1f5d8"),
    "star": ("#2e264c", "#7b64ba", "#e9d9ff"),
}


def rgba(hex_value, alpha=255):
    return (*ImageColor.getrgb(hex_value), alpha)


def xy(point):
    return tuple(round(value * SIZE / 100) for value in point)


def cubic_points(start, *segments):
    points = [start]
    for control1, control2, end in segments:
        for index in range(1, 31):
            t = index / 30
            s = 1 - t
            points.append(tuple(
                s**3 * a + 3 * s**2 * t * b + 3 * s * t**2 * c + t**3 * d
                for a, b, c, d in zip(start, control1, control2, end)
            ))
        start = end
    return points


def illuminate(canvas, at, radius, color, opacity):
    overlay = Image.new("RGBA", canvas.size)
    a, b = at
    ImageDraw.Draw(overlay).ellipse(
        (*xy((a - radius, b - radius)), *xy((a + radius, b + radius))),
        rgba(color, opacity),
    )
    canvas.alpha_composite(overlay.filter(ImageFilter.GaussianBlur(radius * 2)))


def atmospheric_base(palette, seed):
    dark, middle, light = palette
    canvas = Image.new("RGBA", (SIZE, SIZE))
    illuminate(canvas, (50, 48), 22, middle, 112)
    illuminate(canvas, (50, 48), 13, light, 216)
    glaze = Image.new("RGBA", canvas.size)
    pen = ImageDraw.Draw(glaze)
    pen.ellipse((*xy((13, 13)), *xy((87, 87))), outline=rgba(middle, 96), width=3)
    pen.ellipse((*xy((18, 18)), *xy((82, 82))), outline=rgba(dark, 82), width=2)
    for index in range(48):
        angle = index * pi / 24
        start = 36 if index % 6 == 0 else 36.5
        end = 40 if index % 6 == 0 else 37.5
        pen.line([
            xy((50 + start * cos(angle), 50 + start * sin(angle))),
            xy((50 + end * cos(angle), 50 + end * sin(angle))),
        ], fill=rgba(dark, 122 if index % 6 == 0 else 61), width=2)
    rng = Random(seed)
    for index in range(25):
        angle, distance = rng.uniform(0, 2 * pi), rng.uniform(27, 44)
        x, y = 50 + cos(angle) * distance, 50 + sin(angle) * distance
        r = rng.uniform(0.2, 0.85)
        pen.ellipse((*xy((x-r, y-r)), *xy((x+r, y+r))), fill=rgba(middle, 50 + index * 5))
    canvas.alpha_composite(glaze)
    return canvas


class Motif:
    def __init__(self, canvas, palette):
        self.canvas = canvas
        self.dark, self.middle, self.light = palette

    def face(self, points, colors=None):
        shadow, base, gleam = colors or (self.dark, self.middle, self.light)
        pixels = [xy(point) for point in points]
        mask = Image.new("L", self.canvas.size)
        ImageDraw.Draw(mask).polygon(pixels, fill=255)
        x0, y0, x1, y1 = mask.getbbox()
        gradient = Image.new("RGBA", (x1-x0, y1-y0))
        pen = ImageDraw.Draw(gradient)
        ramp = [ImageColor.getrgb(c) for c in (gleam, base, shadow)]
        for y in range(gradient.height):
            value = y / max(1, gradient.height - 1)
            band = 0 if value < 0.57 else 1
            fraction = value / 0.57 if band == 0 else (value - 0.57) / 0.43
            color = tuple(round(a + (b-a)*fraction) for a, b in zip(ramp[band], ramp[band+1]))
            pen.line((0, y, gradient.width, y), fill=(*color, 255))
        gradient.putalpha(mask.crop((x0, y0, x1, y1)))
        self.canvas.alpha_composite(gradient, (x0, y0))
        self.line([*points, points[0]], self.dark, 0.35)

    def line(self, points, color, width, alpha=255):
        overlay = Image.new("RGBA", self.canvas.size)
        ImageDraw.Draw(overlay).line(
            [xy(point) for point in points], fill=rgba(color, alpha),
            width=max(1, round(width * SIZE / 100)), joint="curve",
        )
        self.canvas.alpha_composite(overlay)

    def crystal(self, top, left, right, bottom, ridge, colors=None):
        dark, middle, light = colors or (self.dark, self.middle, self.light)
        self.face((top, right, bottom, ridge), (dark, middle, middle))
        self.face((top, ridge, bottom, left), (dark, middle, light))
        self.line((top, ridge, bottom), light, .45, 185)
        self.line((left, top, right), "#ffffff", .26, 145)


def cloud(m):
    m.face(cubic_points(
        (20, 57), ((27, 59), (33, 53), (34, 45)),
        ((36, 32), (58, 29), (64, 40)),
        ((65, 33), (76, 35), (77, 43)),
        ((77, 48), (82, 49), (85, 47)),
        ((82, 55), (70, 59), (58, 56)),
        ((47, 54), (32, 69), (20, 57)),
    ))
    m.face(cubic_points(
        (22, 61), ((38, 68), (47, 52), (63, 55)),
        ((72, 58), (80, 56), (83, 53)),
        ((75, 69), (67, 72), (56, 68)),
        ((44, 64), (33, 74), (22, 61)),
    ), ("#2b5476", "#619bc0", "#d8f9ff"))
    m.line(cubic_points((32, 55), ((44, 56), (37, 40), (55, 41)),
                       ((62, 42), (64, 48), (59, 49))), "#edfcff", 0.8)
    m.line(cubic_points((31, 64), ((44, 65), (52, 58), (64, 60)),
                       ((73, 62), (77, 58), (80, 57))), m.light, .45, 225)


def flame(m):
    m.face(cubic_points(
        (49, 78), ((29, 79), (23, 59), (35, 47)),
        ((34, 57), (39, 55), (42, 49)),
        ((47, 39), (42, 32), (49, 21)),
        ((50, 40), (62, 35), (64, 51)),
        ((69, 49), (68, 43), (70, 40)),
        ((84, 59), (70, 76), (49, 78)),
    ))
    m.face(cubic_points(
        (51, 74), ((39, 73), (36, 62), (46, 55)),
        ((45, 61), (52, 61), (55, 47)),
        ((57, 54), (61, 58), (63, 63)),
        ((65, 71), (58, 75), (51, 74)),
    ), ("#c4474c", "#ef8c52", "#fff2c8"))
    m.line(cubic_points((42, 72), ((36, 69), (33, 63), (36, 58))), m.light, .62)
    m.line(cubic_points((58, 71), ((61, 69), (61, 66), (59, 64))), "#fff4d9", .62)


def frost(m):
    m.crystal((68, 33), (51, 48), (73, 52), (55, 76), (64, 52))
    m.crystal((27, 39), (28, 58), (43, 51), (47, 77), (35, 56))
    m.crystal((49, 21), (36, 48), (62, 48), (49, 79), (48, 51))
    m.line(((49, 28), (41, 47), (47, 50)), "#ffffff", .56, 235)
    m.line(((64, 56), (70, 48)), "#ffffff", .41, 165)


def mountain(m):
    m.face(((20, 64), (34, 47), (41, 52), (53, 28), (62, 42),
            (69, 39), (82, 62), (72, 74), (34, 74)))
    m.face(((53, 28), (48, 49), (55, 57), (50, 73), (34, 74),
            (20, 64), (34, 47), (41, 52)), ("#6b5034", "#b38a5d", "#f2debc"))
    m.face(((53, 28), (62, 42), (69, 39), (64, 51), (70, 60),
            (61, 67), (55, 57), (48, 49)), ("#6c5335", "#ba9253", "#ffebc2"))
    m.line(((22, 64), (35, 58), (39, 62), (48, 61), (55, 57),
            (63, 56), (70, 60), (81, 61)), "#fff3ce", .62, 230)
    m.line(((34, 51), (39, 57), (49, 55), (54, 42), (61, 44)), m.light, .48, 215)


def heaven(m):
    petal_colors = ("#ace0c4", "#f5cf9b", "#bddbf3", "#edb7ae", "#d1d6f4")
    for index, light in enumerate(petal_colors):
        angle = index * 2 * pi / 5
        points = cubic_points(
            (0, 5), ((-12, -3), (-15, -15), (0, -29)),
            ((12, -21), (15, -8), (0, 5)),
        )
        rotated = [(50 + x*cos(angle)-y*sin(angle), 50 + x*sin(angle)+y*cos(angle)) for x, y in points]
        m.face(rotated, (m.dark, m.middle, light))
        tip = (50 + 23*sin(angle), 50 - 23*cos(angle))
        m.line(((50, 50), tip), "#fafcef", .55, 197)
    m.crystal((50, 38), (42, 49), (58, 49), (50, 61), (49, 50),
              ("#557951", "#c6d6a4", "#fafbe4"))


def star(m):
    points = ((50, 19), (56, 41), (76, 31), (64, 47), (82, 50),
              (62, 56), (72, 70), (55, 61), (50, 81), (44, 61),
              (28, 69), (38, 55), (19, 50), (39, 44), (29, 30), (44, 39))
    m.face(points)
    for index in range(0, len(points), 2):
        m.face((points[index], points[index+1], (50, 50)),
               (m.dark, m.middle, m.light))
    for tip in (points[0], points[4], points[8], points[12]):
        m.line(((50, 50), tip), m.light, .5, 205)
    m.crystal((50, 39), (43, 50), (57, 50), (50, 62), (49, 51),
              ("#7660aa", "#c0ade5", "#f6edff"))


MOTIFS = {draw.__name__: draw for draw in (cloud, flame, frost, mountain, heaven, star)}


def build():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    preview = Image.new("RGB", (6 * 132, 180), "#eef3f0")
    for index, (stem, palette) in enumerate(ROOTS.items()):
        illustration = atmospheric_base(palette, 35 + index)
        MOTIFS[stem](Motif(illustration, palette))
        for variant, size in VARIANTS.items():
            asset = illustration.resize((size, size), Image.Resampling.LANCZOS)
            asset.save(OUTPUT / f"{stem}-{variant}.webp", quality=89, method=6)
        large = illustration.resize((128, 128), Image.Resampling.LANCZOS)
        chip = illustration.resize((40, 40), Image.Resampling.LANCZOS)
        preview.paste(large, (index * 132 + 2, 0), large)
        preview.paste(chip, (index * 132 + 46, 132), chip)
    preview.save(PROJECT / "artwork" / "previews" / "spiritual-root-family.png")


if __name__ == "__main__":
    build()
