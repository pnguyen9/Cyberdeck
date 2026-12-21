"""The gradients and gloss the samples' asset scripts share: soft shading on every shape, each gradient named once.

A generator imports it by name, its own folder being on the module path when it runs as a script. `Defs` gathers the
gradients of one picture and writes them as its `<defs>`; a `prefix` keeps their ids apart when several pictures are
laid into one SVG.
"""


def tone(colour, factor):
    """`colour` with its brightness times `factor`, kept within the colour range."""
    return '#{0:02x}{1:02x}{2:02x}'.format(*(min(255, int(int(colour[index:index + 2], 16) * factor)) for index in (1, 3, 5)))


def stop_list(stops):
    """SVG stops from `(offset, colour)` or `(offset, colour, opacity)` triples."""
    out = ''
    for offset, colour, *opacity in stops:
        faded = ' stop-opacity="{0}"'.format(opacity[0]) if opacity else ''
        out += '<stop offset="{0}" stop-color="{1}"{2}/>'.format(offset, colour, faded)
    return out


class Defs:
    """Gradients of one picture, each named once, their ids starting with `prefix`."""

    def __init__(self, prefix=''):
        self.prefix = prefix
        self.items = {}

    def radial(self, name, light, dark, cx=0.35, cy=0.3, radius=0.75):
        name = self.prefix + name
        self.items[name] = (f'<radialGradient id="{name}" cx="{cx}" cy="{cy}" r="{radius}">'
                            f'<stop offset="0" stop-color="{light}"/><stop offset="1" stop-color="{dark}"/></radialGradient>')
        return f'url(#{name})'

    def linear(self, name, top, bottom, x2=0, y2=1):
        name = self.prefix + name
        self.items[name] = (f'<linearGradient id="{name}" x1="0" y1="0" x2="{x2}" y2="{y2}">'
                            f'<stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bottom}"/></linearGradient>')
        return f'url(#{name})'

    def bands(self, name, stops, x2=0, y2=1):
        """A linear gradient across each shape it fills, through several `stops`."""
        name = self.prefix + name
        self.items[name] = f'<linearGradient id="{name}" x1="0" y1="0" x2="{x2}" y2="{y2}">{stop_list(stops)}</linearGradient>'
        return f'url(#{name})'

    def between(self, name, start, end, stops):
        """A linear gradient from the point `start` to the point `end` of the picture, the same for every shape it fills."""
        name = self.prefix + name
        self.items[name] = ('<linearGradient id="{0}" gradientUnits="userSpaceOnUse" x1="{1:.1f}" y1="{2:.1f}" x2="{3:.1f}" y2="{4:.1f}">{5}'
                            '</linearGradient>').format(name, *start, *end, stop_list(stops))
        return f'url(#{name})'

    def around(self, name, centre, radius, stops, scale_y=1):
        """A radial gradient around the point `centre` of the picture, `scale_y` times as tall as wide."""
        name = self.prefix + name
        stretch = '' if scale_y == 1 else ' gradientTransform="translate(0 {0:.1f}) scale(1 {1})"'.format(centre[1] * (1 - scale_y), scale_y)
        self.items[name] = ('<radialGradient id="{0}" gradientUnits="userSpaceOnUse" cx="{1:.1f}" cy="{2:.1f}" r="{3:.1f}"{4}>{5}'
                            '</radialGradient>').format(name, *centre, radius, stretch, stop_list(stops))
        return f'url(#{name})'

    def halo(self, name, colour, opacity):
        """A glow fading out from the middle of each shape it fills: a lamp's light on the air around it."""
        name = self.prefix + name
        self.items[name] = (f'<radialGradient id="{name}">{stop_list([(0, colour, opacity), (0.45, colour, opacity / 3), (1, colour, 0)])}'
                            '</radialGradient>')
        return f'url(#{name})'

    def clip(self, name, path, rule='nonzero'):
        """A clip to the outline of the path `path`, an SVG path's `d`; with `rule` `evenodd`, a shape inside another is a hole."""
        name = self.prefix + name
        self.items[name] = f'<clipPath id="{name}"><path d="{path}" clip-rule="{rule}"/></clipPath>'
        return f'url(#{name})'

    def svg(self):
        return '<defs>' + ''.join(self.items.values()) + '</defs>'


def shine(cx, cy, rx, ry, rotate=-25, opacity=0.75):
    """The white gloss on a round thing."""
    return (f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#fff" opacity="{opacity}" '
            f'transform="rotate({rotate} {cx} {cy})"/>')
