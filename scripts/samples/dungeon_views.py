"""The geometry the dungeon samples' generators share, where the engine places each piece of a wall set in a view, and their candlelight.

A generator imports it by name, its own folder being on the module path when it runs as a script. Every piece is a
full-stage picture, `WIDTH` by `HEIGHT`, a wall drawn at its place; `wall_set` names them as the engine finds them.
"""

WIDTH = 1600
HEIGHT = 900


def scale_at(depth):
    """How much smaller a square's far edge is drawn than its near one: 1 at the party's eyes."""
    return 1 / (1 + depth * 0.85)


def section(depth, lane=0):
    """A lane's cross-section at a depth, as the engine places the pieces: left, right, top, bottom."""
    scale = scale_at(depth)
    width = WIDTH * scale
    left = WIDTH / 2 - width / 2 + lane * width
    return left, left + width, HEIGHT / 2 * (1 - scale), HEIGHT / 2 * (1 + scale)


def polygon(points, fill, extra=''):
    return '<polygon points="{0}" fill="{1}" {2}/>'.format(' '.join('{0:.1f},{1:.1f}'.format(*point) for point in points), fill, extra)


def along(start, end, share):
    """The point `share` of the way from `start` to `end`."""
    return (start[0] + (end[0] - start[0]) * share, start[1] + (end[1] - start[1]) * share)


def door_inside(corners):
    """A door standing on a wall's foot, half its width, as the engine draws a door into a wall."""
    (top_left, top_right, bottom_right, bottom_left) = corners
    foot_left = along(bottom_left, bottom_right, 0.25)
    foot_right = along(bottom_left, bottom_right, 0.75)
    head_left = along(along(top_left, top_right, 0.25), foot_left, 0.25)
    head_right = along(along(top_left, top_right, 0.75), foot_right, 0.25)
    return [head_left, head_right, foot_right, foot_left]


# How far an opened door swings back from its doorway, in squares: about a right angle, the door being half a square wide.
DOOR_SWING = 0.45


def opened_door(corners, doorway):
    """
    The door of `doorway`, in a wall facing the party, swung open as the engine draws it: hinged on the doorway's left
    side and swung away into the square beyond, its free edge running toward the middle of the view, where every line
    going straight ahead meets.
    """
    head_left, _, _, foot_left = doorway
    # A wall facing the party is as wide as a lane at its depth, which its width gives back.
    near_scale = (corners[1][0] - corners[0][0]) / WIDTH
    depth = (1 / near_scale - 1) / 0.85
    farther = scale_at(depth + DOOR_SWING) / near_scale
    middle = (WIDTH / 2, HEIGHT / 2)
    return [head_left, along(middle, head_left, farther), along(middle, foot_left, farther), foot_left]


def outline_of(points):
    """The outline of a polygon, as an SVG path."""
    return 'M' + ' L'.join('{0:.1f} {1:.1f}'.format(*point) for point in points) + ' Z'


def wall_around_doorway(corners, doorway):
    """The outline of a wall with its doorway left open, as an SVG path that the `evenodd` rule fills around the doorway."""
    return outline_of(corners) + ' ' + outline_of(doorway)


def front_corners(depth, lane):
    left, right, top, bottom = section(depth, lane)
    return [(left, top), (right, top), (right, bottom), (left, bottom)]


def left_side_corners(depth, lane=0):
    """A wall along the left of a lane, the party's own (0) or the one beside it on the left (-1), seen aslant."""
    near_left, _, near_top, near_bottom = section(depth, lane)
    far_left, _, far_top, far_bottom = section(depth + 1, lane)
    return [(near_left, near_top), (far_left, far_top), (far_left, far_bottom), (near_left, near_bottom)]


def full_stage(body):
    """A full-stage picture holding `body`."""
    return '<svg xmlns="http://www.w3.org/2000/svg" width="{0}" height="{1}" viewBox="0 0 {0} {1}">{2}</svg>'.format(WIDTH, HEIGHT, body)


def shaded(colour, depth, floor, step):
    """A colour darkened with distance, as candlelight fades: by `step` of its brightness a square, down to `floor`."""
    shade = max(floor, 1 - depth * step)
    return '#{0:02x}{1:02x}{2:02x}'.format(*(int(int(colour[index:index + 2], 16) * shade) for index in (1, 3, 5)))


def candle_glow(colour, centre_y, radius, opacity):
    """
    The gradient of a candle's light held low, `centre_y` and `radius` in percent of the stage, as the `glow` a picture
    lays over itself with `glow_layer`.
    """
    return ('<defs><radialGradient id="glow" cx="50%" cy="{0}%" r="{1}%">'
            '<stop offset="0" stop-color="{2}" stop-opacity="{3}"/><stop offset="1" stop-color="#000" stop-opacity="0"/>'
            '</radialGradient></defs>').format(centre_y, radius, colour, opacity)


def glow_layer():
    """The full-stage layer laying a picture's `candle_glow` over what is drawn before it."""
    return '<rect width="{0}" height="{1}" fill="url(#glow)"/>'.format(WIDTH, HEIGHT)


def wall_set(name, sight, wall_piece):
    """
    The left-hand and middle pieces of the wall set `name`, as far as `sight` squares, walls, doors and opened doors
    alike, each drawn by `wall_piece(corners, depth, door)` as a full-stage picture, `door` being None, `closed` or
    `open`; and the doorway the party stands in, `open-door-front-0`. The engine mirrors them for the right-hand side.
    """
    pieces = {'open-door-front-0': wall_piece(front_corners(0, 0), 0, 'open')}
    for prefix, door in (('', None), ('door-', 'closed'), ('open-door-', 'open')):
        for depth in range(1, sight + 1):
            pieces['{0}front-{1}'.format(prefix, depth)] = wall_piece(front_corners(depth, 0), depth, door)
            pieces['{0}front-left-{1}'.format(prefix, depth)] = wall_piece(front_corners(depth, -1), depth, door)
            if depth >= 2:
                pieces['{0}front-far-left-{1}'.format(prefix, depth)] = wall_piece(front_corners(depth, -2), depth, door)
        for depth in range(sight):
            pieces['{0}left-{1}'.format(prefix, depth)] = wall_piece(left_side_corners(depth), depth + 0.5, door)
            if depth >= 1:
                pieces['{0}far-left-{1}'.format(prefix, depth)] = wall_piece(left_side_corners(depth, -1), depth + 0.5, door)
    return {'{0}-{1}.svg'.format(name, piece): content for piece, content in pieces.items()}
