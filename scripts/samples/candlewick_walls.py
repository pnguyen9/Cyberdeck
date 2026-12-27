"""The wall sets of the Candlewick Undercroft, drawn for `candlewick_assets.py`: `brick` for the undercroft, `vault`
for the older stone of the deep, `tile` for the glazed walls of the dipping halls and `comb` for the moths' wax hive,
its doorways hung with silk.

Every block is shaded by the party's candle, held low in the middle of the passage: lit near it, darker with distance
and towards the ceiling. Each piece names its gradients with a prefix of its own, since the corridor pictures lay
several pieces into one SVG; the light comes from the middle, so the engine's mirrored right-hand pieces stay true.

Walls side by side read as one: a pattern leaves each edge of a wall as it enters the next one, mirrored or not, in
line with it or around a corner, and shows a little past both ends (`SHOWN_PAST`), so that no gap is left between two
pieces. A piece is drawn farther still (`DRAWN_PAST`) and cut out once finished: its layers, each softened at an end of
its own, would leave a line there.
"""
from dungeon_views import HEIGHT, WIDTH, along, door_inside, full_stage, left_side_corners, opened_door, outline_of, polygon, wall_around_doorway
from gradients import Defs, tone

# How the walls darken with distance: by 26% of their colour a square, down to a fifth of it.
FADE_FLOOR = 0.2
FADE_STEP = 0.26

# A set's `joints` are its blocks or cells across a wall seen aslant, foreshortened, and across one facing the party.
BRICK = {'name': 'brick', 'wall': '#8a4430', 'mortar': '#2a140c', 'floor': '#4a3626', 'ceiling': '#1c120c', 'door': '#7a4a24',
         'rows': 9, 'joints': (4, 8), 'gap': 0.16}
VAULT = {'name': 'vault', 'wall': '#66717f', 'mortar': '#1b2028', 'floor': '#363b44', 'ceiling': '#10131a', 'door': '#4d3e2c',
         'rows': 4, 'joints': (2, 4), 'gap': 0.07}
TILE = {'name': 'tile', 'wall': '#3f8a78', 'mortar': '#d6c8a0', 'floor': '#5a4430', 'ceiling': '#151a18', 'door': '#3c5a40',
        'rows': 8, 'joints': (3, 6), 'gap': 0.2, 'gloss': True}
COMB = {'name': 'comb', 'wall': '#c8922c', 'mortar': '#4a2c10', 'floor': '#6a6258', 'ceiling': '#24160a', 'door': '#cfc8bc',
        'rows': 5, 'joints': (4, 6), 'gap': 0.1, 'cells': True, 'silk': True}
KINDS = (BRICK, VAULT, TILE, COMB)
IRON = '#8a9098'
IRON_DARK = '#24272c'
# How far past its ends a wall shows, in pixels, over or under the wall that follows it, and how far it is drawn before it is cut out.
SHOWN_PAST = 2
DRAWN_PAST = 6
# An opacity too near 1 to be seen, which makes a browser finish a group before cutting it out, where it would cut each shape in turn.
AS_ONE = 0.999
# How thick the line along a wall's top and foot is, in pixels.
EDGE = 4
# How dark the gloom under the ceiling is at its darkest, how far down a wall it reaches, and in how many steps it fades on a wall seen aslant.
GLOOM = 0.55
GLOOM_REACH = 0.6
GLOOM_STEPS = 24
# Three faces a block may have, so that a wall is not all one block repeated: a lit top and a shadowed foot, in varying amounts.
FACES = ((0.22, 0.32), (0.12, 0.4), (0.3, 0.22))


def light(depth):
    """How much of the candle reaches a wall `depth` squares off, near 1.2 at the party's feet."""
    return max(FADE_FLOOR, 1.2 - depth * FADE_STEP)


def line(start, end, colour, width):
    return '<line x1="{0:.1f}" y1="{1:.1f}" x2="{2:.1f}" y2="{3:.1f}" stroke="{4}" stroke-width="{5:.1f}"/>'.format(
        start[0], start[1], end[0], end[1], colour, width)


def on_wall(corners, across, down):
    """
    The point of a wall seen in perspective `across` its width and `down` its height, both from 0 to 1: on a wall going
    away from the party, equal shares across look narrower as they get farther.
    """
    (top_left, top_right, bottom_right, bottom_left) = corners
    shrinking = (bottom_right[1] - top_right[1]) / (bottom_left[1] - top_left[1])
    across = across / (shrinking + (1 - shrinking) * across)
    return along(along(top_left, top_right, across), along(bottom_left, bottom_right, across), down)


def patch(corners, left, top, right, bottom):
    """The part of a wall between two shares across and two shares down, as a polygon's corners."""
    return [on_wall(corners, left, top), on_wall(corners, right, top), on_wall(corners, right, bottom), on_wall(corners, left, bottom)]


def is_side(corners):
    return corners[0][1] != corners[1][1]


def ends(corners, past=DRAWN_PAST):
    """The shares across a wall its drawing starts and stops at, `past` pixels beyond its edges."""
    near, far = on_wall(corners, 0.01, 0)[0] - corners[0][0], corners[1][0] - on_wall(corners, 0.99, 0)[0]
    return -past * 0.01 / near, 1 + past * 0.01 / far


def joints_across(corners, kind):
    """How many blocks or cells of the wall set of `kind` a wall holds across."""
    aslant, facing = kind['joints']
    return aslant if is_side(corners) else facing


def wall_light(defs, name, corners, depth, colour):
    """
    The candlelight on a wall of `colour`, as the gradient `name`: along a side wall from its near end to its far end,
    around the passage's middle on a wall facing the party.
    """
    if is_side(corners):
        near, far = corners[0], corners[1]
        middle_near = (near[0], HEIGHT / 2)
        middle_far = (far[0], HEIGHT / 2)
        return defs.between(name, middle_near, middle_far, [(0, tone(colour, light(depth - 0.5))), (1, tone(colour, light(depth + 0.5)))])
    left, right, _, bottom = corners[0][0], corners[1][0], corners[0][1], corners[2][1]
    width = right - left
    return defs.around(name, (WIDTH / 2, bottom - width * 0.15), width * 1.6,
                       [(0, tone(colour, light(depth - 0.4))), (1, tone(colour, light(depth + 0.6)))], 0.8)


def masonry(defs, corners, depth, kind):
    """
    Courses of bricks or blocks, every other course's joints halfway along, each block a lit face over the mortar. The
    blocks at both ends of those courses are halves, whose other half is on the next wall.
    """
    rows = kind['rows']
    joints = joints_across(corners, kind)
    start, stop = ends(corners)
    fill = wall_light(defs, 'lit', corners, depth, kind['wall'])
    faces = [defs.bands('face{0}'.format(index), [(0, '#fff', top), (0.4, '#fff', 0), (0.6, '#000', 0), (1, '#000', foot)])
             for index, (top, foot) in enumerate(FACES)]
    gap_down = kind['gap'] / rows / 2
    gap_across = gap_down * 0.8
    blocks = []
    for row in range(rows):
        top, bottom = row / rows, (row + 1) / rows
        # The courses laid half a block along start with a block centred on the wall's edge.
        first = -0.5 if row % 2 else 0
        for index in range(joints + row % 2):
            left, right = (first + index) / joints + gap_across, (first + index + 1) / joints - gap_across
            outline = patch(corners, max(start, left), top + gap_down, min(stop, right), bottom - gap_down)
            blocks.append(polygon(outline, fill) + polygon(outline, faces[row % len(FACES)]))
            if kind.get('gloss'):
                # Centred, so that a block cut by the wall's edge has the same glint on a mirrored wall.
                middle, half_glint = (left + right) / 2, (right - left) * 0.22
                glint = patch(corners, max(start, middle - half_glint), top + gap_down * 2,
                              min(stop, middle + half_glint), top + gap_down * 2 + (bottom - top) * 0.12)
                blocks.append(polygon(glint, '#fff', 'opacity="{0:.2f}"'.format(0.35 * min(1, light(depth)))))
    return ''.join(blocks)


def hexagon(corners, centre_across, centre_down, half_across, half_down):
    """A six-sided cell of the wall around a point, its flat sides up and down, kept within the wall's height and its ends."""
    start, stop = ends(corners)
    points = ((-1, 0), (-0.5, -1), (0.5, -1), (1, 0), (0.5, 1), (-0.5, 1))
    return [on_wall(corners, min(stop, max(start, centre_across + half_across * across)), min(1, max(0, centre_down + half_down * down)))
            for across, down in points]


def comb_cells(defs, corners, depth, kind):
    """
    Six-sided cells of wax, every other column half a cell lower, each a lit rim around its dark hollow. With an even
    number of columns, the last one and the next wall's first are the two halves of the same cells.
    """
    rows = kind['rows']
    columns = joints_across(corners, kind)
    fill = wall_light(defs, 'lit', corners, depth, kind['wall'])
    hollow = defs.bands('hollow', [(0, '#000', 0.55), (0.6, '#000', 0.3), (1, '#fff', 0.18)])
    rim = tone('#fff0b0', light(depth))
    step_across = 1 / columns
    # Flat-topped cells side by side: one and a half half-widths apart.
    half_across = step_across / 1.5 * (1 - kind['gap'])
    half_down = 0.5 / rows * (1 - kind['gap'])
    cells = []
    for column in range(columns + 1):
        across = column * step_across
        offset = 0.5 / rows if column % 2 else 0
        for row in range(-1, rows + 1):
            down = (row + 0.5) / rows + offset
            outline = hexagon(corners, across, down, half_across, half_down)
            inside = hexagon(corners, across, down, half_across * 0.62, half_down * 0.62)
            cells.append(polygon(outline, fill) + polygon(inside, hollow) + line(outline[1], outline[2], rim, max(1, 3 - depth * 0.6)))
    return ''.join(cells)


def gloom_above(defs, corners):
    """
    The dark gathering under the ceiling, out of the low candle's reach. On a wall seen aslant it follows the wall's top,
    which no gradient does: flat bands fade it down the wall, their edges left unsoftened so that no line shows between two.
    """
    start, stop = ends(corners)

    if not is_side(corners):
        return polygon(patch(corners, start, 0, stop, 1), defs.bands('above', [(0, '#000', GLOOM), (GLOOM_REACH, '#000', 0)]))
    height = GLOOM_REACH / GLOOM_STEPS
    bands = ''.join(polygon(patch(corners, start, step * height, stop, (step + 1) * height), '#000',
                            'opacity="{0:.3f}"'.format(GLOOM * (1 - (step + 0.5) / GLOOM_STEPS))) for step in range(GLOOM_STEPS))
    return '<g shape-rendering="crispEdges">' + bands + '</g>'


def wooden_door(defs, inside, depth, kind, factor=None):
    """A door of planks bound with two iron bands, studded with rivets, filling `inside`, its corners; lit as a wall `depth` squares off unless `factor` says."""
    factor = light(depth) if factor is None else factor
    wood, dark = tone(kind['door'], factor * 1.1), tone(kind['door'], factor * 0.55)
    plank = defs.bands('plank', [(0, dark), (0.35, wood), (0.7, wood), (1, dark)], 1, 0)
    iron = defs.bands('iron', [(0, tone(IRON, factor * 1.2)), (0.5, tone(IRON, factor * 0.7)), (1, tone(IRON_DARK, factor))])
    rivet = defs.radial('rivet', tone('#d8dce2', factor), tone(IRON_DARK, factor), 0.35, 0.3, 0.7)
    planks = ''.join(polygon(patch(inside, share, 0, share + 0.25, 1), plank) for share in (0, 0.25, 0.5, 0.75))
    seams = ''.join(line(on_wall(inside, share, 0), on_wall(inside, share, 1), '#160c05', max(1.5, 4.5 - depth)) for share in (0.25, 0.5, 0.75))
    bands = ''
    for down in (0.18, 0.76):
        bands += polygon(patch(inside, 0, down, 1, down + 0.07), iron, 'stroke="#0e0e10" stroke-width="{0:.1f}"'.format(max(1, 3 - depth / 2)))
        for across in (0.125, 0.375, 0.625, 0.875):
            centre = on_wall(inside, across, down + 0.035)
            radius = max(1.5, 7 / (1 + depth * 0.85))
            bands += '<circle cx="{0:.1f}" cy="{1:.1f}" r="{2:.1f}" fill="{3}"/>'.format(*centre, radius, rivet)
    ring_centre = on_wall(inside, 0.8, 0.5)
    ring = '<circle cx="{0:.1f}" cy="{1:.1f}" r="{2:.1f}" fill="none" stroke="{3}" stroke-width="{4:.1f}"/>'.format(
        *ring_centre, max(3, 18 / (1 + depth * 0.85)), iron, max(1.5, 6 / (1 + depth * 0.85)))
    frame = polygon(inside, '#140a04', 'stroke="#0c0603" stroke-width="{0:.1f}"'.format(max(2, 8 - depth * 1.5)))
    return frame + planks + seams + bands + ring


def silk_door(defs, inside, depth, kind):
    """A doorway, `inside` its corners, hung with curtains of moth silk, drapes falling in folds to a ragged hem."""
    factor = light(depth)
    silk = defs.bands('silk', [(0, tone(kind['door'], factor * 0.5)), (0.3, tone(kind['door'], factor * 1.1)),
                               (0.6, tone(kind['door'], factor)), (1, tone(kind['door'], factor * 0.45))], 1, 0)
    opening = polygon(inside, '#0a0603')
    drapes = ''
    for index, share in enumerate((0, 0.2, 0.4, 0.6, 0.8)):
        hem = 0.86 + 0.1 * ((index * 3) % 4) / 3
        top_left, top_right = on_wall(inside, share, 0), on_wall(inside, share + 0.2, 0)
        foot_right, foot_middle, foot_left = on_wall(inside, share + 0.2, hem - 0.06), on_wall(inside, share + 0.1, hem), on_wall(inside, share, hem - 0.04)
        drapes += ('<path d="M{0:.1f} {1:.1f} L{2:.1f} {3:.1f} L{4:.1f} {5:.1f} Q{6:.1f} {7:.1f} {8:.1f} {9:.1f} Z" fill="{10}" opacity="0.92"/>').format(
            *top_left, *top_right, *foot_right, *foot_middle, *foot_left, silk)
    strands = ''.join(line(on_wall(inside, share, 0), on_wall(inside, share + 0.04, 0.8), tone('#ffffff', factor * 0.8), max(1, 2.5 - depth * 0.5))
                      for share in (0.12, 0.33, 0.55, 0.71, 0.9))
    return opening + drapes + '<g opacity="0.35">' + strands + '</g>'


def silk_drawn_aside(defs, inside, depth, kind):
    """A doorway, `inside` its corners, its silk curtains drawn aside: a gathered drape down each side, tied at the waist."""
    factor = light(depth)
    silk = defs.bands('silk', [(0, tone(kind['door'], factor * 0.5)), (0.4, tone(kind['door'], factor * 1.1)), (1, tone(kind['door'], factor * 0.45))], 1, 0)
    tie = tone('#8a6a34', factor)
    drapes = ''
    for outer, inner_edge in ((0, 0.2), (1, 0.8)):
        waist = along((outer, 0.55), (inner_edge, 0.55), 0.35)
        points = [on_wall(inside, outer, 0), on_wall(inside, inner_edge, 0), on_wall(inside, waist[0], 0.55),
                  on_wall(inside, inner_edge * 0.9 + outer * 0.1, 0.97), on_wall(inside, outer, 1)]
        drapes += polygon(points, silk, 'opacity="0.95"')
        drapes += line(on_wall(inside, outer, 0.55), on_wall(inside, waist[0], 0.55), tie, max(2, 7 - depth * 1.2))
    return drapes


def open_doorway(defs, corners, depth, kind):
    """
    The edge of an open doorway, dark where the wall's thickness turns, and its door: silk drawn aside, or wood swung
    back, seen in a wall facing the party, out of sight beyond a wall along a lane.
    """
    doorway = door_inside(corners)
    edge = polygon(doorway, 'none', 'stroke="#0c0603" stroke-width="{0:.1f}" stroke-linejoin="round"'.format(max(3, 12 - depth * 2.5)))
    if kind.get('silk'):
        return edge + silk_drawn_aside(defs, doorway, depth, kind)
    if is_side(corners):
        return edge
    return edge + wooden_door(defs, opened_door(corners, doorway), depth, kind, light(depth + 0.2) * 0.8)


# What the gradients of a piece start with, after the set's name, by the door it holds.
DOOR_PREFIXES = {None: '', 'closed': 'door-', 'open': 'open-door-'}


def piece_of(kind):
    """
    How a piece of the wall set of `kind` is drawn: a wall of its masonry, with a door in it for a door piece (`door`
    `closed`), or its doorway cut out and its door open for an opened door (`door` `open`).
    """
    def wall_piece(corners, depth, door):
        prefix = '{0}-{1}{2:.0f}-{3:.0f}-{4:.0f}-'.format(kind['name'], DOOR_PREFIXES[door], corners[0][0], corners[1][0], corners[0][1])
        defs = Defs(prefix)
        start, stop = ends(corners)
        drawn = patch(corners, start, 0, stop, 1)
        edges = ''.join(line(on_wall(corners, start, down), on_wall(corners, stop, down), kind['mortar'], EDGE) for down in (0, 1))
        mortar = edges + polygon(drawn, wall_light(defs, 'mortar', corners, depth, kind['mortar']))
        pattern = comb_cells if kind.get('cells') else masonry
        body = mortar + pattern(defs, corners, depth, kind) + gloom_above(defs, corners)
        beyond = ''

        if door == 'closed':
            body += (silk_door if kind.get('silk') else wooden_door)(defs, door_inside(corners), depth, kind)
        elif door == 'open':
            beyond = open_doorway(defs, corners, depth, kind)
        start, stop = ends(corners, SHOWN_PAST)
        margin = EDGE / 2 / (corners[3][1] - corners[0][1])
        shown = patch(corners, start, -margin, stop, 1 + margin)
        outline = wall_around_doorway(shown, door_inside(corners)) if door == 'open' else outline_of(shown)
        cut = defs.clip('cut', outline, 'evenodd')
        return full_stage(defs.svg() + '<g clip-path="{0}" opacity="{1}">{2}</g>'.format(cut, AS_ONE, body) + beyond)
    return wall_piece


def floor_point(across, depth):
    """A point of the floor, `across` in passage widths from the middle, `depth` squares on."""
    scale = 1 / (1 + depth * 0.85)
    return WIDTH / 2 + across * WIDTH * scale, HEIGHT / 2 * (1 + scale)


def ceiling_point(across, depth):
    across_x, floor_y = floor_point(across, depth)
    return across_x, HEIGHT - floor_y


def backdrop(kind):
    """The floor of flagstones and the beamed ceiling behind every piece. The engine darkens them as the candle's light falls off."""
    defs = Defs('{0}-backdrop-'.format(kind['name']))
    floor = defs.between('floor', (0, HEIGHT), (0, HEIGHT / 2), [(0, tone(kind['floor'], 1.2)), (0.55, tone(kind['floor'], 0.6)), (1, '#050403')])
    pool = defs.around('pool', (WIDTH / 2, HEIGHT), WIDTH * 0.42, [(0, '#ffcf7a', 0.28), (1, '#ffcf7a', 0)], 0.45)
    ceiling = defs.between('ceiling', (0, 0), (0, HEIGHT / 2), [(0, tone(kind['ceiling'], 1.6)), (1, '#020101')])
    beam = defs.bands('beam', [(0, tone(kind['ceiling'], 1.2)), (0.7, tone(kind['ceiling'], 2.6)), (1, tone(kind['ceiling'], 0.6))])
    rows = ''.join(line(floor_point(-6, depth), floor_point(6, depth), kind['mortar'], max(1.5, 4 - depth)) for depth in (0.5, 1.5, 2.5, 3.5, 4.5))
    joints = ''.join(line(floor_point(across, 0), floor_point(across, 8), kind['mortar'], 3) for across in (-2.5, -1.5, -0.5, 0, 0.5, 1.5, 2.5))
    beams = ''
    for depth in (0.5, 1.5, 2.5, 3.5):
        near_left, near_right = ceiling_point(-6, depth - 0.12), ceiling_point(6, depth - 0.12)
        far_left, far_right = ceiling_point(-6, depth + 0.12), ceiling_point(6, depth + 0.12)
        beams += polygon([far_left, far_right, near_right, near_left], beam, 'stroke="#000" stroke-width="2"')
    body = ('<rect width="{0}" height="{1}" fill="{2}"/><rect y="{1}" width="{0}" height="{1}" fill="{3}"/>{4}{5}'
            '<rect y="{1}" width="{0}" height="{1}" fill="{6}"/>{7}').format(
        WIDTH, HEIGHT / 2, ceiling, floor, rows, joints, pool, beams)
    return full_stage(defs.svg() + body)


def far_dark(kind):
    """The dark far ahead in a view drawn whole, which the engine shows as it is."""
    defs = Defs('{0}-far-'.format(kind['name']))
    gloom = defs.around('gloom', (WIDTH / 2, HEIGHT / 2), WIDTH * 0.32, [(0.35, '#030202'), (1, '#030202', 0)], 0.5625)
    return defs.svg() + '<rect width="{0}" height="{1}" fill="{2}"/>'.format(WIDTH, HEIGHT, gloom)


def inner(svg):
    """What a full-stage picture holds, to lay it into another."""
    return svg[svg.index('>') + 1:svg.rindex('</svg>')]


def without_defs(body):
    """`body` without its gradients, to lay a second copy of it where the first copy's gradients serve."""
    while '<defs>' in body:
        body = body[:body.index('<defs>')] + body[body.index('</defs>') + len('</defs>'):]
    return body


def mirrored(body):
    return '<g transform="translate({0} 0) scale(-1 1)">{1}</g>'.format(WIDTH, body)


def corridor(kind, depth, end):
    """A corridor `depth` squares long seen from inside, its walls on both sides, ended by `end` (a picture's body)."""
    piece = piece_of(kind)
    sides = ''.join(inner(piece(left_side_corners(square), square + 0.5, None)) for square in range(depth))
    return inner(backdrop(kind)) + far_dark(kind) + sides + mirrored(without_defs(sides)) + end

