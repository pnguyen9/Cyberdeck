"""The foes of the Candlewick's lower floors, drawn for `candlewick_assets.py`, beside the rat and the moths of
`candlewick_people.py`: the soot sprite (`sprite`) and the Wax Warden (`warden`) of the deep vaults, the ember bat
(`bat`) and the tallow beetle (`beetle`) of the dipping halls, the silk grub (`grub`) and the will-o'-wick (`wick`) of
the hive.

Each has an idle picture that loops and an `attack` pose, drawn on the same 640 by 810 stage and cut to the same box.
The engine measures a picture's drawn box once, from its first frame, and hugs it with the card frame, so every loop
starts at its widest and only shrinks, flickers or sinks towards the shadow under it.
"""
from candlewick_people import INK, foe_picture, looping, shadow, slash
from gradients import Defs, shine, tone

# Where each foe is drawn, as left, top, width and height of the stage, its idle and attack poses alike.
SPRITE_BOX = (104, 258, 391, 508)
WARDEN_BOX = (102, 78, 456, 733)
BAT_BOX = (22, 236, 592, 490)
BEETLE_BOX = (44, 352, 565, 419)
GRUB_BOX = (47, 389, 553, 377)
WICK_BOX = (154, 126, 334, 640)

EMBER = '#ff7a2a'
TALLOW = '#f2e4b6'
SILK = '#ece6da'


def flicker(values, duration, body, base):
    """`body` scaled through `values` around `base`, the point it stands on: a flame's flicker or a body's breath."""
    return looping('scale', values, duration, body, base)


# ------------------------------------------------------------------------------------- the soot sprite

def sprite_body(defs, arms_out):
    """A round puff of soot with ember eyes and stubby arms; `arms_out`, reaching forward to pinch."""
    soot = defs.radial('soot', '#6a6470', '#141216', 0.4, 0.3, 0.85)
    eye = defs.radial('eye', '#fff0a0', EMBER, 0.4, 0.35, 0.7)
    puffs = ''.join('<circle cx="{0}" cy="{1}" r="{2}" fill="{3}" stroke="{4}" stroke-width="5"/>'.format(across, down, radius, soot, '#0a090c')
                    for across, down, radius in ((230, 520, 62), (410, 520, 62), (260, 450, 58), (380, 450, 58), (320, 420, 60)))
    middle = '<circle cx="320" cy="530" r="120" fill="{0}"/>'.format(soot)
    arm_ends = ((150, 500), (490, 500)) if arms_out else ((200, 600), (440, 600))
    arms = ''.join('<path d="M{0} 560 Q{1} {2} {3} {4}" stroke="#141216" stroke-width="30" fill="none" stroke-linecap="round"/>'.format(
        shoulder, (shoulder + end[0]) / 2, end[1] + 20, end[0], end[1]) for shoulder, end in zip((250, 390), arm_ends))
    eyes = ''.join('<ellipse cx="{0}" cy="510" rx="22" ry="28" fill="{1}"/>{2}'.format(across, eye, shine(across - 6, 500, 5, 7, -10, 0.9))
                   for across in (285, 355))
    grin = '<path d="M290 570 q30 22 60 0" stroke="{0}" stroke-width="6" fill="none" stroke-linecap="round"/>'.format(EMBER)
    return arms + puffs + middle + shine(280, 440, 34, 14, -25, 0.12) + eyes + grin


def wisps(defs):
    """Curls of smoke rising off the sprite's head, fading in and out."""
    smoke = defs.linear('smoke', '#8a8490', '#2a272e', 0, 1)
    return ''.join(('<path d="M{0} 380 q-24 -30 0 -50 q24 -20 0 -44" stroke="{1}" stroke-width="12" fill="none" stroke-linecap="round">'
                    '<animate attributeName="opacity" values="1;0.3;1" dur="{2}s" repeatCount="indefinite"/></path>').format(across, smoke, duration)
                   for across, duration in ((290, 1.1), (350, 1.5)))


def sprite():
    """The soot sprite idle: puffing, its smoke curling, bobbing down towards its shadow."""
    defs = Defs('sprite-')
    body = flicker('1 1;0.96 0.96;1 1', 0.8, wisps(defs) + sprite_body(defs, False), (320, 640))
    return foe_picture(SPRITE_BOX, defs, shadow(defs, 130, 740) + looping('translate', '0 0;0 18;0 0', 1.6, body))


def sprite_attack():
    """The soot sprite lunging for the light, arms out, a pinch of smoke."""
    defs = Defs('sprite-attack-')
    return foe_picture(SPRITE_BOX, defs, shadow(defs, 120, 740) + '<g transform="translate(-10 -10) rotate(-8 320 560)">{0}{1}</g>{2}'.format(
        wisps(defs), sprite_body(defs, True), slash(120, 600)))


# ------------------------------------------------------------------------------------- the Wax Warden

def flame(defs, across, down, size):
    """A candle flame standing on the point (`across`, `down`), `size` times a wick's flame."""
    fire = defs.radial('fire', '#fffbe0', '#ff9a2a', 0.5, 0.75, 0.8)
    return ('<ellipse cx="{0}" cy="{1:.1f}" rx="{2:.1f}" ry="{2:.1f}" fill="{3}"/>'
            '<path d="M{0} {4:.1f} q{5:.1f} -{6:.1f} 0 -{7:.1f} q-{5:.1f} {6:.1f} 0 {7:.1f} Z" fill="{8}"/>').format(
        across, down - 20 * size, 40 * size, defs.halo('flame-glow', '#ffcf7a', 0.6), down, 18 * size, 30 * size, 64 * size, fire)


def candle_limb(defs, start, end, width):
    """An arm of the Warden: a candle laid from `start` to `end`, dripping."""
    wax = defs.linear('limb', '#fff6d8', '#a8946a', 1, 0)
    return ('<line x1="{0}" y1="{1}" x2="{2}" y2="{3}" stroke="{5}" stroke-width="{4}" stroke-linecap="round"/>'
            '<line x1="{0}" y1="{1}" x2="{2}" y2="{3}" stroke="{6}" stroke-width="{4}" stroke-linecap="round"/>').format(
        *start, *end, width + 10, '#3a2c18', wax)


def warden_body(defs, raised):
    """The Wax Warden: a pillar candle for a body, a stub for a head with three lit wicks, arms of candles; `raised`,
    its right arm lifted to strike."""
    wax = defs.bands('wax', [(0, '#a8946a'), (0.35, '#fff6d8'), (0.7, '#e8d8a8'), (1, '#8a764e')], 1, 0)
    puddle = defs.radial('puddle', '#fff6d8', '#a8946a', 0.45, 0.3, 0.8)
    hollow = defs.radial('hollow', '#2a1a0c', '#000000', 0.5, 0.5, 0.7)
    right_end = (520, 220) if raised else (500, 560)
    arms = candle_limb(defs, (245, 350), (140, 560), 46) + candle_limb(defs, (395, 350), right_end, 46)
    hand_flames = flame(defs, 140, 540, 0.9) + flame(defs, right_end[0], right_end[1] - 20, 0.9)
    body = ('<ellipse cx="320" cy="772" rx="170" ry="26" fill="{0}" stroke="#3a2c18" stroke-width="5"/>'
            '<rect x="225" y="300" width="190" height="470" rx="18" fill="{1}" stroke="#3a2c18" stroke-width="7"/>'
            '<rect x="262" y="180" width="116" height="140" rx="14" fill="{1}" stroke="#3a2c18" stroke-width="7"/>').format(puddle, wax)
    drips = ''.join('<path d="M{0} {1} v{2} q0 14 -11 14 q-11 0 -11 -14 v-{2} Z" fill="#fff6d8" stroke="#a8946a" stroke-width="3"/>'.format(
        across, down, length) for across, down, length in ((262, 300, 60), (318, 300, 34), (392, 300, 80), (300, 180, 30), (362, 180, 46)))
    face = ('<ellipse cx="298" cy="238" rx="12" ry="16" fill="{0}"/><ellipse cx="342" cy="238" rx="12" ry="16" fill="{0}"/>'
            '<path d="M296 286 q24 -12 48 0" stroke="#3a2c18" stroke-width="7" fill="none" stroke-linecap="round"/>'
            '<circle cx="298" cy="240" r="4" fill="#ffcf7a"/><circle cx="342" cy="240" r="4" fill="#ffcf7a"/>').format(hollow)
    wicks = ''.join('<line x1="{0}" y1="180" x2="{0}" y2="158" stroke="{1}" stroke-width="6"/>'.format(across, INK) for across in (290, 320, 350))
    return arms + body + drips + face + wicks + shine(265, 420, 10, 90, 0, 0.3), hand_flames


def warden_flames(defs):
    return ''.join(flame(defs, across, 158, 1.1) for across in (290, 320, 350))


def warden():
    """The Wax Warden idle: its wicks flickering, its body settling a little on its puddle of wax."""
    defs = Defs('warden-')
    body, hand_flames = warden_body(defs, False)
    head_flames = flicker('1 1;0.9 0.82;1 1', 0.5, warden_flames(defs), (320, 158))
    standing = flicker('1 1;0.99 0.985;1 1', 2.2, body + head_flames, (320, 772))
    return foe_picture(WARDEN_BOX, defs, standing + flicker('1 1;0.85 0.8;1 1', 0.6, hand_flames, (320, 560)))


def warden_attack():
    """The Wax Warden bringing its arm down, hot wax flying."""
    defs = Defs('warden-attack-')
    body, hand_flames = warden_body(defs, True)
    spatter = ''.join('<circle cx="{0}" cy="{1}" r="{2}" fill="#fff6d8" stroke="#a8946a" stroke-width="3"/>'.format(across, down, radius)
                      for across, down, radius in ((470, 300, 10), (500, 360, 7), (440, 250, 6), (530, 330, 8)))
    return foe_picture(WARDEN_BOX, defs, body + warden_flames(defs) + hand_flames + spatter + slash(130, 600))


# ------------------------------------------------------------------------------------- the ember bat

def bat_wing(defs, spread):
    """The bat's left wing, spread `spread` from 0.3 to 1: soot-black bones over a membrane glowing like embers."""
    membrane = defs.radial('membrane', '#ffb050', '#3a0c06', 0.85, 0.45, 0.9)
    wing = ('<path d="M320 400 L210 300 L40 330 Q70 380 60 440 Q110 420 140 470 Q170 440 210 490 Q240 450 300 470 Z" '
            'fill="{0}" stroke="#120806" stroke-width="7" stroke-linejoin="round"/>'
            '<path d="M320 400 L210 300 L40 330 M210 300 L140 470 M210 300 L60 440 M210 300 L210 490" stroke="#120806" stroke-width="6" fill="none"/>').format(
        membrane)
    return '<g transform="translate(320 0) scale({0} 1) translate(-320 0)">{1}</g>'.format(spread, wing)


def bat_body(defs, spread, mouth_open=False):
    """The ember bat seen from the front, wings spread `spread`."""
    fur = defs.radial('fur', '#5a4a48', '#100a0a', 0.4, 0.3, 0.85)
    eye = defs.radial('eye', '#fff0a0', EMBER, 0.4, 0.35, 0.7)
    left = bat_wing(defs, spread)
    right = '<g transform="translate(640 0) scale(-1 1)">{0}</g>'.format(left)
    mouth = ('<path d="M300 460 q20 26 40 0 Z" fill="#5a1010"/><path d="M306 462 l6 12 l6 -10 M322 462 l6 12 l6 -10" stroke="#fff" stroke-width="4" fill="none"/>'
             if mouth_open else '<path d="M306 462 q14 10 28 0" stroke="{0}" stroke-width="5" fill="none"/>'.format(EMBER))
    body = ('<path d="M272 380 L262 318 L298 358 Z M368 380 L378 318 L342 358 Z" fill="{0}" stroke="#0a0606" stroke-width="5"/>'
            '<ellipse cx="320" cy="450" rx="58" ry="80" fill="{0}" stroke="#0a0606" stroke-width="6"/>'
            '<circle cx="320" cy="400" r="50" fill="{0}" stroke="#0a0606" stroke-width="6"/>'
            '<ellipse cx="300" cy="396" rx="11" ry="13" fill="{1}"/><ellipse cx="340" cy="396" rx="11" ry="13" fill="{1}"/>{2}{3}'
            '<path d="M300 528 l-8 22 M340 528 l8 22" stroke="#100a0a" stroke-width="8" stroke-linecap="round"/>').format(
        fur, eye, mouth, shine(300, 370, 16, 7, -20, 0.2))
    return left + right + body


def bat():
    """The ember bat idle: wings beating, the spread and folded wings cross-fading, the body dipping towards its shadow."""
    defs = Defs('bat-')
    beat = '<animate attributeName="opacity" values="1;0;1" dur="0.3s" repeatCount="indefinite"/>'
    spread = '<g>{0}{1}</g>'.format(beat, bat_body(defs, 1))
    folded = '<g opacity="0"><animate attributeName="opacity" values="0;1;0" dur="0.3s" repeatCount="indefinite"/>{0}</g>'.format(bat_body(defs, 0.4))
    glow = '<ellipse cx="320" cy="420" rx="200" ry="120" fill="{0}"/>'.format(defs.halo('heat', EMBER, 0.25))
    return foe_picture(BAT_BOX, defs, shadow(defs, 150, 700) + glow + looping('translate', '0 0;0 20;0 0', 0.6, folded + spread))


def bat_attack():
    """The ember bat swooping, claws first, sparks trailing."""
    defs = Defs('bat-attack-')
    sparks = ''.join('<circle cx="{0}" cy="{1}" r="{2}" fill="#ffcf7a"/>'.format(across, down, radius)
                     for across, down, radius in ((420, 280, 6), (470, 250, 4), (520, 300, 5), (380, 250, 4)))
    return foe_picture(BAT_BOX, defs, shadow(defs, 140, 700) + '<g transform="rotate(-14 320 420) translate(0 40)">{0}</g>{1}{2}'.format(
        bat_body(defs, 1, True), sparks, slash(150, 540)))


# ------------------------------------------------------------------------------------- the tallow beetle

def beetle_legs(defs, moving):
    """Six legs, the middle pair ticking forward and back while `moving`, the outer ones still."""
    legs = ''
    for hip, foot, swings in (((200, 640), (120, 730), False), ((300, 660), (270, 740), True), ((430, 660), (420, 740), True),
                              ((520, 640), (590, 730), False)):
        leg = '<path d="M{0} {1} L{2} {3} L{4} {5}" stroke="#2a1a0c" stroke-width="14" fill="none" stroke-linejoin="round" stroke-linecap="round"/>'.format(
            *hip, (hip[0] + foot[0]) / 2, hip[1] - 20, *foot)
        if moving and swings:
            leg = '<g><animateTransform attributeName="transform" type="rotate" values="0 {0} {1};-5 {0} {1};0 {0} {1}" dur="0.7s" repeatCount="indefinite"/>{2}</g>'.format(
                *hip, leg)
        legs += leg
    return legs


def beetle_body(defs, open_jaws):
    """A tallow beetle side on, facing left: a glossy dome of creamy tallow over a dark body and head."""
    shell = defs.radial('shell', '#fffbe6', '#a8884a', 0.4, 0.25, 0.9)
    under = defs.radial('under', '#6a4a2a', '#1a0e06', 0.4, 0.3, 0.85)
    eye = defs.radial('eye', '#ffe0a0', '#8a3a0c', 0.4, 0.35, 0.7)
    jaws = ('<path d="M120 600 q-50 -40 -70 -10 q30 0 56 30 M120 640 q-50 30 -70 10 q30 -10 56 -34"'
            if open_jaws else '<path d="M118 610 q-40 -10 -50 14 q24 -8 50 6 M118 632 q-40 14 -50 -6 q24 6 50 -6"')
    jaws += ' fill="#3a2410" stroke="#1a0e06" stroke-width="5"/>'
    return ('<ellipse cx="350" cy="650" rx="220" ry="50" fill="{0}" stroke="#1a0e06" stroke-width="6"/>'
            '<circle cx="150" cy="620" r="50" fill="{0}" stroke="#1a0e06" stroke-width="6"/>{2}'
            '<circle cx="140" cy="600" r="11" fill="{3}"/>{4}'
            '<path d="M150 670 L150 650 Q150 450 360 440 Q570 450 570 650 Z" fill="{1}" stroke="#4a3418" stroke-width="7"/>'
            '<path d="M360 444 L360 650" stroke="#8a6a34" stroke-width="5"/>{5}{6}').format(
        under, shell, jaws, eye, shine(136, 596, 3, 3, 0, 0.9), shine(280, 500, 70, 22, -18, 0.55), shine(470, 520, 30, 10, 18, 0.35))


def feelers(moving):
    """Two feelers curving up from the head, drawing in towards it and out again while `moving`."""
    paths = 'M140 580 Q110 500 60 470', 'M160 576 Q150 490 110 440'
    out = ''.join('<path d="{0}" stroke="#2a1a0c" stroke-width="7" fill="none" stroke-linecap="round"/>'.format(path) for path in paths)
    return flicker('1 1;0.9 0.9;1 1', 1.3, out, (150, 580)) if moving else out


def beetle():
    """The tallow beetle idle: its middle legs ticking, its feelers waving, its shell settling as it breathes."""
    defs = Defs('beetle-')
    body = flicker('1 1;1 0.98;1 1', 1.8, beetle_body(defs, False), (350, 700))
    return foe_picture(BEETLE_BOX, defs, shadow(defs, 280, 745) + beetle_legs(defs, True) + feelers(True) + body)


def beetle_attack():
    """The tallow beetle reared up, jaws wide."""
    defs = Defs('beetle-attack-')
    reared = '<g transform="rotate(10 560 740)">{0}{1}{2}</g>'.format(beetle_legs(defs, False), feelers(False), beetle_body(defs, True))
    return foe_picture(BEETLE_BOX, defs, shadow(defs, 260, 745) + reared + slash(60, 560))


# ------------------------------------------------------------------------------------- the silk grub

SEGMENTS = ((180, 620, 78), (290, 640, 72), (390, 660, 64), (475, 676, 54), (545, 690, 42))


def grub_body(defs, rippling, reared=False):
    """A plump, pale grub of five segments, facing left; `rippling`, each segment squashing in turn from the tail."""
    skin = defs.radial('skin', '#fffdf6', '#9a9282', 0.4, 0.25, 0.9)
    eye = defs.radial('eye', '#5a4a6a', '#0a080e', 0.4, 0.35, 0.7)
    segments = ''
    for index, (across, down, radius) in reversed(list(enumerate(SEGMENTS))):
        if reared and index < 2:
            down -= (2 - index) * 70
            across += index * 10
        segment = '<circle cx="{0}" cy="{1}" r="{2}" fill="{3}" stroke="#5a5448" stroke-width="6"/>{4}'.format(
            across, down, radius, skin, shine(across - radius * 0.3, down - radius * 0.45, radius * 0.3, radius * 0.12, -20, 0.6))
        if rippling:
            base = (across, down + radius)
            segment = ('<g transform="translate({0} {1})"><g><animateTransform attributeName="transform" type="scale" values="1 1;1 0.9;1 1" '
                       'dur="1.2s" begin="{2:.2f}s" repeatCount="indefinite"/><g transform="translate({3} {4})">{5}</g></g></g>').format(
                base[0], base[1], -0.24 * (len(SEGMENTS) - index), -base[0], -base[1], segment)
        segments += segment
    head_across, head_down = (SEGMENTS[0][0], SEGMENTS[0][1] - 140) if reared else SEGMENTS[0][:2]
    face = ('<circle cx="{0}" cy="{1}" r="11" fill="{2}"/><circle cx="{3}" cy="{1}" r="11" fill="{2}"/>'
            '<path d="M{4} {5} q16 12 32 0" stroke="{6}" stroke-width="5" fill="none"/>').format(
        head_across - 40, head_down - 14, eye, head_across, head_across - 36, head_down + 22, INK)
    if rippling:
        face = ('<g transform="translate({0} {1})"><g><animateTransform attributeName="transform" type="scale" values="1 1;1 0.9;1 1" '
                'dur="1.2s" begin="-1.2s" repeatCount="indefinite"/><g transform="translate({2} {3})">{4}</g></g></g>').format(
            SEGMENTS[0][0], SEGMENTS[0][1] + SEGMENTS[0][2], -SEGMENTS[0][0], -SEGMENTS[0][1] - SEGMENTS[0][2], face)
    return segments + face


def grub():
    """The silk grub idle: a ripple running along it from tail to head."""
    defs = Defs('grub-')
    return foe_picture(GRUB_BOX, defs, shadow(defs, 250, 740) + grub_body(defs, True))


def grub_attack():
    """The silk grub reared up, spitting strands of silk."""
    defs = Defs('grub-attack-')
    strands = ''.join('<path d="M150 505 Q{0} {1} 60 {2}" stroke="{3}" stroke-width="5" fill="none" opacity="0.9"/>'.format(
        100, 480 + offset, 440 + offset * 3, SILK) for offset in (0, 20, 40))
    return foe_picture(GRUB_BOX, defs, shadow(defs, 240, 740) + grub_body(defs, False, True) + strands)


# ------------------------------------------------------------------------------------- the will-o'-wick

def wick_body(defs, flare):
    """A pale blue-green flame with a black wick for a spine and a sly little face, `flare` times its size at rest."""
    outer = defs.radial('outer', '#c8fff0', '#2aa898', 0.5, 0.7, 0.85)
    core = defs.radial('core', '#ffffff', '#8affe0', 0.5, 0.6, 0.8)
    glow = defs.halo('glow', '#7affe0', 0.5)
    flame_path = 'M320 640 Q180 620 200 470 Q220 360 300 300 Q290 380 340 360 Q330 260 320 180 Q460 300 450 460 Q450 620 320 640 Z'
    core_path = 'M320 600 Q250 590 258 500 Q270 430 320 400 Q370 440 384 500 Q390 590 320 600 Z'
    face = ('<path d="M282 500 q14 -12 28 0 M332 500 q14 -12 28 0" stroke="#0a3a34" stroke-width="7" fill="none" stroke-linecap="round"/>'
            '<path d="M290 540 q34 22 66 -6" stroke="#0a3a34" stroke-width="6" fill="none" stroke-linecap="round"/>')
    wick = '<path d="M320 640 q-8 -40 4 -66" stroke="#0a0a0a" stroke-width="10" fill="none" stroke-linecap="round" opacity="0.6"/>'
    body = ('<ellipse cx="320" cy="470" rx="180" ry="220" fill="{0}"/><path d="{1}" fill="{2}" stroke="#1a6a60" stroke-width="5"/>'
            '<path d="{3}" fill="{4}"/>{5}{6}').format(glow, flame_path, outer, core_path, core, wick, face)
    if flare == 1:
        return body
    return '<g transform="translate(320 640) scale({0}) translate(-320 -640)">{1}</g>'.format(flare, body)


def wick():
    """The will-o'-wick idle: flickering, and bobbing down towards its shadow."""
    defs = Defs('wick-')
    flickering = flicker('1 1;0.94 0.9;0.97 0.95;1 1', 0.7, wick_body(defs, 1), (320, 640))
    return foe_picture(WICK_BOX, defs, shadow(defs, 110, 740) + looping('translate', '0 0;0 24;0 0', 2, flickering))


def wick_attack():
    """The will-o'-wick flaring wide, sparks flying."""
    defs = Defs('wick-attack-')
    sparks = ''.join('<circle cx="{0}" cy="{1}" r="{2}" fill="#c8fff0"/>'.format(across, down, radius)
                     for across, down, radius in ((190, 300, 7), (460, 280, 6), (170, 420, 5), (470, 400, 8), (240, 220, 5)))
    return foe_picture(WICK_BOX, defs, shadow(defs, 120, 740) + wick_body(defs, 1.08) + sparks + slash(170, 560))


def lower_foes():
    """Each lower floor's foe idle, looping, and its `attack` pose."""
    return {
        'sprite.svg': sprite(), 'sprite-attack.svg': sprite_attack(),
        'warden.svg': warden(), 'warden-attack.svg': warden_attack(),
        'bat.svg': bat(), 'bat-attack.svg': bat_attack(),
        'beetle.svg': beetle(), 'beetle-attack.svg': beetle_attack(),
        'grub.svg': grub(), 'grub-attack.svg': grub_attack(),
        'wick.svg': wick(), 'wick-attack.svg': wick_attack(),
    }
