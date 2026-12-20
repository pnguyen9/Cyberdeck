"""The rendering furnace of the dipping halls, drawn for `candlewick_assets.py`: a view one square ahead, drawn whole.

A squat furnace of firebrick fills the end of a tiled corridor, its iron door shut on cold ash, a copper hood over
it and a pipe climbing out of sight to the hoist's boiler. A few embers still glow in the grate under the door.
"""
from candlewick_walls import corridor, inner, line, piece_of
from dungeon_views import front_corners, section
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


def furnace(kind):
    """The furnace one square ahead in the corridor of `kind`'s walls, as a body to lay on the stage."""
    corners = front_corners(1, 0)
    wall = inner(piece_of(kind)(corners, 1, False))
    left, right, top, bottom = section(1)
    width = right - left
    body_left, body_right = left + width * 0.14, right - width * 0.14
    body_top = top + (bottom - top) * 0.36
    middle = (body_left + body_right) / 2
    defs = Defs('furnace-')
    brick = defs.radial('brick', tone(FIREBRICK, 1.25), tone(FIREBRICK, 0.45), 0.5, 0.75, 0.9)
    copper = defs.linear('copper', *COPPER, 1, 0)
    iron = defs.linear('iron', '#7a828c', '#1c1f24', 0, 1)
    ember = defs.halo('ember', '#ff7a2a', 0.9)
    hood = ('<path d="M{0:.1f} {1:.1f} L{2:.1f} {1:.1f} L{3:.1f} {4:.1f} L{5:.1f} {4:.1f} Z" fill="{6}" stroke="#2a1408" stroke-width="8"/>'
            '<rect x="{7:.1f}" y="{8:.1f}" width="70" height="{9:.1f}" fill="{6}" stroke="#2a1408" stroke-width="8"/>').format(
        body_left - 30, body_top, body_right + 30, middle + 90, body_top - 120, middle - 90, copper, middle - 35, top, body_top - 120 - top)
    pipe = ('<path d="M{0:.1f} {1:.1f} h120 v-{2:.1f}" stroke="{3}" stroke-width="34" fill="none" stroke-linejoin="round"/>'
            '<path d="M{0:.1f} {1:.1f} h120 v-{2:.1f}" stroke="#2a1408" stroke-width="44" fill="none" opacity="0.35" stroke-linejoin="round"/>').format(
        body_right, body_top + 60, body_top + 60 - top, copper)
    door_width, door_height = width * 0.26, (bottom - body_top) * 0.38
    door_left, door_top = middle - door_width / 2, body_top + (bottom - body_top) * 0.22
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
    return defs.svg() + corridor(kind, 1, wall + pipe + bricks + furnace_body + hood + door + gloss + grate)
