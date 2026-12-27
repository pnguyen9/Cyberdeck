"""Makes the pictures and sounds of the Candlewick Undercroft sample, from code alone: python3 candlewick_assets.py <folder>.

Above ground, Candlewick Lane at dusk, its lamp dark (`lane.svg`), and at dawn (`lane-dawn.svg`, `lane-dawn-lit.svg`
once its lamp is lit again), and its four buildings, one picture of `shopfront` per value of
the street (`shopfront-chandler.svg`, `shopfront-smithy.svg`, `shopfront-inn.svg`, `shopfront-door.svg`, the last
also the background of the way down, under its own name, `trapdoor.svg`, since a file serves one name, and
`trapdoor-bolted.svg` while Hesper keeps the key), and the
three rooms the party walk into, the chandlery (`chandlery.svg`), Maud's smithy (`smithy.svg`, with its shopfront, drawn in
`candlewick_smithy.py`) and the inn's taproom (`taproom.svg`). Below, four floors, each composed by the engine
from a wall set drawn here: `brick` for the undercroft (`brick-front-1.svg`, `brick-left-0.svg`…, its backdrop
`brick-backdrop.svg`), `vault` for the older stone of the deep, `tile` for the dipping halls and `comb` for the wax
hive, as far as a fresh candle lights (four squares), their doors shut, opened (`brick-open-door-front-1.svg`) and the
doorway the party stands in (`brick-open-door-front-0.svg`); the carved door that asks the riddle is a view drawn whole
(`carved-door.svg`), and so are the stairs down to each floor (`stairs.svg` to the deep, `stairs-tile.svg` to the halls, `stairs-comb.svg` to the hive); the winding steps in the ways out, standing up (`upstairs.svg`) or lying on the floor down (`downstairs.svg`), are drawn in
`candlewick_steps.py`, the halls' cold furnace standing in its square (`great-furnace.svg`) in `candlewick_furnace.py`, and the other
curiosities standing in theirs (`tallow-vat.svg`, `lectern.svg`…) in `candlewick_curiosities.py`, those lying on their floors (`wax-drips.svg`, `rotten-boards.svg`…) in `candlewick_floors.py`. A fight plays in the view of the floor it happens on.

The party are four cards: Wren, Bryn, Garran and Corin the lamplighter, each a portrait (`wren.svg`), striking
(`wren-attack.svg`) and knocked down (`wren-down.svg`); Corin is also found wrapped in moth silk (`corin-silk.svg`).
The foes breathe, flap and hover in a loop, SVG animations a browser plays in any picture (`rat.svg`, `moth.svg`,
`mother.svg`, and the lower floors' foes drawn in `candlewick_foes.py`), and lunge in their `attack` pose. A bronze card frame goes around a foe (`border.svg`), a gold one
around the member picking a move (`chosen.svg`); overlays, drawn in `candlewick_overlays.py`, lick flames up a
burning foe (`flames.svg`), drift a green haze of moth dust over the poisoned (`haze.svg`), wind grub silk round a
bound member (`silk.svg`), circle stars round a dazzled foe (`dazzle.svg`) and shut a gleaming dome over a beetle's
shell (`shell.svg`). The
sounds: a strike, the candle's flare, the shield raised and the chime of a remedy, then the foes' bite (`bite.ogg`),
wing beat and sting (`sting.ogg`), heavy wing (`great-wing.ogg`) and dust storm (`dust.ogg`), and a party member hurt
(`hurt.ogg`); the puzzle doors' lock, seal click, wrong clack, buzz and humming comb (`lock.ogg`, `seal.ogg`,
`clack.ogg`, `buzz.ogg`, `comb.ogg`); the steps are silent. The music, a piece per place and moment, is scored in `candlewick_music.py`.
"""
import sys
import zipfile
from pathlib import Path

import numpy

from candlewick_lane import candle, chandler, inn, lane, street, undercroft_door, window
from candlewick_overlays import dazzle, flames, haze, shell, silk
from candlewick_people import foes, party
from candlewick_smithy import smithy, smithy_front
from candlewick_steps import stair_pictures
from candlewick_walls import BRICK, COMB, FADE_FLOOR, FADE_STEP, KINDS, TILE, VAULT, backdrop, corridor, inner, line, piece_of
from candlewick_foes import lower_foes
from candlewick_furnace import furnace
from candlewick_curiosities import curiosities
from candlewick_floors import floor_pictures
from gradients import Defs, shine
from dungeon_views import HEIGHT, WIDTH, along, candle_glow, front_corners, full_stage, glow_layer, polygon, section, shaded, wall_set
from candlewick_music import PIECES
from sample_music import tune_bytes
from sample_sounds import glide, noise, ogg_bytes, sequence, tone

CANDLE = '#ffcf7a'


def candlelight():
    """The party's candle, held low, lighting the view."""
    return candle_glow(CANDLE, 90, 80, 0.3) + glow_layer()


def carved_door():
    """The riddle door one square ahead, in the brick corridor: black oak, a face carved in it, its eyes open."""
    corners = front_corners(1, 0)
    wall = inner(piece_of(BRICK)(corners, 1, None))
    left, right, top, bottom = section(1)
    door_left, door_right = left + (right - left) * 0.18, left + (right - left) * 0.82
    door_top = top + (bottom - top) * 0.08
    middle = (door_left + door_right) / 2
    defs = Defs('carved-')
    oak = defs.radial('oak', '#55402c', '#160e08', 0.5, 0.75, 0.8)
    plank = defs.bands('plank', [(0, '#000', 0.35), (0.3, '#000', 0), (0.7, '#000', 0), (1, '#000', 0.35)], 1, 0)
    carving = defs.radial('carving', '#6a4c34', '#2a1d14', 0.45, 0.35, 0.75)
    eye = defs.radial('eye', '#fff4c0', '#e09a30', 0.45, 0.4, 0.7)
    brass = defs.linear('brass', '#e0cc96', '#5a4a2a', 1, 1)
    door = ('<path d="M{0:.1f} {1:.1f} L{0:.1f} {2:.1f} Q{3:.1f} {4:.1f} {5:.1f} {2:.1f} L{5:.1f} {1:.1f} Z" fill="{6}" stroke="#0e0905" stroke-width="10"/>'
            ).format(door_left, bottom, door_top + 120, middle, door_top - 60, door_right, oak)
    planks = ''.join('<rect x="{0:.1f}" y="{1:.1f}" width="{2:.1f}" height="{3:.1f}" fill="{4}"/>'.format(
        door_left + (door_right - door_left) * share, door_top + 40, (door_right - door_left) * 0.2, bottom - door_top - 40, plank) for share in (0.2, 0.4, 0.6))
    planks += ''.join(line((door_left + (door_right - door_left) * share, door_top + 40), (door_left + (door_right - door_left) * share, bottom), '#160e08', 5)
                      for share in (0.2, 0.4, 0.6, 0.8))
    face_y = door_top + 250
    face = ('<ellipse cx="{0:.1f}" cy="{1:.1f}" rx="150" ry="185" fill="{13}" stroke="#120b06" stroke-width="8"/>'
            '<path d="M{2:.1f} {3:.1f} q50 -40 100 0" stroke="#120b06" stroke-width="10" fill="none"/>'
            '<path d="M{4:.1f} {3:.1f} q50 -40 100 0" stroke="#120b06" stroke-width="10" fill="none"/>'
            '<circle cx="{5:.1f}" cy="{6:.1f}" r="60" fill="{15}"/><circle cx="{8:.1f}" cy="{6:.1f}" r="60" fill="{15}"/>'
            '<ellipse cx="{5:.1f}" cy="{6:.1f}" rx="26" ry="20" fill="{7}"/><ellipse cx="{8:.1f}" cy="{6:.1f}" rx="26" ry="20" fill="{7}"/>'
            '<circle cx="{5:.1f}" cy="{6:.1f}" r="9" fill="#120b06"/><circle cx="{8:.1f}" cy="{6:.1f}" r="9" fill="#120b06"/>'
            '<path d="M{9:.1f} {10:.1f} l-16 60 l32 0 z" fill="#2a1d14" stroke="#120b06" stroke-width="6"/>'
            '<path d="M{11:.1f} {12:.1f} q60 34 120 0" stroke="#120b06" stroke-width="12" fill="none"/>{14}').format(
        middle, face_y, middle - 120, face_y - 70, middle + 20, middle - 60, face_y - 30, eye, middle + 60, middle, face_y - 10, middle - 60, face_y + 90,
        carving, shine(middle - 70, face_y - 110, 40, 18, -25, 0.12), defs.halo('stare', CANDLE, 0.5))
    ring = '<circle cx="{0:.1f}" cy="{1:.1f}" r="30" fill="none" stroke="{2}" stroke-width="9"/>'.format(door_right - 90, bottom - 260, brass)
    return full_stage(defs.svg() + corridor(BRICK, 1, wall + door + planks + face + ring) + candlelight())


def room(wall, floor, body):
    """An interior of the lane: a timber-framed wall over a plank floor, warm with its own light."""
    beams = ''.join('<line x1="{0}" y1="0" x2="{0}" y2="700" stroke="#2e1d10" stroke-width="18"/>'.format(left) for left in (40, 560, 1040, 1560))
    planks = ''.join('<line x1="0" y1="{0}" x2="{1}" y2="{0}" stroke="#1a100a" stroke-width="4"/>'.format(700 + row * 50, WIDTH) for row in range(1, 4))
    return full_stage('<rect width="{0}" height="700" fill="{1}"/>{2}<line x1="0" y1="60" x2="{0}" y2="60" stroke="#2e1d10" stroke-width="22"/>'
                      '<rect y="700" width="{0}" height="200" fill="{3}" stroke="#1a100a" stroke-width="8"/>{4}{5}'.format(WIDTH, wall, beams, floor, planks, body))


def chandlery():
    """Inside Hesper's chandlery: shelves of candles along the wall, blocks of raw wax stacked by a counter, candlelight everywhere."""
    shelves = ''.join('<rect x="120" y="{0}" width="820" height="18" fill="#4a2c14" stroke="#2e1d10" stroke-width="5"/>'.format(top) for top in (220, 360, 500))
    defs = Defs('chandlery-')
    stock = ''.join(candle(defs, 150 + index * 70, top, (60, 90, 120)[(index + row) % 3]) for row, top in enumerate((220, 360, 500)) for index in range(12))
    wax = ''.join('<rect x="{0}" y="{1}" width="120" height="70" fill="#e8d8a0" stroke="#8a7440" stroke-width="5"/>'.format(left, top)
                  for left, top in ((1080, 630), (1210, 630), (1340, 630), (1140, 560), (1270, 560), (1205, 490)))
    counter = ('<rect x="160" y="620" width="760" height="180" fill="#6a4020" stroke="#2e1d10" stroke-width="10"/>'
               '<rect x="140" y="600" width="800" height="30" fill="#80502a" stroke="#2e1d10" stroke-width="8"/>'
               '<rect x="420" y="660" width="240" height="110" fill="none" stroke="#2e1d10" stroke-width="6"/>')
    dipping = ''.join('<line x1="{0}" y1="60" x2="{0}" y2="{1}" stroke="#f3ead2" stroke-width="10"/>'.format(1100 + index * 40, 150 + (index % 3) * 30)
                      for index in range(8))
    rack = '<line x1="1080" y1="60" x2="1420" y2="60" stroke="#2e1d10" stroke-width="14"/>' + dipping
    on_counter = candle(defs, 240, 600, 50, 30) + candle(defs, 820, 600, 40, 30)
    return room('#8a6a48', '#4a3424', defs.svg() + shelves + stock + rack + wax + counter + on_counter)


def taproom():
    """Inside the Lantern inn: a stone hearth with its fire and the stew pot hung over it, tables and stools, a lantern on each table."""
    defs = Defs('taproom-')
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
        left, left + 30, left + 248, left - 90, left + 320, left - 62, left + 348) + candle(defs, left + 140, 640, 40) for left in (120, 540))
    bowls = ''.join('<path d="M{0} 616 q30 44 60 0 Z" fill="#c9a46a" stroke="#3a2414" stroke-width="4"/>'.format(left) for left in (180, 340, 600, 740))
    window_light = window(defs, 280, 200, 160, 200) + window(defs, 620, 200, 160, 200)
    return room('#d8c8a8', '#4a3424', defs.svg() + window_light + hearth + fire + pot + tables + bowls)


def cover():
    """The brick corridor down to a door, by candlelight: no title on it, the library writing the game's name in each language beside it."""
    return full_stage(corridor(BRICK, 3, inner(piece_of(BRICK)(front_corners(3, 0), 3, 'closed'))) + candlelight())


def stairs(kind, stone):
    """Stairs down between the walls of `kind`, the floor they lead to: worn steps of `stone`, each edge pale over the dark drop to the next."""
    steps = []
    for step in range(8):
        depth = step * 0.45 + 0.5
        near_left, near_right, _, near_bottom = section(step * 0.45)
        far_left, far_right, _, far_bottom = section((step + 1) * 0.45)
        edge_left = along((far_left, far_bottom), (near_left, near_bottom), 0.3)
        edge_right = along((far_right, far_bottom), (near_right, near_bottom), 0.3)
        tread = polygon([(near_left, near_bottom), (near_right, near_bottom), (far_right, far_bottom), (far_left, far_bottom)], shaded(stone, depth, FADE_FLOOR, FADE_STEP))
        drop = polygon([edge_left, edge_right, (far_right, far_bottom), (far_left, far_bottom)], '#07090c', 'opacity="0.85"')
        nosing = line(edge_left, edge_right, shaded('#c8d0dc', depth, FADE_FLOOR, FADE_STEP), max(2, 8 - step))
        steps.append(tread + drop + nosing)
    return full_stage(corridor(kind, 4, ''.join(reversed(steps))) + candlelight())


def frame(colour, light, dark):
    """A card's frame, 300 pixels square: a band 90 pixels wide all round, which the engine stretches by its edges."""
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">'
            '<path d="M0 0 H300 V300 H0 Z M90 90 V210 H210 V90 Z" fill="{0}" fill-rule="evenodd"/>'
            '<rect x="8" y="8" width="284" height="284" fill="none" stroke="{1}" stroke-width="10"/>'
            '<rect x="70" y="70" width="160" height="160" fill="none" stroke="{2}" stroke-width="14"/>'
            '<rect x="40" y="40" width="220" height="220" fill="none" stroke="{2}" stroke-width="5"/>'
            '{3}</svg>').format(colour, light, dark, ''.join('<circle cx="{0}" cy="{1}" r="12" fill="{2}" stroke="{3}" stroke-width="4"/>'.format(
                across, down, light, dark) for across in (40, 260) for down in (40, 260)))


def sounds():
    """
    The party's moves, a blade striking home, the candle's flare, a shield raised and the chime of a remedy; the foes',
    a rat's bite, a moth's wing beat and sting, the Moth Mother's heavy wing and her dust storm; and the dull blow
    of a party member taking a hit.
    """
    generator = numpy.random.default_rng(23)
    return {
        'strike.ogg': ogg_bytes('strike', sequence([(0, noise(0.18, 1500, 7000, 0.05, generator)), (0.05, tone(160, 0.25, 0.06, (1, 0.5, 0.2)))]), 0.6),
        'flare.ogg': ogg_bytes('flare', sequence([(0, noise(0.6, 300, 2500, 0.25, generator, attack=0.08)), (0, 0.4 * glide(300, 900, 0.5, 0.25))]), 0.55),
        'guard.ogg': ogg_bytes('guard', sequence([(0, tone(420, 0.6, 0.2, (1, 0.6, 0.4, 0.2))), (0, noise(0.06, 2000, 8000, 0.02, generator))]), 0.5),
        'chime.ogg': ogg_bytes('chime', sequence([(0, tone(880, 0.9, 0.35)), (0.12, tone(1320, 0.8, 0.3)), (0.24, tone(1760, 0.7, 0.25))]), 0.45),
        'bite.ogg': ogg_bytes('bite', sequence([(0, noise(0.08, 2500, 9000, 0.015, generator)), (0.07, noise(0.1, 1800, 7000, 0.02, generator)),
                                                (0.07, tone(240, 0.12, 0.03, (1, 0.5)))]), 0.55),
        'sting.ogg': ogg_bytes('sting', sequence([*((start, noise(0.12, 300, 2200, 0.035, generator, attack=0.02)) for start in (0, 0.07, 0.14)),
                                                  (0.24, 0.5 * glide(2400, 1600, 0.15, 0.05))]), 0.45),
        'great-wing.ogg': ogg_bytes('great-wing', sequence([*((start, noise(0.5, 60, 900, 0.15, generator, attack=0.12)) for start in (0, 0.4)),
                                                            (0.1, 0.5 * tone(65, 0.6, 0.2, (1, 0.4)))]), 0.6),
        'dust.ogg': ogg_bytes('dust', sequence([(0, noise(1.4, 1800, 8000, 0.45, generator, attack=0.3)), (0, 0.6 * noise(1.2, 50, 350, 0.4, generator, attack=0.2))]), 0.5),
        'hurt.ogg': ogg_bytes('hurt', sequence([(0, tone(85, 0.3, 0.07, (1, 0.4, 0.1))), (0, noise(0.08, 120, 1200, 0.025, generator))]), 0.6),
        **door_sounds(),
    }


def hum_note(frequency, duration):
    """A note hummed by the wax comb: a soft, buzzing tone that swells and fades."""
    return tone(frequency, duration, duration * 0.6, (1, 0.5, 0.35, 0.2, 0.12), attack=0.06)


def door_sounds():
    """
    The puzzle doors': the riddle door's lock turning with a heavy clunk, a wax seal sinking in with a soft click, the
    seals popping back with a dull clack, the comb's cross buzz, and the comb humming its five notes back as it parts.
    """
    generator = numpy.random.default_rng(29)
    tune = [(index * 0.2, hum_note(frequency, 0.3)) for index, frequency in enumerate((220, 330, 330, 220, 330))]
    return {
        'lock.ogg': ogg_bytes('lock', sequence([(0, noise(0.12, 600, 3000, 0.04, generator)), (0.1, 0.5 * glide(180, 120, 0.25, 0.1)),
                                                (0.32, tone(70, 0.4, 0.09, (1, 0.5, 0.2))), (0.32, noise(0.1, 80, 900, 0.03, generator)),
                                                (0.5, noise(0.04, 2500, 7000, 0.01, generator))]), 0.6),
        'seal.ogg': ogg_bytes('seal', sequence([(0, noise(0.06, 200, 1400, 0.025, generator, attack=0.01)), (0.04, tone(620, 0.12, 0.025, (1, 0.3)))]), 0.45),
        'clack.ogg': ogg_bytes('clack', sequence([*((start, tone(150, 0.2, 0.04, (1, 0.6, 0.3))) for start in (0, 0.09)),
                                                  *((start, noise(0.05, 400, 2500, 0.015, generator)) for start in (0, 0.09))]), 0.55),
        'buzz.ogg': ogg_bytes('buzz', sequence([(0, numpy.tanh(4 * hum_note(110, 0.5))), (0, 0.6 * hum_note(116, 0.5))]), 0.35),
        'comb.ogg': ogg_bytes('comb', sequence([*tune, (1.0, noise(0.9, 300, 2400, 0.35, generator, attack=0.25)), (1.0, 0.6 * hum_note(220, 1.0))]), 0.5),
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
        'lane-dawn.svg': lane(dawn=True),
        'lane-dawn-lit.svg': lane(dawn=True, lit=True),
        'shopfront-chandler.svg': chandler(),
        'shopfront-inn.svg': inn(),
        'shopfront-smithy.svg': smithy_front(street),
        'shopfront-door.svg': undercroft_door(),
        'trapdoor.svg': undercroft_door(),
        'trapdoor-bolted.svg': undercroft_door(bolted=True),
        'chandlery.svg': chandlery(),
        'taproom.svg': taproom(),
        'smithy.svg': smithy(),
        **{'{0}-backdrop.svg'.format(kind['name']): backdrop(kind) for kind in KINDS},
        **{name: picture for kind in KINDS for name, picture in wall_set(kind['name'], 4, piece_of(kind)).items()},
        'carved-door.svg': carved_door(),
        'great-furnace.svg': furnace(),
        **curiosities(),
        **floor_pictures(),
        'stairs.svg': stairs(VAULT, '#5c6470'),
        'stairs-tile.svg': stairs(TILE, '#6a5844'),
        'stairs-comb.svg': stairs(COMB, '#8a6a34'),
        **stair_pictures(),
        **party(),
        **foes(),
        **lower_foes(),
        'border.svg': frame('#8a5a2a', '#e0b070', '#3a2410'),
        'chosen.svg': frame('#d8a830', '#fff0a0', '#6a4a10'),
        'flames.svg': flames(),
        'haze.svg': haze(),
        'silk.svg': silk(),
        'dazzle.svg': dazzle(),
        'shell.svg': shell(),
        **sounds(),
        **{'{0}.ogg'.format(name): tune_bytes(name, tune) for name, tune in PIECES.items()},
    }
    with zipfile.ZipFile(folder / 'candlewick-assets.zip', 'w') as archive:
        archive.writestr(entry('candlewick-assets/', 0o755), '')
        for name, content in files.items():
            archive.writestr(entry('candlewick-assets/' + name, 0o644), content, zipfile.ZIP_DEFLATED)


main()
