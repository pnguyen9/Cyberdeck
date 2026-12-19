"""Makes the pictures and the music of the Cellar sample, from code alone: python3 cellar_assets.py <folder>.

Two views drawn for the walk, a cellar corridor lit by a candle (`cellar-corridor.svg`) and the iron door
in front of the stairs (`iron-door.svg`), and a cover. Every other view is composed by the engine from the
wall set `stone`: a piece per place of a view (`stone-front-1.svg`, `stone-left-0.svg`, `stone-door-front-2.svg`…,
`stone-far-left-2.svg` for the side walls of the room one lane further out, the right-hand ones mirrored by the engine) and the backdrop (`stone-backdrop.svg`). The barrel standing in a
square is `barrel.svg`. Above the cellar, the street's buildings, one picture of `shopfront` per value
(`shopfront-chandler.svg`, `shopfront-well.svg`); the cellar door has none, so the engine draws its own.
Its music, `cellar.ogg`, is a short loop, sneaking and curious, written here as a score for `sample_music`. The party's one
member, Wren, has her card picture (`wren.svg`), and the rats met in the cellar theirs (`rat.svg`).
"""
import sys
import zipfile
from pathlib import Path

from dungeon_views import HEIGHT, WIDTH, door_inside, full_stage, polygon, section, wall_set
from sample_music import Tune, tune_bytes

STONE = '#3b3128'
MORTAR = '#21190f'
CANDLE = '#ffcf7a'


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


def shaded(colour, depth):
    """A colour darkened with distance, as candlelight fades."""
    shade = max(0.25, 1 - depth * 0.2)
    return '#{0:02x}{1:02x}{2:02x}'.format(*(int(int(colour[index:index + 2], 16) * shade) for index in (1, 3, 5)))


def courses(corners, depth):
    """Rows of stones across a wall seen in perspective, `corners` its top left, top right, bottom right, bottom left."""
    (top_left, top_right, bottom_right, bottom_left) = corners
    lines = []
    for row in range(1, 6):
        share = row / 6
        start = (top_left[0] + (bottom_left[0] - top_left[0]) * share, top_left[1] + (bottom_left[1] - top_left[1]) * share)
        end = (top_right[0] + (bottom_right[0] - top_right[0]) * share, top_right[1] + (bottom_right[1] - top_right[1]) * share)
        lines.append('<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{3:.1f}" stroke="{4}" stroke-width="{5:.1f}"/>'.format(
            start[0], start[1], end[0], end[1], MORTAR, max(1.5, 5 - depth)))
    return ''.join(lines)


def wall_piece(corners, depth, is_door):
    """A piece of stone wall, with a door in it for a door piece."""
    body = polygon(corners, shaded('#6b5744', depth), 'stroke="{0}" stroke-width="4"'.format(MORTAR)) + courses(corners, depth)
    if is_door:
        body += polygon(door_inside(corners), shaded('#7a4a24', depth), 'stroke="#2a1708" stroke-width="5"')
    return full_stage(body)


def backdrop():
    """The floor of flagstones and the low ceiling behind every piece, sinking into the dark far ahead."""
    flags = ''.join('<line x1="0" y1="{0:.1f}" x2="{1}" y2="{0:.1f}" stroke="{2}" stroke-width="3"/>'.format(
        HEIGHT / 2 * (1 + 1 / (1 + depth * 0.85)), WIDTH, MORTAR) for depth in (0.5, 1.5, 2.5))
    gloom = ('<defs><radialGradient id="gloom" cx="50%" cy="50%" r="30%">'
             '<stop offset="0.4" stop-color="#050302"/><stop offset="1" stop-color="#050302" stop-opacity="0"/></radialGradient></defs>')
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="{0}" height="{1}" viewBox="0 0 {0} {1}">{2}'
            '<rect width="{0}" height="{3}" fill="#120d09"/><rect y="{3}" width="{0}" height="{3}" fill="{4}"/>{5}'
            '<rect width="{0}" height="{1}" fill="url(#gloom)"/></svg>').format(WIDTH, HEIGHT, gloom, HEIGHT / 2, STONE, flags)


def barrel():
    """An oak barrel bound in iron, standing on its foot at the bottom of a square picture."""
    hoops = ''.join('<rect x="70" y="{0}" width="260" height="16" rx="6" fill="#3a3a3a"/>'.format(top) for top in (130, 230, 330))
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="450" viewBox="0 0 400 450">'
            '<path d="M90 120 Q60 280 90 440 L310 440 Q340 280 310 120 Z" fill="#7a4a24" stroke="#2a1708" stroke-width="6"/>'
            '<ellipse cx="200" cy="120" rx="110" ry="26" fill="#5c3818" stroke="#2a1708" stroke-width="6"/>'
            '{0}</svg>').format(hoops)


def rat():
    """A grey cellar rat on its haunches, long tail curled round, red eyes catching the candle."""
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">'
            '<path d="M290 330 Q380 320 360 250 Q345 205 300 230" fill="none" stroke="#8d6f63" stroke-width="10" stroke-linecap="round"/>'
            '<ellipse cx="200" cy="270" rx="110" ry="85" fill="#6d6a68" stroke="#2c2a29" stroke-width="6"/>'
            '<ellipse cx="160" cy="170" rx="70" ry="60" fill="#7b7876" stroke="#2c2a29" stroke-width="6"/>'
            '<circle cx="120" cy="112" r="28" fill="#c9a19a" stroke="#2c2a29" stroke-width="6"/>'
            '<circle cx="195" cy="112" r="28" fill="#c9a19a" stroke="#2c2a29" stroke-width="6"/>'
            '<path d="M100 185 L60 200 L104 205 Z" fill="#c9a19a" stroke="#2c2a29" stroke-width="5"/>'
            '<circle cx="132" cy="165" r="9" fill="#d8262a"/><circle cx="178" cy="165" r="9" fill="#d8262a"/>'
            '<path d="M150 345 L140 372 M250 345 L260 372" stroke="#c9a19a" stroke-width="12" stroke-linecap="round"/></svg>')


def wren():
    """Wren, the candle-bearer: a hooded face lit from below by the candle she holds."""
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">'
            '<path d="M70 400 Q70 250 200 240 Q330 250 330 400 Z" fill="#3c5a3a" stroke="#1a2618" stroke-width="6"/>'
            '<path d="M95 230 Q90 70 200 60 Q310 70 305 230 Q260 270 200 270 Q140 270 95 230 Z" fill="#46683f" stroke="#1a2618" stroke-width="6"/>'
            '<ellipse cx="200" cy="175" rx="70" ry="80" fill="#e8c39e" stroke="#5a3a22" stroke-width="5"/>'
            '<circle cx="175" cy="165" r="8" fill="#2a1a10"/><circle cx="225" cy="165" r="8" fill="#2a1a10"/>'
            '<path d="M180 210 Q200 222 220 210" fill="none" stroke="#5a3a22" stroke-width="5" stroke-linecap="round"/>'
            '<rect x="250" y="300" width="22" height="70" rx="4" fill="#f4ead2" stroke="#5a3a22" stroke-width="4"/>'
            '<path d="M261 262 Q248 285 261 298 Q274 285 261 262 Z" fill="{0}"/></svg>').format(CANDLE)


# Tiptoeing under the lane: detached notes over a walking bass, a question answered in eight bars.
CELLAR_TUNE = Tune(
    tempo=108, beats=4, bass='walk', legato=0.55, pad=False,
    drums={'kick': 'X.......X.......', 'hat': '..x...x...x...x.'},
    chords=['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm G', 'C'],
    lead=['E5:0.5 G5:0.5 E5:0.5 C5:0.5 G4:1 C5:1', 'A4:0.5 C5:0.5 E5:1 D5:1 C5:1', 'F5:1 A5:0.5 F5:0.5 C5:1 F5:1', 'D5:1.5 B4:0.5 G4:2',
          'E5:0.5 G5:0.5 C6:1 B5:0.5 A5:0.5 G5:1', 'A5:1 E5:1 C5:1 E5:1', 'D5:1 F5:1 G5:1 B4:1', 'C5:3 r:1'],
)


def main():
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    files = {
        'cellar-corridor.svg': picture(walls(3) + wooden_door(3)),
        'iron-door.svg': picture(iron_door()),
        'cover.svg': cover(),
        'shopfront-chandler.svg': chandler(),
        'shopfront-well.svg': well(),
        'stone-backdrop.svg': backdrop(),
        'barrel.svg': barrel(),
        'rat.svg': rat(),
        'wren.svg': wren(),
        **wall_set('stone', 3, wall_piece),
        'cellar.ogg': tune_bytes('cellar', CELLAR_TUNE),
    }
    with zipfile.ZipFile(folder / 'cellar-assets.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
        archive.writestr(zipfile.ZipInfo('cellar-assets/', date_time=(2026, 12, 19, 12, 0, 0)), '')
        for name, content in files.items():
            archive.writestr(zipfile.ZipInfo('cellar-assets/' + name, date_time=(2026, 12, 19, 12, 0, 0)), content)


main()
