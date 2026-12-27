"""The stairs in the way-out squares of the Candlewick Undercroft, drawn for `candlewick_assets.py`.

Both wind around a pillar, so that they look right from whichever side the party comes. `upstairs()` (`upstairs.svg`)
stands in its square and climbs through a round opening in the ceiling, a faint warm light coming down from the floor
above: the engine turns a standing picture to face the party, and a winding stair is much the same from every side. It
is drawn on a full-stage canvas whose edges are the passage's walls, floor and ceiling at the square's middle.
`downstairs()` (`downstairs.svg`) lies on its floor, a round shaft seen from above, its steps sinking into the dark.
Their worn grey-brown stone sits on the undercroft's brick and on the deep's vault stone alike.

    python3 candlewick_steps.py <folder> writes them into the folder, to look at them on their own.
"""
import sys
from math import cos, pi, sin
from pathlib import Path

from candlewick_floors import FLOOR_SIDE, MIDDLE, lying
from dungeon_views import HEIGHT, WIDTH, full_stage, polygon, scale_at
from gradients import Defs

STONE = (0x8a, 0x80, 0x72)
EDGE = (0xd2, 0xc8, 0xb8)
DARK = '#050403'
# The stairs up: the radius of their steps and of their pillar, in squares, and how far on the pillar stands, so that
# the nearest step touches the square's middle.
RADIUS = 0.33
PILLAR = 0.06
PILLAR_DEPTH = 0.34
STEP_COUNT = 13
# How each step's curved edge is cut into flat faces.
EDGE_FACES = 4


def stone(colour, light):
    """`colour` with its brightness times `light`, as a colour of the picture."""
    return '#{0:02x}{1:02x}{2:02x}'.format(*(min(255, int(channel * light)) for channel in colour))


def project(angle, radius, height):
    """
    A point around the pillar on the canvas: `angle` from the side nearest the party, turning to its right, `radius` in
    squares, `height` from the eye in passage heights.
    """
    scale = scale_at(PILLAR_DEPTH - radius * cos(angle))
    return WIDTH / 2 + radius * sin(angle) * WIDTH * scale, HEIGHT / 2 - height * HEIGHT * scale


def faces_party(points):
    """Whether a face, its corners given clockwise as seen from outside the step, is turned to the party."""
    return sum(start[0] * end[1] - end[0] * start[1] for start, end in zip(points, points[1:] + points[:1])) > 0


def winding_step(start, end, bottom, top, light):
    """A step between two angles and two heights: the faces of it the party sees."""
    angles = [start + (end - start) * index / EDGE_FACES for index in range(EDGE_FACES + 1)]
    outer = lambda height: [project(angle, RADIUS, height) for angle in angles]
    inner = lambda height: [project(angle, PILLAR * 0.8, height) for angle in (end, start)]
    faces = [
        (outer(top)[::-1] + inner(top)[::-1], light),
        (outer(bottom) + inner(bottom), light * 0.42),
        ([project(start, PILLAR * 0.8, top), project(start, RADIUS, top), project(start, RADIUS, bottom), project(start, PILLAR * 0.8, bottom)], light * 0.62),
        ([project(end, RADIUS, top), project(end, PILLAR * 0.8, top), project(end, PILLAR * 0.8, bottom), project(end, RADIUS, bottom)], light * 0.5),
    ]
    drawn = ''.join(polygon(points, stone(STONE, shade), 'stroke="{0}" stroke-width="3" stroke-linejoin="round"'.format(DARK))
                    for points, shade in faces if faces_party(points))

    for near, far in zip(angles, angles[1:]):
        side = [project(near, RADIUS, top), project(far, RADIUS, top), project(far, RADIUS, bottom), project(near, RADIUS, bottom)]

        if faces_party(side):
            fill = stone(STONE, light * (0.55 + 0.3 * cos((near + far) / 2 + 0.5)))
            drawn += polygon(side, fill, 'stroke="{0}" stroke-width="1"'.format(fill))
            drawn += '<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{3:.1f}" stroke="{4}" stroke-width="5" stroke-linecap="round"/>'.format(
                *side[0], *side[1], stone(EDGE, light * 0.85))
    return drawn


def upstairs():
    """Stone steps winding up around a pillar through a dark round opening in the ceiling, a faint warm glow falling from above."""
    defs = Defs('up-')
    rise, turn = 1 / STEP_COUNT, 2 * pi / STEP_COUNT
    first = -0.12 * pi
    steps = []

    for index in range(STEP_COUNT):
        start = first + index * turn
        bottom = -0.5 + index * rise
        light = 1 - 0.028 * index - 0.12 * (1 - cos(start + turn / 2))
        # The lowest steps stand on the floor, the others are slabs.
        steps.append((cos(start + turn / 2), winding_step(start, start + turn, max(-0.5, bottom - rise * 0.5), bottom + rise, light)))

    left, right = project(-pi / 2, PILLAR, 0)[0], project(pi / 2, PILLAR, 0)[0]
    pillar_top, pillar_foot = project(0, PILLAR, 0.5)[1], project(0, PILLAR, -0.5)[1]
    pillar = '<rect x="{0:.1f}" y="{1:.1f}" width="{2:.1f}" height="{3:.1f}" fill="{4}" stroke="{5}" stroke-width="3"/>'.format(
        left, pillar_top, right - left, pillar_foot - pillar_top,
        defs.bands('pillar', [(0, stone(STONE, 0.45)), (0.4, stone(STONE, 1)), (1, stone(STONE, 0.35))], 1, 0), DARK)
    ring = [project(index * pi / 24, RADIUS * 1.12, 0.5) for index in range(48)]
    opening = polygon(ring, DARK, 'stroke="{0}" stroke-width="12"'.format(stone(EDGE, 0.5)))
    centre_x, centre_y = project(0, 0, 0.5)
    glow = '<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="{2}" ry="{3}" fill="{4}"/>'.format(centre_x, centre_y, 430, 260, defs.halo('above', '#ffcf7a', 0.6))
    foot_x, foot_y = project(0, 0, -0.5)
    shadow = '<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="520" ry="110" fill="{2}"/>'.format(foot_x, foot_y, defs.halo('shadow', '#000', 0.9))
    behind = ''.join(step for nearness, step in sorted(steps) if nearness < 0)
    before = ''.join(step for nearness, step in sorted(steps) if nearness >= 0)
    return full_stage(defs.svg() + shadow + opening + behind + pillar + before + glow)


def sector(start, end, inner, outer):
    """The outline of a step seen from above, between two angles from the north, clockwise, and two radii in pixels."""
    corner = lambda angle, radius: (MIDDLE + radius * sin(angle), MIDDLE - radius * cos(angle))
    return 'M{0:.1f} {1:.1f} L{2:.1f} {3:.1f} A{4:.1f} {4:.1f} 0 0 1 {5:.1f} {6:.1f} L{7:.1f} {8:.1f} A{9:.1f} {9:.1f} 0 0 0 {0:.1f} {1:.1f} Z'.format(
        *corner(start, inner), *corner(start, outer), outer, *corner(end, outer), *corner(end, inner), inner)


def downstairs():
    """A round shaft in the floor, a pale curb around its mouth, stone steps winding down around its pillar into the dark."""
    defs = Defs('down-')
    mouth, pillar = 440, 62
    turn = 2 * pi / STEP_COUNT
    steps = ''

    # The deepest first; each lies farther below, so it is seen smaller, the shaft's wall showing around it.
    for index in reversed(range(STEP_COUNT)):
        outer = mouth * (1 - 0.034 * index)
        light = 1.05 * 0.85 ** index
        outline = sector(index * turn, (index + 1) * turn + 0.02, pillar * 0.5, outer)
        steps += '<path d="{0}" fill="{1}" stroke="{2}" stroke-width="5" stroke-linejoin="round"/>'.format(outline, stone(STONE, light), DARK)
        # The shadow the step above casts on this one, and this one's worn edge over the next.
        steps += '<path d="{0}" fill="#000" opacity="0.4"/>'.format(sector(index * turn, (index + 0.28) * turn, pillar * 0.5, outer)) if index > 0 else ''
        worn = (index + 0.93) * turn
        steps += '<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{3:.1f}" stroke="{4}" stroke-width="12"/>'.format(
            MIDDLE + pillar * sin(worn), MIDDLE - pillar * cos(worn), MIDDLE + outer * 0.98 * sin(worn), MIDDLE - outer * 0.98 * cos(worn),
            stone(EDGE, light))

    wall = '<circle cx="{0}" cy="{0}" r="{1}" fill="{2}"/>'.format(MIDDLE, mouth, stone(STONE, 0.2))
    curb = ''.join('<path d="{0}" fill="{1}" stroke="{2}" stroke-width="5"/>'.format(
        sector(index * pi / 8, (index + 1) * pi / 8, mouth, FLOOR_SIDE / 2 - 6), stone(EDGE, 0.62 + index * 5 % 4 * 0.05), DARK) for index in range(16))
    post = '<circle cx="{0}" cy="{0}" r="{1}" fill="{2}" stroke="{3}" stroke-width="6"/>'.format(
        MIDDLE, pillar, defs.radial('post', stone(EDGE, 0.85), stone(STONE, 0.6)), DARK)
    return lying(defs, wall + steps + curb + post)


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
