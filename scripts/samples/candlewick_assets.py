"""Makes the pictures and sounds of the Candlewick Undercroft sample, from code alone: python3 candlewick_assets.py <folder>.

Above ground, Candlewick Lane at dusk (`lane.svg`) and its four buildings, one picture of `shopfront` per value of
the street (`shopfront-chandler.svg`, `shopfront-smithy.svg`, `shopfront-inn.svg`, `shopfront-door.svg`, the last
also the background of the way down, under its own name, `trapdoor.svg`, since a file serves one name), and the
three rooms the party walk into, the chandlery (`chandlery.svg`), Maud's smithy (`smithy.svg`, with its shopfront, drawn in
`candlewick_smithy.py`) and the inn's taproom (`taproom.svg`). Below, two floors, each composed by the engine
from a wall set drawn here: `brick` for the undercroft (`brick-front-1.svg`, `brick-left-0.svg`…, its backdrop
`brick-backdrop.svg`) and `vault` for the older stone of the deep, as far as a fresh candle lights (four squares); the
carved door that asks the riddle is a view drawn whole (`carved-door.svg`), and so are the stairs between the floors
(`stairs.svg`); the steps standing in the ways out, up (`upstairs.svg`) and down (`downstairs.svg`), are drawn in
`candlewick_steps.py`. A fight plays in the view of the floor it happens on.

The party are four cards: Wren, Bryn, Garran and Corin the lamplighter, each a portrait (`wren.svg`), striking
(`wren-attack.svg`) and knocked down (`wren-down.svg`); Corin is also found wrapped in moth silk (`corin-silk.svg`).
The foes breathe, flap and hover in a loop, SVG animations a browser plays in any picture (`rat.svg`, `moth.svg`,
`mother.svg`), and lunge in their `attack` pose. A bronze card frame goes around a foe (`border.svg`), a gold one
around the member picking a move (`chosen.svg`), and a haze of moth dust drifts over the poisoned (`haze.svg`). The
sounds: a strike, the candle's flare, the shield raised and the chime of a remedy; the steps are silent. The music, a piece per place and moment, is scored in `candlewick_music.py`.
"""
import sys
import zipfile
from pathlib import Path

import numpy

from candlewick_people import foes, party
from candlewick_smithy import smithy, smithy_front
from candlewick_steps import stair_pictures
from dungeon_views import (HEIGHT, WIDTH, along, candle_glow, door_inside, front_corners, full_stage, glow_layer, left_side_corners, polygon, section,
                           shaded, wall_set)
from candlewick_music import PIECES
from sample_music import tune_bytes
from sample_sounds import glide, noise, ogg_bytes, sequence, tone

CANDLE = '#ffcf7a'
# How the walls darken with distance: by 22% a square, down to a fifth of their colour.
FADE_FLOOR = 0.2
FADE_STEP = 0.22

BRICK = {'wall': '#7a3b2a', 'mortar': '#2a140c', 'floor': '#3a2a20', 'ceiling': '#140c08', 'door': '#6a4020', 'rows': 9, 'joints': 4}
VAULT = {'wall': '#55606e', 'mortar': '#1b2028', 'floor': '#2c3038', 'ceiling': '#0b0d12', 'door': '#3d3226', 'rows': 4, 'joints': 2}


def on_wall(corners, across, down):
    """The point of a wall seen in perspective `across` its width and `down` its height, both from 0 to 1."""
    (top_left, top_right, bottom_right, bottom_left) = corners
    return along(along(top_left, top_right, across), along(bottom_left, bottom_right, across), down)


def line(start, end, colour, width):
    return '<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{3:.1f}" stroke="{4}" stroke-width="{5:.1f}"/>'.format(
        start[0], start[1], end[0], end[1], colour, width)


def masonry(corners, depth, kind):
    """Courses of bricks or blocks across a wall, every other course's joints halfway along."""
    rows = kind['rows']
    joints = kind['joints'] * (2 if corners[0][1] == corners[1][1] else 1)
    width = max(1.2, 4.5 - depth)
    lines = []
    for row in range(rows):
        top = row / rows
        bottom = (row + 1) / rows
        if row > 0:
            lines.append(line(on_wall(corners, 0, top), on_wall(corners, 1, top), kind['mortar'], width))
        offset = 0.5 / joints if row % 2 else 0
        for joint in range(joints):
            across = offset + joint / joints
            if 0 < across < 1:
                lines.append(line(on_wall(corners, across, top), on_wall(corners, across, bottom), kind['mortar'], width))
    return ''.join(lines)


def wooden_door(corners, depth, kind):
    """A door of planks bound with iron, standing in the wall's foot."""
    inside = door_inside(corners)
    planks = ''.join(line(along(inside[0], inside[1], share), along(inside[3], inside[2], share), '#24150a', max(1.5, 4 - depth))
                     for share in (0.33, 0.66))
    bands = ''.join(line(along(inside[0], inside[3], share), along(inside[1], inside[2], share), '#1d1d1d', max(2, 7 - depth))
                    for share in (0.2, 0.8))
    return polygon(inside, shaded(kind['door'], depth, FADE_FLOOR, FADE_STEP), 'stroke="#1a0e06" stroke-width="5"') + planks + bands


def piece_of(kind):
    """How a piece of the wall set of `kind` is drawn: a wall of its masonry, with a door in it for a door piece."""
    def wall_piece(corners, depth, is_door):
        wall = polygon(corners, shaded(kind['wall'], depth, FADE_FLOOR, FADE_STEP), 'stroke="{0}" stroke-width="4"'.format(kind['mortar']))
        body = wall + masonry(corners, depth, kind)
        if is_door:
            body += wooden_door(corners, depth, kind)
        return full_stage(body)
    return wall_piece


def backdrop(kind):
    """The floor and ceiling behind every piece, sinking into the dark far ahead."""
    flags = ''.join(line((0, HEIGHT / 2 * (1 + 1 / (1 + depth * 0.85))), (WIDTH, HEIGHT / 2 * (1 + 1 / (1 + depth * 0.85))), kind['mortar'], 3)
                    for depth in (0.5, 1.5, 2.5, 3.5))
    beams = ''.join(line((0, HEIGHT / 2 * (1 - 1 / (1 + depth * 0.85))), (WIDTH, HEIGHT / 2 * (1 - 1 / (1 + depth * 0.85))), '#000', 6)
                    for depth in (0.5, 1.5, 2.5))
    gloom = ('<defs><radialGradient id="gloom" cx="50%" cy="50%" r="32%">'
             '<stop offset="0.35" stop-color="#030202"/><stop offset="1" stop-color="#030202" stop-opacity="0"/></radialGradient></defs>')
    return full_stage(gloom + '<rect width="{0}" height="{1}" fill="{2}"/><rect y="{1}" width="{0}" height="{1}" fill="{3}"/>{4}{5}'
                      '<rect width="{0}" height="{6}" fill="url(#gloom)"/>'.format(WIDTH, HEIGHT / 2, kind['ceiling'], kind['floor'], flags, beams, HEIGHT))


def inner(svg):
    """What a full-stage picture holds, to lay it into another."""
    return svg[svg.index('>') + 1:svg.rindex('</svg>')]


def mirrored(body):
    return '<g transform="translate({0} 0) scale(-1 1)">{1}</g>'.format(WIDTH, body)


def corridor(kind, depth, end):
    """A corridor `depth` squares long seen from inside, its walls on both sides, ended by `end` (a picture's body)."""
    piece = piece_of(kind)
    sides = ''.join(inner(piece(left_side_corners(square), square + 0.5, False)) for square in range(depth))
    return inner(backdrop(kind)) + sides + mirrored(sides) + end


def candlelight():
    """The party's candle, held low, lighting the view."""
    return candle_glow(CANDLE, 90, 80, 0.3) + glow_layer()


def carved_door():
    """The riddle door one square ahead, in the brick corridor: black oak, a face carved in it, its eyes open."""
    corners = front_corners(1, 0)
    wall = inner(piece_of(BRICK)(corners, 1, False))
    left, right, top, bottom = section(1)
    door_left, door_right = left + (right - left) * 0.18, left + (right - left) * 0.82
    door_top = top + (bottom - top) * 0.08
    middle = (door_left + door_right) / 2
    door = ('<path d="M{0:.1f} {1:.1f} L{0:.1f} {2:.1f} Q{3:.1f} {4:.1f} {5:.1f} {2:.1f} L{5:.1f} {1:.1f} Z" fill="#2a1d14" stroke="#0e0905" stroke-width="10"/>'
            ).format(door_left, bottom, door_top + 120, middle, door_top - 60, door_right)
    planks = ''.join(line((door_left + (door_right - door_left) * share, door_top + 40), (door_left + (door_right - door_left) * share, bottom), '#160e08', 5)
                     for share in (0.2, 0.4, 0.6, 0.8))
    face_y = door_top + 250
    face = ('<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="150" ry="185" fill="#3b2a1c" stroke="#120b06" stroke-width="8"/>'
            '<path d="M{2:.1f} {3:.1f} q50 -40 100 0" stroke="#120b06" stroke-width="10" fill="none"/>'
            '<path d="M{4:.1f} {3:.1f} q50 -40 100 0" stroke="#120b06" stroke-width="10" fill="none"/>'
            '<ellipse cx="{5:.1f}" cy="{6:.1f}" rx="26" ry="20" fill="{7}"/><ellipse cx="{8:.1f}" cy="{6:.1f}" rx="26" ry="20" fill="{7}"/>'
            '<circle cx="{5:.1f}" cy="{6:.1f}" r="9" fill="#120b06"/><circle cx="{8:.1f}" cy="{6:.1f}" r="9" fill="#120b06"/>'
            '<path d="M{9:.1f} {10:.1f} l-16 60 l32 0 z" fill="#2a1d14" stroke="#120b06" stroke-width="6"/>'
            '<path d="M{11:.1f} {12:.1f} q60 34 120 0" stroke="#120b06" stroke-width="12" fill="none"/>').format(
        middle, face_y, middle - 120, face_y - 70, middle + 20, middle - 60, face_y - 30, CANDLE, middle + 60, middle, face_y - 10, middle - 60, face_y + 90)
    ring = '<circle cx="{0:.1f}" cy="{1:.1f}" r="30" fill="none" stroke="#9a8a6a" stroke-width="9"/>'.format(door_right - 90, bottom - 260)
    return full_stage(corridor(BRICK, 1, wall + door + planks + face + ring) + candlelight())


def lane_sky():
    return ('<defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2347"/>'
            '<stop offset="0.7" stop-color="#5a3f5e"/><stop offset="1" stop-color="#c0705a"/></linearGradient></defs>'
            '<rect width="{0}" height="{1}" fill="url(#dusk)"/><circle cx="1320" cy="130" r="46" fill="#f4ecd0" opacity="0.9"/>').format(WIDTH, HEIGHT)


def window(left, top, width, height, lit=True):
    colour = '#ffcf7a' if lit else '#1d1a24'
    return ('<rect x="{0}" y="{1}" width="{2}" height="{3}" fill="{4}" stroke="#2a1a10" stroke-width="8"/>'
            '<line x1="{5}" y1="{1}" x2="{5}" y2="{6}" stroke="#2a1a10" stroke-width="6"/>').format(
        left, top, width, height, colour, left + width / 2, top + height)


def lane():
    """Candlewick Lane at dusk: timber houses leaning over the cobbles, their windows lit, a lamp post."""
    houses = []
    for index, (left, width, height, roof) in enumerate(((0, 330, 420, '#4a2a22'), (330, 300, 470, '#3b2c3a'), (630, 360, 440, '#5a3020'),
                                                          (990, 290, 490, '#3a3328'), (1280, 320, 430, '#4a2a22'))):
        top = 760 - height
        houses.append('<rect x="{0}" y="{1}" width="{2}" height="{3}" fill="{4}" stroke="#1a100a" stroke-width="8"/>'.format(
            left, top, width, height, ('#7a5a3a', '#6a5040', '#80603e')[index % 3]))
        houses.append(polygon([(left - 20, top), (left + width / 2, top - 140), (left + width + 20, top)], roof, 'stroke="#1a100a" stroke-width="8"'))
        houses.append(window(left + 50, top + 80, 90, 110, index % 2 == 0) + window(left + width - 140, top + 80, 90, 110, True))
    cobbles = ''.join('<ellipse cx="{0}" cy="{1}" rx="36" ry="12" fill="#4a4640"/>'.format(column * 90 + (row % 2) * 45, 790 + row * 34)
                      for row in range(4) for column in range(19))
    lamp = ('<rect x="1180" y="420" width="16" height="340" fill="#1d1d1d"/><rect x="1158" y="380" width="60" height="60" fill="{0}" stroke="#1d1d1d" stroke-width="8"/>'
            '<circle cx="1188" cy="410" r="120" fill="{0}" opacity="0.15"/>').format(CANDLE)
    return full_stage(lane_sky() + ''.join(houses) + '<rect y="760" width="{0}" height="140" fill="#2e2b28"/>'.format(WIDTH) + cobbles + lamp)


def street(body):
    """A building of Candlewick Lane at dusk, on its cobbles."""
    return full_stage(lane_sky() + '<rect y="760" width="{0}" height="140" fill="#2e2b28"/>{1}'.format(WIDTH, body))


def chandler():
    """Hesper's chandlery: a timber front, candles lit in its windows, a hanging sign shaped like a candle."""
    candles = ''.join('<rect x="{0}" y="500" width="22" height="90" fill="#f3ead2"/><ellipse cx="{1}" cy="488" rx="9" ry="16" fill="{2}"/>'.format(
        left, left + 11, CANDLE) for left in (480, 540, 600, 1000, 1060, 1120))
    sign = ('<line x1="1220" y1="300" x2="1360" y2="300" stroke="#1d1d1d" stroke-width="10"/><line x1="1340" y1="300" x2="1340" y2="340" stroke="#1d1d1d" stroke-width="4"/>'
            '<rect x="1322" y="350" width="36" height="110" fill="#f3ead2" stroke="#3a2a1a" stroke-width="5"/><ellipse cx="1340" cy="335" rx="12" ry="20" fill="{0}"/>').format(CANDLE)
    return street('<polygon points="340,260 800,80 1260,260" fill="#6b2f22" stroke="#2e1d10" stroke-width="10"/>'
                  '<rect x="380" y="260" width="840" height="500" fill="#7a5a3a" stroke="#2e1d10" stroke-width="10"/>'
                  '<rect x="440" y="440" width="230" height="200" fill="#2a1a0c" stroke="#2e1d10" stroke-width="10"/>'
                  '<rect x="930" y="440" width="230" height="200" fill="#2a1a0c" stroke="#2e1d10" stroke-width="10"/>'
                  + candles + '<rect x="710" y="440" width="180" height="320" fill="#4a2c14" stroke="#2e1d10" stroke-width="10"/>'
                  '<circle cx="860" cy="610" r="10" fill="#c9a46a"/>' + sign)


def inn():
    """The Lantern inn: two storeys of plaster and beams, a warm doorway and a lantern hung over it."""
    beams = ''.join('<line x1="{0}" y1="200" x2="{0}" y2="760" stroke="#3a2414" stroke-width="18"/>'.format(left) for left in (330, 560, 1040, 1270))
    lantern = ('<line x1="800" y1="200" x2="800" y2="260" stroke="#1d1d1d" stroke-width="6"/>'
               '<polygon points="770,260 830,260 845,340 755,340" fill="{0}" stroke="#1d1d1d" stroke-width="8"/>'
               '<circle cx="800" cy="300" r="110" fill="{0}" opacity="0.18"/>').format(CANDLE)
    return street('<polygon points="280,200 800,40 1320,200" fill="#3e4a5a" stroke="#1c222a" stroke-width="10"/>'
                  '<rect x="320" y="200" width="960" height="560" fill="#d8c8a8" stroke="#3a2414" stroke-width="12"/>'
                  '<line x1="320" y1="470" x2="1280" y2="470" stroke="#3a2414" stroke-width="18"/>' + beams
                  + window(400, 260, 120, 140) + window(1080, 260, 120, 140) + window(400, 540, 120, 140) + window(1080, 540, 120, 140)
                  + '<path d="M700 760 L700 540 Q800 460 900 540 L900 760 Z" fill="#ffcf7a" stroke="#3a2414" stroke-width="12"/>' + lantern)


def undercroft_door():
    """The way down: a low stone arch behind the chandlery, its steps sinking into the dark, a bolted trapdoor raised."""
    stones = ''.join('<rect x="{0}" y="{1}" width="150" height="70" fill="#5f5a54" stroke="#2a2724" stroke-width="6"/>'.format(
        320 + column * 160 - (row % 2) * 80, 300 + row * 76) for row in range(6) for column in range(7 if row % 2 == 0 else 8))
    steps = ''.join('<rect x="{0}" y="{1}" width="{2}" height="40" fill="{3}"/>'.format(640 + step * 14, 560 + step * 50, 320 - step * 28, shade)
                    for step, shade in enumerate(('#4a4540', '#3a3632', '#2a2724', '#1a1816')))
    return street('<rect x="300" y="290" width="1000" height="470" fill="#4a4540"/>' + stones
                  + '<path d="M600 760 L600 520 Q800 360 1000 520 L1000 760 Z" fill="#0b0908" stroke="#2a2724" stroke-width="14"/>' + steps
                  + '<polygon points="1000,520 1130,430 1130,700 1000,760" fill="#5a3a20" stroke="#24150a" stroke-width="8"/>'
                  + '<rect x="1060" y="560" width="40" height="14" fill="#1d1d1d"/>')


def candle(left, bottom, height, width=22):
    """A lit candle standing on `bottom`: a cream stick, its flame and a faint halo."""
    return ('<rect x="{0}" y="{1}" width="{2}" height="{3}" fill="#f3ead2" stroke="#3a2a1a" stroke-width="3"/>'
            '<ellipse cx="{4}" cy="{5}" rx="8" ry="14" fill="{6}"/><circle cx="{4}" cy="{5}" r="34" fill="{6}" opacity="0.15"/>').format(
        left, bottom - height, width, height, left + width / 2, bottom - height - 14, CANDLE)


def room(wall, floor, body):
    """An interior of the lane: a timber-framed wall over a plank floor, warm with its own light."""
    beams = ''.join('<line x1="{0}" y1="0" x2="{0}" y2="700" stroke="#2e1d10" stroke-width="18"/>'.format(left) for left in (40, 560, 1040, 1560))
    planks = ''.join('<line x1="0" y1="{0}" x2="{1}" y2="{0}" stroke="#1a100a" stroke-width="4"/>'.format(700 + row * 50, WIDTH) for row in range(1, 4))
    return full_stage('<rect width="{0}" height="700" fill="{1}"/>{2}<line x1="0" y1="60" x2="{0}" y2="60" stroke="#2e1d10" stroke-width="22"/>'
                      '<rect y="700" width="{0}" height="200" fill="{3}" stroke="#1a100a" stroke-width="8"/>{4}{5}'.format(WIDTH, wall, beams, floor, planks, body))


def chandlery():
    """Inside Hesper's chandlery: shelves of candles along the wall, blocks of raw wax stacked by a counter, candlelight everywhere."""
    shelves = ''.join('<rect x="120" y="{0}" width="820" height="18" fill="#4a2c14" stroke="#2e1d10" stroke-width="5"/>'.format(top) for top in (220, 360, 500))
    stock = ''.join(candle(150 + index * 70, top, (60, 90, 120)[(index + row) % 3]) for row, top in enumerate((220, 360, 500)) for index in range(12))
    wax = ''.join('<rect x="{0}" y="{1}" width="120" height="70" fill="#e8d8a0" stroke="#8a7440" stroke-width="5"/>'.format(left, top)
                  for left, top in ((1080, 630), (1210, 630), (1340, 630), (1140, 560), (1270, 560), (1205, 490)))
    counter = ('<rect x="160" y="620" width="760" height="180" fill="#6a4020" stroke="#2e1d10" stroke-width="10"/>'
               '<rect x="140" y="600" width="800" height="30" fill="#80502a" stroke="#2e1d10" stroke-width="8"/>'
               '<rect x="420" y="660" width="240" height="110" fill="none" stroke="#2e1d10" stroke-width="6"/>')
    dipping = ''.join('<line x1="{0}" y1="60" x2="{0}" y2="{1}" stroke="#f3ead2" stroke-width="10"/>'.format(1100 + index * 40, 150 + (index % 3) * 30)
                      for index in range(8))
    rack = '<line x1="1080" y1="60" x2="1420" y2="60" stroke="#2e1d10" stroke-width="14"/>' + dipping
    on_counter = candle(240, 600, 50, 30) + candle(820, 600, 40, 30)
    return room('#8a6a48', '#4a3424', shelves + stock + rack + wax + counter + on_counter)


def taproom():
    """Inside the Lantern inn: a stone hearth with its fire and the stew pot hung over it, tables and stools, a lantern on each table."""
    stones = ''.join('<rect x="{0}" y="{1}" width="110" height="60" fill="#6a6560" stroke="#2a2724" stroke-width="6"/>'.format(
        880 + column * 116 - (row % 2) * 58, 160 + row * 64) for row in range(9) for column in range(6))
    hearth = ('<clipPath id="chimney"><rect x="880" y="140" width="640" height="580"/></clipPath>'
              '<rect x="880" y="140" width="640" height="580" fill="#4a4540"/><g clip-path="url(#chimney)">' + stones + '</g>'
              + '<path d="M1000 720 L1000 460 Q1200 340 1400 460 L1400 720 Z" fill="#140c08" stroke="#2a2724" stroke-width="14"/>'
              '<rect x="860" y="120" width="680" height="40" fill="#4a2c14" stroke="#2e1d10" stroke-width="8"/>')
    fire = ('<path d="M1080 720 Q1120 560 1180 640 Q1200 500 1240 620 Q1290 540 1320 720 Z" fill="#e06a2a"/>'
            '<path d="M1130 720 Q1170 620 1200 670 Q1230 590 1270 720 Z" fill="{0}"/>'
            '<circle cx="1200" cy="640" r="180" fill="{0}" opacity="0.1"/>').format(CANDLE)
    pot = ('<line x1="1200" y1="400" x2="1200" y2="520" stroke="#1d1d1d" stroke-width="8"/>'
           '<path d="M1110 530 Q1110 640 1200 640 Q1290 640 1290 530 Z" fill="#2a2a2a" stroke="#0e0e0e" stroke-width="8"/>'
           '<rect x="1100" y="516" width="200" height="22" fill="#3a3a3a" stroke="#0e0e0e" stroke-width="6"/>'
           + ''.join('<path d="M{0} 500 q-20 -40 0 -80 q20 -40 0 -80" stroke="#d8d0c0" stroke-width="8" fill="none" opacity="0.5"/>'.format(left)
                     for left in (1160, 1240)))
    tables = ''.join(('<rect x="{0}" y="640" width="300" height="26" fill="#80502a" stroke="#2e1d10" stroke-width="8"/>'
                      '<rect x="{1}" y="666" width="22" height="134" fill="#4a2c14"/><rect x="{2}" y="666" width="22" height="134" fill="#4a2c14"/>'
                      '<rect x="{3}" y="700" width="70" height="16" fill="#6a4020" stroke="#2e1d10" stroke-width="5"/>'
                      '<rect x="{5}" y="716" width="14" height="84" fill="#4a2c14"/><rect x="{4}" y="700" width="70" height="16" fill="#6a4020" stroke="#2e1d10" stroke-width="5"/>'
                      '<rect x="{6}" y="716" width="14" height="84" fill="#4a2c14"/>').format(
        left, left + 30, left + 248, left - 90, left + 320, left - 62, left + 348) + candle(left + 140, 640, 40) for left in (120, 540))
    bowls = ''.join('<path d="M{0} 616 q30 44 60 0 Z" fill="#c9a46a" stroke="#3a2414" stroke-width="4"/>'.format(left) for left in (180, 340, 600, 740))
    window_light = window(280, 200, 160, 200) + window(620, 200, 160, 200)
    return room('#d8c8a8', '#4a3424', window_light + hearth + fire + pot + tables + bowls)


def cover():
    """The brick corridor down to a door, by candlelight: no title on it, the library writing the game's name in each language beside it."""
    return full_stage(corridor(BRICK, 3, inner(piece_of(BRICK)(front_corners(3, 0), 3, True))) + candlelight())


def stairs():
    """The stairs down to the deep: worn steps of old stone between vault walls, each edge pale over the dark drop to the next."""
    steps = []
    for step in range(8):
        depth = step * 0.45 + 0.5
        near_left, near_right, _, near_bottom = section(step * 0.45)
        far_left, far_right, _, far_bottom = section((step + 1) * 0.45)
        edge_left = along((far_left, far_bottom), (near_left, near_bottom), 0.3)
        edge_right = along((far_right, far_bottom), (near_right, near_bottom), 0.3)
        tread = polygon([(near_left, near_bottom), (near_right, near_bottom), (far_right, far_bottom), (far_left, far_bottom)], shaded('#5c6470', depth, FADE_FLOOR, FADE_STEP))
        drop = polygon([edge_left, edge_right, (far_right, far_bottom), (far_left, far_bottom)], '#07090c', 'opacity="0.85"')
        nosing = line(edge_left, edge_right, shaded('#c8d0dc', depth, FADE_FLOOR, FADE_STEP), max(2, 8 - step))
        steps.append(tread + drop + nosing)
    return full_stage(corridor(VAULT, 4, ''.join(reversed(steps))) + candlelight())


def frame(colour, light, dark):
    """A card's frame, 300 pixels square: a band 90 pixels wide all round, which the engine stretches by its edges."""
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">'
            '<path d="M0 0 H300 V300 H0 Z M90 90 V210 H210 V90 Z" fill="{0}" fill-rule="evenodd"/>'
            '<rect x="8" y="8" width="284" height="284" fill="none" stroke="{1}" stroke-width="10"/>'
            '<rect x="70" y="70" width="160" height="160" fill="none" stroke="{2}" stroke-width="14"/>'
            '<rect x="40" y="40" width="220" height="220" fill="none" stroke="{2}" stroke-width="5"/>'
            '{3}</svg>').format(colour, light, dark, ''.join('<circle cx="{0}" cy="{1}" r="12" fill="{2}" stroke="{3}" stroke-width="4"/>'.format(
                across, down, light, dark) for across in (40, 260) for down in (40, 260)))


def haze():
    """A green haze of moth dust drifting over the poisoned, its motes rising and falling in a loop."""
    clouds = ''.join(('<ellipse cx="{0}" cy="{1}" rx="{2}" ry="{3}" fill="#9ccf5a" opacity="0.28">'
                      '<animateTransform attributeName="transform" type="translate" values="0 0;{4} -20;0 0" dur="{5}s" repeatCount="indefinite"/></ellipse>').format(
        across, down, width, height, drift, duration) for across, down, width, height, drift, duration in ((200, 520, 220, 120, 40, 3.2), (430, 400, 210, 130, -40, 2.8),
                                                                             (320, 640, 260, 110, 30, 3.6), (300, 260, 180, 100, -30, 3.0)))
    motes = ''.join(('<circle cx="{0}" cy="{1}" r="7" fill="#d8f0a0"><animate attributeName="cy" values="{1};{2};{1}" dur="{3}s" repeatCount="indefinite"/>'
                     '</circle>').format(across, down, down - 120, duration) for across, down, duration in ((140, 600, 2.2), (260, 520, 2.6), (380, 640, 2.0), (500, 560, 2.8), (320, 420, 2.4)))
    return '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="810" viewBox="0 0 640 810">{0}{1}</svg>'.format(clouds, motes)


def sounds():
    """A blade striking home, the candle's flare, a shield raised, and the chime of a remedy."""
    generator = numpy.random.default_rng(23)
    return {
        'strike.ogg': ogg_bytes('strike', sequence([(0, noise(0.18, 1500, 7000, 0.05, generator)), (0.05, tone(160, 0.25, 0.06, (1, 0.5, 0.2)))]), 0.6),
        'flare.ogg': ogg_bytes('flare', sequence([(0, noise(0.6, 300, 2500, 0.25, generator, attack=0.08)), (0, 0.4 * glide(300, 900, 0.5, 0.25))]), 0.55),
        'guard.ogg': ogg_bytes('guard', sequence([(0, tone(420, 0.6, 0.2, (1, 0.6, 0.4, 0.2))), (0, noise(0.06, 2000, 8000, 0.02, generator))]), 0.5),
        'chime.ogg': ogg_bytes('chime', sequence([(0, tone(880, 0.9, 0.35)), (0.12, tone(1320, 0.8, 0.3)), (0.24, tone(1760, 0.7, 0.25))]), 0.45),
    }


def entry(name, permissions):
    """A zip entry of a fixed date, readable once unzipped, so that the zip is the same on every run."""
    info = zipfile.ZipInfo(name, date_time=(2026, 12, 20, 12, 0, 0))
    info.external_attr = permissions << 16
    return info


def main():
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    files = {
        'cover.svg': cover(),
        'lane.svg': lane(),
        'shopfront-chandler.svg': chandler(),
        'shopfront-inn.svg': inn(),
        'shopfront-smithy.svg': smithy_front(street),
        'shopfront-door.svg': undercroft_door(),
        'trapdoor.svg': undercroft_door(),
        'chandlery.svg': chandlery(),
        'taproom.svg': taproom(),
        'smithy.svg': smithy(),
        'brick-backdrop.svg': backdrop(BRICK),
        **wall_set('brick', 4, piece_of(BRICK)),
        'vault-backdrop.svg': backdrop(VAULT),
        **wall_set('vault', 4, piece_of(VAULT)),
        'carved-door.svg': carved_door(),
        'stairs.svg': stairs(),
        **stair_pictures(),
        **party(),
        **foes(),
        'border.svg': frame('#8a5a2a', '#e0b070', '#3a2410'),
        'chosen.svg': frame('#d8a830', '#fff0a0', '#6a4a10'),
        'haze.svg': haze(),
        **sounds(),
        **{'{0}.ogg'.format(name): tune_bytes(name, tune) for name, tune in PIECES.items()},
    }
    with zipfile.ZipFile(folder / 'candlewick-assets.zip', 'w') as archive:
        archive.writestr(entry('candlewick-assets/', 0o755), '')
        for name, content in files.items():
            archive.writestr(entry('candlewick-assets/' + name, 0o644), content, zipfile.ZIP_DEFLATED)


main()
