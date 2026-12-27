"""The pictures lying on the floors of the Candlewick Undercroft, drawn for `candlewick_assets.py`.

Each is a square seen from above as the map is, north at its top: the engine lays it flat on its square and turns it as
the party turns. The undercroft's trail of wax drips (`wax-drips.svg`) and the dust of its moth (`moth-dust.svg`); the
deep's rotten boards (`rotten-boards.svg`); the hive's silk bridge over its crevice (`silk-ropes.svg`). The stairs
down, lying on their floors too, are in `candlewick_steps.py`.

    python3 candlewick_floors.py <folder> writes them into the folder, to look at them on their own.
"""
import sys
from math import cos, sin
from pathlib import Path

from gradients import Defs, shine

# The side of a picture lying on the floor.
FLOOR_SIDE = 1024
MIDDLE = FLOOR_SIDE / 2


def lying(defs, body):
    """A picture lying on the floor, of `body` with the gradients it named: `body` is drawn first, so every gradient is in `defs`."""
    return '<svg xmlns="http://www.w3.org/2000/svg" width="{0}" height="{0}" viewBox="0 0 {0} {0}">{1}{2}</svg>'.format(FLOOR_SIDE, defs.svg(), body)


def wax_drips():
    """A trail of wax drips running from west to east, each drip drawn out to a tail the way the moths went, still soft and glossy."""
    defs = Defs('drips-')
    wax = defs.radial('wax', '#fffaf0', '#c8b48a', 0.4, 0.35, 0.8)
    drip = ('<path d="M{0:.1f} {1:.1f} C{0:.1f} {2:.1f} {3:.1f} {2:.1f} {4:.1f} {5:.1f} C{3:.1f} {6:.1f} {0:.1f} {6:.1f} {0:.1f} {1:.1f} Z" '
            'fill="{7}" stroke="#6a5a3a" stroke-width="5" stroke-linejoin="round"/>{8}')
    drips = ''
    for index in range(9):
        left = 60 + index * 104
        middle = MIDDLE + (-58, 46, -14, 62, -40, 20)[index % 6]
        length, half = 74 + index * 7 % 26, 22 + index % 3 * 5
        drips += drip.format(left, middle, middle - half * 1.5, left + length * 0.5, left + length, middle, middle + half * 1.5, wax,
                             shine(left + length * 0.28, middle - half * 0.4, 13, 6, 0, 0.7))
        drips += '<circle cx="{0:.1f}" cy="{1:.1f}" r="{2}" fill="{3}" stroke="#6a5a3a" stroke-width="4"/>'.format(
            left + length + 14, middle + (index % 2 * 2 - 1) * 26, 7 + index % 3 * 2, wax)
    return lying(defs, drips)


def moth_dust():
    """The grey dust the moth came down in: a soft smudge, the print of its spread wings paler in it, and flecks scattered around."""
    defs = Defs('dust-')
    smudge = defs.halo('smudge', '#d8d2c6', 0.75)
    wing = defs.around('wing', (0, 0), 390, [(0, '#f4efe4', 0.85), (0.6, '#d4cdc0', 0.65), (1, '#b8b0a2', 0.15)])
    prints = ''
    for side in (-1, 1):
        prints += ('<g transform="translate({0} {0}) rotate(18) scale({1} 1)">'
                   '<path d="M14 -30 C90 -250 300 -290 350 -190 C370 -90 220 0 14 14 Z M14 20 C160 20 260 90 230 190 C180 270 60 190 14 60 Z" '
                   'fill="{2}"/></g>').format(MIDDLE, side, wing)
    body = '<ellipse cx="0" cy="10" rx="24" ry="110" transform="translate({0} {0}) rotate(18)" fill="#8a8478" opacity="0.7"/>'.format(MIDDLE)
    flecks = ''
    for index in range(46):
        # Each a golden angle after the last, so that no rows show.
        angle, reach = index * 2.39996, 150 + index * 197 % 330
        across, down = MIDDLE + reach * cos(angle), MIDDLE + reach * sin(angle)
        flecks += '<circle cx="{0:.1f}" cy="{1:.1f}" r="{2}" fill="#e4ddd0" opacity="{3}"/>'.format(across, down, 5 + index % 4 * 3, 0.3 + index % 3 * 0.15)
    return lying(defs, '<circle cx="{0}" cy="{0}" r="500" fill="{1}"/>{2}{3}{4}'.format(MIDDLE, smudge, flecks, prints, body))


def rotten_boards():
    """Old boards laid over a hole in the vault's floor, grey with rot, the middle ones broken over the dark."""
    defs = Defs('boards-')
    dark = defs.around('dark', (MIDDLE, MIDDLE), 480, [(0, '#000'), (0.7, '#080605'), (1, '#1c1814')])
    hole = ('<path d="M120 170 L330 120 L560 150 L800 110 L910 240 L890 520 L920 790 L770 910 L500 880 L260 915 L110 800 L140 500 Z" '
            'fill="{0}" stroke="#15110d" stroke-width="16" stroke-linejoin="round"/>').format(dark)
    boards = ''

    def board(name, left, width, top, bottom, broken_top=False, broken_bottom=False):
        wood = defs.bands(name, [(0, '#4e463c'), (0.15, '#81756a'), (0.6, '#6e6355'), (1, '#3e372f')], 1, 0)
        shares = (0, 0.2, 0.38, 0.55, 0.78, 1)
        jags = (0, 62, 14, 84, 26, 58)
        upper = [(left + width * share, top - (jag if broken_top else 0)) for share, jag in zip(shares, jags)]
        lower = [(left + width * share, bottom + (jag if broken_bottom else 0)) for share, jag in zip(shares, jags)]
        outline = ' '.join('{0:.1f},{1:.1f}'.format(*point) for point in upper + lower[::-1])
        grain = ''.join('<path d="M{0:.1f} {1:.1f} q{2} {3:.1f} 0 {4:.1f}" stroke="#37302a" stroke-width="5" fill="none" opacity="0.7"/>'.format(
            left + width * share, top + 14, bow, (bottom - top) / 2, bottom - top - 28) for share, bow in ((0.3, 14), (0.52, -10), (0.76, 12)))
        return '<polygon points="{0}" fill="{1}" stroke="#1a1612" stroke-width="8" stroke-linejoin="round"/>{2}'.format(outline, wood, grain)

    def nails(left, width, row):
        return ''.join('<circle cx="{0:.1f}" cy="{1}" r="9" fill="#1c1713"/>'.format(left + width * share, row) for share in (0.2, 0.8))

    boards += board('first', 70, 158, 60, 966) + nails(70, 158, 100) + nails(70, 158, 926)
    boards += board('second', 246, 160, 45, 400, broken_bottom=True) + nails(246, 160, 88)
    boards += board('second-end', 246, 160, 730, 975, broken_top=True) + nails(246, 160, 934)
    boards += board('third', 436, 152, 62, 268, broken_bottom=True) + nails(436, 152, 104)
    boards += board('third-end', 436, 152, 800, 960, broken_top=True) + nails(436, 152, 920)
    boards += board('fourth', 616, 156, 50, 470, broken_bottom=True) + nails(616, 156, 92)
    boards += board('fourth-end', 616, 156, 690, 978, broken_top=True) + nails(616, 156, 936)
    boards += board('fifth', 798, 158, 66, 958) + nails(798, 158, 106) + nails(798, 158, 918)
    return lying(defs, hole + boards)


def silk_ropes():
    """
    A crevice across the passage from north to south, dark between its broken lips, crossed from west to east by a
    walkway of grey silk ropes with a web of strands to its sides; something glints on the east side.
    """
    defs = Defs('bridge-')
    drop = defs.between('drop', (190, 0), (830, 0), [(0, '#2c2012'), (0.16, '#0c0805'), (0.5, '#000'), (0.84, '#0c0805'), (1, '#2c2012')])
    west, east = (230, 196, 224, 186, 215, 192, 232), (800, 838, 806, 842, 812, 834, 798)
    rows = [index * FLOOR_SIDE / 6 for index in range(7)]
    lips = [' '.join('{0},{1:.1f}'.format(across, row) for across, row in zip(side, rows)) for side in (west, east)]
    crevice = '<polygon points="{0} {1}" fill="{2}"/>'.format(lips[0], ' '.join(reversed(lips[1].split(' '))), drop)
    edges = ''.join('<polyline points="{0}" fill="none" stroke="#8a6a34" stroke-width="20" stroke-linejoin="round"/>'
                    '<polyline points="{0}" fill="none" stroke="#e0b060" stroke-width="6" stroke-linejoin="round"/>'.format(lip) for lip in lips)

    def rope(start, end, bow, width):
        middle_x, middle_y = (start[0] + end[0]) / 2, (start[1] + end[1]) / 2 + bow
        path = 'M{0} {1} Q{2} {3} {4} {5}'.format(*start, middle_x, middle_y, *end)
        return ('<path d="{0}" stroke="#4a463e" stroke-width="{1}" fill="none" stroke-linecap="round"/>'
                '<path d="{0}" stroke="#ddd6ca" stroke-width="{2}" fill="none" stroke-linecap="round"/>').format(path, width + 8, width)

    web = ''.join(rope((150, near), (874, far), bow, 7) for near, far, bow in ((150, 400, 40), (330, 120, -30), (880, 620, -40), (700, 900, 30)))
    ties = ''.join(rope((across, 372), (across + 14, 652), 0, 9) for across in range(270, 800, 76))
    walkway = ''.join(rope((130, row), (894, row), bow, 26) for row, bow in ((380, -24), (446, -10), (512, 0), (578, 10), (644, 24)))
    knots = ''.join('<circle cx="{0}" cy="{1}" r="26" fill="{2}" stroke="#4a463e" stroke-width="6"/>'.format(
        across, row, defs.radial('knot', '#fffaf0', '#9a9284')) for across in (130, 894) for row in (380, 446, 512, 578, 644))
    glint = '<path d="M948 236 l14 -52 l14 52 l52 14 l-52 14 l-14 52 l-14 -52 l-52 -14 Z" fill="#fff8d0"/>'
    return lying(defs, crevice + edges + web + ties + walkway + knots + glint)


def floor_pictures():
    """The pictures lying on the floors, by their file's name."""
    return {
        'wax-drips.svg': wax_drips(),
        'moth-dust.svg': moth_dust(),
        'rotten-boards.svg': rotten_boards(),
        'silk-ropes.svg': silk_ropes(),
    }


def main():
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    for name, content in floor_pictures().items():
        (folder / name).write_text(content)


if __name__ == '__main__':
    main()
