"""Makes the pictures of the Cellar sample, from code alone: python3 cellar_assets.py <folder>.

Two views drawn for the walk, a cellar corridor lit by a candle (`cellar-corridor.svg`) and the iron door
in front of the stairs (`iron-door.svg`), and a cover. Every other view is the engine's own sketch.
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
    }
    with zipfile.ZipFile(folder / 'cellar-assets.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(zipfile.ZipInfo('cellar-assets/', date_time=(2026, 12, 19, 12, 0, 0)), '')
        for name, content in files.items():
            archive.writestr(zipfile.ZipInfo('cellar-assets/' + name, date_time=(2026, 12, 19, 12, 0, 0)), content)


main()
