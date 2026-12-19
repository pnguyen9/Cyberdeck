"""The stairs standing in the way-out squares of the Candlewick Undercroft, drawn for `candlewick_assets.py`.

`upstairs()` (`upstairs.svg`) climbs away from the party into a dark opening, a faint warm light coming down from the
floor above; `downstairs()` (`downstairs.svg`) sinks through a hole in the floor into the dark. The engine stands each
in its square, as wide and tall as the passage at the square's middle, so both are drawn on a full-stage canvas whose
edges are that passage's walls, floor and ceiling. Their worn grey-brown stone sits on the undercroft's brick and on the
deep's vault stone alike.

    python3 candlewick_steps.py <folder> writes them into the folder, to look at them on their own.
"""
import sys
from pathlib import Path

from dungeon_views import HEIGHT, WIDTH, full_stage, polygon

STONE = (0x6e, 0x66, 0x5c)
EDGE = (0xd2, 0xc8, 0xb8)
DARK = '#050403'
# Half the stairs' width, in passage widths: the steps fill most of the passage, a margin of floor on either side.
HALF_WIDTH = 0.36
STEP_COUNT = 7
STEP_DEPTH = 0.32


def project(across, height, depth):
    """A point of the passage on the canvas: `across` from its middle and `height` from its middle, both in passage
    widths and heights, `depth` passage heights on, smaller with distance as the engine draws the walls."""
    scale = 1 / (1 + depth * 0.85)
    return WIDTH / 2 + across * WIDTH * scale, HEIGHT / 2 - height * HEIGHT * scale


def stone(colour, light):
    """`colour` with its brightness times `light`, as a colour of the picture."""
    return '#{0:02x}{1:02x}{2:02x}'.format(*(min(255, int(channel * light)) for channel in colour))


def quad(near_height, far_height, near_depth, far_depth, colour, extra=''):
    """A face across the stairs, between two heights and two depths."""
    return polygon([project(-HALF_WIDTH, near_height, near_depth), project(HALF_WIDTH, near_height, near_depth),
                    project(HALF_WIDTH, far_height, far_depth), project(-HALF_WIDTH, far_height, far_depth)], colour, extra)


def edge(height, depth, light, width):
    """The worn front edge of a step, paler than its tread."""
    (left_x, left_y), (right_x, right_y) = project(-HALF_WIDTH, height, depth), project(HALF_WIDTH, height, depth)
    return '<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{3:.1f}" stroke="{4}" stroke-width="{5:.1f}" stroke-linecap="round"/>'.format(
        left_x, left_y, right_x, right_y, stone(EDGE, light), width)


def upstairs():
    """Stone steps rising away into a dark opening, a faint warm glow falling from above."""
    rise = 0.95 / STEP_COUNT
    faces = []
    for step in range(STEP_COUNT):
        floor = -0.5 + step * rise
        near, far = step * STEP_DEPTH, (step + 1) * STEP_DEPTH
        light = max(0.25, 1 - step * 0.11)
        riser = quad(floor, floor + rise, near, near, stone(STONE, light * 0.7), 'stroke="{0}" stroke-width="3"'.format(DARK))
        # A tread above the eye is seen from below, hidden behind its riser.
        tread = quad(floor + rise, floor + rise, near, far, stone(STONE, light), 'stroke="{0}" stroke-width="3"'.format(DARK)) if floor + rise < 0 else ''
        faces.append(riser + tread + edge(floor + rise, near, light, max(2, 7 - step)))
    top = STEP_COUNT * STEP_DEPTH
    opening = polygon([project(-HALF_WIDTH, 0.45, top), project(HALF_WIDTH, 0.45, top), project(HALF_WIDTH, 0.5, top - 1.2),
                       project(-HALF_WIDTH, 0.5, top - 1.2)], DARK)
    centre_x, centre_y = project(0, 0.47, top)
    glow = ('<defs><radialGradient id="above" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffcf7a" stop-opacity="0.45"/>'
            '<stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>'
            '<linearGradient id="gloom" x1="0" y1="1" x2="0" y2="0"><stop offset="0.35" stop-color="{0}" stop-opacity="0"/>'
            '<stop offset="0.8" stop-color="{0}" stop-opacity="0.9"/></linearGradient></defs>').format(DARK)
    gloom = '<rect width="{0}" height="{1}" fill="url(#gloom)"/>'.format(WIDTH, HEIGHT)
    halo = '<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="{2:.1f}" ry="{3:.1f}" fill="url(#above)"/>'.format(centre_x, centre_y, WIDTH * 0.2, HEIGHT * 0.16)
    return full_stage(glow + opening + ''.join(reversed(faces)) + gloom + halo)


def downstairs():
    """Stone steps sinking through a hole in the floor into the dark, between the shaft's walls, a pale curb around its mouth."""
    fall = 0.08
    bottom = STEP_COUNT * STEP_DEPTH
    hole = [project(-HALF_WIDTH, -0.5, 0), project(HALF_WIDTH, -0.5, 0), project(HALF_WIDTH, -0.5, bottom), project(-HALF_WIDTH, -0.5, bottom)]
    lowest = -0.5 - STEP_COUNT * fall
    profile = [(step * STEP_DEPTH, -0.5 - step * fall) for step in range(STEP_COUNT + 1)]
    walls = ''.join(polygon([project(side * HALF_WIDTH, -0.5, 0), project(side * HALF_WIDTH, -0.5, bottom)]
                            + [project(side * HALF_WIDTH, height, depth) for depth, height in reversed(profile)], stone(STONE, 0.35))
                    for side in (-1, 1))
    back = quad(-0.5, lowest, bottom, bottom, stone(STONE, 0.18))
    treads = []
    for step in range(STEP_COUNT):
        tread = -0.5 - (step + 1) * fall
        near, far = step * STEP_DEPTH, (step + 1) * STEP_DEPTH
        light = max(0.15, 0.95 - step * 0.12)
        treads.append(quad(tread, tread, near, far, stone(STONE, light), 'stroke="{0}" stroke-width="3"'.format(DARK))
                      + edge(tread, far, light, max(2, 6 - step)))
    gloom = ('<defs><linearGradient id="deeper" x1="0" y1="1" x2="0" y2="0"><stop offset="0.2" stop-color="{0}" stop-opacity="0"/>'
             '<stop offset="0.7" stop-color="{0}" stop-opacity="0.85"/></linearGradient></defs>'
             '<rect width="{1}" height="{2}" fill="url(#deeper)"/>').format(DARK, WIDTH, HEIGHT)
    curb = polygon(hole, 'none', 'stroke="{0}" stroke-width="10" stroke-linejoin="round"'.format(stone(EDGE, 0.7)))
    return full_stage('<defs><clipPath id="hole">{0}</clipPath></defs><g clip-path="url(#hole)">{1}{2}{3}{4}{5}</g>{6}'.format(
        polygon(hole, '#000'), polygon(hole, DARK), back, walls, ''.join(reversed(treads)), gloom, curb))


def stair_pictures():
    """The two pictures of stairs, by their file's name."""
    return {'upstairs.svg': upstairs(), 'downstairs.svg': downstairs()}


def main():
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    for name, content in stair_pictures().items():
        (folder / name).write_text(content)


if __name__ == '__main__':
    main()
