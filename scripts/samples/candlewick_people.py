"""The party and the foes of the Candlewick Undercroft, drawn for `candlewick_assets.py`.

`party()` gives the three members' cards, each a portrait, its `attack` pose and its `down` pose; `foes()` the wax rat,
the wax moth and the Moth Mother, each an idle picture that loops (an SVG animation, played by the browser in any
picture) and its `attack` pose.
"""

PORTRAIT = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="480" viewBox="0 0 400 480">{0}</svg>'
FOE = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="810" viewBox="0 0 640 810">{0}</svg>'
GREY = ('<defs><filter id="grey"><feColorMatrix type="saturate" values="0.1"/></filter></defs>')
SKIN = '#e8b896'
INK = '#2a1a10'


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


def face(eyes_closed=False):
    if eyes_closed:
        eyes = ('<path d="M160 228 q12 8 24 0" stroke="{0}" stroke-width="5" fill="none"/>'
                '<path d="M216 228 q12 8 24 0" stroke="{0}" stroke-width="5" fill="none"/>').format(INK)
    else:
        eyes = '<ellipse cx="172" cy="226" rx="9" ry="12" fill="{0}"/><ellipse cx="228" cy="226" rx="9" ry="12" fill="{0}"/>'.format(INK)
    return ('<rect x="176" y="270" width="48" height="60" fill="{0}"/><ellipse cx="200" cy="220" rx="76" ry="88" fill="{0}" stroke="{1}" stroke-width="4"/>'
            '{2}<path d="M180 270 q20 12 40 0" stroke="#8a3a2a" stroke-width="5" fill="none"/>').format(SKIN, INK, eyes)


def shoulders(colour):
    return '<path d="M30 480 Q40 330 200 318 Q360 330 370 480 Z" fill="{0}" stroke="{1}" stroke-width="5"/>'.format(colour, INK)


def wren(pose):
    """Wren, the chandler's apprentice: a green hood, auburn hair, the lantern in hand, a knife for close work."""
    hood = '<path d="M100 250 Q100 100 200 96 Q300 100 300 250 L320 340 L80 340 Z" fill="#3f6a3a" stroke="{0}" stroke-width="5"/>'.format(INK)
    hair = '<path d="M128 200 Q140 128 200 126 Q262 128 272 200 Q236 160 200 172 Q160 160 128 200 Z" fill="#a8502a"/>'
    lantern = ('<circle cx="90" cy="400" r="70" fill="#ffcf7a" opacity="0.25"/><line x1="90" y1="330" x2="90" y2="360" stroke="{0}" stroke-width="5"/>'
               '<rect x="66" y="360" width="48" height="66" rx="6" fill="#ffcf7a" stroke="{0}" stroke-width="6"/>'
               '<ellipse cx="90" cy="392" rx="8" ry="14" fill="#fff4c0"/>').format(INK)
    knife = ''
    if pose == 'attack':
        knife = ('<path d="M300 420 L330 300" stroke="#c8ced6" stroke-width="12" stroke-linecap="round"/>'
                 '<rect x="290" y="410" width="22" height="44" fill="#5a3a20" transform="rotate(14 300 430)"/>') + slash(250, 120)
    return hood + shoulders('#4a7a44') + face(pose == 'down') + hair + lantern + knife


def bryn(pose):
    """Bryn of the lane watch: a dark braid, steel on her shoulders, a round shield and a sword."""
    braid = ''.join('<ellipse cx="292" cy="{0}" rx="16" ry="20" fill="#2a1e1a"/>'.format(top) for top in (250, 286, 322))
    hair = '<path d="M124 210 Q124 120 200 116 Q276 120 276 210 Q260 150 200 150 Q140 150 124 210 Z" fill="#2a1e1a"/>'
    steel = ('<ellipse cx="88" cy="370" rx="70" ry="46" fill="#9aa4ae" stroke="{0}" stroke-width="5"/>'
             '<ellipse cx="312" cy="370" rx="70" ry="46" fill="#9aa4ae" stroke="{0}" stroke-width="5"/>').format(INK)
    shield = ('<circle cx="330" cy="450" r="90" fill="#7a2a22" stroke="#c8a460" stroke-width="12"/>'
              '<circle cx="330" cy="450" r="20" fill="#c8a460"/>')
    sword = ''
    if pose == 'attack':
        sword = ('<path d="M80 470 L40 150" stroke="#d8dee6" stroke-width="18" stroke-linecap="round"/>'
                 '<rect x="40" y="430" width="90" height="16" fill="#c8a460" transform="rotate(-7 85 438)"/>') + slash(60, 90)
    return braid + shoulders('#4a4f5a') + steel + face(pose == 'down') + hair + shield + sword


def ilse(pose):
    """Ilse the herbalist: silver hair in a bun, a violet shawl, a sprig of rosemary, her hands warm with a ward."""
    bun = '<circle cx="200" cy="116" r="40" fill="#d8d0c0" stroke="#8a8270" stroke-width="4"/>'
    hair = '<path d="M126 212 Q124 136 200 130 Q276 136 274 212 Q256 162 200 160 Q144 162 126 212 Z" fill="#d8d0c0"/>'
    shawl = '<path d="M40 480 Q60 340 200 340 Q340 340 360 480 Z" fill="#6a4a8a" stroke="{0}" stroke-width="5"/>'.format(INK)
    sprig = ''.join('<ellipse cx="{0}" cy="{1}" rx="6" ry="14" fill="#5a8a4a" transform="rotate(30 {0} {1})"/>'.format(250 + step * 10, 400 - step * 18)
                    for step in range(4))
    glow = ''
    if pose == 'attack':
        glow = ('<circle cx="320" cy="250" r="70" fill="#9fd8ff" opacity="0.35"/><circle cx="320" cy="250" r="34" fill="#e6f6ff" opacity="0.8"/>'
                '<path d="M300 480 L320 280" stroke="{0}" stroke-width="38" stroke-linecap="round"/>'
                '<circle cx="320" cy="270" r="26" fill="{1}"/>').format('#6a4a8a', SKIN)
    return bun + shoulders('#4a3a5a') + shawl + face(pose == 'down') + hair + sprig + glow


def portrait(person, pose):
    body = person(pose)
    if pose == 'down':
        body = GREY + '<g filter="url(#grey)" opacity="0.65" transform="rotate(-14 200 300) translate(0 40)">{0}</g>'.format(body)
    return PORTRAIT.format(body)


def party():
    """Each member's card: a portrait, `attack` and `down`."""
    return {'{0}{1}.svg'.format(name, '' if pose == 'normal' else '-' + pose): portrait(person, pose)
            for name, person in (('wren', wren), ('bryn', bryn), ('ilse', ilse)) for pose in ('normal', 'attack', 'down')}


def shadow(width):
    return '<ellipse cx="320" cy="780" rx="{0}" ry="22" fill="#000" opacity="0.35"/>'.format(width)


def rat_body(open_mouth):
    """A wax rat as big as a terrier, its grey-brown fur matted with drips of tallow, facing left."""
    drips = ''.join('<path d="M{0} {1} q10 0 10 30 q0 14 -10 14 q-10 0 -10 -14 q0 -30 10 -30 Z" fill="#f0e2b8"/>'.format(across, down)
                    for across, down in ((300, 470), (380, 480), (450, 510)))
    mouth = ('<path d="M96 590 L150 600 L100 628 Z" fill="#5a1010"/><path d="M104 594 l10 14 l10 -12 M124 598 l8 12 l8 -10" stroke="#fff" stroke-width="5" fill="none"/>'
             if open_mouth else '<path d="M110 600 q20 10 40 0" stroke="{0}" stroke-width="5" fill="none"/>'.format(INK))
    return ('<ellipse cx="350" cy="600" rx="230" ry="150" fill="#6b5a4c" stroke="{0}" stroke-width="6"/>'
            '<ellipse cx="190" cy="560" rx="110" ry="90" fill="#6b5a4c" stroke="{0}" stroke-width="6"/>'
            '<circle cx="210" cy="460" r="42" fill="#8a6a5a" stroke="{0}" stroke-width="6"/><circle cx="210" cy="460" r="22" fill="#c88a7a"/>'
            '<ellipse cx="90" cy="580" rx="24" ry="18" fill="#c88a7a"/><circle cx="150" cy="530" r="13" fill="#e03020"/>'
            '<path d="M100 570 l-70 -20 M100 580 l-74 4 M100 590 l-66 26" stroke="#ddd" stroke-width="3"/>'
            '{1}{2}<ellipse cx="260" cy="740" rx="40" ry="16" fill="#c88a7a"/><ellipse cx="460" cy="740" rx="40" ry="16" fill="#c88a7a"/>').format(INK, drips, mouth)


def rat_tail():
    return '<path d="M560 640 Q660 560 600 420 Q580 380 620 340" stroke="#c88a7a" stroke-width="18" fill="none" stroke-linecap="round"/>'


def rat():
    """The rat idle: breathing, its tail swishing."""
    tail = looping('rotate', '0 560 640;14 560 640;0 560 640', 1.6, rat_tail())
    return FOE.format(shadow(260) + tail + looping('scale', '1 1;1.02 0.97;1 1', 1.4, rat_body(False), (320, 760)))


def rat_attack():
    """The rat lunging, teeth bared, claws raking."""
    return FOE.format(shadow(240) + '<g transform="translate(-40 -60) rotate(-8 320 600)">{0}{1}</g>'.format(rat_tail(), rat_body(True))
                      + slash(40, 380, flip=False))


def wing(points, colour, spot, stroke):
    return ('<path d="{0}" fill="{1}" stroke="{2}" stroke-width="6"/>'
            '<circle cx="{3}" cy="{4}" r="{5}" fill="{6}" stroke="{2}" stroke-width="5"/>').format(points[0], colour, stroke, points[1], points[2], points[3], spot)


def moth_body(palette, spread, eye_glow=''):
    """A moth seen from the front, wings `spread` from 0.3 (folded) to 1, in `palette`'s colours."""
    upper = wing(('M320 360 Q120 120 40 260 Q30 420 320 430 Z', 150, 300, 34), palette['wing'], palette['spot'], palette['edge'])
    lower = wing(('M320 430 Q120 460 120 600 Q200 660 320 470 Z', 190, 540, 22), palette['lower'], palette['spot'], palette['edge'])
    side = upper + lower
    left = '<g transform="translate(320 0) scale({0} 1) translate(-320 0)">{1}</g>'.format(spread, side)
    right = '<g transform="translate(320 0) scale({0} 1) translate(-320 0)"><g transform="translate(640 0) scale(-1 1)">{1}</g></g>'.format(spread, side)
    antennae = ''.join('<path d="M{0} 300 q{1} -90 {2} -140" stroke="{3}" stroke-width="7" fill="none"/>'.format(
        310 + 20 * which, -30 * (1 - 2 * which), -10 * (1 - 2 * which), palette['edge']) for which in (0, 1))
    body = ('<ellipse cx="320" cy="440" rx="46" ry="140" fill="{0}" stroke="{1}" stroke-width="6"/>'
            '<circle cx="320" cy="320" r="44" fill="{0}" stroke="{1}" stroke-width="6"/>'
            '<circle cx="302" cy="314" r="11" fill="{2}"/><circle cx="338" cy="314" r="11" fill="{2}"/>{3}').format(
        palette['body'], palette['edge'], palette['eye'], eye_glow)
    return left + right + antennae + body


def flapping(palette, duration, eye_glow=''):
    """A moth's wings beating in a loop: the picture is the folded and spread moth cross-fading, the body hovering."""
    beat = '<animate attributeName="opacity" values="1;0;1" dur="{0}s" repeatCount="indefinite"/>'.format(duration)
    spread = '<g>{0}{1}</g>'.format(beat, moth_body(palette, 1, eye_glow))
    folded = '<g opacity="0"><animate attributeName="opacity" values="0;1;0" dur="{0}s" repeatCount="indefinite"/>{1}</g>'.format(
        duration, moth_body(palette, 0.45, eye_glow))
    return looping('translate', '0 0;0 -22;0 0', duration * 2, folded + spread)


MOTH = {'wing': '#e8dcc0', 'lower': '#d8c8a0', 'spot': '#7a5a3a', 'edge': '#4a3a2a', 'body': '#c8b48a', 'eye': '#2a1a10'}
MOTHER = {'wing': '#a8a8b4', 'lower': '#8c8c9a', 'spot': '#e0a030', 'edge': '#2a2a34', 'body': '#7a7a88', 'eye': '#ffcf40'}


def dust(colour):
    """Dust falling from beating wings."""
    return ''.join('<circle cx="{0}" cy="{1}" r="{2}" fill="{3}" opacity="0.8"/>'.format(across, down, radius, colour)
                   for across, down, radius in ((180, 620, 9), (260, 690, 7), (360, 650, 10), (450, 700, 8), (520, 610, 7), (300, 740, 6), (410, 760, 9)))


def moth():
    return FOE.format(shadow(160) + '<g transform="translate(320 360) scale(0.8) translate(-320 -360)">{0}</g>'.format(flapping(MOTH, 0.35)))


def moth_attack():
    return FOE.format(shadow(170) + '<g transform="translate(320 360) scale(0.85) rotate(-6 320 360) translate(-320 -340)">{0}</g>{1}{2}'.format(
        moth_body(MOTH, 1.1), dust('#f0e8c8'), slash(120, 520)))


def mother_glow():
    return ('<circle cx="320" cy="314" r="60" fill="#ffcf40" opacity="0.2">'
            '<animate attributeName="opacity" values="0.1;0.4;0.1" dur="2s" repeatCount="indefinite"/></circle>'
            '<path d="M286 286 l34 -40 l34 40" stroke="#e0a030" stroke-width="8" fill="none"/>')


def mother():
    """The Moth Mother idle: slow, heavy wingbeats, her eyes glowing."""
    return FOE.format(shadow(260) + '<g transform="translate(0 20)">{0}</g>'.format(flapping(MOTHER, 0.9, mother_glow())))


def mother_attack():
    """The Moth Mother striking: wings flung wide, a storm of dust."""
    return FOE.format(shadow(280) + '<g transform="translate(320 400) scale(1.08) translate(-320 -400)">{0}</g>{1}{2}'.format(
        moth_body(MOTHER, 1.12, mother_glow()), dust('#c8c8d8'), slash(100, 560)))


def foes():
    """Each foe idle, looping, and its `attack` pose."""
    return {
        'rat.svg': rat(), 'rat-attack.svg': rat_attack(),
        'moth.svg': moth(), 'moth-attack.svg': moth_attack(),
        'mother.svg': mother(), 'mother-attack.svg': mother_attack(),
    }
