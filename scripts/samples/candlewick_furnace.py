"""The rendering furnace of the dipping halls, drawn for `candlewick_assets.py`: a picture standing in its square.

A squat furnace of firebrick stands in the middle of the hall, its iron door shut on cold ash, a copper hood over it
and a pipe climbing out of sight to the hoist's boiler. A few embers still glow in the grate under the door. The
engine stands it in its square, as wide and tall as the passage at the square's middle, so it is drawn on a
full-stage canvas whose edges are that passage's walls, floor and ceiling, the floor showing on either side of it:
a thing the party walks up to and around, never a wall.
"""
from candlewick_walls import line
from dungeon_views import HEIGHT, WIDTH, full_stage
from gradients import Defs, shine, tone

FIREBRICK = '#9a5a3a'
COPPER = ('#f0b884', '#6a3418')


def firebricks(left, top, width, height, fill):
    """Courses of small firebricks over a dark mortar, every other course's joints halfway along."""
    rows, columns = 9, 6
    brick_height, brick_width = height / rows, width / columns
    bricks = ''
    for row in range(rows):
        offset = brick_width / 2 if row % 2 else 0
        for column in range(-1, columns + 1):
            brick_left = max(left, left + column * brick_width + offset + 3)
            brick_right = min(left + width, left + (column + 1) * brick_width + offset - 3)
            if brick_right - brick_left > 6:
                bricks += '<rect x="{0:.1f}" y="{1:.1f}" width="{2:.1f}" height="{3:.1f}" fill="{4}"/>'.format(
                    brick_left, top + row * brick_height + 3, brick_right - brick_left, brick_height - 6, fill)
    return '<rect x="{0:.1f}" y="{1:.1f}" width="{2:.1f}" height="{3:.1f}" fill="#2a160c"/>{4}'.format(left, top, width, height, bricks)


def furnace():
    """The furnace standing on the floor of its square, on a transparent canvas."""
    width = WIDTH * 0.56
    body_left, body_right = (WIDTH - width) / 2, (WIDTH + width) / 2
    bottom = HEIGHT
    body_top = HEIGHT * 0.4
    middle = WIDTH / 2
    defs = Defs('furnace-')
    brick = defs.radial('brick', tone(FIREBRICK, 1.25), tone(FIREBRICK, 0.45), 0.5, 0.75, 0.9)
    copper = defs.linear('copper', *COPPER, 1, 0)
    iron = defs.linear('iron', '#7a828c', '#1c1f24', 0, 1)
    ember = defs.halo('ember', '#ff7a2a', 0.9)
    shadow = defs.halo('shadow', '#000', 0.7)
    hood_top = body_top - 130
    floor_shadow = '<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="{2:.1f}" ry="40" fill="{3}"/>'.format(middle, bottom - 6, width * 0.62, shadow)
    hood = ('<path d="M{0:.1f} {1:.1f} L{2:.1f} {1:.1f} L{3:.1f} {4:.1f} L{5:.1f} {4:.1f} Z" fill="{6}" stroke="#2a1408" stroke-width="8"/>'
            '<rect x="{7:.1f}" y="0" width="70" height="{8:.1f}" fill="{6}" stroke="#2a1408" stroke-width="8"/>').format(
        body_left - 30, body_top, body_right + 30, middle + 90, hood_top, middle - 90, copper, middle - 35, hood_top)
    pipe = ('<path d="M{0:.1f} {1:.1f} h90 v-{1:.1f}" stroke="{2}" stroke-width="30" fill="none" stroke-linejoin="round"/>'
            '<path d="M{0:.1f} {1:.1f} h90 v-{1:.1f}" stroke="#2a1408" stroke-width="40" fill="none" opacity="0.35" stroke-linejoin="round"/>').format(
        body_right, body_top + 60, copper)
    door_width, door_height = width * 0.4, (bottom - body_top) * 0.38
    door_left, door_top = middle - door_width / 2, body_top + (bottom - body_top) * 0.2
    door = ('<rect x="{0:.1f}" y="{1:.1f}" width="{2:.1f}" height="{3:.1f}" rx="14" fill="{4}" stroke="#0c0d10" stroke-width="10"/>'
            '{5}<rect x="{6:.1f}" y="{7:.1f}" width="40" height="18" rx="6" fill="#c8ccd2" stroke="#0c0d10" stroke-width="5"/>').format(
        door_left, door_top, door_width, door_height, iron,
        ''.join('<circle cx="{0:.1f}" cy="{1:.1f}" r="7" fill="#b8bec6"/>'.format(door_left + door_width * share, door_top + 20)
                for share in (0.12, 0.37, 0.63, 0.88)),
        door_left + door_width - 70, door_top + door_height / 2 - 9)
    grate_top = door_top + door_height + 40
    grate = ('<rect x="{0:.1f}" y="{1:.1f}" width="{2:.1f}" height="70" fill="#080404" stroke="#0c0d10" stroke-width="8"/>'
             '{3}<ellipse cx="{4:.1f}" cy="{5:.1f}" rx="{6:.1f}" ry="40" fill="{7}"/>').format(
        door_left, grate_top, door_width, ''.join(line((door_left + door_width * share, grate_top), (door_left + door_width * share, grate_top + 70), '#3a3c40', 7)
                                                  for share in (0.2, 0.4, 0.6, 0.8)),
        middle, grate_top + 50, door_width * 0.45, ember)
    furnace_body = ('<g stroke="#1a0c06" stroke-width="10" fill="none"><rect x="{0:.1f}" y="{1:.1f}" width="{2:.1f}" height="{3:.1f}"/></g>').format(
        body_left, body_top, body_right - body_left, bottom - body_top)
    bricks = firebricks(body_left, body_top, body_right - body_left, bottom - body_top, brick)
    gloss = shine(middle - door_width * 0.3, door_top + 40, 50, 10, -8, 0.25)
    return full_stage(defs.svg() + floor_shadow + pipe + bricks + furnace_body + hood + door + gloss + grate)
