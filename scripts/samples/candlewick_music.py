"""The Candlewick Undercroft's music, written for it: a score per piece, played by `sample_music`.

`lane` is the town above, `undercroft`, `deep`, `halls` and `hive` the four floors, `battle` and `boss` the fights, and three short
pieces that play once: `victory` after a won fight, `inn` for a night's rest and `fallen` when the party falls.
Each melody answers its first four bars with the next four, and the longer loops have a bridge before they come round.
"""
from sample_music import Tune

PLAIN = {'kick': 'X.......x.......', 'snare': '....x.......x...', 'hat': 'x.x.x.x.x.x.x.x.'}
WITH_FILL = {'kick': 'X.......x.......', 'snare': '....x.......x.xx', 'hat': 'x.x.x.x.x.x.x...'}
DRIVING = {'kick': 'X.....x.X.......', 'snare': '....X.......X...', 'hat': 'xxxxxxxxxxxxxxxx'}
DRIVING_FILL = {'kick': 'X.....x.X.......', 'snare': '....X.......XxXX', 'hat': 'xxxxxxxxxxxx....'}


def every_eighth_bar(plain, fill):
    """Drum patterns per instrument for eight bars: seven plain, then the fill that leads into the next phrase."""
    return {instrument: [plain[instrument]] * 7 + [fill[instrument]] for instrument in plain}


LANE = Tune(
    tempo=104, beats=4, bass='walk', arpeggio=((0, 1, 2, 1), 1),
    drums=every_eighth_bar(PLAIN, WITH_FILL),
    chords=['F', 'Dm', 'Bb', 'C', 'F', 'Dm', 'Gm C', 'F',
            'Bb', 'C', 'Am', 'Dm', 'Gm', 'C', 'Bb', 'C7',
            'F', 'Dm', 'Bb', 'C', 'F', 'Dm', 'Gm C', 'F'],
    lead=[
        # A: a question, ending on the fifth...
        'C5:1 A4:0.5 C5:0.5 F5:1.5 E5:0.5', 'D5:1 F5:1 A5:1.5 G5:0.5', 'F5:1 D5:0.5 Bb4:0.5 D5:1 F5:1', 'E5:1.5 D5:0.5 C5:2',
        # ...and its answer, home on F.
        'C5:1 A4:0.5 C5:0.5 F5:1.5 G5:0.5', 'A5:1 G5:0.5 F5:0.5 D5:1 F5:1', 'D5:1 Bb4:1 C5:1 E5:1', 'F5:3 r:1',
        # The bridge, longer notes climbing to the top and back down onto the dominant.
        'D5:1.5 F5:0.5 Bb5:2', 'A5:1 G5:1 E5:1 C5:1', 'C5:1.5 E5:0.5 A5:1 G5:1', 'F5:3 r:1',
        'Bb4:1 D5:1 G5:1.5 F5:0.5', 'E5:1 G5:1 C6:2', 'D6:1 C6:0.5 Bb5:0.5 A5:1 G5:1', 'G5:2 E5:1 C5:1',
        # A again, its answer ending a little higher.
        'C5:1 A4:0.5 C5:0.5 F5:1.5 E5:0.5', 'D5:1 F5:1 A5:1.5 G5:0.5', 'F5:1 D5:0.5 Bb4:0.5 D5:1 F5:1', 'E5:1.5 D5:0.5 C5:2',
        'C5:1 A4:0.5 C5:0.5 F5:1.5 G5:0.5', 'A5:1 G5:0.5 F5:0.5 D5:1 F5:1', 'D5:1 Bb4:1 C5:0.5 D5:0.5 E5:1', 'F5:2 A5:1 r:1',
    ],
    counter=[
        'r:4', 'r:4', 'r:4', 'r:4', 'r:4', 'r:4', 'r:4', 'r:4',
        'F4:2 D4:2', 'E4:2 G4:2', 'E4:2 C4:2', 'D4:2 F4:2', 'D4:2 Bb3:2', 'C4:2 E4:2', 'F4:2 D4:2', 'E4:2 Bb3:2',
        'A3:2 C4:2', 'A3:2 F4:2', 'D4:2 F4:2', 'G4:2 E4:2', 'A4:2 F4:2', 'F4:2 A4:2', 'Bb4:2 G4:2', 'A4:4',
    ],
)

UNDERCROFT = Tune(
    tempo=100, beats=4, bass='bounce', arpeggio=((0, 2, 1, 2, 3, 2, 1, 2), 0.5), legato=0.8,
    drums=every_eighth_bar({'kick': 'X.......X.......', 'snare': '............x...', 'hat': '..x...x...x...x.'},
                           {'kick': 'X.......X.......', 'snare': '............x.x.', 'hat': '..x...x...x.....'}),
    chords=['Dm', 'G', 'Dm', 'G', 'F', 'C', 'Dm', 'A',
            'Bb', 'C', 'Am', 'Dm', 'Bb', 'C', 'Gm', 'A'],
    lead=[
        # Curious steps along a corridor: up through D minor, the raised B of G major lighting it.
        'D5:0.5 F5:0.5 A5:1 G5:0.5 F5:0.5 E5:1', 'D5:1 B4:1 G4:1.5 r:0.5', 'D5:0.5 F5:0.5 A5:1 C6:1 A5:1', 'B5:1.5 A5:0.5 G5:2',
        'A5:1 F5:0.5 A5:0.5 C6:1 A5:1', 'G5:1.5 E5:0.5 C5:1 E5:1', 'F5:1 E5:0.5 D5:0.5 A5:1 F5:1', 'E5:1 C#5:1 A4:2',
        # A brighter turn through B flat, before the dominant brings the corridor round again.
        'F5:1.5 D5:0.5 Bb4:1 D5:1', 'E5:1.5 C5:0.5 G5:2', 'A5:1 G5:0.5 E5:0.5 C5:1 E5:1', 'D5:3 r:1',
        'D5:0.5 F5:0.5 Bb5:1 A5:0.5 G5:0.5 F5:1', 'E5:0.5 G5:0.5 C6:1 B5:0.5 A5:0.5 G5:1', 'Bb5:1 A5:0.5 G5:0.5 F5:1 D5:1', 'E5:1 A5:1 C#6:1 E6:1',
    ],
)

DEEP = Tune(
    tempo=92, beats=4, bass='pulse', duty=0.125,
    drums=every_eighth_bar({'kick': 'X.........X.....', 'snare': '........x.......', 'hat': 'x.x.x.x.x.x.x.x.'},
                           {'kick': 'X.........X.....', 'snare': '........x...x.x.', 'hat': 'x.x.x.x.x.x.....'}),
    chords=['Em', 'C', 'Am', 'B', 'Em', 'C', 'D', 'Em',
            'C', 'D', 'Bm', 'Em', 'Am', 'D', 'B7', 'B'],
    lead=[
        # Older stone: E minor, the dominant's sharp D an edge of worry, the answer settling all the same.
        'E5:1.5 G5:0.5 B5:1 A5:0.5 G5:0.5', 'E5:2 r:0.5 C5:0.5 E5:1', 'A5:1 C6:1 B5:0.5 A5:0.5 E5:1', 'D#5:1.5 F#5:0.5 B4:2',
        'G5:1 F#5:0.5 E5:0.5 B5:1.5 G5:0.5', 'E6:1 D6:0.5 C6:0.5 G5:2', 'F#5:1 A5:1 D6:1 C6:0.5 A5:0.5', 'E5:3 r:1',
        'G5:1 E5:0.5 G5:0.5 C6:1.5 B5:0.5', 'A5:1 F#5:0.5 A5:0.5 D6:2', 'D6:1 B5:0.5 F#5:0.5 B5:1 A5:1', 'G5:3 r:1',
        'C6:1 B5:0.5 A5:0.5 E5:1 A5:1', 'F#5:1 E5:0.5 D5:0.5 A5:1 F#5:1', 'D#5:1 F#5:1 A5:1 B5:1', 'B5:2 A5:0.5 G5:0.5 F#5:1',
    ],
)

HALLS = Tune(
    tempo=112, beats=4, bass='bounce', arpeggio=((0, 1, 2, 1, 0, 1, 2, 3), 0.5), legato=0.85,
    drums=every_eighth_bar({'kick': 'X...x...X...x...', 'snare': '....x.......x...', 'hat': 'x.xxx.xxx.xxx.xx'},
                           {'kick': 'X...x...X...x...', 'snare': '....x.......xxxx', 'hat': 'x.xxx.xxx.......'}),
    chords=['G', 'F', 'C', 'D', 'G', 'F', 'Am D', 'G',
            'C', 'D', 'Bm', 'Em', 'C', 'D', 'F', 'D7'],
    lead=[
        # A workshop starting up: G major with the mixolydian F of a machine that clanks, one wheel after another.
        'G4:0.5 B4:0.5 D5:0.5 G5:0.5 F5:1 D5:1', 'C5:0.5 F5:0.5 A5:1 G5:0.5 F5:0.5 C5:1', 'E5:1 G5:0.5 E5:0.5 C5:1 E5:1', 'D5:1.5 F#5:0.5 A5:2',
        'G5:0.5 B5:0.5 D6:1 C6:0.5 B5:0.5 G5:1', 'F5:1 A5:0.5 F5:0.5 C6:1 A5:1', 'A5:1 G5:0.5 E5:0.5 F#5:1 D5:1', 'G5:3 r:1',
        # The bridge climbs through the relative minor, and the flat F swings it back to the start.
        'E5:1 G5:1 C6:1.5 B5:0.5', 'A5:1 F#5:0.5 A5:0.5 D6:2', 'D6:1 B5:0.5 F#5:0.5 D5:1 F#5:1', 'E5:1.5 G5:0.5 B5:2',
        'C6:0.5 B5:0.5 A5:0.5 G5:0.5 E5:1 G5:1', 'F#5:0.5 G5:0.5 A5:1 D5:1 F#5:1', 'F5:1 A5:1 C6:1 A5:1', 'D5:0.5 F#5:0.5 A5:0.5 C6:0.5 B5:1 A5:1',
    ],
    levels={'arpeggio': 0.07},
)

HIVE = Tune(
    tempo=84, beats=3, bass='waltz', arpeggio=((0, 1, 2, 3, 2, 1), 0.5), legato=0.95,
    drums=every_eighth_bar({'kick': 'X...........', 'snare': '............', 'hat': '..x...x...x.'},
                           {'kick': 'X...........', 'snare': '........x.x.', 'hat': '..x...x.....'}),
    chords=['Am', 'F', 'Dm', 'E', 'Am', 'F', 'G', 'E',
            'C', 'G', 'F', 'C', 'Dm', 'Am', 'B7', 'E'],
    lead=[
        # A hum in the comb: A minor in three, slow, the raised G sharp of E major a glint of gold.
        'E5:1.5 D5:0.5 C5:1', 'A4:1 C5:1 F5:1', 'F5:1.5 E5:0.5 D5:1', 'B4:1 G#4:1 E5:1',
        'E5:1 A5:1.5 G5:0.5', 'F5:1 C5:1 A4:1', 'B4:1 D5:1 G5:1', 'G#5:2 r:1',
        # The bridge warms to C major before the hive's minor brings it round.
        'G5:1.5 E5:0.5 C5:1', 'D5:1 G5:1 B5:1', 'A5:1.5 G5:0.5 F5:1', 'E5:2 C5:1',
        'D5:1 F5:1 A5:1', 'C6:1.5 B5:0.5 A5:1', 'D#5:1 F#5:1 A5:1', 'G#5:1.5 B5:0.5 E5:1',
    ],
    levels={'arpeggio': 0.07, 'pad': 0.07, 'hat': 0.04},
)

BATTLE = Tune(
    tempo=152, beats=4, bass='drive', arpeggio=((0, 1, 2, 3), 0.25), legato=0.85, duty=0.5,
    drums=every_eighth_bar(DRIVING, DRIVING_FILL),
    chords=['Am', 'F', 'G', 'Am', 'Am', 'F', 'G', 'E',
            'F', 'G', 'Em', 'Am', 'F', 'G', 'E7', 'E'],
    lead=[
        'A4:0.5 C5:0.5 E5:0.5 A5:1 G5:0.5 E5:1', 'F5:1 E5:0.5 D5:0.5 C5:1 A4:1', 'B4:0.5 D5:0.5 G5:1 F5:0.5 E5:0.5 D5:1', 'E5:2 r:0.5 E5:0.5 A5:0.5 B5:0.5',
        'C6:1 B5:0.5 A5:0.5 E5:1 A5:1', 'F5:0.5 G5:0.5 A5:1 C6:1 A5:1', 'G5:1 F5:0.5 E5:0.5 D5:1 B4:1', 'G#4:1 B4:1 E5:2',
        # The heroic half: the major chords take the lead upward, then the dominant pulls it back to the fight.
        'C5:1 F5:1 A5:1.5 G5:0.5', 'G5:1 D5:1 B5:1.5 A5:0.5', 'G5:1 E5:0.5 G5:0.5 B5:1 G5:1', 'A5:2 C6:1 E6:1',
        'D6:1 C6:0.5 A5:0.5 F5:1 A5:1', 'B5:1 A5:0.5 G5:0.5 D5:1 G5:1', 'G#5:1 B5:1 E6:1 D6:1', 'B5:1 G#5:1 E5:1 r:1',
    ],
    levels={'arpeggio': 0.06},
)

BOSS = Tune(
    tempo=140, beats=4, bass='drive', arpeggio=((0, 2, 1, 2), 0.5), duty=0.5,
    drums=every_eighth_bar({'kick': 'X.X...x.X.X...x.', 'snare': '....X.......X...', 'hat': 'x.xxx.xxx.xxx.xx'},
                           {'kick': 'X.X...x.X.......', 'snare': '....X.......XXXX', 'hat': 'x.xxx.xxx.......'}),
    chords=['Dm', 'Bb', 'C', 'A', 'Dm', 'Bb', 'Gm', 'A',
            'Bb', 'F', 'C', 'Dm', 'Bb', 'C', 'A', 'A7'],
    lead=[
        # D minor with the raised C sharp, long notes that stride over the bass.
        'D5:1.5 A4:0.5 D5:1 F5:1', 'Bb5:2 A5:1 F5:1', 'G5:1.5 E5:0.5 C5:1 E5:1', 'A5:2 C#5:1 E5:1',
        'D6:1.5 C6:0.5 A5:1 F5:1', 'Bb5:1.5 A5:0.5 G5:1 F5:1', 'G5:1 Bb5:1 D6:1 Bb5:1', 'A5:2 G5:0.5 F5:0.5 E5:1',
        'F5:1 Bb5:1 D6:2', 'C6:1.5 A5:0.5 F5:2', 'G5:1 C6:1 E6:1 D6:0.5 C6:0.5', 'D6:2 A5:2',
        'D6:1 C6:0.5 Bb5:0.5 F5:1 D5:1', 'E5:1 G5:1 C6:1 E6:1', 'E6:1.5 C#6:0.5 A5:2', 'G5:1 F5:1 E5:1 C#5:1',
    ],
    counter=[
        'D4:4', 'D4:4', 'E4:4', 'E4:4', 'F4:4', 'F4:4', 'D4:4', 'C#4:4',
        'D4:4', 'C4:4', 'E4:4', 'F4:4', 'F4:4', 'G4:4', 'E4:4', 'C#4:2 E4:2',
    ],
    levels={'pad': 0.07, 'bass': 0.38},
)

VICTORY = Tune(
    tempo=132, beats=4, bass='whole', loops=False,
    drums={'kick': ['X.......X.......', 'X.......X.......', 'X.......X...X.X.', 'X...............'],
           'snare': ['....x.......x...', '....x.......x...', '....x.......xxxx', 'X...............'],
           'hat': ['x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.x.x.', 'x.x.x.x.x.x.....', '................']},
    chords=['C', 'F', 'G', 'C'],
    lead=['G4:0.5 C5:0.5 E5:0.5 G5:0.5 C6:2', 'A5:0.5 G5:0.5 F5:0.5 A5:0.5 C6:1 D6:1', 'D6:1 B5:0.5 G5:0.5 B5:1 D6:1', 'E6:3 r:1'],
    counter=['E4:2 G4:2', 'F4:2 A4:2', 'G4:2 B4:2', 'C5:3 r:1'],
)

INN = Tune(
    tempo=100, beats=3, bass='waltz', loops=False, arpeggio=((0, 1, 2, 3, 2, 1), 0.5),
    chords=['G', 'C', 'D', 'G'],
    lead=['B4:1 D5:1 G5:1', 'E5:1.5 D5:0.5 C5:1', 'D5:1 F#5:1 A5:1', 'G5:3'],
    levels={'arpeggio': 0.06},
)

FALLEN = Tune(
    tempo=76, beats=4, bass='whole', loops=False,
    chords=['Am', 'F', 'E', 'A'],
    lead=['E5:1.5 D5:0.5 C5:1 B4:1', 'C5:2 A4:1 F4:1', 'B4:1.5 C5:0.5 D5:1 B4:1', 'C#5:4'],
    levels={'lead': 0.24, 'pad': 0.07},
)

PIECES = {'lane': LANE, 'undercroft': UNDERCROFT, 'deep': DEEP, 'halls': HALLS, 'hive': HIVE, 'battle': BATTLE, 'boss': BOSS, 'victory': VICTORY, 'inn': INN, 'fallen': FALLEN}
