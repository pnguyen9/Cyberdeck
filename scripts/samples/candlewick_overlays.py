"""The overlays of the Candlewick Undercroft, laid over a character's picture and scaled to it, drawn for
`candlewick_assets.py`: flames licking up a burning foe (`flames.svg`), a green haze of moth dust drifting over the
poisoned (`haze.svg`), ropes of grub silk wound round a member who will lose a turn (`silk.svg`), white stars
circling a foe dazzled by Wren's flare (`dazzle.svg`) and the gleaming dome of a tallow beetle's shut shell
(`shell.svg`). Each loops, SVG animations a browser plays in any picture, and leaves the character seen through it.
"""
from gradients import Defs, shine

OVERLAY = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="810" viewBox="0 0 640 810">{0}{1}</svg>'
BASE = 800


def flickering(values, duration, body, centre):
    """`body` stretched up and down from `centre` in a loop, through the scales `values`."""
    return ('<g transform="translate({0} {1})"><g><animateTransform attributeName="transform" type="scale" values="{2}" dur="{3}s" '
            'repeatCount="indefinite"/><g transform="translate({4} {5})">{6}</g></g></g>').format(
        centre[0], centre[1], values, duration, -centre[0], -centre[1], body)


def tongue(across, width, height, fill):
    """A tongue of flame standing on the base line, `width` wide at its foot, its tip `height` above."""
    tip = BASE - height
    return ('<path d="M{0} {1} C{0} {2:.0f} {3:.0f} {4:.0f} {5} {6} C{7:.0f} {4:.0f} {8} {2:.0f} {8} {1} Z" fill="{9}"/>').format(
        across - width / 2, BASE, BASE - height * 0.45, across - width * 0.1, BASE - height * 0.7, across, tip, across + width * 0.1, across + width / 2, fill)


def ember(across, down, rise, duration, delay, fill):
    """A spark rising from the fire and fading out, again and again."""
    return ('<circle cx="{0}" cy="{1}" r="8" fill="{2}" opacity="0">'
            '<animate attributeName="cy" values="{1};{3}" dur="{4}s" begin="{5}s" repeatCount="indefinite"/>'
            '<animate attributeName="opacity" values="0;1;0" dur="{4}s" begin="{5}s" repeatCount="indefinite"/></circle>').format(
        across, down, fill, down - rise, duration, delay)


def flames():
    """Flames licking up from the foot of a burning character, each tongue flickering to its own beat, sparks rising."""
    defs = Defs('flames-')
    outer = defs.bands('outer', [(0, '#ffe080', 0), (0.25, '#ff9a2a', 0.6), (0.75, '#e0401a', 0.7), (1, '#b02010', 0.45)])
    inner = defs.bands('inner', [(0, '#fff8c0', 0), (0.35, '#ffe070', 0.7), (1, '#ffb030', 0.75)])
    glow = defs.halo('glow', '#ff7a2a', 0.55)
    spark = defs.radial('spark', '#fffbe0', '#ff8a2a', 0.4, 0.4, 0.7)
    tongues = ''
    for across, width, height, duration in ((110, 150, 300, 0.7), (230, 170, 420, 0.9), (330, 190, 480, 0.8), (440, 170, 400, 0.75),
                                            (540, 140, 310, 0.85)):
        body = tongue(across, width, height, outer) + tongue(across, width * 0.55, height * 0.6, inner)
        tongues += flickering('1 1;1.04 0.82;0.96 1.06;1 1', duration, body, (across, BASE))
    sparks = ''.join(ember(across, 520, 260, duration, delay, spark) for across, duration, delay in (
        (180, 1.3, 0), (300, 1.1, 0.4), (360, 1.5, 0.8), (460, 1.2, 0.2), (250, 1.4, 1.0), (520, 1.0, 0.6)))
    heat = '<ellipse cx="320" cy="700" rx="320" ry="200" fill="{0}"><animate attributeName="opacity" values="1;0.7;1" dur="0.6s" repeatCount="indefinite"/></ellipse>'.format(glow)
    return OVERLAY.format(defs.svg(), heat + tongues + sparks)


def haze():
    """A green haze of moth dust drifting over the poisoned: clouds sliding to and fro, bubbles of venom rising and bursting."""
    defs = Defs('haze-')
    cloud = defs.halo('cloud', '#8ad04a', 0.7)
    bubble = defs.radial('bubble', '#e8ffc0', '#5aa82a', 0.35, 0.3, 0.75)
    clouds = ''.join(('<ellipse cx="{0}" cy="{1}" rx="{2}" ry="{3}" fill="{4}">'
                      '<animateTransform attributeName="transform" type="translate" values="0 0;{5} -20;0 0" dur="{6}s" repeatCount="indefinite"/>'
                      '</ellipse>').format(across, down, width, height, cloud, drift, duration)
                     for across, down, width, height, drift, duration in ((200, 540, 240, 150, 40, 3.2), (440, 420, 230, 160, -40, 2.8),
                                                                           (320, 660, 280, 140, 30, 3.6), (300, 280, 200, 130, -30, 3.0)))
    bubbles = ''.join(('<g opacity="0"><animate attributeName="opacity" values="0;1;1;0" dur="{3}s" begin="{4}s" repeatCount="indefinite"/>'
                       '<animateTransform attributeName="transform" type="translate" values="0 0;0 -{2}" dur="{3}s" begin="{4}s" repeatCount="indefinite"/>'
                       '<circle cx="{0}" cy="{1}" r="16" fill="{5}" stroke="#2e6a14" stroke-width="2"/>{6}</g>').format(
        across, down, rise, duration, delay, bubble, shine(across - 4, down - 5, 4, 3, -30, 0.9))
                      for across, down, rise, duration, delay in ((140, 640, 160, 2.2, 0), (260, 560, 140, 2.6, 0.7), (380, 680, 180, 2.0, 0.3),
                                                                  (500, 600, 150, 2.8, 1.1), (320, 460, 120, 2.4, 1.6)))
    return OVERLAY.format(defs.svg(), clouds + bubbles)


def silk():
    """Ropes of grey grub silk wound round a character's arms and body below the face, swaying a little, loose ends hanging."""
    defs = Defs('silk-')
    rope = defs.bands('rope', [(0, '#8a8478', 0.8), (0.5, '#f4f0e8', 0.9), (1, '#8a8478', 0.8)])
    strand = '<path d="M30 610 Q320 560 610 520" stroke="#e8e2d6" stroke-width="8" fill="none" opacity="0.8"/>'
    bands = ''.join(('<path d="M40 {0} Q320 {1} 600 {2} L600 {3} Q320 {4} 40 {5} Z" fill="{6}" stroke="#4a463e" stroke-width="4"/>'
                     '<path d="M70 {7} Q320 {8} 570 {9}" stroke="#fff" stroke-width="3" fill="none" opacity="0.5"/>').format(
        top, top + tilt, top - tilt, top - tilt + 46, top + tilt + 46, top + 46, rope, top + 18, top + tilt + 18, top - tilt + 18)
        for top, tilt in ((560, 26), (640, -30), (722, 22)))
    ends = ''.join('<path d="M{0} {1} q{2} 60 {3} 130" stroke="#d8d2c6" stroke-width="10" fill="none" stroke-linecap="round"/>'.format(
        across, down, bend, bend / 3) for across, down, bend in ((60, 590, -30), (590, 650, 30)))
    sway = ('<g><animateTransform attributeName="transform" type="rotate" values="0 320 450;1.5 320 450;0 320 450;-1.5 320 450;0 320 450" '
            'dur="2.4s" repeatCount="indefinite"/>{0}</g>').format(strand + bands + ends)
    return OVERLAY.format(defs.svg(), sway)


def star(across, down, size, fill):
    """A four-pointed star of light."""
    return '<path d="M{0} {1} L{2} {3} L{4} {5} L{2} {6} L{0} {7} L{8} {6} L{9} {5} L{8} {3} Z" fill="{10}"/>'.format(
        across, down - size, across + size * 0.22, down - size * 0.22, across + size, down, down + size * 0.22, down + size,
        across - size * 0.22, across - size, fill)


def dazzle():
    """A white glare over a dazzled character, and stars of light circling its head, twinkling as they go."""
    defs = Defs('dazzle-')
    glare = defs.halo('glare', '#fffbe8', 0.75)
    light = defs.radial('star', '#ffffff', '#ffe070', 0.5, 0.5, 0.6)
    orbit = 'M110 230 A210 60 0 1 1 530 230 A210 60 0 1 1 110 230'
    stars = ''.join(('<g><animateMotion path="{0}" dur="2.5s" begin="-{1}s" repeatCount="indefinite"/>'
                     '<g><animate attributeName="opacity" values="1;0.35;1" dur="{2}s" repeatCount="indefinite"/>{3}</g></g>').format(
        orbit, start, duration, star(0, 0, size, light)) for start, duration, size in ((0, 0.7, 46), (0.5, 0.9, 34), (1.0, 0.6, 42), (1.5, 0.8, 30), (2.0, 1.0, 38)))
    ring = '<path d="{0}" fill="none" stroke="#fff4c0" stroke-width="6" stroke-dasharray="30 26" opacity="0.6"/>{1}'.format(orbit, stars)
    flash = '<ellipse cx="320" cy="300" rx="320" ry="300" fill="{0}"><animate attributeName="opacity" values="0.9;0.5;0.9" dur="1.2s" repeatCount="indefinite"/></ellipse>'.format(glare)
    return OVERLAY.format(defs.svg(), flash + ring)


def shell():
    """A dome of hard, polished tallow shut over a character, a gleam sweeping across it again and again."""
    defs = Defs('shell-')
    dome = defs.bands('dome', [(0, '#fff4c8', 0.4), (0.6, '#e0c070', 0.2), (1, '#a07a30', 0.35)])
    gleam = defs.bands('gleam', [(0, '#fff', 0), (0.5, '#fff', 0.8), (1, '#fff', 0)], 1, 0)
    outline = 'M30 790 Q30 320 320 320 Q610 320 610 790 Z'
    body = ('<path d="{0}" fill="{1}" stroke="#c89a40" stroke-width="10" opacity="0.9"/>'
            '<path d="M80 770 Q80 365 320 365" stroke="#fffbe8" stroke-width="10" fill="none" opacity="0.7" stroke-linecap="round"/>'
            '<clipPath id="shell-inside"><path d="{0}"/></clipPath>'
            '<g clip-path="url(#shell-inside)"><rect x="-200" y="200" width="160" height="640" fill="{2}" transform="skewX(-20)">'
            '<animate attributeName="x" values="-200;760" dur="1.6s" repeatCount="indefinite"/></rect></g>').format(outline, dome, gleam)
    rivets = ''.join('<circle cx="{0}" cy="{1}" r="12" fill="#fff0b0" stroke="#a07a30" stroke-width="4"/>'.format(across, down)
                     for across, down in ((110, 560), (320, 380), (530, 560), (200, 430), (440, 430)))
    return OVERLAY.format(defs.svg(), body + rivets)
