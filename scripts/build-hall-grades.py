"""Bake the static Inner Hall lighting plates. Python 3 with Pillow/WebP."""
import argparse
from io import BytesIO
import math
from pathlib import Path

from PIL import Image

WIDTH, HEIGHT, GUARD = 144, 256, 4
BODY = ((150, 154, 154), (100, 161, 99), (85, 129, 186))
LIGHT = ((203, 209, 207), (169, 209, 132), (146, 191, 216))
# Rows: gather, pressure, release, settle, failure, minor.
WEIGHTS = ((.64, .90, 0), (.98, .36, 0), (.87, .16, 1), (.62, .08, .73),
           (.74, .39, .10), (.70, .18, .50))
DEPARTURE = ((.48, .80, .39, .10, .40, .98), (.80, .07, .19, .48, .24, .99),
             (.26, -.13, .29, .78, .54, .97))
ARRIVAL = ((.17, .45, .25, .42, .33, .99), (.47, .79, .58, .17, .65, .93),
           (.84, .26, .43, .55, .74, .95))
VIGNETTE, CORNER = (26, 29, 37), (19, 23, 30)
TRANSPARENT = (0, 0, 0, 0)


def cap(value):
    return max(0, min(1, value))


def over(base, top):
    alpha = top[3] + base[3] * (1 - top[3])
    if not alpha:
        return TRANSPARENT
    return (*((b * base[3] * (1 - top[3]) + t * top[3]) / alpha
              for b, t in zip(base[:3], top[:3])), alpha)


def radius(x, y, cx, cy, rx, ry):
    return math.hypot((x - cx) / rx, (y - cy) / ry)


def dark(x, y):
    q = radius(x, y, .50, .56, .63, .73)
    if q < .7:
        alpha = .45 * cap((q - .22) / .48)
        color = VIGNETTE
    else:
        t = cap((q - .7) / .3)
        alpha = .45 + .3 * t
        color = tuple(a + t * (b - a) for a, b in zip(VIGNETTE, CORNER))
    base = (24, 23, 21, .45 * cap((y - .79) / .21))
    base = over(base if base[3] else TRANSPARENT,
                (40, 38, 35, .13 * cap((y - .34) / .45) * (1 - cap((y - .79) / .21))))
    base = over(base, (23, 32, 46, .46 * cap(1 - y / .34)))
    return over(base, (*color, alpha))


def wash(x, y, color, regions, shadow, weight):
    base = TRANSPARENT
    for cx, cy, rx, ry, alpha, edge in regions:
        base = over(base, (*color, alpha * cap(1 - radius(x, y, cx, cy, rx, ry) / edge)))
    return (*base[:3], base[3] * shadow * weight)


def pixel(x, y, column, row):
    shadow, departure, arrival = WEIGHTS[row]
    shade = dark(x, y)
    result = over((*shade[:3], shade[3] * shadow),
                  wash(x, y, BODY[column], DEPARTURE, shadow, departure))
    result = over(result, wash(x, y, LIGHT[column], ARRIVAL, shadow, arrival))
    return (*map(round, result[:3]), round(result[3] * 255))


def build(destination):
    table = Image.new("RGBA", (WIDTH * 3, HEIGHT * 6))
    for row in range(6):
        for column in range(3):
            tile = Image.new("RGBA", (WIDTH, HEIGHT))
            tile.putdata([
                pixel((x + .5) / WIDTH, (y + .5) / HEIGHT, column, row)
                for y in range(HEIGHT) for x in range(WIDTH)
            ])
            table.paste(tile, (column * WIDTH, row * HEIGHT))
    # Keep the approved first-pass WebP quantization before edge padding.
    intermediate = BytesIO()
    table.save(intermediate, format="WEBP", quality=85, method=4)
    intermediate.seek(0)
    table = Image.open(intermediate).convert("RGBA")

    stride_x, stride_y = WIDTH + 2 * GUARD, HEIGHT + 2 * GUARD
    sheet = Image.new("RGBA", (stride_x * 3, stride_y * 6))
    for row in range(6):
        for column in range(3):
            x, y = WIDTH * column, HEIGHT * row
            plate = table.crop((x, y, x + WIDTH, y + HEIGHT))
            pad = Image.new("RGBA", (stride_x, stride_y))
            pad.paste(plate, (GUARD, GUARD))
            pad.paste(plate.crop((0, 0, WIDTH, 1)).resize((WIDTH, GUARD)), (GUARD, 0))
            pad.paste(plate.crop((0, HEIGHT - 1, WIDTH, HEIGHT)).resize((WIDTH, GUARD)),
                      (GUARD, GUARD + HEIGHT))
            pad.paste(pad.crop((GUARD, 0, GUARD + 1, stride_y)).resize((GUARD, stride_y)), (0, 0))
            pad.paste(pad.crop((GUARD + WIDTH - 1, 0, GUARD + WIDTH, stride_y))
                      .resize((GUARD, stride_y)), (GUARD + WIDTH, 0))
            sheet.paste(pad, (column * stride_x, row * stride_y))
    destination.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(destination, quality=88, method=3)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    default = Path(__file__).resolve().parents[1] / "artwork/archive/legacy-public/assets/vfx/hall-breakthrough-grades.webp"
    parser.add_argument("--output", default=default, type=Path)
    build(parser.parse_args().output)
