"""Candlewick Lane and its shopfronts, drawn for `candlewick_assets.py`: the lane at dusk, its lamp dark as the moths
left it (`lane.svg`), the lane at dawn as the party climbs out (`lane-dawn.svg`) and once the lamplighter has lit its lamp
again (`lane-dawn-lit.svg`), the chandlery's front (`shopfront-chandler.svg`), the Lantern inn (`shopfront-inn.svg`) and
the way down (`shopfront-door.svg`), bolted until Hesper hands over the key (`trapdoor-bolted.svg`).

`street(body)` lays a building on the lane's sky and cobbles; the smithy's front, drawn in `candlewick_smithy.py`,
stands on it too. A building's `body` carries its own gradients, named with a prefix apart from the street's.
"""
from dungeon_views import HEIGHT, WIDTH, full_stage, polygon
from gradients import Defs, shine

CANDLE = '#ffcf7a'
TIMBER = '#3a2414'
OUTLINE = '#1a100a'
ROAD_TOP = 760


def lane_sky(defs):
    """The dusk sky, deep blue above and rose at the rooftops, and a pale moon in its haze."""
    dusk = defs.bands('dusk', [(0, '#141a3a'), (0.55, '#4a3a5e'), (0.85, '#a0607a'), (1, '#d8805a')])
    moon = defs.radial('moon', '#fffdf0', '#d8ccaa', 0.4, 0.35, 0.7)
    haze = defs.halo('moon-haze', '#f4ecd0', 0.35)
    return ('<rect width="{0}" height="{1}" fill="{2}"/><circle cx="1320" cy="130" r="130" fill="{3}"/>'
            '<circle cx="1320" cy="130" r="46" fill="{4}"/>').format(WIDTH, HEIGHT, dusk, haze, moon)


def dawn_sky(defs):
    """The sky at first light: pale blue above, warming to gold behind the rooftops, the moon fading into it."""
    dawn = defs.bands('dawn', [(0, '#4a6a9a'), (0.45, '#9ab0c8'), (0.75, '#f0c8a0'), (1, '#ffd890')])
    moon = defs.radial('dawn-moon', '#ffffff', '#e8e4dc', 0.4, 0.35, 0.7)
    sun = defs.halo('sunrise', '#fff0b0', 0.8)
    return ('<rect width="{0}" height="{1}" fill="{2}"/><ellipse cx="560" cy="460" rx="700" ry="320" fill="{3}"/>'
            '<circle cx="1320" cy="130" r="46" fill="{4}" opacity="0.45"/>').format(WIDTH, HEIGHT, dawn, sun, moon)


def cobbles(defs):
    """The road: rows of round cobbles, each catching the light on its top."""
    road = defs.linear('road', '#24211e', '#3a3632')
    stone = defs.radial('cobble', '#8a847a', '#34302c', 0.4, 0.3, 0.75)
    stones = ''.join('<ellipse cx="{0}" cy="{1}" rx="36" ry="12" fill="{2}" stroke="#1c1a18" stroke-width="2"/>'.format(
        column * 90 + (row % 2) * 45, 790 + row * 34, stone) for row in range(4) for column in range(19))
    return '<rect y="{0}" width="{1}" height="{2}" fill="{3}"/>{4}'.format(ROAD_TOP, WIDTH, HEIGHT - ROAD_TOP, road, stones)


def street(body):
    """A building of Candlewick Lane at dusk, on its cobbles."""
    defs = Defs('street-')
    sky, road = lane_sky(defs), cobbles(defs)
    return full_stage(defs.svg() + sky + road + body)


def window(defs, left, top, width, height, lit=True):
    """A window in its timber frame, lit warm from inside and spilling a glow, or dark; a cross of glazing bars and a sill."""
    glass = defs.radial('lit-glass', '#fff4c8', '#e8963a', 0.5, 0.6, 0.8) if lit else defs.radial('dark-glass', '#3e3850', '#121018', 0.4, 0.3, 0.8)
    sill = defs.linear('sill', '#8a6040', '#3a2414')
    glow = ''
    if lit:
        glow = '<ellipse cx="{0}" cy="{1}" rx="{2}" ry="{3}" fill="{4}"/>'.format(
            left + width / 2, top + height / 2, width * 1.1, height * 0.9, defs.halo('window-glow', CANDLE, 0.45))
    return glow + ('<rect x="{0}" y="{1}" width="{2}" height="{3}" fill="{4}" stroke="{5}" stroke-width="8"/>'
                   '<line x1="{6}" y1="{1}" x2="{6}" y2="{7}" stroke="{5}" stroke-width="6"/>'
                   '<line x1="{0}" y1="{8}" x2="{9}" y2="{8}" stroke="{5}" stroke-width="5"/>'
                   '<rect x="{10}" y="{7}" width="{11}" height="12" rx="3" fill="{12}" stroke="{5}" stroke-width="3"/>').format(
        left, top, width, height, glass, TIMBER, left + width / 2, top + height, top + height * 0.45, left + width, left - 8, width + 16, sill)


def house(defs, index, left, width, height, roof):
    """A timber-framed house of the lane, its plaster darkening towards the street, a tiled roof, two windows."""
    top = ROAD_TOP - height
    plaster = defs.linear('plaster-{0}'.format(index % 3), ('#9a7a56', '#88705e', '#a08058')[index % 3], ('#5a4430', '#4a3c34', '#5e4630')[index % 3])
    tiles = defs.linear('roof-{0}'.format(index), roof, '#140c08')
    beam = defs.linear('beam', '#5a3a22', '#24150a', 1, 0)
    frame = ''.join('<rect x="{0}" y="{1}" width="14" height="{2}" fill="{3}"/>'.format(across, top, height, beam) for across in (left, left + width - 14))
    floor_beam = '<rect x="{0}" y="{1}" width="{2}" height="14" fill="{3}"/>'.format(left, top + height * 0.48, width, beam)
    rows = ''.join('<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{1:.1f}" stroke="#140c08" stroke-width="3" opacity="0.6"/>'.format(
        left - 20 + (width / 2 + 20) * share, top - 140 * share, left + width + 20 - (width / 2 + 20) * share) for share in (0.25, 0.5, 0.75))
    return ('<rect x="{0}" y="{1}" width="{2}" height="{3}" fill="{4}" stroke="{5}" stroke-width="8"/>'.format(left, top, width, height, plaster, OUTLINE)
            + frame + floor_beam
            + polygon([(left - 20, top), (left + width / 2, top - 140), (left + width + 20, top)], tiles, 'stroke="{0}" stroke-width="8"'.format(OUTLINE))
            + rows + window(defs, left + 50, top + 80, 90, 110, index % 2 == 0) + window(defs, left + width - 140, top + 80, 90, 110, True))


def lamp_post(defs, across, lit=True):
    """An iron lamp post, its lantern lit and its glow wide on the dusk, or dark, its cold glass catching the sky."""
    post = defs.linear('post', '#5a5e66', '#141416', 1, 0)
    if lit:
        glass = defs.radial('lamp-glass', '#fffbe0', '#f0a040', 0.5, 0.55, 0.7)
        glow = defs.halo('lamp-glow', CANDLE, 0.7)
    else:
        glass = defs.radial('dark-lamp-glass', '#6a6a80', '#16141c', 0.4, 0.3, 0.8)
        glow = 'none'
    return ('<circle cx="{0}" cy="410" r="220" fill="{1}"/>'
            '<rect x="{2}" y="420" width="16" height="340" fill="{3}"/><rect x="{4}" y="740" width="44" height="20" rx="4" fill="{3}"/>'
            '<rect x="{5}" y="380" width="60" height="60" rx="4" fill="{6}" stroke="#1d1d1d" stroke-width="8"/>'
            '<path d="M{7} 380 l38 -26 l38 26 Z" fill="{3}" stroke="#1d1d1d" stroke-width="4"/>{8}').format(
        across, glow, across - 8, post, across - 22, across - 30, glass, across - 38, shine(across - 14, 396, 6, 12, 0, 0.6))


def lane(dawn=False, lit=False):
    """
    Candlewick Lane: timber houses leaning over the cobbles, their windows lit, a lamp post. At dusk unless `dawn`, its
    lamp dark unless `lit`.
    """
    defs = Defs('lane-')
    sky = dawn_sky(defs) if dawn else lane_sky(defs)
    houses = ''.join(house(defs, index, left, width, height, roof) for index, (left, width, height, roof) in enumerate(
        ((0, 330, 420, '#6a3a2e'), (330, 300, 470, '#54405a'), (630, 360, 440, '#7a4430'), (990, 290, 490, '#545040'), (1280, 320, 430, '#6a3a2e'))))
    road, lamp = cobbles(defs), lamp_post(defs, 1188, lit)
    return full_stage(defs.svg() + sky + houses + road + lamp)


def candle(defs, left, bottom, height, width=22):
    """A lit candle standing on `bottom`: a cream stick, shaded round, its flame and a glow."""
    wax = defs.bands('wax', [(0, '#c8b890'), (0.35, '#fffaf0'), (1, '#b8a880')], 1, 0)
    flame = defs.radial('flame', '#fffbe0', '#ff9a30', 0.5, 0.65, 0.7)
    glow = defs.halo('flame-glow', CANDLE, 0.5)
    centre_x, flame_y = left + width / 2, bottom - height - 14
    return ('<circle cx="{0}" cy="{1}" r="40" fill="{2}"/>'
            '<rect x="{3}" y="{4}" width="{5}" height="{6}" rx="3" fill="{7}" stroke="#3a2a1a" stroke-width="3"/>'
            '<ellipse cx="{0}" cy="{1}" rx="8" ry="14" fill="{8}"/>').format(centre_x, flame_y, glow, left, bottom - height, width, height, wax, flame)


def plank_door(defs, left, top, width, height):
    """A door of upright planks with a brass knob."""
    wood = defs.bands('door-plank', [(0, '#2e1a0c'), (0.4, '#6a4424'), (1, '#3a2210')], 1, 0)
    knob = defs.radial('knob', '#fff0c0', '#8a6a2a', 0.35, 0.3, 0.7)
    planks = ''.join('<rect x="{0:.1f}" y="{1}" width="{2:.1f}" height="{3}" fill="{4}"/>'.format(left + width * share, top, width / 3, height, wood)
                     for share in (0, 1 / 3, 2 / 3))
    return (planks + '<rect x="{0}" y="{1}" width="{2}" height="{3}" fill="none" stroke="#2e1d10" stroke-width="10"/>'
            '<circle cx="{4}" cy="{5}" r="11" fill="{6}" stroke="#2e1d10" stroke-width="3"/>').format(
        left, top, width, height, left + width - 30, top + height * 0.53, knob)


def chandler():
    """Hesper's chandlery: a timber front, candles lit in its windows, a hanging sign shaped like a candle."""
    defs = Defs('chandler-')
    roof = defs.linear('roof', '#8a3e2c', '#3a1610')
    front = defs.linear('front', '#9a7650', '#4e3420')
    shop_window = defs.radial('shop-window', '#5a3a18', '#160c04', 0.5, 0.8, 0.9)
    candles = ''.join(candle(defs, left, 590, 90) for left in (480, 540, 600, 1000, 1060, 1120))
    sign = ('<line x1="1220" y1="300" x2="1360" y2="300" stroke="#1d1d1d" stroke-width="10"/><line x1="1340" y1="300" x2="1340" y2="340" stroke="#1d1d1d" stroke-width="4"/>'
            + candle(defs, 1322, 460, 110, 36))
    body = ('<polygon points="340,260 800,80 1260,260" fill="{0}" stroke="#2e1d10" stroke-width="10"/>'
            '<rect x="380" y="260" width="840" height="500" fill="{1}" stroke="#2e1d10" stroke-width="10"/>'
            '<rect x="440" y="440" width="230" height="200" fill="{2}" stroke="#2e1d10" stroke-width="10"/>'
            '<rect x="930" y="440" width="230" height="200" fill="{2}" stroke="#2e1d10" stroke-width="10"/>').format(roof, front, shop_window)
    return street(defs.svg() + body + candles + plank_door(defs, 710, 440, 180, 320) + sign)


def inn():
    """The Lantern inn: two storeys of plaster and beams, a warm doorway and a lantern hung over it."""
    defs = Defs('inn-')
    slate = defs.linear('slate', '#5a6a80', '#1c222a')
    plaster = defs.linear('plaster', '#efe2c4', '#a8987a')
    beam = defs.linear('beam', '#5a3a22', '#24150a', 1, 0)
    doorway = defs.radial('doorway', '#fff4c8', '#e08a30', 0.5, 0.7, 0.8)
    glass = defs.radial('lantern-glass', '#fffbe0', '#f0a040', 0.5, 0.55, 0.7)
    beams = ''.join('<rect x="{0}" y="200" width="18" height="560" fill="{1}"/>'.format(left - 9, beam) for left in (330, 560, 1040, 1270))
    lantern = ('<circle cx="800" cy="300" r="200" fill="{0}"/><line x1="800" y1="200" x2="800" y2="260" stroke="#1d1d1d" stroke-width="6"/>'
               '<polygon points="770,260 830,260 845,340 755,340" fill="{1}" stroke="#1d1d1d" stroke-width="8"/>{2}').format(
        defs.halo('lantern-glow', CANDLE, 0.55), glass, shine(780, 290, 6, 16, 10, 0.6))
    spill = '<ellipse cx="800" cy="770" rx="220" ry="40" fill="{0}"/>'.format(defs.halo('door-spill', CANDLE, 0.5))
    windows = ''.join(window(defs, left, top, 120, 140) for left in (400, 1080) for top in (260, 540))
    return street(defs.svg() + '<polygon points="280,200 800,40 1320,200" fill="{0}" stroke="#1c222a" stroke-width="10"/>'.format(slate)
                  + '<rect x="320" y="200" width="960" height="560" fill="{0}" stroke="{1}" stroke-width="12"/>'.format(plaster, TIMBER)
                  + '<rect x="320" y="461" width="960" height="18" fill="{0}"/>'.format(beam) + beams + windows
                  + '<path d="M700 760 L700 540 Q800 460 900 540 L900 760 Z" fill="{0}" stroke="{1}" stroke-width="12"/>'.format(doorway, TIMBER)
                  + spill + lantern)


def bolted_hatch(defs):
    """The trapdoor shut over the steps in the arch, an iron bar across it held by a padlock."""
    planks = defs.bands('shut-planks', [(0, '#3a2412'), (0.5, '#7a5030'), (1, '#3a2412')], 1, 0)
    iron = defs.linear('bar', '#8a9098', '#1d1d1d')
    brass = defs.radial('padlock', '#fff0c0', '#8a6a2a', 0.35, 0.3, 0.8)
    hatch = '<polygon points="610,760 990,760 950,560 650,560" fill="{0}" stroke="#24150a" stroke-width="10"/>'.format(planks)
    seams = ''.join('<line x1="{0}" y1="760" x2="{1}" y2="560" stroke="#24150a" stroke-width="6"/>'.format(foot, head)
                    for foot, head in ((737, 750), (863, 850)))
    bands = ''.join('<polygon points="{0},{1} {2},{1} {3},{4} {5},{4}" fill="{6}"/>'.format(left_foot, top, right_foot, right_head, top + 18, left_head, iron)
                    for left_foot, right_foot, left_head, right_head, top in ((636, 964, 638, 962, 590), (624, 976, 626, 974, 700)))
    bar = ('<rect x="560" y="636" width="480" height="30" rx="6" fill="{0}" stroke="#0e0e10" stroke-width="5"/>'
           '<rect x="570" y="626" width="40" height="50" rx="4" fill="#2a2c30"/><rect x="990" y="626" width="40" height="50" rx="4" fill="#2a2c30"/>').format(iron)
    padlock = ('<path d="M770 680 L770 650 Q800 610 830 650 L830 680" stroke="#4a4e56" stroke-width="12" fill="none"/>'
               '<rect x="750" y="672" width="100" height="84" rx="12" fill="{0}" stroke="#3a2a10" stroke-width="6"/>'
               '<circle cx="800" cy="704" r="10" fill="#2a1a08"/><rect x="795" y="708" width="10" height="26" fill="#2a1a08"/>{1}').format(
        brass, shine(772, 690, 12, 7, -25, 0.6))
    return hatch + seams + bands + bar + padlock


def undercroft_door(bolted=False):
    """
    The way down: a low stone arch behind the chandlery, its steps sinking into the dark, a trapdoor raised; or, while
    `bolted`, the trapdoor shut over the steps, barred and padlocked.
    """
    defs = Defs('way-down-')
    stone = defs.radial('stone', '#8a847c', '#3e3a36', 0.35, 0.3, 0.8)
    dark = defs.radial('arch', '#1a1612', '#050403', 0.5, 0.2, 0.8)
    step = defs.linear('step', '#5a554e', '#24211e')
    trapdoor = defs.bands('trapdoor', [(0, '#3a2412'), (0.5, '#7a5030'), (1, '#3a2412')], 1, 0)
    iron = defs.linear('iron', '#8a9098', '#1d1d1d')
    stones = ''.join('<rect x="{0}" y="{1}" width="150" height="70" rx="6" fill="{2}" stroke="#2a2724" stroke-width="6"/>'.format(
        320 + column * 160 - (row % 2) * 80, 300 + row * 76, stone) for row in range(6) for column in range(7 if row % 2 == 0 else 8))
    steps = ''.join('<rect x="{0}" y="{1}" width="{2}" height="40" fill="{3}" opacity="{4}"/>'.format(
        640 + index * 14, 560 + index * 50, 320 - index * 28, step, 1 - index * 0.22) for index in range(4))
    wall = ('<defs><clipPath id="way-down-wall"><rect x="300" y="290" width="1000" height="470"/></clipPath></defs>'
            '<rect x="300" y="290" width="1000" height="470" fill="#2a2724"/><g clip-path="url(#way-down-wall)">{0}</g>').format(stones)
    arch = '<path d="M600 760 L600 520 Q800 360 1000 520 L1000 760 Z" fill="{0}" stroke="#2a2724" stroke-width="14"/>'.format(dark)
    if bolted:
        hatch = bolted_hatch(defs)
        return street(defs.svg() + wall + arch + hatch)
    return street(defs.svg() + wall + arch + steps
                  + '<polygon points="1000,520 1130,430 1130,700 1000,760" fill="{0}" stroke="#24150a" stroke-width="8"/>'.format(trapdoor)
                  + '<polygon points="1000,560 1130,480 1130,500 1000,580" fill="{0}"/>'.format(iron)
                  + '<polygon points="1000,700 1130,640 1130,660 1000,720" fill="{0}"/>'.format(iron)
                  + '<rect x="1060" y="560" width="40" height="14" fill="{0}"/>'.format(iron))
