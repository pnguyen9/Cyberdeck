"""The party and the foes of the Candlewick Undercroft, drawn for `candlewick_assets.py`.

`party()` gives the four members' cards, each a portrait, its `attack` pose and its `down` pose, and Corin wrapped in
moth silk; `foes()` the wax rat, the wax moth and the Moth Mother, each an idle picture that loops (an SVG animation,
played by the browser in any picture) and its `attack` pose. Every shape is shaded by a gradient of its own, a dark
outline around it and a shine on what is round or polished.

The engine measures a picture's drawn box once, from a still copy, its first frame, and hugs that box with a frame:
an idle loop starts at its widest and stays inside it, the rat's tail curling in over its back, the moths dipping
towards the shadow they cast.
"""
from gradients import Defs, shine, tone

PORTRAIT = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="480" viewBox="0 0 400 480">{0}</svg>'
# Where each foe is drawn, as left, top, width and height, the idle and attack poses alike: close around the creature
# and its shadow, so that the frame laid on it and the target's rectangle hug it.
RAT_BOX = (-50, 200, 760, 610)
MOTH_BOX = (0, 150, 640, 510)
MOTHER_BOX = (-30, 120, 700, 620)
GREY = ('<defs><filter id="grey"><feColorMatrix type="saturate" values="0.1"/></filter></defs>')
INK = '#2a1a10'
STEEL = ('#f4f7fb', '#6a747e')
BRASS = ('#fff0b0', '#8a6420')


def looping(attribute_type, values, duration, body, centre=None):
    """`body` moved in a loop: an SVG `animateTransform` of that type through `values`, around `centre` for a scale."""
    animation = '<animateTransform attributeName="transform" type="{0}" values="{1}" dur="{2}s" repeatCount="indefinite"/>'.format(
        attribute_type, values, duration)
    if centre is None:
        return '<g>{0}{1}</g>'.format(animation, body)
    return '<g transform="translate({0} {1})"><g>{2}<g transform="translate({3} {4})">{5}</g></g></g>'.format(
        centre[0], centre[1], animation, -centre[0], -centre[1], body)


def slash(left, top, flip=False):
    """Three white arcs: a blow landing."""
    direction = -1 if flip else 1
    return ''.join('<path d="M{0} {1} q{2} {3} {4} {5}" stroke="#fff8e0" stroke-width="{6}" fill="none" stroke-linecap="round" opacity="0.9"/>'.format(
        left + offset * direction, top + offset, 60 * direction, -20, 120 * direction, 60, 12 - index * 3) for index, offset in enumerate((0, 30, 60)))


def cloth(defs, name, colour):
    """A soft fabric or leather: lit from above, its folds darker below."""
    return defs.radial(name, tone(colour, 1.35), tone(colour, 0.6), 0.45, 0.15, 0.95)


def metal(defs, name='steel', colours=STEEL):
    """Polished metal, bright where it faces the light."""
    return defs.linear(name, colours[0], colours[1], 1, 1)


# ------------------------------------------------------------------------------------- the party

SMILE = '<path d="M180 270 q20 12 40 0" stroke="#8a3a2a" stroke-width="5" fill="none"/>'
OVAL = '<ellipse cx="200" cy="220" rx="76" ry="88" fill="{0}" stroke="{1}" stroke-width="4"/>'
SQUARE_JAW = '<path d="M124 204 Q124 132 200 132 Q276 132 276 204 L272 262 Q262 302 200 310 Q138 302 128 262 Z" fill="{0}" stroke="{1}" stroke-width="4"/>'


def face(defs, eyes_closed=False, shape=OVAL, mouth=SMILE):
    """A face of the given `shape` (an oval or a square jaw) with its `mouth`, its eyes open or closed, rosy cheeks."""
    skin = defs.radial('skin', '#fbdcc0', '#cf9474', 0.42, 0.35, 0.8)
    neck = defs.linear('neck', '#b8805e', '#e2b090')
    blush = defs.halo('blush', '#e8786a', 0.5)
    if eyes_closed:
        eyes = ('<path d="M160 228 q12 8 24 0" stroke="{0}" stroke-width="5" fill="none"/>'
                '<path d="M216 228 q12 8 24 0" stroke="{0}" stroke-width="5" fill="none"/>').format(INK)
    else:
        eyes = ''.join('<ellipse cx="{0}" cy="226" rx="9" ry="12" fill="{1}"/><circle cx="{2}" cy="221" r="3" fill="#fff"/>'.format(
            across, INK, across + 3) for across in (172, 228))
    cheeks = ''.join('<ellipse cx="{0}" cy="256" rx="22" ry="14" fill="{1}"/>'.format(across, blush) for across in (152, 248))
    return '<rect x="176" y="270" width="48" height="60" fill="{0}"/>{1}{2}{3}{4}{5}'.format(
        neck, shape.format(skin, INK), cheeks, eyes, mouth, shine(170, 170, 22, 10, -15, 0.25))


def shoulders(defs, colour):
    return '<path d="M30 480 Q40 330 200 318 Q360 330 370 480 Z" fill="{0}" stroke="{1}" stroke-width="5"/>'.format(cloth(defs, 'shoulders', colour), INK)


def brows(colour, left, right):
    """Two thick brows, each a line from its outer end to its inner end, as `(x1, y1, x2, y2)`."""
    return ''.join('<path d="M{0} {1} L{2} {3}" stroke="{4}" stroke-width="9" stroke-linecap="round"/>'.format(*ends, colour) for ends in (left, right))


def lantern(defs):
    """Wren's lantern, its glass lit and its glow on the air around it."""
    glass = defs.radial('lantern-glass', '#fffbe0', '#f0a040', 0.5, 0.55, 0.7)
    return ('<circle cx="90" cy="392" r="80" fill="{1}"/><line x1="90" y1="330" x2="90" y2="360" stroke="{0}" stroke-width="5"/>'
            '<rect x="66" y="360" width="48" height="66" rx="6" fill="{2}" stroke="{0}" stroke-width="6"/>'
            '<ellipse cx="90" cy="392" rx="8" ry="14" fill="#fff4c0"/>{3}').format(INK, defs.halo('lantern-glow', '#ffcf7a', 0.6), glass, shine(78, 376, 4, 10, 0, 0.7))


def wren(defs, pose):
    """Wren, the chandler's apprentice: a young man, his green hood down on his shoulders, short auburn hair, the lantern
    in hand, a knife for close work."""
    hood = '<path d="M78 362 Q66 246 132 228 Q200 250 268 228 Q334 246 322 362 Z" fill="{0}" stroke="{1}" stroke-width="5"/>'.format(
        cloth(defs, 'hood', '#3f6a3a'), INK)
    tunic = '<path d="M174 326 L200 380 L226 326 Z" fill="{0}" stroke="{1}" stroke-width="4"/>'.format(cloth(defs, 'tunic', '#2f5a2c'), INK)
    hair = ('<path d="M122 210 Q116 120 200 114 Q284 120 278 210 L264 170 L248 184 L234 156 L214 178 L196 152 L176 178 L158 158 L142 186 Z" '
            'fill="{0}" stroke="{1}" stroke-width="3"/>').format(defs.linear('hair', '#d0703c', '#7a3418'), INK)
    knife = ''
    if pose == 'attack':
        knife = ('<path d="M300 420 L330 300" stroke="{0}" stroke-width="12" stroke-linecap="round"/>'
                 '<rect x="290" y="410" width="22" height="44" rx="4" fill="{1}" transform="rotate(14 300 430)"/>').format(
            metal(defs), cloth(defs, 'grip', '#5a3a20')) + slash(250, 120)
    mouth = '<path d="M182 274 q18 6 36 -2" stroke="#8a3a2a" stroke-width="5" fill="none"/>'
    features = face(defs, pose == 'down', SQUARE_JAW, mouth) + brows('#6a2e14', (154, 204, 188, 200), (246, 204, 212, 200))
    return hood + shoulders(defs, '#4a7a44') + tunic + features + hair + lantern(defs) + knife


def bryn(defs, pose):
    """Bryn of the lane watch: a dark braid, steel on her shoulders, a round shield and a sword."""
    dark_hair = defs.radial('dark-hair', '#5a4038', '#1a1210', 0.4, 0.3, 0.8)
    braid = ''.join('<ellipse cx="292" cy="{0}" rx="16" ry="20" fill="{1}"/>'.format(top, dark_hair) for top in (250, 286, 322))
    hair = '<path d="M124 210 Q124 120 200 116 Q276 120 276 210 Q260 150 200 150 Q140 150 124 210 Z" fill="{0}"/>'.format(dark_hair)
    pauldron = defs.radial('pauldron', '#eef2f6', '#5a646e', 0.4, 0.3, 0.8)
    steel = ''.join('<ellipse cx="{0}" cy="370" rx="70" ry="46" fill="{1}" stroke="{2}" stroke-width="5"/>{3}'.format(
        across, pauldron, INK, shine(across - 20, 352, 22, 8, -10, 0.6)) for across in (88, 312))
    shield = ('<circle cx="330" cy="450" r="90" fill="{0}" stroke="{1}" stroke-width="12"/>'
              '<circle cx="330" cy="450" r="20" fill="{2}"/>{3}').format(
        defs.radial('shield', '#b84a3a', '#4a1810', 0.4, 0.35, 0.8), metal(defs, 'rim', BRASS), defs.radial('boss', '#fff0b0', '#8a6420', 0.35, 0.3, 0.8),
        shine(310, 430, 6, 4, 0, 0.8))
    sword = ''
    if pose == 'attack':
        sword = ('<path d="M80 470 L40 150" stroke="{0}" stroke-width="18" stroke-linecap="round"/>'
                 '<rect x="40" y="430" width="90" height="16" rx="4" fill="{1}" transform="rotate(-7 85 438)"/>').format(
            metal(defs), metal(defs, 'guard', BRASS)) + slash(60, 90)
    return braid + shoulders(defs, '#4a4f5a') + steel + face(defs, pose == 'down') + hair + shield + sword


def war_axe(defs, pose):
    """Garran's war-axe: over his shoulder at rest, swung down in a strike."""
    axe = ('<path d="M330 480 L330 90" stroke="{1}" stroke-width="16" stroke-linecap="round"/>'
           '<path d="M330 100 Q392 84 404 150 Q370 140 330 160 Z" fill="{2}" stroke="{0}" stroke-width="5"/>'
           '<path d="M330 112 Q290 112 284 140 Q300 136 330 146 Z" fill="{2}" stroke="{0}" stroke-width="5"/>'
           '<path d="M392 104 Q402 124 400 142" stroke="#fff" stroke-width="4" fill="none" opacity="0.7"/>').format(
        INK, defs.between('haft', (322, 0), (338, 0), [(0, '#8a5a30'), (1, '#3a2210')]), metal(defs))
    if pose == 'attack':
        return '<g transform="rotate(-50 330 480) translate(-40 0)">{0}</g>'.format(axe) + slash(40, 40)
    return axe


def dressing_kit(defs):
    """A leather satchel of field dressings, its strap across his chest, a rolled bandage tucked under the flap."""
    leather = cloth(defs, 'leather', '#7a5030')
    return ('<path d="M96 330 L300 470" stroke="#6a4424" stroke-width="18"/>'
            '<rect x="40" y="400" width="96" height="74" rx="10" fill="{1}" stroke="{0}" stroke-width="5"/>'
            '<path d="M40 412 Q88 440 136 412" fill="#6a4424" stroke="{0}" stroke-width="4"/>'
            '<rect x="64" y="436" width="40" height="22" rx="8" fill="{2}" stroke="{0}" stroke-width="3"/>'
            '<path d="M76 436 L76 458 M92 436 L92 458" stroke="#c8bca4" stroke-width="3"/>').format(INK, leather, defs.linear('bandage', '#fffdf6', '#d8ccb4'))


def garran(defs, pose):
    """Garran, once sergeant of the lane watch and Bryn's trainer: a grey beard, cropped grey hair, a scar through one
    brow, a quilted gambeson in the watch's red and gold under a dented gorget, a war-axe and a kit of field dressings."""
    gambeson = ''.join('<path d="M{0} 360 L{0} 480" stroke="#5a1e18" stroke-width="4"/>'.format(across) for across in (110, 150, 250, 290))
    gorget = ('<path d="M136 330 Q200 370 264 330 L270 360 Q200 404 130 360 Z" fill="{1}" stroke="{0}" stroke-width="5"/>'
              '<path d="M226 356 q8 6 16 -2" stroke="{0}" stroke-width="3" fill="none"/>'
              '<circle cx="200" cy="420" r="16" fill="{2}" stroke="{0}" stroke-width="4"/>{3}').format(
        INK, metal(defs), defs.radial('badge', '#fff0b0', '#8a6420', 0.35, 0.3, 0.8), shine(194, 414, 4, 3, 0, 0.8))
    grey_hair = defs.linear('grey-hair', '#d8d8d4', '#7a7a74')
    hair = ('<path d="M124 214 Q118 134 200 130 Q282 134 276 214 L266 176 Q240 150 200 150 Q160 150 134 176 Z" '
            'fill="{0}" stroke="{1}" stroke-width="3"/>').format(grey_hair, INK)
    beard = ('<path d="M128 238 Q128 336 200 348 Q272 336 272 238 Q262 300 200 300 Q138 300 128 238 Z" fill="{1}" stroke="{0}" stroke-width="3"/>'
             '<path d="M164 270 Q200 252 236 270 Q218 284 200 276 Q182 284 164 270 Z" fill="{2}" stroke="{0}" stroke-width="3"/>').format(
        INK, defs.linear('beard', '#d4d4ce', '#8a8a84'), defs.linear('moustache', '#e4e4de', '#a8a8a2'))
    scar = '<path d="M164 186 L180 236" stroke="#b05a48" stroke-width="4"/>'
    features = face(defs, pose == 'down', SQUARE_JAW, '') + brows('#7a7a74', (154, 200, 190, 206), (246, 200, 210, 206)) + scar + beard
    return shoulders(defs, '#8a2e24') + gambeson + gorget + features + hair + dressing_kit(defs) + war_axe(defs, pose)


def kettle(defs):
    """A tin kettle with a dent in its side, hung at the lamplighter's hip."""
    tin = defs.radial('tin', '#eef0f2', '#6a7078', 0.35, 0.3, 0.8)
    return ('<path d="M44 420 Q40 372 86 366 Q132 372 128 420 Q120 412 112 422 Q118 452 86 456 Q50 452 44 420 Z" fill="{1}" stroke="{0}" stroke-width="5"/>'
            '<path d="M124 400 L156 378 L150 372" stroke="{0}" stroke-width="10" fill="none" stroke-linecap="round"/>'
            '<path d="M60 372 Q86 330 112 372" stroke="{0}" stroke-width="6" fill="none"/>{2}').format(INK, tin, shine(68, 400, 7, 16, 10, 0.8))


def lighting_pole(defs, pose):
    """The lamplighter's brass pole, its hook and wick at the top: upright at rest, swung across in a strike."""
    pole = ('<path d="M332 480 L332 70" stroke="{0}" stroke-width="14" stroke-linecap="round"/>'
            '<path d="M332 96 q30 -6 30 -34 q0 -18 -14 -18" stroke="#8a6a2a" stroke-width="8" fill="none"/>'
            '<path d="M332 70 q-12 -22 0 -40 q12 18 0 40 Z" fill="{1}"/>').format(
        defs.between('pole', (325, 0), (339, 0), [(0, '#f0d080'), (1, '#7a5a1a')]), defs.radial('wick-flame', '#fffbe0', '#ff9a30', 0.5, 0.7, 0.7))
    if pose == 'attack':
        flare = '<circle cx="332" cy="52" r="70" fill="{0}"/>'.format(defs.halo('flare', '#ffcf7a', 0.8))
        return '<g transform="translate(18 0) rotate(-16 332 480)">{0}{1}</g>'.format(flare, pole) + slash(390, 40, flip=True)
    return pole


def corin_face(defs, pose):
    """Corin's face: wide, worried eyes under raised brows, freckles, a wavering mouth, a bead of sweat."""
    mouth = '<path d="M178 276 q6 -6 11 0 q6 6 11 0 q6 -6 11 0 q6 6 11 0" stroke="#8a3a2a" stroke-width="5" fill="none"/>'
    eyes = ''
    if pose != 'down':
        eyes = ''.join('<circle cx="{0}" cy="226" r="15" fill="#fff" stroke="{1}" stroke-width="4"/><circle cx="{0}" cy="228" r="8" fill="{1}"/>'
                       '<circle cx="{2}" cy="224" r="3" fill="#fff"/>'.format(across, INK, across + 3) for across in (172, 228))
    freckles = ''.join('<circle cx="{0}" cy="{1}" r="3" fill="#b8704a"/>'.format(across, down)
                       for across, down in ((150, 252), (160, 260), (146, 264), (250, 252), (240, 260), (254, 264)))
    sweat = '<path d="M270 206 q-8 14 0 20 q8 -6 0 -20 Z" fill="{0}" stroke="#4a7a9a" stroke-width="3"/>'.format(
        defs.radial('sweat', '#ffffff', '#8ac4ec', 0.4, 0.3, 0.8))
    return face(defs, pose == 'down', OVAL, mouth) + eyes + freckles + brows('#3a2418', (154, 200, 186, 190), (246, 200, 214, 190)) + sweat


def corin(defs, pose):
    """Corin the lamplighter: a jittery, kind young man in a long blue coat with its collar up, a rust scarf, a tweed flat
    cap over dark curls, his brass lighting pole and a dented kettle."""
    collar = cloth(defs, 'collar', '#23384f')
    button = defs.radial('button', '#fff0b0', '#8a6420', 0.35, 0.3, 0.8)
    coat = ('<path d="M138 336 L178 322 L170 384 Z" fill="{1}" stroke="{0}" stroke-width="4"/>'
            '<path d="M262 336 L222 322 L230 384 Z" fill="{1}" stroke="{0}" stroke-width="4"/>'
            '<circle cx="200" cy="420" r="8" fill="{2}" stroke="{0}" stroke-width="3"/>'
            '<circle cx="200" cy="458" r="8" fill="{2}" stroke="{0}" stroke-width="3"/>').format(INK, collar, button)
    scarf = ('<path d="M150 316 Q200 342 250 316 L254 344 Q200 372 146 344 Z" fill="{1}" stroke="{0}" stroke-width="4"/>'
             '<path d="M214 352 L236 448 L212 454 L198 356 Z" fill="{2}" stroke="{0}" stroke-width="4"/>').format(
        INK, cloth(defs, 'scarf', '#c0602a'), defs.linear('scarf-end', '#c8602a', '#7a3410'))
    curl = defs.radial('curl', '#6a4430', '#2a1810', 0.4, 0.3, 0.8)
    curls = ''.join('<circle cx="{0}" cy="{1}" r="15" fill="{2}"/>'.format(across, down, curl)
                    for across, down in ((128, 196), (122, 222), (272, 196), (278, 222), (150, 182), (250, 182)))
    tweed = cloth(defs, 'tweed', '#6a5a44')
    brim = defs.linear('brim', '#7a6a50', '#3a2e20')
    cap = ('<path d="M112 184 Q106 110 200 104 Q296 110 290 184 Z" fill="{1}" stroke="{0}" stroke-width="5"/>'
           '<path d="M150 112 L146 180 M200 104 L200 180 M250 112 L254 180" stroke="#584a36" stroke-width="3"/>'
           '<ellipse cx="200" cy="176" rx="100" ry="16" fill="{2}" stroke="{0}" stroke-width="5"/>'
           '<circle cx="200" cy="108" r="9" fill="{2}" stroke="{0}" stroke-width="3"/>').format(INK, tweed, brim)
    body = shoulders(defs, '#2e4a6a') + coat + curls + corin_face(defs, pose) + scarf + cap
    if pose == 'silk':
        return body + silk(defs)
    return body + kettle(defs) + lighting_pole(defs, pose)


def silk(defs):
    """A cocoon of moth silk wound over everything but the face."""
    strands = ''.join('<path d="M{0} {1} Q200 {2} {3} {4}" stroke="#b8b2a2" stroke-width="5" fill="none"/>'.format(left, down, down + bow, 400 - left, down - 10)
                      for left, down, bow in ((70, 360, 40), (50, 420, 30), (90, 310, 30), (110, 140, -30), (60, 470, 20)))
    return ('<path d="M44 480 Q20 300 110 170 Q200 50 290 170 Q380 300 356 480 Z M200 132 a84 92 0 1 0 0.1 0 Z" '
            'fill="{1}" fill-rule="evenodd" stroke="#8a8474" stroke-width="5"/>{0}'
            '<path d="M140 168 Q200 150 262 172" stroke="#b8b2a2" stroke-width="6" fill="none"/>'
            '<path d="M200 74 Q196 30 206 0" stroke="#d8d2c4" stroke-width="4" fill="none"/>').format(
        strands, defs.radial('cocoon', '#fffdf6', '#bcb4a0', 0.35, 0.3, 0.85))


def portrait(name, person, pose):
    defs = Defs('{0}-{1}-'.format(name, pose))
    body = person(defs, pose)
    if pose == 'down':
        body = GREY + '<g filter="url(#grey)" opacity="0.65" transform="rotate(-14 200 300) translate(0 40)">{0}</g>'.format(body)
    return PORTRAIT.format(defs.svg() + body)


def party():
    """Each member's card: a portrait, `attack` and `down`, and Corin caught in the moths' silk, `corin-silk.svg`."""
    cards = {'{0}{1}.svg'.format(name, '' if pose == 'normal' else '-' + pose): portrait(name, person, pose)
             for name, person in (('wren', wren), ('bryn', bryn), ('garran', garran), ('corin', corin)) for pose in ('normal', 'attack', 'down')}
    return {**cards, 'corin-silk.svg': portrait('corin', corin, 'silk')}


# ------------------------------------------------------------------------------------- the foes

def foe_picture(box, defs, body):
    """A foe's picture: `body` drawn on a 640 by 810 stage, cut to `box`."""
    left, top, width, height = box
    return '<svg xmlns="http://www.w3.org/2000/svg" width="{2}" height="{3}" viewBox="{0} {1} {2} {3}">{4}{5}</svg>'.format(
        left, top, width, height, defs.svg(), body)


def shadow(defs, width, down=780):
    return '<ellipse cx="320" cy="{0}" rx="{1}" ry="22" fill="{2}"/>'.format(down, width, defs.halo('shadow', '#000', 0.7))


def wax_drip(defs, across, down):
    """A drip of tallow on the fur, glossy."""
    wax = defs.radial('wax', '#fffbea', '#d8c48a', 0.4, 0.3, 0.8)
    return '<path d="M{0} {1} q10 0 10 30 q0 14 -10 14 q-10 0 -10 -14 q0 -30 10 -30 Z" fill="{2}"/>{3}'.format(
        across, down, wax, shine(across - 3, down + 26, 2.5, 6, 0, 0.8))


def rat_body(defs, open_mouth):
    """A wax rat as big as a terrier, its grey-brown fur matted with drips of tallow, facing left."""
    fur = defs.radial('fur', '#9a8676', '#3a2c24', 0.4, 0.3, 0.85)
    head = defs.radial('head', '#a08a78', '#45352a', 0.35, 0.3, 0.85)
    ear = defs.radial('ear', '#a08070', '#4a3830', 0.4, 0.35, 0.8)
    pink = defs.radial('pink', '#f4bcac', '#b87060', 0.4, 0.3, 0.8)
    eye = defs.radial('eye', '#ff7a5a', '#8a0c06', 0.4, 0.35, 0.7)
    drips = ''.join(wax_drip(defs, across, down) for across, down in ((300, 470), (380, 480), (450, 510)))
    mouth = ('<path d="M96 590 L150 600 L100 628 Z" fill="#5a1010"/><path d="M104 594 l10 14 l10 -12 M124 598 l8 12 l8 -10" stroke="#fff" stroke-width="5" fill="none"/>'
             if open_mouth else '<path d="M110 600 q20 10 40 0" stroke="{0}" stroke-width="5" fill="none"/>'.format(INK))
    return ('<ellipse cx="350" cy="600" rx="230" ry="150" fill="{1}" stroke="{0}" stroke-width="6"/>{6}'
            '<ellipse cx="190" cy="560" rx="110" ry="90" fill="{2}" stroke="{0}" stroke-width="6"/>{7}'
            '<circle cx="210" cy="460" r="42" fill="{3}" stroke="{0}" stroke-width="6"/><circle cx="210" cy="460" r="22" fill="{4}"/>'
            '<ellipse cx="90" cy="580" rx="24" ry="18" fill="{4}"/><circle cx="150" cy="530" r="13" fill="{5}"/>{8}'
            '<path d="M100 570 l-70 -20 M100 580 l-74 4 M100 590 l-66 26" stroke="#ddd" stroke-width="3"/>'
            '{9}{10}<ellipse cx="260" cy="740" rx="40" ry="16" fill="{4}" stroke="{0}" stroke-width="3"/>'
            '<ellipse cx="460" cy="740" rx="40" ry="16" fill="{4}" stroke="{0}" stroke-width="3"/>').format(
        INK, fur, head, ear, pink, eye, shine(300, 500, 70, 26, -12, 0.18), shine(160, 505, 34, 14, -20, 0.22), shine(146, 525, 4, 4, 0, 0.9),
        drips, mouth)


RAT_TAIL_AT_REST = 'M560 640 Q660 560 600 420 Q580 380 620 340'
RAT_TAIL_CURLED = 'M560 640 Q640 570 580 440 Q560 400 592 372'


def rat_tail(defs, curling=False):
    """The rat's bare pink tail raised behind it; `curling`, it curls in over the rat's back and out again, in a loop that
    stays inside the tail at rest."""
    curl = ''
    if curling:
        curl = '<animate attributeName="d" values="{0};{1};{0}" dur="1.6s" repeatCount="indefinite"/>'.format(RAT_TAIL_AT_REST, RAT_TAIL_CURLED)
    return '<path d="{0}" stroke="{1}" stroke-width="18" fill="none" stroke-linecap="round">{2}</path>'.format(
        RAT_TAIL_AT_REST, defs.linear('tail', '#f0b0a0', '#a86a5a', 1, 0), curl)


def rat():
    """The rat idle: breathing, its back swelling from its feet, its tail curling."""
    defs = Defs('rat-')
    breathing = looping('scale', '1 1;1 1.03;1 1', 1.4, rat_body(defs, False), (320, 760))
    return foe_picture(RAT_BOX, defs, shadow(defs, 260) + rat_tail(defs, curling=True) + breathing)


def rat_attack():
    """The rat lunging, teeth bared, claws raking."""
    defs = Defs('rat-attack-')
    return foe_picture(RAT_BOX, defs, shadow(defs, 240) + '<g transform="translate(-40 -60) rotate(-8 320 600)">{0}{1}</g>'.format(
        rat_tail(defs), rat_body(defs, True)) + slash(40, 380, flip=False))


def wing(points, fill, spot, stroke):
    return ('<path d="{0}" fill="{1}" stroke="{2}" stroke-width="6"/>'
            '<circle cx="{3}" cy="{4}" r="{5}" fill="{6}" stroke="{2}" stroke-width="5"/>').format(points[0], fill, stroke, points[1], points[2], points[3], spot)


def moth_body(defs, palette, spread, eye_glow=''):
    """A moth seen from the front, wings `spread` from 0.3 (folded) to 1, in `palette`'s colours."""
    upper_fill = defs.radial('upper-wing', tone(palette['wing'], 1.12), tone(palette['wing'], 0.62), 0.85, 0.75, 0.95)
    lower_fill = defs.radial('lower-wing', tone(palette['lower'], 1.12), tone(palette['lower'], 0.6), 0.85, 0.2, 0.95)
    spot = defs.radial('spot', tone(palette['spot'], 1.4), tone(palette['spot'], 0.6), 0.4, 0.35, 0.75)
    upper = wing(('M320 360 Q120 120 40 260 Q30 420 320 430 Z', 150, 300, 34), upper_fill, spot, palette['edge'])
    lower = wing(('M320 430 Q120 460 120 600 Q200 660 320 470 Z', 190, 540, 22), lower_fill, spot, palette['edge'])
    side = upper + lower
    left = '<g transform="translate(320 0) scale({0} 1) translate(-320 0)">{1}</g>'.format(spread, side)
    right = '<g transform="translate(320 0) scale({0} 1) translate(-320 0)"><g transform="translate(640 0) scale(-1 1)">{1}</g></g>'.format(spread, side)
    antennae = ''.join('<path d="M{0} 300 q{1} -90 {2} -140" stroke="{3}" stroke-width="7" fill="none"/>'.format(
        310 + 20 * which, -30 * (1 - 2 * which), -10 * (1 - 2 * which), palette['edge']) for which in (0, 1))
    fuzz = defs.radial('fuzz', tone(palette['body'], 1.25), tone(palette['body'], 0.55), 0.4, 0.3, 0.85)
    eye = defs.radial('eye', tone(palette['eye'], 1.6), palette['eye'], 0.4, 0.3, 0.8)
    body = ('<ellipse cx="320" cy="440" rx="46" ry="140" fill="{0}" stroke="{1}" stroke-width="6"/>'
            '<circle cx="320" cy="320" r="44" fill="{0}" stroke="{1}" stroke-width="6"/>'
            '<circle cx="302" cy="314" r="11" fill="{2}"/><circle cx="338" cy="314" r="11" fill="{2}"/>{3}{4}{5}').format(
        fuzz, palette['edge'], eye, shine(298, 310, 3, 3, 0, 0.9) + shine(334, 310, 3, 3, 0, 0.9), shine(304, 380, 10, 34, -6, 0.25), eye_glow)
    return left + right + antennae + body


def flapping(defs, palette, duration, eye_glow=''):
    """A moth's wings beating in a loop: the picture is the folded and spread moth cross-fading, the body dipping and
    rising again; its first frame, wings spread at the top of the dip, is its widest."""
    beat = '<animate attributeName="opacity" values="1;0;1" dur="{0}s" repeatCount="indefinite"/>'.format(duration)
    spread = '<g>{0}{1}</g>'.format(beat, moth_body(defs, palette, 1, eye_glow))
    folded = '<g opacity="0"><animate attributeName="opacity" values="0;1;0" dur="{0}s" repeatCount="indefinite"/>{1}</g>'.format(
        duration, moth_body(defs, palette, 0.45, eye_glow))
    return looping('translate', '0 0;0 22;0 0', duration * 2, folded + spread)


MOTH = {'wing': '#e8dcc0', 'lower': '#d8c8a0', 'spot': '#7a5a3a', 'edge': '#4a3a2a', 'body': '#c8b48a', 'eye': '#2a1a10'}
MOTHER = {'wing': '#a8a8b4', 'lower': '#8c8c9a', 'spot': '#e0a030', 'edge': '#2a2a34', 'body': '#7a7a88', 'eye': '#ffcf40'}


def dust(colour, rise):
    """Dust falling from beating wings, `rise` pixels higher than the floor it would settle on."""
    return ''.join('<circle cx="{0}" cy="{1}" r="{2}" fill="{3}" opacity="0.8"/>'.format(across, down - rise, radius, colour)
                   for across, down, radius in ((180, 620, 9), (260, 690, 7), (360, 650, 10), (450, 700, 8), (520, 610, 7), (300, 740, 6), (410, 760, 9)))


def moth():
    defs = Defs('moth-')
    flight = '<g transform="translate(320 360) scale(0.8) translate(-320 -360)">{0}</g>'.format(flapping(defs, MOTH, 0.35))
    return foe_picture(MOTH_BOX, defs, '<ellipse cx="320" cy="640" rx="150" ry="14" fill="{0}"/>'.format(defs.halo('shadow', '#000', 0.6)) + flight)


def moth_attack():
    defs = Defs('moth-attack-')
    return foe_picture(MOTH_BOX, defs, '<g transform="translate(320 360) scale(0.85) rotate(-6 320 360) translate(-320 -340)">{0}</g>{1}{2}'.format(
        moth_body(defs, MOTH, 1.1), dust('#f0e8c8', 120), slash(120, 520)))


def mother_glow(defs):
    return ('<circle cx="320" cy="314" r="60" fill="{0}" opacity="0.6">'
            '<animate attributeName="opacity" values="0.6;1;0.6" dur="2s" repeatCount="indefinite"/></circle>'
            '<path d="M286 286 l34 -40 l34 40" stroke="#e0a030" stroke-width="8" fill="none"/>').format(defs.halo('eye-glow', '#ffcf40', 0.7))


def mother():
    """The Moth Mother idle: slow, heavy wingbeats, her eyes glowing."""
    defs = Defs('mother-')
    flight = '<g transform="translate(0 20)">{0}</g>'.format(flapping(defs, MOTHER, 0.9, mother_glow(defs)))
    return foe_picture(MOTHER_BOX, defs, shadow(defs, 220, 716) + flight)


def mother_attack():
    """The Moth Mother striking: wings flung wide, a storm of dust."""
    defs = Defs('mother-attack-')
    return foe_picture(MOTHER_BOX, defs, '<g transform="translate(320 400) scale(1.08) translate(-320 -400)">{0}</g>{1}{2}'.format(
        moth_body(defs, MOTHER, 1.12, mother_glow(defs)), dust('#c8c8d8', 80), slash(100, 560)))


def foes():
    """Each foe idle, looping, and its `attack` pose."""
    return {
        'rat.svg': rat(), 'rat-attack.svg': rat_attack(),
        'moth.svg': moth(), 'moth-attack.svg': moth_attack(),
        'mother.svg': mother(), 'mother-attack.svg': mother_attack(),
    }
