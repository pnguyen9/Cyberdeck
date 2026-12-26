"""The curiosities standing in the squares of the Candlewick Undercroft, drawn for `candlewick_assets.py`.

Each is a thing the party walks up to and around, never a wall: the engine stands it in its square, as wide and tall
as the passage at the square's middle, so each is drawn on a full-stage canvas whose edges are that passage's walls,
floor and ceiling, smaller than the passage, the floor showing around it. `place(across, height, depth)` finds a point
of the square, `across` from its middle and `height` from the eye in passage widths and heights, `depth` squares on
from its middle, as the engine draws the walls.

The undercroft's sealed crate (`wax-crate.svg`) and trail of wax drips (`wax-drips.svg`); the deep's rotten boards
(`rotten-boards.svg`); the halls' dipping vat (`tallow-vat.svg`), lectern and ledger (`lectern.svg`), drying racks
(`drying-rack.svg`), bench of moulds (`mould-bench.svg`), oil barrels (`oil-barrels.svg`), echo well (`old-well.svg`),
heap of wax scraps (`wax-scraps.svg`), hoist cage (`iron-cage.svg`) and shrine candle in its niche (`candle-niche.svg`);
the hive's moth eggs (`moth-eggs.svg`), grub nest (`silk-nest.svg`), weeping candle (`great-candle.svg`), lamp hoard
(`lamp-heap.svg`), the cat's silk bundle (`silk-bundle.svg`) and the silk bridge over its crevice (`silk-ropes.svg`).

    python3 candlewick_curiosities.py <folder> writes them into the folder, to look at them on their own.
"""
import sys
from pathlib import Path

from dungeon_views import HEIGHT, WIDTH, full_stage, polygon, scale_at
from gradients import Defs, shine, tone

INK = '#1a100a'
WOOD = ('#8a5a32', '#3a2212')
TALLOW = '#f2e4b6'
SILK = '#ddd6ca'
CANDLE = '#ffcf7a'
FLOOR = -0.5
# The side of a picture lying on the floor, which the engine lays flat on its square.
FLOOR_SIDE = 1024


def place(across, height, depth=0.0):
    """A point of the square on the canvas, `depth` squares on from the square's middle."""
    scale = scale_at(depth)
    return WIDTH / 2 + across * WIDTH * scale, HEIGHT / 2 - height * HEIGHT * scale


def face(points, fill, extra='stroke="{0}" stroke-width="6" stroke-linejoin="round"'.format(INK)):
    """A flat face through the square's points, each `(across, height, depth)`."""
    return polygon([place(*point) for point in points], fill, extra)


def picture(defs, body):
    """A full-stage picture of `body` with the gradients it named: `body` is drawn first, so every gradient is in `defs`."""
    return full_stage(defs.svg() + body)


def floor_shadow(defs, across, half_width, depth=0.15):
    """The soft shadow a thing casts on the floor around its foot."""
    centre_x, centre_y = place(across, FLOOR, depth)
    return '<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="{2:.1f}" ry="{3:.1f}" fill="{4}"/>'.format(
        centre_x, centre_y, half_width * WIDTH * scale_at(depth) * 1.25, 34 * scale_at(depth), defs.halo('shadow', '#000', 0.75))


def block(across, half_width, bottom, top, near, far, front, upper):
    """A box standing square to the passage: its front face, and its top while it lies below the eye."""
    front_face = face([(across - half_width, bottom, near), (across + half_width, bottom, near), (across + half_width, top, near),
                       (across - half_width, top, near)], front)
    top_face = face([(across - half_width, top, near), (across + half_width, top, near), (across + half_width, top, far),
                     (across - half_width, top, far)], upper) if top < 0 else ''
    return top_face + front_face


def cylinder(across, radius, bottom, top, depth, body, rim, inside=None):
    """
    A round thing standing upright, `radius` passage widths across, its centre `depth` on: its body, and its top's rim
    and inside (open, as a vat's or a well's, when `inside` is given), seen from above while below the eye.
    """
    centre_x, top_y = place(across, top, depth)
    _, bottom_y = place(across, bottom, depth)
    half = radius * WIDTH * scale_at(depth)
    near_top, far_top = place(across, top, depth - radius)[1], place(across, top, depth + radius)[1]
    near_bottom = place(across, bottom, depth - radius)[1]
    top_half, bottom_half = max(2, (near_top - far_top) / 2), max(2, (near_bottom - bottom_y))
    shape = ('<path d="M{0:.1f} {1:.1f} L{0:.1f} {2:.1f} A{3:.1f} {4:.1f} 0 0 0 {5:.1f} {2:.1f} L{5:.1f} {1:.1f} Z" fill="{6}" '
             'stroke="{7}" stroke-width="6"/>').format(centre_x - half, top_y, bottom_y, half, bottom_half, centre_x + half, body, INK)
    opening = '<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="{2:.1f}" ry="{3:.1f}" fill="{4}" stroke="{5}" stroke-width="6"/>'.format(
        centre_x, top_y, half, top_half, rim, INK)
    if inside is not None:
        opening += '<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="{2:.1f}" ry="{3:.1f}" fill="{4}"/>'.format(
            centre_x, top_y + top_half * 0.08, half * 0.84, top_half * 0.74, inside)
    return shape + opening


def flame(defs, centre_x, bottom_y, size, name='flame'):
    """A small candle flame on its wick, `size` across, with its glow."""
    fill = defs.radial(name, '#fffbe0', '#ff9a30', 0.5, 0.65, 0.7)
    glow = defs.halo(name + '-glow', CANDLE, 0.55)
    tip = bottom_y - size * 0.3
    return ('<circle cx="{0:.1f}" cy="{1:.1f}" r="{2:.1f}" fill="{3}"/>'
            '<line x1="{0:.1f}" y1="{4:.1f}" x2="{0:.1f}" y2="{5:.1f}" stroke="#1a1410" stroke-width="{6:.1f}"/>'
            '<path d="M{0:.1f} {5:.1f} C{7:.1f} {8:.1f} {9:.1f} {10:.1f} {0:.1f} {11:.1f} C{12:.1f} {10:.1f} {13:.1f} {8:.1f} {0:.1f} {5:.1f} Z" fill="{14}"/>').format(
        centre_x, tip - size, size * 3.2, glow, bottom_y, tip, max(2, size * 0.18),
        centre_x - size * 0.7, tip - size * 0.5, centre_x - size * 0.35, tip - size * 1.6, tip - size * 2.5, centre_x + size * 0.35, centre_x + size * 0.7, fill)


# ----------------------------------------------------------------------------------------- the undercroft

def wax_crate():
    """The chandlers' crate on the floor: planks and corner posts, its lid sealed with red wax pressed with their mark."""
    defs = Defs('crate-')
    planks = defs.bands('planks', [(0, WOOD[1]), (0.3, WOOD[0]), (0.7, '#6a4426'), (1, WOOD[1])], 1, 0)
    lid = defs.linear('lid', '#a07048', '#5a3a1e')
    seal = defs.radial('seal', '#e05a4a', '#6a1410', 0.4, 0.35, 0.75)
    across, half, near, far, top = 0, 0.17, 0.05, 0.38, -0.22
    body = block(across, half, FLOOR, top, near, far, planks, lid)
    boards = ''.join('<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{1:.1f}" stroke="{3}" stroke-width="5"/>'.format(
        place(-half, 0, near)[0], place(0, height, near)[1], place(half, 0, near)[0], INK) for height in (-0.31, -0.40))
    posts = ''.join(face([(side - 0.025, FLOOR, near), (side + 0.025, FLOOR, near), (side + 0.025, top, near), (side - 0.025, top, near)],
                         lid) for side in (-half + 0.025, half - 0.025))
    straw = ''.join('<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{3:.1f}" stroke="#d8b860" stroke-width="5" stroke-linecap="round"/>'.format(
        *place(spot, top, far - 0.04), *place(spot + lean, top + 0.035, far - 0.06)) for spot, lean in ((-0.1, -0.02), (-0.04, 0.015), (0.07, 0.025), (0.12, -0.01)))
    seal_x, seal_y = place(0, -0.33, near)
    mark = ('<circle cx="{0:.1f}" cy="{1:.1f}" r="46" fill="{2}" stroke="#4a0c08" stroke-width="5"/>'
            '<rect x="{3:.1f}" y="{4:.1f}" width="14" height="40" rx="3" fill="#4a0c08"/>'
            '<path d="M{0:.1f} {5:.1f} q9 -12 0 -22 q-9 10 0 22 Z" fill="#4a0c08"/>{6}').format(
        seal_x, seal_y, seal, seal_x - 7, seal_y - 12, seal_y - 14, shine(seal_x - 14, seal_y - 18, 12, 6, -25, 0.5))
    return picture(defs, floor_shadow(defs, across, half, 0.2) + straw + body + boards + posts + mark)


def wax_drips():
    """
    A trail of wax drips lying on the floor, drawn from above as the map is, north at the top: it runs from west to east,
    each drip drawn out to a tail the way the moths went, still soft and glossy.
    """
    defs = Defs('drips-')
    wax = defs.radial('wax', '#fffaf0', '#c8b48a', 0.4, 0.35, 0.8)
    drip = ('<path d="M{0:.1f} {1:.1f} C{0:.1f} {2:.1f} {3:.1f} {2:.1f} {4:.1f} {5:.1f} C{3:.1f} {6:.1f} {0:.1f} {6:.1f} {0:.1f} {1:.1f} Z" '
            'fill="{7}" stroke="#6a5a3a" stroke-width="5" stroke-linejoin="round"/>{8}')
    drips = ''
    for index in range(9):
        left = 60 + index * 104
        middle = FLOOR_SIDE / 2 + (-58, 46, -14, 62, -40, 20)[index % 6]
        length, half = 74 + index * 7 % 26, 22 + index % 3 * 5
        drips += drip.format(left, middle, middle - half * 1.5, left + length * 0.5, left + length, middle, middle + half * 1.5, wax,
                             shine(left + length * 0.28, middle - half * 0.4, 13, 6, 0, 0.7))
        drips += '<circle cx="{0:.1f}" cy="{1:.1f}" r="{2}" fill="{3}" stroke="#6a5a3a" stroke-width="4"/>'.format(
            left + length + 14, middle + (index % 2 * 2 - 1) * 26, 7 + index % 3 * 2, wax)
    return '<svg xmlns="http://www.w3.org/2000/svg" width="{0}" height="{0}" viewBox="0 0 {0} {0}">{1}{2}</svg>'.format(FLOOR_SIDE, defs.svg(), drips)


# ------------------------------------------------------------------------------------------ the deep vaults

def rotten_boards():
    """Old boards laid over a hole in the vault's floor, grey with rot, sagging, one split and a dark gap between them."""
    defs = Defs('boards-')
    board = defs.bands('board', [(0, '#5a5248'), (0.5, '#7a6e5e'), (1, '#4a4238')], 1, 0)
    boards = ''
    for index, (left, right) in enumerate(((-0.32, -0.17), (-0.15, -0.01), (0.03, 0.17), (0.19, 0.33))):
        sag = -0.012 if index in (1, 2) else 0
        boards += face([(left, FLOOR, 0.0), (right, FLOOR, 0.0), (right, FLOOR + sag, 0.9), (left, FLOOR + sag, 0.9)], board,
                       'stroke="#1a1612" stroke-width="5" stroke-linejoin="round"')
    gap = face([(-0.01, FLOOR, 0.0), (0.03, FLOOR, 0.0), (0.03, FLOOR, 0.9), (-0.01, FLOOR, 0.9)], '#060504', '')
    split = ('<path d="M{0:.1f} {1:.1f} L{2:.1f} {3:.1f} L{4:.1f} {5:.1f}" stroke="#0a0806" stroke-width="7" fill="none"/>').format(
        *place(-0.08, FLOOR, 0.05), *place(-0.1, FLOOR, 0.35), *place(-0.07, FLOOR, 0.6))
    nails = ''.join('<circle cx="{0:.1f}" cy="{1:.1f}" r="{2:.1f}" fill="#2a2420"/>'.format(*place(spot, FLOOR, depth), 6 * scale_at(depth))
                    for spot in (-0.245, -0.08, 0.1, 0.26) for depth in (0.08, 0.8))
    return picture(defs, boards + gap + split + nails)


# ------------------------------------------------------------------------------------------ the dipping halls

def tallow_vat():
    """A round vat of cold tallow under a rack of wicks on a crank, a candle hanging from every wick."""
    defs = Defs('vat-')
    staves = defs.bands('staves', [(0, '#3a2414'), (0.35, '#8a5a32'), (0.65, '#7a4e2c'), (1, '#2a180c')], 1, 0)
    tallow = defs.radial('tallow', '#fffaf0', '#c8b888', 0.4, 0.4, 0.8)
    iron = defs.linear('iron', '#8a9098', '#2a2c30', 1, 0)
    wax = defs.bands('wax', [(0, '#c8b890'), (0.4, '#fffaf0'), (1, '#b8a880')], 1, 0)
    radius, depth = 0.2, 0.25
    vat = cylinder(0, radius, FLOOR, -0.3, depth, staves, '#5a3a1e', tallow)
    hoops = ''.join('<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{1:.1f}" stroke="#2a2c30" stroke-width="9"/>'.format(
        place(-radius, 0, depth)[0], place(0, height, depth - radius * 0.9)[1], place(radius, 0, depth)[0]) for height in (-0.36, -0.46))
    post_x = [place(side, 0, depth)[0] for side in (-0.24, 0.24)]
    _, post_bottom = place(0, FLOOR, depth)
    _, bar_y = place(0, 0.08, depth)
    frame = ''.join('<rect x="{0:.1f}" y="{1:.1f}" width="22" height="{2:.1f}" fill="{3}" stroke="{4}" stroke-width="5"/>'.format(
        left - 11, bar_y, post_bottom - bar_y, staves, INK) for left in post_x)
    frame += '<rect x="{0:.1f}" y="{1:.1f}" width="{2:.1f}" height="20" fill="{3}" stroke="{4}" stroke-width="5"/>'.format(
        post_x[0] - 20, bar_y - 10, post_x[1] - post_x[0] + 40, iron, INK)
    crank = ('<circle cx="{0:.1f}" cy="{1:.1f}" r="22" fill="{2}" stroke="{3}" stroke-width="5"/>'
             '<path d="M{0:.1f} {1:.1f} l44 30 l0 34" stroke="{3}" stroke-width="10" fill="none" stroke-linecap="round"/>').format(
        post_x[1] + 26, bar_y, iron, INK)
    _, dip_top = place(0, -0.18, depth)
    candles = ''
    for index in range(7):
        across = place(-0.15 + index * 0.05, 0, depth)[0]
        length = 46 + (index * 13) % 24
        candles += ('<line x1="{0:.1f}" y1="{1:.1f}" x2="{0:.1f}" y2="{2:.1f}" stroke="#f3ead2" stroke-width="4"/>'
                    '<rect x="{3:.1f}" y="{2:.1f}" width="14" height="{4}" rx="5" fill="{5}" stroke="#6a5a3a" stroke-width="3"/>').format(
            across, bar_y + 10, dip_top - length, across - 7, length, wax)
    return picture(defs, floor_shadow(defs, 0, 0.26, depth) + vat + hoops + frame + candles + crank)


def lectern():
    """A wooden lectern, the chandlers' ledger open on it, its pages yellow and stiff, three seals in the margin."""
    defs = Defs('lectern-')
    wood = defs.bands('wood', [(0, WOOD[1]), (0.45, WOOD[0]), (1, WOOD[1])], 1, 0)
    page = defs.linear('page', '#f4e8c8', '#c8b088')
    depth = 0.2
    foot = face([(-0.09, FLOOR, depth - 0.05), (0.09, FLOOR, depth - 0.05), (0.09, -0.47, depth - 0.05), (-0.09, -0.47, depth - 0.05)], wood)
    stem = face([(-0.03, -0.47, depth), (0.03, -0.47, depth), (0.03, -0.12, depth), (-0.03, -0.12, depth)], wood)
    desk = face([(-0.14, -0.13, depth - 0.06), (0.14, -0.13, depth - 0.06), (0.14, -0.04, depth + 0.1), (-0.14, -0.04, depth + 0.1)], wood)
    leaves = face([(-0.125, -0.115, depth - 0.05), (-0.005, -0.112, depth - 0.05), (-0.005, -0.035, depth + 0.09), (-0.125, -0.038, depth + 0.09)], page,
                  'stroke="#5a4a30" stroke-width="4"')
    leaves += face([(0.005, -0.112, depth - 0.05), (0.125, -0.115, depth - 0.05), (0.125, -0.038, depth + 0.09), (0.005, -0.035, depth + 0.09)], page,
                   'stroke="#5a4a30" stroke-width="4"')
    writing = ''.join('<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{1:.1f}" stroke="#5a4a30" stroke-width="3" opacity="0.7"/>'.format(
        place(side + 0.015, 0, depth)[0], place(0, -0.1 + row * 0.014, depth - 0.02 + row * 0.025)[1], place(side + 0.09, 0, depth)[0])
        for side in (-0.12, 0.01) for row in range(5))
    seals = ''.join('<circle cx="{0:.1f}" cy="{1:.1f}" r="11" fill="{2}" stroke="#2a2010" stroke-width="3"/>'.format(
        place(0.11, 0, depth)[0], place(0, -0.098 + row * 0.022, depth - 0.02 + row * 0.04)[1], colour)
        for row, colour in enumerate(('#f4f0e4', '#4a9a5a', '#e0b030')))
    return picture(defs, floor_shadow(defs, 0, 0.1, depth) + foot + stem + desk + leaves + writing + seals)


def rack(defs, side, wood, wax):
    """One drying rack against the side `side` of the passage: two uprights, three rails, candles hung by their wicks."""
    depth = 0.25
    inner, outer = side * 0.24, side * 0.44
    uprights = ''.join(face([(spot - 0.012, FLOOR, depth), (spot + 0.012, FLOOR, depth), (spot + 0.012, 0.12, depth), (spot - 0.012, 0.12, depth)], wood)
                       for spot in (inner, outer))
    rails, candles = '', ''
    for height in (0.08, -0.12, -0.32):
        rails += face([(min(inner, outer), height, depth), (max(inner, outer), height, depth), (max(inner, outer), height - 0.02, depth),
                       (min(inner, outer), height - 0.02, depth)], wood)
        for index in range(5):
            across = min(inner, outer) + 0.03 + index * 0.035
            spot_x, spot_y = place(across, height - 0.02, depth)
            length = (0.1 + (index % 2) * 0.02) * HEIGHT * scale_at(depth)
            candles += ('<rect x="{0:.1f}" y="{1:.1f}" width="10" height="{2:.1f}" rx="4" fill="{3}" stroke="#6a5a3a" stroke-width="2"/>').format(
                spot_x - 5, spot_y + 6, length, wax)
    return uprights + candles + rails


def drying_rack():
    """Two drying racks along the passage's sides, the middle left clear, candles hanging from their rails to dry."""
    defs = Defs('racks-')
    wood = defs.linear('wood', WOOD[0], WOOD[1], 1, 0)
    wax = defs.bands('wax', [(0, '#c8b890'), (0.4, '#fffaf0'), (1, '#b8a880')], 1, 0)
    return picture(defs, floor_shadow(defs, -0.34, 0.11, 0.25) + floor_shadow(defs, 0.34, 0.11, 0.25)
                      + rack(defs, -1, wood, wax) + rack(defs, 1, wood, wax))


def mould(defs, across, height, depth, metal):
    """A pewter candle mould: a tall tube on a little foot, its rim catching the light."""
    centre_x, top_y = place(across, height + 0.12, depth)
    _, bottom_y = place(across, height, depth)
    half = 0.012 * WIDTH * scale_at(depth)
    return ('<rect x="{0:.1f}" y="{1:.1f}" width="{2:.1f}" height="{3:.1f}" rx="4" fill="{4}" stroke="{5}" stroke-width="3"/>'
            '<ellipse cx="{6:.1f}" cy="{1:.1f}" rx="{7:.1f}" ry="5" fill="#d8dce0" stroke="{5}" stroke-width="2"/>').format(
        centre_x - half, top_y, half * 2, bottom_y - top_y, metal, INK, centre_x, half)


def mould_bench():
    """A low bench of pewter moulds by the hundred, and among them a little candle shaped like an old woman."""
    defs = Defs('moulds-')
    wood = defs.linear('wood', '#7a4e2c', '#3a2212')
    metal = defs.bands('pewter', [(0, '#4a5058'), (0.4, '#b8c0c8'), (1, '#3a4048')], 1, 0)
    wax = defs.radial('figure', '#fffaf0', '#d8c498', 0.4, 0.3, 0.8)
    near, far, top = 0.1, 0.4, -0.32
    bench = block(0, 0.3, top - 0.03, top, near, far, wood, wood)
    legs = ''.join(face([(spot - 0.015, FLOOR, near), (spot + 0.015, FLOOR, near), (spot + 0.015, top - 0.03, near), (spot - 0.015, top - 0.03, near)], wood)
                   for spot in (-0.27, 0.27))
    moulds = ''.join(mould(defs, -0.26 + column * 0.04, top, depth, metal) for depth in (0.35, 0.25, 0.15) for column in range(14) if (column, depth) != (7, 0.15))
    figure_x, figure_y = place(0.02, top, 0.15)
    figure = ('<path d="M{0:.1f} {1:.1f} q-22 0 -18 -34 q4 -20 18 -22 q14 2 18 22 q4 34 -18 34 Z" fill="{2}" stroke="#6a5a3a" stroke-width="3"/>'
              '<circle cx="{0:.1f}" cy="{3:.1f}" r="12" fill="{2}" stroke="#6a5a3a" stroke-width="3"/>'
              '<path d="M{0:.1f} {3:.1f} l9 5" stroke="#6a5a3a" stroke-width="3"/>').format(figure_x, figure_y, wax, figure_y - 66)
    return picture(defs, floor_shadow(defs, 0, 0.32, 0.25) + legs + bench + moulds + figure)


def barrel(defs, across, bottom, depth, staves, iron):
    """A barrel standing on its end, bellied, three iron hoops, a tap near its foot."""
    radius, height = 0.07, 0.24
    centre_x, top_y = place(across, bottom + height, depth)
    _, bottom_y = place(across, bottom, depth)
    half = radius * WIDTH * scale_at(depth)
    belly = half * 1.12
    body = ('<path d="M{0:.1f} {1:.1f} Q{2:.1f} {3:.1f} {0:.1f} {4:.1f} L{5:.1f} {4:.1f} Q{6:.1f} {3:.1f} {5:.1f} {1:.1f} Z" fill="{7}" '
            'stroke="{8}" stroke-width="5"/>').format(centre_x - half, top_y, centre_x - belly * 1.12, (top_y + bottom_y) / 2, bottom_y,
                                                      centre_x + half, centre_x + belly * 1.12, staves, INK)
    hoops = ''.join('<path d="M{0:.1f} {1:.1f} q{2:.1f} 10 {3:.1f} 0" stroke="{4}" stroke-width="7" fill="none"/>'.format(
        centre_x - half * width, top_y + (bottom_y - top_y) * share, half * width, half * width * 2, iron)
        for share, width in ((0.12, 1.02), (0.5, 1.12), (0.88, 1.02)))
    lid = '<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="{2:.1f}" ry="{3:.1f}" fill="#5a3a1e" stroke="{4}" stroke-width="5"/>'.format(
        centre_x, top_y, half, half * 0.22, INK)
    tap = '<path d="M{0:.1f} {1:.1f} h16 v14" stroke="#c8a060" stroke-width="8" fill="none"/>'.format(centre_x - 8, top_y + (bottom_y - top_y) * 0.7)
    return body + hoops + lid + tap


def oil_barrels():
    """Barrels of lamp oil in rows along both sides of the passage, one laid on top, the middle left clear."""
    defs = Defs('barrels-')
    staves = defs.bands('staves', [(0, '#3a2414'), (0.35, '#9a6a3a'), (0.65, '#7a4e2c'), (1, '#2a180c')], 1, 0)
    iron = '#2a2c30'
    rows = ''
    for depth in (0.45, 0.2):
        for across in (-0.38, -0.23, 0.23, 0.38):
            rows += barrel(defs, across, FLOOR, depth, staves, iron)
    rows += barrel(defs, -0.305, FLOOR + 0.24, 0.2, staves, iron)
    return picture(defs, floor_shadow(defs, -0.3, 0.16, 0.3) + floor_shadow(defs, 0.3, 0.16, 0.3) + rows)


def old_well():
    """An old round well of stone, a dark mouth, a wooden frame over it with its roller and a bucket on a rope."""
    defs = Defs('well-')
    stone = defs.bands('stone', [(0, '#3e3a36'), (0.4, '#8a847c'), (1, '#2a2724')], 1, 0)
    wood = defs.linear('wood', WOOD[0], WOOD[1], 1, 0)
    dark = defs.radial('dark', '#141210', '#000', 0.5, 0.6, 0.7)
    radius, depth = 0.17, 0.3
    well = cylinder(0, radius, FLOOR, -0.32, depth, stone, '#6a645c', dark)
    courses = ''.join('<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{1:.1f}" stroke="#1c1a18" stroke-width="4"/>'.format(
        place(-radius, 0, depth)[0], place(0, height, depth - radius * 0.9)[1], place(radius, 0, depth)[0]) for height in (-0.38, -0.44))
    post_x = [place(side, 0, depth)[0] for side in (-0.19, 0.19)]
    _, post_bottom = place(0, -0.34, depth)
    _, bar_y = place(0, 0.02, depth)
    frame = ''.join('<rect x="{0:.1f}" y="{1:.1f}" width="20" height="{2:.1f}" fill="{3}" stroke="{4}" stroke-width="5"/>'.format(
        left - 10, bar_y, post_bottom - bar_y, wood, INK) for left in post_x)
    roller = '<rect x="{0:.1f}" y="{1:.1f}" width="{2:.1f}" height="26" rx="12" fill="{3}" stroke="{4}" stroke-width="5"/>'.format(
        post_x[0], bar_y + 4, post_x[1] - post_x[0], wood, INK)
    _, bucket_y = place(0, -0.2, depth)
    bucket = ('<line x1="800" y1="{0:.1f}" x2="800" y2="{1:.1f}" stroke="#c8b080" stroke-width="5"/>'
              '<path d="M770 {1:.1f} L830 {1:.1f} L822 {2:.1f} L778 {2:.1f} Z" fill="{3}" stroke="{4}" stroke-width="5"/>').format(
        bar_y + 30, bucket_y, bucket_y + 52, wood, INK)
    return picture(defs, floor_shadow(defs, 0, radius, depth) + well + courses + frame + roller + bucket)


def lump(defs, across, depth, size, fill, index):
    """A lump of wax on a heap, round on top, catching the light."""
    centre_x, centre_y = place(across, FLOOR, depth)
    scale = scale_at(depth)
    width, height = size * WIDTH * scale, size * WIDTH * scale * (0.55 + (index % 3) * 0.12)
    return ('<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="{2:.1f}" ry="{3:.1f}" fill="{4}" stroke="#5a4a2a" stroke-width="4"/>{5}').format(
        centre_x, centre_y - height * 0.6, width, height, fill, shine(centre_x - width * 0.3, centre_y - height * 1.05, width * 0.3, height * 0.15, -15, 0.6))


def heap(defs, fill, count, spread, size):
    """A low heap of lumps, the back ones higher, the front ones last."""
    lumps = ''
    for index in range(count):
        row = index % 3
        across = ((index * 37) % 100 / 100 - 0.5) * spread * (1 - row * 0.2)
        lumps += lump(defs, across, 0.45 - row * 0.15 + (index % 2) * 0.03, size * (1 + (index % 4) * 0.12), fill, index)
    return lumps


def wax_scraps():
    """A heap of wax scraps, pale lumps and curled shavings, grazed down at one end."""
    defs = Defs('scraps-')
    wax = defs.radial('wax', '#fffaf0', '#c8b48a', 0.4, 0.3, 0.8)
    yellow = defs.radial('yellow', '#fff4c0', '#c8a050', 0.4, 0.3, 0.8)
    lumps = heap(defs, wax, 14, 0.42, 0.04) + heap(defs, yellow, 7, 0.3, 0.035)
    shavings = ''.join('<path d="M{0:.1f} {1:.1f} q14 -18 28 0 q-7 10 -17 4" stroke="#e8d8a8" stroke-width="5" fill="none"/>'.format(
        *place(spot, FLOOR, 0.3)) for spot in (-0.19, 0.17))
    return picture(defs, floor_shadow(defs, 0, 0.24, 0.25) + shavings + lumps)


def iron_cage():
    """The hoist's iron cage, hanging on two chains from the dark above, its bars seen through, its gate shut."""
    defs = Defs('cage-')
    iron = '#4a4e56'
    depth, half, bottom, top = 0.3, 0.17, -0.48, 0.08
    left_x, top_y = place(-half, top, depth)
    right_x, bottom_y = place(half, bottom, depth)
    floor_plate = face([(-half, bottom, depth - 0.12), (half, bottom, depth - 0.12), (half, bottom, depth + 0.12), (-half, bottom, depth + 0.12)],
                       '#3a3c40')
    roof = face([(-half, top, depth - 0.12), (half, top, depth - 0.12), (half, top, depth + 0.12), (-half, top, depth + 0.12)], '#2a2c30')
    bars = ''.join('<line x1="{0:.1f}" y1="{1:.1f}" x2="{0:.1f}" y2="{2:.1f}" stroke="{3}" stroke-width="10"/>'.format(
        left_x + (right_x - left_x) * share / 8, top_y, bottom_y, iron) for share in range(9))
    rails = ''.join('<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{1:.1f}" stroke="{3}" stroke-width="14"/>'.format(
        left_x - 6, top_y + (bottom_y - top_y) * share, right_x + 6, iron) for share in (0, 0.5, 1))
    chains = ''
    for share in (0.25, 0.75):
        across = left_x + (right_x - left_x) * share
        chains += ''.join('<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="{2}" ry="16" fill="none" stroke="#5a5e66" stroke-width="7"/>'.format(
            across, link_y, 6 if index % 2 else 10) for index, link_y in enumerate(range(int(top_y) - 14, -20, -26)))
    latch = '<rect x="{0:.1f}" y="{1:.1f}" width="26" height="40" rx="5" fill="#c8a060" stroke="{2}" stroke-width="4"/>'.format(
        (left_x + right_x) / 2 + 30, (top_y + bottom_y) / 2 - 20, INK)
    return picture(defs, floor_shadow(defs, 0, half, depth) + chains + roof + floor_plate + bars + rails + latch)


def candle_niche():
    """A squat stone shrine under the chandlers' mark: a niche, its stub of candle burning in a hundred years of wax."""
    defs = Defs('niche-')
    stone = defs.bands('stone', [(0, '#4a4640'), (0.45, '#9a948a'), (1, '#3a3632')], 1, 0)
    wax = defs.radial('wax', '#fffaf0', '#d8c498', 0.4, 0.3, 0.8)
    depth = 0.25
    body = block(0, 0.13, FLOOR, -0.02, depth, depth + 0.2, stone, '#7a746a')
    left_x, niche_top = place(-0.07, -0.12, depth)
    right_x, niche_bottom = place(0.07, -0.3, depth)
    niche = ('<path d="M{0:.1f} {1:.1f} L{0:.1f} {2:.1f} Q{3:.1f} {4:.1f} {5:.1f} {2:.1f} L{5:.1f} {1:.1f} Z" fill="#14100c" stroke="{6}" stroke-width="6"/>').format(
        left_x, niche_bottom, niche_top + 40, (left_x + right_x) / 2, niche_top - 30, right_x, INK)
    centre_x = (left_x + right_x) / 2
    width = right_x - left_x
    pool = ('<path d="M{0:.1f} {1:.1f} Q{2:.1f} {3:.1f} {4:.1f} {1:.1f} Z" fill="{5}" stroke="#8a7650" stroke-width="3"/>').format(
        left_x + 6, niche_bottom, centre_x, niche_bottom - 50, right_x - 6, wax)
    pool += ''.join(('<path d="M{0:.1f} {1:.1f} l0 {2} q-11 16 -22 0 l0 -{2} Z" fill="{3}" stroke="#8a7650" stroke-width="3"/>').format(
        left_x + width * share, niche_bottom - 2, length, wax) for share, length in ((0.3, 60), (0.62, 100), (0.85, 40)))
    stub = '<rect x="{0:.1f}" y="{1:.1f}" width="30" height="36" rx="5" fill="{2}" stroke="#8a7650" stroke-width="3"/>'.format(
        centre_x - 15, niche_bottom - 54, wax)
    mark_x, mark_y = place(0, -0.07, depth)
    mark = ('<circle cx="{0:.1f}" cy="{1:.1f}" r="26" fill="none" stroke="#2a2622" stroke-width="6"/>'
            '<rect x="{2:.1f}" y="{3:.1f}" width="10" height="26" fill="#2a2622"/>').format(mark_x, mark_y, mark_x - 5, mark_y - 10)
    light = flame(defs, centre_x, niche_bottom - 54, 14)
    return picture(defs, floor_shadow(defs, 0, 0.14, depth) + body + niche + pool + stub + light + mark)


# --------------------------------------------------------------------------------------------- the wax hive

def comb_mound(defs, half_width, top, depth):
    """A low mound of amber comb on the floor, its cells drawn as a honeycomb."""
    amber = defs.radial('comb', '#f0c060', '#8a5a18', 0.45, 0.3, 0.85)
    left_x, bottom_y = place(-half_width, FLOOR, depth)
    right_x, _ = place(half_width, FLOOR, depth)
    _, top_y = place(0, top, depth)
    mound = ('<path d="M{0:.1f} {1:.1f} Q{2:.1f} {3:.1f} {4:.1f} {1:.1f} Z" fill="{5}" stroke="#4a2c10" stroke-width="6"/>').format(
        left_x, bottom_y, (left_x + right_x) / 2, top_y * 2 - bottom_y, right_x, amber)
    cells = ''
    size = 22 * scale_at(depth)
    for row in range(3):
        for column in range(9):
            centre_x = left_x + (right_x - left_x) * (0.14 + column * 0.09 + (row % 2) * 0.045)
            centre_y = bottom_y - size * 1.6 * (row + 0.6)
            if (centre_x - (left_x + right_x) / 2) ** 2 / ((right_x - left_x) / 2) ** 2 + (bottom_y - centre_y) / (bottom_y - top_y) < 0.85:
                cells += '<polygon points="{0}" fill="none" stroke="#6a3c10" stroke-width="3"/>'.format(' '.join(
                    '{0:.1f},{1:.1f}'.format(centre_x + size * dx, centre_y + size * dy * 0.8)
                    for dx, dy in ((-1, 0), (-0.5, -0.87), (0.5, -0.87), (1, 0), (0.5, 0.87), (-0.5, 0.87))))
    return mound + cells, top_y, left_x, right_x


def moth_eggs():
    """A mound of comb covered in moth eggs, each the size of a plum, pale and warm, faintly veined."""
    defs = Defs('eggs-')
    egg = defs.radial('egg', '#fffaf0', '#d8c8b0', 0.4, 0.3, 0.8)
    depth = 0.25
    mound, top_y, left_x, right_x = comb_mound(defs, 0.26, -0.32, depth)
    eggs = ''
    for index in range(16):
        row = index // 6
        share = 0.18 + (index % 6) * 0.13 + (row % 2) * 0.06
        centre_x = left_x + (right_x - left_x) * share
        centre_y = top_y + 40 + row * 34 + abs(share - 0.5) * 140
        eggs += ('<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="26" ry="32" fill="{2}" stroke="#7a6a58" stroke-width="3" transform="rotate({3} {0:.1f} {1:.1f})"/>'
                 '{4}').format(centre_x, centre_y, egg, (index * 23) % 40 - 20, shine(centre_x - 8, centre_y - 12, 7, 4, -25, 0.7))
    return picture(defs, floor_shadow(defs, 0, 0.26, depth) + mound + eggs)


def silk_strands(left_x, right_x, bottom_y, top_y, count, colour, width):
    """Strands of silk wound over a heap, from one side to the other, each a little higher than the last."""
    return ''.join('<path d="M{0:.1f} {1:.1f} Q{2:.1f} {3:.1f} {4:.1f} {5:.1f}" stroke="{6}" stroke-width="{7}" fill="none" opacity="0.85"/>'.format(
        left_x + (right_x - left_x) * (0.04 + share * 0.3), bottom_y - (bottom_y - top_y) * share * 0.7,
        (left_x + right_x) / 2 + (index % 3 - 1) * (right_x - left_x) * 0.1, top_y + (bottom_y - top_y) * (share * 0.9 - 0.15),
        right_x - (right_x - left_x) * (0.04 + share * 0.3), bottom_y - (bottom_y - top_y) * (share * 0.7 + (index % 2) * 0.08), colour, width)
        for index, share in enumerate(step / count for step in range(count)))


def silk_heap(defs, half_width, top, depth, hollow):
    """A lumpy heap of grey silk on the floor, wound round with strands; `hollow`, a dip in its top where something lay."""
    silk = defs.radial('silk', '#e8e2d6', '#9a9488', 0.4, 0.3, 0.9)
    left_x, bottom_y = place(-half_width, FLOOR, depth)
    right_x, _ = place(half_width, FLOOR, depth)
    _, top_y = place(0, top, depth)
    width, height = right_x - left_x, bottom_y - top_y
    centre_x = (left_x + right_x) / 2
    heap_shape = ''.join('<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="{2:.1f}" ry="{3:.1f}" fill="{4}" stroke="#4a463e" stroke-width="5"/>'.format(
        left_x + width * share_x, bottom_y - height * share_y, width * share_w, height * share_h, silk)
        for share_x, share_y, share_w, share_h in ((0.3, 0.45, 0.24, 0.48), (0.7, 0.45, 0.24, 0.48), (0.5, 0.62, 0.3, 0.42),
                                                  (0.2, 0.25, 0.2, 0.26), (0.8, 0.25, 0.2, 0.26), (0.5, 0.3, 0.36, 0.32)))
    dip = ''
    if hollow:
        dip = '<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="{2:.1f}" ry="{3:.1f}" fill="#3a3630" opacity="0.75"/>'.format(
            centre_x, top_y + height * 0.14, width * 0.2, height * 0.08)
    loose = ''.join('<path d="M{0:.1f} {1:.1f} q{2:.1f} {3:.1f} {4:.1f} {5:.1f}" stroke="#c8c2b6" stroke-width="3" fill="none"/>'.format(
        left_x + width * share, top_y + height * 0.12, width * 0.04 * side, -height * 0.25, width * 0.09 * side, -height * 0.18)
        for share, side in ((0.25, -1), (0.7, 1), (0.5, 1)))
    return heap_shape + dip + silk_strands(left_x, right_x, bottom_y, top_y, 4, '#8a8478', 4) + loose + shine(
        centre_x - width * 0.22, top_y + height * 0.25, width * 0.1, height * 0.06, -10, 0.4)


def silk_nest():
    """A nest of grey silk on the floor, a bowl of tangled strands, warm and hollow in the middle."""
    defs = Defs('nest-')
    return picture(defs, floor_shadow(defs, 0, 0.26, 0.25) + silk_heap(defs, 0.22, -0.14, 0.25, True))


def silk_bundle():
    """A small heap of silk the size of a cat, tucked against the comb, a soft dip in its top."""
    defs = Defs('bundle-')
    return picture(defs, floor_shadow(defs, 0.05, 0.12, 0.2) + silk_heap(defs, 0.1, -0.3, 0.2, True))


def great_candle():
    """A candle as tall as Garran, its wax running down into a pool of comb cells, its flame burning steady."""
    defs = Defs('great-candle-')
    wax = defs.bands('wax', [(0, '#c8b890'), (0.35, '#fffaf0'), (1, '#a89870')], 1, 0)
    depth = 0.3
    mound, _, _, _ = comb_mound(defs, 0.17, -0.42, depth)
    left_x, top_y = place(-0.055, 0.22, depth)
    right_x, bottom_y = place(0.055, -0.44, depth)
    stick = '<rect x="{0:.1f}" y="{1:.1f}" width="{2:.1f}" height="{3:.1f}" rx="10" fill="{4}" stroke="#6a5a3a" stroke-width="5"/>'.format(
        left_x, top_y, right_x - left_x, bottom_y - top_y, wax)
    tears = ''.join(('<path d="M{0:.1f} {1:.1f} q8 {2:.1f} 0 {3:.1f} q-10 14 -16 0 q-4 -{4:.1f} 0 -{3:.1f} Z" fill="{5}" stroke="#8a7650" stroke-width="3"/>').format(
        left_x + (right_x - left_x) * share, top_y + 4, length * 0.5, length, length * 0.5, wax)
        for share, length in ((0.12, 120), (0.42, 200), (0.78, 90), (0.95, 160)))
    letters = ''.join('<rect x="{0:.1f}" y="{1:.1f}" width="14" height="14" fill="none" stroke="#8a7650" stroke-width="3"/>'.format(
        left_x + (right_x - left_x) * 0.32, top_y + 130 + row * 26) for row in range(6))
    light = flame(defs, (left_x + right_x) / 2, top_y, 22)
    return picture(defs, floor_shadow(defs, 0, 0.18, depth) + mound + stick + tears + letters + light)


def lamp_heap():
    """A heap of the lane's lamp wicks in coils, little jars of oil and a lamp's glass among them."""
    defs = Defs('hoard-')
    jar = defs.radial('jar', '#ffe8a0', '#a8641a', 0.4, 0.35, 0.8)
    glass = defs.radial('glass', '#f4f8f8', '#8aa0a8', 0.4, 0.3, 0.8)
    cord = '#f4ecd6'
    depth = 0.3
    scale = scale_at(depth)
    coils = ''
    for index in range(9):
        row = index // 3
        centre_x, centre_y = place(-0.16 + (index % 3) * 0.16 + (row % 2) * 0.06, FLOOR, 0.5 - row * 0.15)
        size = 55 * scale
        coils += ''.join(('<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="{2:.1f}" ry="{3:.1f}" fill="none" stroke="#6a5a3a" stroke-width="13"/>'
                          '<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="{2:.1f}" ry="{3:.1f}" fill="none" stroke="{4}" stroke-width="8"/>').format(
            centre_x, centre_y - size * (0.25 + turn * 0.24), size * (1.1 - turn * 0.25), size * 0.38, cord) for turn in range(4))
    jars = ''
    for across, jar_depth in ((-0.2, 0.15), (-0.06, 0.05), (0.08, 0.12), (0.22, 0.08)):
        centre_x, bottom_y = place(across, FLOOR, jar_depth)
        size = scale_at(jar_depth) * 1.9
        jars += ('<path d="M{0:.1f} {1:.1f} q-{2:.1f} 0 -{2:.1f} -{3:.1f} q0 -{4:.1f} {5:.1f} -{6:.1f} l0 -{7:.1f} l{8:.1f} 0 l0 {7:.1f} '
                 'q{5:.1f} 0 {5:.1f} {6:.1f} q0 {3:.1f} -{2:.1f} {3:.1f} Z" fill="{9}" stroke="{10}" stroke-width="4"/>'
                 '<rect x="{11:.1f}" y="{12:.1f}" width="{8:.1f}" height="{13:.1f}" rx="3" fill="#6a4020" stroke="{10}" stroke-width="3"/>{14}').format(
            centre_x - 0, bottom_y, 30 * size, 30 * size, 20 * size, 12 * size, 30 * size, 14 * size, 24 * size, jar, INK,
            centre_x - 12 * size, bottom_y - 82 * size, 10 * size, shine(centre_x - 12 * size, bottom_y - 34 * size, 6 * size, 10 * size, -10, 0.7))
    chimney_x, chimney_y = place(0.02, -0.36, 0.45)
    chimney = ('<path d="M{0:.1f} {1:.1f} q-44 -40 -24 -110 l48 0 q20 70 -24 110 Z" fill="{2}" stroke="#4a5a60" stroke-width="4" opacity="0.9"/>').format(
        chimney_x, chimney_y + 40, glass)
    return picture(defs, floor_shadow(defs, 0, 0.28, depth) + chimney + coils + jars)


def silk_ropes():
    """A crevice across the passage, a dark drop between its lips, spanned by ropes of grey silk tied to stakes; something glints beyond."""
    defs = Defs('bridge-')
    near, far = 0.05, 0.7
    drop = defs.linear('drop', '#1a120a', '#000')
    stake = defs.radial('stake', '#f8f4ec', '#8a8478', 0.4, 0.3, 0.85)
    lip = '#6a6258'
    crevice = face([(-0.5, FLOOR, near), (0.5, FLOOR, near), (0.5, FLOOR, far), (-0.5, FLOOR, far)], drop, '')
    edges = ''.join('<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{1:.1f}" stroke="{3}" stroke-width="{4:.1f}" stroke-linecap="round"/>'.format(
        place(-0.5, 0, depth)[0], place(0, FLOOR, depth)[1], place(0.5, 0, depth)[0], lip, 12 * scale_at(depth)) for depth in (near, far))

    def rope(across, height, sag, width):
        start, middle, end = place(across, height, near - 0.04), place(across, height - sag, (near + far) / 2), place(across, height, far + 0.04)
        return '<path d="M{0:.1f} {1:.1f} Q{2:.1f} {3:.1f} {4:.1f} {5:.1f}" stroke="{6}" stroke-width="{7}" fill="none" stroke-linecap="round"/>'.format(
            *start, middle[0], middle[1] * 2 - (start[1] + end[1]) / 2, *end, SILK, width)

    walkway = ''.join(rope(across, FLOOR, 0.02, 14) for across in (-0.04, 0.0, 0.04))
    def stakes(depth):
        return ''.join(face([(side * 0.13 - 0.012, FLOOR, depth), (side * 0.13 + 0.012, FLOOR, depth), (side * 0.13 + 0.012, -0.26, depth),
                             (side * 0.13 - 0.012, -0.26, depth)], stake, 'stroke="#4a463e" stroke-width="4"') for side in (-1, 1))

    rails = ''.join(rope(side * 0.13, -0.27, 0.05, 8) for side in (-1, 1))
    glint_x, glint_y = place(0.1, FLOOR, far + 0.2)
    glint = ('<path d="M{0:.1f} {1:.1f} l6 -22 l6 22 l22 6 l-22 6 l-6 22 l-6 -22 l-22 -6 Z" fill="#fff8d0"/>').format(glint_x - 6, glint_y - 6)
    return picture(defs, crevice + edges + glint + stakes(far + 0.04) + walkway + rails + stakes(near - 0.04))


def curiosities():
    """The pictures standing in the squares, by their file's name."""
    return {
        'wax-crate.svg': wax_crate(),
        'wax-drips.svg': wax_drips(),
        'rotten-boards.svg': rotten_boards(),
        'tallow-vat.svg': tallow_vat(),
        'lectern.svg': lectern(),
        'drying-rack.svg': drying_rack(),
        'mould-bench.svg': mould_bench(),
        'oil-barrels.svg': oil_barrels(),
        'old-well.svg': old_well(),
        'wax-scraps.svg': wax_scraps(),
        'iron-cage.svg': iron_cage(),
        'candle-niche.svg': candle_niche(),
        'moth-eggs.svg': moth_eggs(),
        'silk-nest.svg': silk_nest(),
        'great-candle.svg': great_candle(),
        'lamp-heap.svg': lamp_heap(),
        'silk-bundle.svg': silk_bundle(),
        'silk-ropes.svg': silk_ropes(),
    }


def main():
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    for name, content in curiosities().items():
        (folder / name).write_text(content)


if __name__ == '__main__':
    main()
