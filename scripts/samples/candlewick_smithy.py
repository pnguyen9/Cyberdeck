"""The smithy of Candlewick Lane, drawn for `candlewick_assets.py`.

`smithy_front(street)` is the smithy's building on the street (`shopfront-smithy.svg`), drawn by the lane's own
`street`, so that it stands under the same dusk sky and on the same cobbles as its neighbours; `smithy()` the forge
inside (`smithy.svg`), a full-stage background. `gear()` gives a square picture per family of weapon and armour
(`gear-sword.svg`, `gear-axe.svg`…), for a grid of picture buttons such as `[choice: Buy grid 4 × 2 from Stock with gear]`.

    python3 candlewick_smithy.py <folder> writes them all into the folder, to look at them on their own.
"""
import sys
from pathlib import Path

from dungeon_views import HEIGHT, WIDTH, full_stage, polygon

CANDLE = '#ffcf7a'
EMBER = '#ff8a3a'
INK = '#1d1d1d'
IRON = '#8a929c'
IRON_DARK = '#3a3f46'
STEEL = '#c8d0dc'
WOOD = '#6a4020'
WOOD_DARK = '#2e1d10'
GEAR_SIZE = 300


def forge_glow(identifier, centre_x, centre_y, radius, opacity):
    """A round orange glow fading out from its centre, as the fire throws it on what is near."""
    return ('<defs><radialGradient id="{0}"><stop offset="0" stop-color="{1}" stop-opacity="{2}"/><stop offset="1" stop-color="{1}" stop-opacity="0"/>'
            '</radialGradient></defs><circle cx="{3}" cy="{4}" r="{5}" fill="url(#{0})"/>').format(identifier, EMBER, opacity, centre_x, centre_y, radius)


def anvil(left, top, scale):
    """An anvil on its block, `left` and `top` its horn's tip and its face, drawn at `scale` (1 is 300 pixels long)."""
    body = ('<path d="M0 0 H300 V24 Q250 30 236 60 H210 V100 H250 V130 H50 V100 H90 V60 H64 Q50 30 0 18 Z" fill="{0}" stroke="{1}" stroke-width="8"'
            ' stroke-linejoin="round"/><line x1="70" y1="6" x2="290" y2="6" stroke="{2}" stroke-width="6"/>'
            '<rect x="40" y="130" width="220" height="120" fill="{3}" stroke="{4}" stroke-width="8"/>'
            '<line x1="40" y1="170" x2="260" y2="170" stroke="{4}" stroke-width="5"/>').format(IRON_DARK, INK, IRON, WOOD, WOOD_DARK)
    return '<g transform="translate({0} {1}) scale({2})">{3}</g>'.format(left, top, scale, body)


def hammer(left, top, angle, scale):
    """A smith's hammer, its head at `left`, `top`, turned by `angle` degrees."""
    body = ('<rect x="-14" y="10" width="28" height="200" rx="8" fill="#9a6a3a" stroke="{0}" stroke-width="6"/>'
            '<rect x="-50" y="-30" width="100" height="44" rx="6" fill="{1}" stroke="{0}" stroke-width="7"/>').format(INK, IRON_DARK)
    return '<g transform="translate({0} {1}) rotate({2}) scale({3})">{4}</g>'.format(left, top, angle, scale, body)


def blade(left, top, length):
    """A sword standing point up in a rack: blade, cross-guard, grip and pommel."""
    return ('<polygon points="{0},{1} {2},{3} {2},{4} {5},{4} {5},{3}" fill="{6}" stroke="{7}" stroke-width="5"/>'
            '<rect x="{8}" y="{4}" width="70" height="16" fill="{9}" stroke="{7}" stroke-width="5"/>'
            '<rect x="{10}" y="{11}" width="16" height="60" fill="{12}" stroke="{7}" stroke-width="5"/>'
            '<circle cx="{0}" cy="{13}" r="12" fill="{9}" stroke="{7}" stroke-width="5"/>').format(
        left, top, left + 14, top + 40, top + length, left - 14, STEEL, INK, left - 35, '#b08a4a', left - 8, top + length + 16, WOOD, top + length + 86)


def round_shield(centre_x, centre_y, radius, colour):
    """A round wooden shield, rimmed and bossed with iron, hung on the wall."""
    return ('<circle cx="{0}" cy="{1}" r="{2}" fill="{3}" stroke="{4}" stroke-width="10"/>'
            '<circle cx="{0}" cy="{1}" r="{5:.0f}" fill="none" stroke="{6}" stroke-width="8"/>'
            '<line x1="{7:.0f}" y1="{1}" x2="{8:.0f}" y2="{1}" stroke="{9}" stroke-width="5"/>'
            '<circle cx="{0}" cy="{1}" r="{10:.0f}" fill="{11}" stroke="{4}" stroke-width="6"/>').format(
        centre_x, centre_y, radius, colour, INK, radius - 8, IRON, centre_x - radius + 14, centre_x + radius - 14, WOOD_DARK, radius * 0.28, IRON)


def kite_shield(left, top, width, colour):
    """A kite shield, broad at its top and pointed below, a pale band across it."""
    height = width * 1.5
    return ('<path d="M{0} {1} H{2} V{3:.0f} Q{2} {4:.0f} {5:.0f} {6:.0f} Q{0} {4:.0f} {0} {3:.0f} Z" fill="{7}" stroke="{8}" stroke-width="10"/>'
            '<path d="M{5:.0f} {1} V{6:.0f}" stroke="#e0c890" stroke-width="16"/>').format(
        left, top, left + width, top + height * 0.35, top + height * 0.75, left + width / 2, top + height, colour, INK)


def smithy_front(street):
    """Ironwright's smithy on the lane: a stone front, its wide forge door open on the fire, an anvil out on the cobbles,
    a chimney breathing smoke and a sign shaped like an anvil. `street` is the lane's own, laying a building on its cobbles."""
    stones = ''.join('<rect x="{0}" y="{1}" width="130" height="62" fill="#6a625a" stroke="#2a2420" stroke-width="6"/>'.format(
        360 + column * 140 - (row % 2) * 70, 268 + row * 70) for row in range(7) for column in range(7 if row % 2 == 0 else 8))
    chimney = ('<rect x="1010" y="60" width="110" height="170" fill="#5a524a" stroke="#2a2420" stroke-width="10"/>'
               '<circle cx="1060" cy="30" r="40" fill="#8a8494" opacity="0.5"/><circle cx="1110" cy="-10" r="54" fill="#8a8494" opacity="0.35"/>')
    forge_door = ('<path d="M600 760 L600 470 Q800 340 1000 470 L1000 760 Z" fill="#2a120a" stroke="{0}" stroke-width="14"/>'
                  '<rect x="660" y="610" width="280" height="150" fill="#5f5a54" stroke="#2a2724" stroke-width="8"/>'
                  '<ellipse cx="800" cy="612" rx="120" ry="22" fill="{1}"/><ellipse cx="800" cy="610" rx="80" ry="14" fill="{2}"/>'
                  '<path d="M720 606 q20 -70 40 -10 q20 -90 40 0 q20 -80 40 0 q16 -50 32 6" fill="{1}"/>'
                  '<path d="M750 606 q16 -44 32 -6 q16 -56 32 0 q14 -40 28 4" fill="{2}"/>').format(WOOD_DARK, EMBER, CANDLE)
    glow = forge_glow('front-glow', 800, 680, 330, 0.45)
    sign = ('<line x1="200" y1="300" x2="380" y2="300" stroke="{0}" stroke-width="10"/>'
            '<line x1="230" y1="300" x2="230" y2="350" stroke="{0}" stroke-width="4"/>'
            '<line x1="330" y1="300" x2="330" y2="350" stroke="{0}" stroke-width="4"/>'
            '<rect x="200" y="350" width="160" height="96" fill="#4a3220" stroke="{1}" stroke-width="6"/>').format(INK, WOOD_DARK)
    sign += anvil(218, 372, 0.42)
    shutters = ''.join('<rect x="{0}" y="470" width="120" height="150" fill="#2a1a0c" stroke="{1}" stroke-width="10"/>'
                       '<rect x="{2}" y="480" width="100" height="130" fill="{3}" opacity="0.55"/>'.format(left, WOOD_DARK, left + 10, EMBER)
                       for left in (430, 1050))
    return street('<polygon points="340,260 800,110 1260,260" fill="#3e3a40" stroke="#1c1a1e" stroke-width="10"/>' + chimney
                  + '<rect x="380" y="260" width="840" height="500" fill="#5a524a" stroke="#2a2420" stroke-width="10"/>'
                  + '<g clip-path="url(#front-wall)">' + stones + '</g>'
                  + '<defs><clipPath id="front-wall"><rect x="385" y="265" width="830" height="490"/></clipPath></defs>'
                  + shutters + glow + forge_door + anvil(1080, 660, 0.5) + hammer(1180, 644, -70, 0.42) + sign)


def smithy():
    """Inside the smithy: the forge glowing under its hood on the left, an anvil and its hammer in the middle, swords in
    a rack and shields on the right-hand wall, a quenching barrel by the fire."""
    wall = '<rect width="{0}" height="640" fill="#3a3430"/>'.format(WIDTH)
    stones = ''.join('<rect x="{0}" y="{1}" width="150" height="70" fill="#4a423c" stroke="#231e1a" stroke-width="6"/>'.format(
        column * 160 - (row % 2) * 80, row * 80) for row in range(8) for column in range(11 if row % 2 == 0 else 12))
    floor = ('<rect y="640" width="{0}" height="{1}" fill="#2a2420"/>'.format(WIDTH, HEIGHT - 640)
             + ''.join('<line x1="0" y1="{0}" x2="{1}" y2="{0}" stroke="#16120f" stroke-width="5"/>'.format(down, WIDTH) for down in (700, 780, 870)))
    beam = '<rect y="0" width="{0}" height="56" fill="{1}" stroke="#140c08" stroke-width="8"/>'.format(WIDTH, WOOD_DARK)
    hood = polygon([(150, 120), (510, 120), (580, 340), (80, 340)], '#4a4540', 'stroke="#1a1816" stroke-width="10"')
    hearth = ('<rect x="60" y="340" width="540" height="300" fill="#5f5a54" stroke="#2a2724" stroke-width="10"/>'
              '<path d="M120 640 V450 Q330 380 540 450 V640 Z" fill="#1a0c06" stroke="#2a2724" stroke-width="10"/>'
              '<ellipse cx="330" cy="600" rx="190" ry="46" fill="{0}"/><ellipse cx="330" cy="596" rx="130" ry="30" fill="{1}"/>'
              '<path d="M220 590 q30 -100 60 -20 q30 -130 60 -10 q30 -110 60 0 q20 -70 40 10" fill="{0}"/>'
              '<path d="M260 590 q20 -60 40 -10 q20 -80 40 0 q20 -60 40 0" fill="{1}"/>').format(EMBER, CANDLE)
    glow = forge_glow('forge-glow', 330, 560, 620, 0.5)
    bellows = ('<path d="M600 540 L700 500 L700 620 Z" fill="#5a3a20" stroke="{0}" stroke-width="8"/>'
               '<rect x="560" y="560" width="50" height="22" fill="{1}" stroke="{0}" stroke-width="5"/>').format(WOOD_DARK, IRON_DARK)
    barrel = ('<rect x="40" y="680" width="150" height="180" rx="14" fill="{0}" stroke="{1}" stroke-width="8"/>'
              '<line x1="40" y1="720" x2="190" y2="720" stroke="{2}" stroke-width="10"/>'
              '<line x1="40" y1="820" x2="190" y2="820" stroke="{2}" stroke-width="10"/>'
              '<ellipse cx="115" cy="682" rx="70" ry="14" fill="#26303a"/>').format(WOOD, WOOD_DARK, IRON_DARK)
    tongs = ('<line x1="700" y1="200" x2="700" y2="230" stroke="{0}" stroke-width="6"/>'
             '<path d="M680 230 L694 410 M720 230 L706 410" stroke="{1}" stroke-width="10" stroke-linecap="round"/>').format(INK, IRON_DARK)
    rack = ('<rect x="900" y="200" width="420" height="22" fill="{0}" stroke="{1}" stroke-width="6"/>'
            '<rect x="900" y="560" width="420" height="40" fill="{0}" stroke="{1}" stroke-width="6"/>').format(WOOD, WOOD_DARK)
    swords = ''.join(blade(left, 230, 230) for left in (960, 1050, 1140, 1230))
    shields = round_shield(1440, 230, 100, '#7a3b2a') + kite_shield(1380, 370, 120, '#3e4a5a') + round_shield(1480, 760, 90, '#5a4a2a')
    anvil_shadow = '<ellipse cx="820" cy="840" rx="340" ry="40" fill="#000" opacity="0.4"/>'
    return full_stage(wall + stones + beam + floor + glow + hood + hearth + bellows + barrel + rack + swords + tongs + shields
                      + anvil_shadow + anvil(640, 570, 1.25) + hammer(900, 545, 64, 0.9)
                      + '<rect x="700" y="555" width="120" height="20" rx="8" fill="{0}"/>'.format(EMBER))


def gear_picture(body):
    """A square picture of a piece of gear on a dark plate, in a thin bronze frame like the foes' card."""
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="{0}" height="{0}" viewBox="0 0 {0} {0}">'
            '<rect x="6" y="6" width="288" height="288" rx="18" fill="#241a14" stroke="#8a5a2a" stroke-width="12"/>'
            '<rect x="22" y="22" width="256" height="256" rx="10" fill="none" stroke="#3a2410" stroke-width="4"/>'
            '{1}</svg>').format(GEAR_SIZE, body)


def gear_sword():
    return gear_picture('<g transform="rotate(45 150 150)">' + blade(150, 30, 150) + '</g>')


def gear_axe():
    return gear_picture('<rect x="140" y="50" width="22" height="210" rx="8" fill="#9a6a3a" stroke="{0}" stroke-width="6"/>'
                        '<path d="M162 66 Q240 50 250 70 Q262 130 250 180 Q240 196 162 150 Z" fill="{1}" stroke="{0}" stroke-width="7"/>'
                        '<path d="M140 80 Q100 92 96 110 Q100 128 140 134 Z" fill="{2}" stroke="{0}" stroke-width="6"/>'
                        '<path d="M244 76 Q256 125 244 174" stroke="{3}" stroke-width="5" fill="none"/>'.format(INK, IRON, IRON_DARK, '#eef2f6'))


def gear_shield():
    return gear_picture(round_shield(150, 150, 105, '#7a3b2a'))


def gear_mail():
    """A mail coat: a short-sleeved shirt of iron rings, drawn as rows of small circles."""
    coat = 'M90 60 L130 50 Q150 68 170 50 L210 60 L262 110 L232 140 L210 120 L210 250 H90 V120 L68 140 L38 110 Z'
    rings = ''.join('<circle cx="{0}" cy="{1}" r="7" fill="none" stroke="{2}" stroke-width="3"/>'.format(
        across + (row % 2) * 7, 80 + row * 12, IRON_DARK) for row in range(15) for across in range(48, 260, 14))
    return gear_picture('<defs><clipPath id="coat"><path d="{0}"/></clipPath></defs><path d="{0}" fill="{1}"/>'
                        '<g clip-path="url(#coat)">{2}</g><path d="{0}" fill="none" stroke="{3}" stroke-width="7" stroke-linejoin="round"/>'.format(
                            coat, IRON, rings, INK))


def gear_jerkin():
    """A leather jerkin: sleeveless, laced at the front, stitched along its edges."""
    return gear_picture('<path d="M96 60 L130 50 Q150 80 170 50 L204 60 L224 120 L212 250 H88 L76 120 Z" fill="#8a5a32" stroke="{0}" stroke-width="7"'
                        ' stroke-linejoin="round"/><path d="M150 80 V250" stroke="#4a2c14" stroke-width="6"/>'
                        '<path d="M88 236 H212" stroke="#4a2c14" stroke-width="10"/>'
                        '{1}'.format(INK, ''.join('<path d="M138 {0} L162 {1} M162 {0} L138 {1}" stroke="#e0c890" stroke-width="4"/>'.format(down, down + 18)
                                                  for down in (96, 130, 164, 198))))


def gear_lantern():
    return gear_picture(('<circle cx="150" cy="170" r="110" fill="{0}" opacity="0.18"/>'
                         '<path d="M120 60 Q150 20 180 60" stroke="{1}" stroke-width="8" fill="none"/>'
                         '<rect x="110" y="60" width="80" height="24" fill="{2}" stroke="{1}" stroke-width="6"/>'
                         '<polygon points="110,84 190,84 204,220 96,220" fill="{0}" stroke="{1}" stroke-width="8"/>'
                         '<line x1="150" y1="84" x2="150" y2="220" stroke="{1}" stroke-width="6"/>'
                         '<rect x="90" y="220" width="120" height="26" fill="{2}" stroke="{1}" stroke-width="6"/>'
                         '<ellipse cx="150" cy="160" rx="12" ry="22" fill="#fff4d0"/>').format(CANDLE, INK, IRON_DARK))


def gear_pole():
    """A polearm: a long haft with a spear point and a hooked blade."""
    return gear_picture(('<g transform="rotate(35 150 150)"><rect x="142" y="80" width="16" height="200" rx="6" fill="#9a6a3a" stroke="{0}" stroke-width="6"/>'
                         '<polygon points="150,20 166,70 158,96 142,96 134,70" fill="{1}" stroke="{0}" stroke-width="6"/>'
                         '<path d="M158 92 Q210 96 214 140 Q190 120 158 124 Z" fill="{2}" stroke="{0}" stroke-width="6"/>'
                         '<path d="M142 100 L116 84 L120 112 L142 116 Z" fill="{2}" stroke="{0}" stroke-width="5"/></g>').format(INK, STEEL, IRON))


def gear():
    """A picture per family of gear, named `gear-<family>.svg`, for the grid of the smithy's stock."""
    return {'gear-{0}.svg'.format(name): draw() for name, draw in (('sword', gear_sword), ('axe', gear_axe), ('shield', gear_shield), ('mail', gear_mail),
                                                                   ('jerkin', gear_jerkin), ('lantern', gear_lantern), ('pole', gear_pole))}


def main():
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)

    def plain_street(body):
        """A stand-in for the lane's street, for a look at the smithy alone: a plain sky over the cobbles."""
        return full_stage('<rect width="{0}" height="{1}" fill="#3b2f4a"/><rect y="760" width="{0}" height="140" fill="#2e2b28"/>{2}'.format(
            WIDTH, HEIGHT, body))

    for name, content in {'shopfront-smithy.svg': smithy_front(plain_street), 'smithy.svg': smithy(), **gear()}.items():
        (folder / name).write_text(content)


if __name__ == '__main__':
    main()
