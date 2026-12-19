"""Makes the pictures of the Cellar sample, from code alone: python3 cellar_assets.py <folder>.

Two views drawn for the walk, a cellar corridor lit by a candle (`cellar-corridor.svg`) and the iron door
in front of the stairs (`iron-door.svg`), and a cover. Every other view is the engine's own sketch. Above the cellar,
the street's buildings, one picture of `shopfront` per value (`shopfront-chandler.svg`, `shopfront-well.svg`); the
cellar door has none, so the engine draws its own.
"""
import sys
import zipfile
from pathlib import Path

WIDTH = 1600
HEIGHT = 900
STONE = '#3b3128'
MORTAR = '#21190f'
CANDLE = '#ffcf7a'


def section(depth):
    """The corridor's cross-section at a depth, as the engine's sketch draws it: left, right, top, bottom."""
    scale = 1 / (1 + depth * 0.85)
    half_width = WIDTH / 2 * scale
    half_height = HEIGHT / 2 * scale
    return WIDTH / 2 - half_width, WIDTH / 2 + half_width, HEIGHT / 2 - half_height, HEIGHT / 2 + half_height


def polygon(points, fill, extra=''):
    return '<polygon points="{0}" fill="{1}" {2}/>'.format(' '.join('{0:.1f},{1:.1f}'.format(*point) for point in points), fill, extra)


def walls(depth):
    """The walls on both sides of a corridor `depth` squares long, with rows of stones drawn across them."""
    shapes = []
    for square in range(depth):
        near_left, near_right, near_top, near_bottom = section(square)
        far_left, far_right, far_top, far_bottom = section(square + 1)
        shade = 1 - square * 0.22
        colour = '#{0:02x}{1:02x}{2:02x}'.format(int(0x6b * shade), int(0x57 * shade), int(0x44 * shade))
        shapes.append(polygon([(near_left, near_top), (far_left, far_top), (far_left, far_bottom), (near_left, near_bottom)], colour))
        shapes.append(polygon([(near_right, near_top), (far_right, far_top), (far_right, far_bottom), (near_right, near_bottom)], colour))
        for row in range(1, 6):
            share = row / 6
            shapes.append('<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{3:.1f}" stroke="{4}" stroke-width="4"/>'.format(
                near_left, near_top + (near_bottom - near_top) * share, far_left, far_top + (far_bottom - far_top) * share, MORTAR))
            shapes.append('<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{3:.1f}" stroke="{4}" stroke-width="4"/>'.format(
                near_right, near_top + (near_bottom - near_top) * share, far_right, far_top + (far_bottom - far_top) * share, MORTAR))
    return ''.join(shapes)


def candle_glow():
    return ('<defs><radialGradient id="glow" cx="50%" cy="85%" r="75%">'
            '<stop offset="0" stop-color="{0}" stop-opacity="0.35"/><stop offset="1" stop-color="#000" stop-opacity="0"/>'
            '</radialGradient></defs>').format(CANDLE)


def picture(body):
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="{0}" height="{1}" viewBox="0 0 {0} {1}">{2}'
            '<rect width="{0}" height="{3}" fill="#120d09"/><rect y="{3}" width="{0}" height="{3}" fill="{4}"/>'
            '{5}<rect width="{0}" height="{1}" fill="url(#glow)"/></svg>').format(WIDTH, HEIGHT, candle_glow(), HEIGHT / 2, STONE, body)


def wooden_door(depth):
    left, right, top, bottom = section(depth)
    door_left = left + (right - left) * 0.3
    door_right = left + (right - left) * 0.7
    door_top = top + (bottom - top) * 0.2
    planks = ''.join('<line x1="{0:.1f}" y1="{1:.1f}" x2="{0:.1f}" y2="{2:.1f}" stroke="#3e2512" stroke-width="3"/>'.format(
        door_left + (door_right - door_left) * share, door_top, bottom) for share in (0.25, 0.5, 0.75))
    return (polygon([(left, top), (right, top), (right, bottom), (left, bottom)], '#4a3d30')
            + '<rect x="{0:.1f}" y="{1:.1f}" width="{2:.1f}" height="{3:.1f}" fill="#7a4a24" stroke="#2a1708" stroke-width="4"/>'.format(
                door_left, door_top, door_right - door_left, bottom - door_top)
            + planks)


def iron_door():
    left, right, top, bottom = section(1)
    door_left = left + (right - left) * 0.2
    door_right = left + (right - left) * 0.8
    door_top = top + (bottom - top) * 0.1
    rivets = ''.join('<circle cx="{0:.1f}" cy="{1:.1f}" r="9" fill="#9aa3ad"/>'.format(door_left + (door_right - door_left) * across, door_top + (bottom - door_top) * down)
                     for across in (0.1, 0.9) for down in (0.1, 0.35, 0.6, 0.85))
    keyhole = '<circle cx="{0:.1f}" cy="{1:.1f}" r="16" fill="#0c0c0c"/><rect x="{2:.1f}" y="{1:.1f}" width="12" height="40" fill="#0c0c0c"/>'.format(
        (door_left + door_right) / 2 + 120, (door_top + bottom) / 2, (door_left + door_right) / 2 + 114)
    return (polygon([(left, top), (right, top), (right, bottom), (left, bottom)], '#4a3d30')
            + '<rect x="{0:.1f}" y="{1:.1f}" width="{2:.1f}" height="{3:.1f}" rx="8" fill="#55606b" stroke="#22282e" stroke-width="8"/>'.format(
                door_left, door_top, door_right - door_left, bottom - door_top)
            + rivets + keyhole)


def street(body):
    """A building of Candlewick Lane at dusk, on its cobbles."""
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="{0}" height="{1}" viewBox="0 0 {0} {1}">'
            '<rect width="{0}" height="{1}" fill="#1b2340"/><rect y="760" width="{0}" height="140" fill="#3a3632"/>'
            '{2}</svg>').format(WIDTH, HEIGHT, body)


def chandler():
    """The chandler's shop: a timber front, candles lit in its windows, a door between them."""
    candles = ''.join('<rect x="{0}" y="500" width="22" height="90" fill="#f3ead2"/><ellipse cx="{1}" cy="488" rx="9" ry="16" fill="{2}"/>'.format(
        left, left + 11, CANDLE) for left in (480, 540, 600, 1000, 1060, 1120))
    return street('<polygon points="340,260 800,80 1260,260" fill="#6b2f22"/>'
                  '<rect x="380" y="260" width="840" height="500" fill="#7a5a3a" stroke="#2e1d10" stroke-width="10"/>'
                  '<rect x="440" y="440" width="230" height="200" fill="#2a1a0c" stroke="#2e1d10" stroke-width="10"/>'
                  '<rect x="930" y="440" width="230" height="200" fill="#2a1a0c" stroke="#2e1d10" stroke-width="10"/>'
                  + candles + '<rect x="710" y="440" width="180" height="320" fill="#4a2c14" stroke="#2e1d10" stroke-width="10"/>'
                  '<circle cx="860" cy="610" r="10" fill="#c9a46a"/>')


def well():
    """The old well: a ring of stones under a little roof, a bucket on its rope."""
    stones = ''.join('<rect x="{0}" y="{1}" width="110" height="60" fill="#6f6a63" stroke="#2c2926" stroke-width="6"/>'.format(
        560 + column * 120 - (row % 2) * 60, 560 + row * 66) for row in range(3) for column in range(5 if row % 2 == 0 else 6))
    return street('<rect x="560" y="250" width="24" height="320" fill="#4a2c14"/><rect x="1016" y="250" width="24" height="320" fill="#4a2c14"/>'
                  '<polygon points="500,270 800,130 1100,270" fill="#5a2e24" stroke="#2a120c" stroke-width="8"/>'
                  '<line x1="572" y1="300" x2="1028" y2="300" stroke="#4a2c14" stroke-width="18"/>'
                  '<line x1="800" y1="300" x2="800" y2="420" stroke="#c9b58a" stroke-width="5"/>'
                  '<rect x="770" y="420" width="60" height="60" fill="#7a5a3a" stroke="#2e1d10" stroke-width="6"/>' + stones)


def cover():
    title = '<text x="800" y="160" text-anchor="middle" font-family="Georgia, serif" font-size="130" font-weight="bold" fill="{0}">The Cellar</text>'.format(CANDLE)
    return picture(walls(3) + wooden_door(3)).replace('</svg>', title + '</svg>')


def main():
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    files = {
        'cellar-corridor.svg': picture(walls(3) + wooden_door(3)),
        'iron-door.svg': picture(iron_door()),
        'cover.svg': cover(),
        'shopfront-chandler.svg': chandler(),
        'shopfront-well.svg': well(),
    }
    with zipfile.ZipFile(folder / 'cellar-assets.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(zipfile.ZipInfo('cellar-assets/', date_time=(2026, 12, 19, 12, 0, 0)), '')
        for name, content in files.items():
            archive.writestr(zipfile.ZipInfo('cellar-assets/' + name, date_time=(2026, 12, 19, 12, 0, 0)), content)


main()
