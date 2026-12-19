"""Music for the sample generators, written like a score and played by a small 16-bit style band, from code alone.

A `Tune` is a tempo, a metre and its bars: one chord symbol per bar (two, split by a space, for two chords sharing it),
the lead's notes per bar and, if any, a written counter-melody. Notes read `pitch:beats`, `E5:1.5` or `Bb4:0.5`, a rest
`r:1`; each bar's notes add up to its beats, which `render` checks. From the chords the band plays the rest by style:
the bass (`walk`, `bounce`, `drive`, `pulse`, `whole`, `waltz`), a soft pad, an arpeggio, and the drums, a pattern per
instrument over the bar's sixteenths (`X` loud, `x` soft, `.` silent).

The voices: the lead a pulse wave with a little vibrato, the counter-melody and the arpeggio thinner pulses, the pad
two detuned soft saws, the bass a triangle; the drums are noise and falling tones. An echo trails the lead and a short
room reverb sits over the whole. A looped tune is rendered with its tail, which `write_sound` folds back onto the start.
"""
from dataclasses import dataclass, field

import numpy

from sample_sounds import RATE, glide, noise, ogg_bytes, seconds, sequence

NOTE_NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
CHORD_SHAPES = {'': (0, 4, 7), 'm': (0, 3, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'maj7': (0, 4, 7, 11), 'sus4': (0, 5, 7)}
# Seconds a looped tune is rendered past its end, for the notes, the echo and the reverb still ringing there.
TAIL = 2.5


@dataclass
class Tune:
    """A piece: its tempo in beats a minute, beats a bar, chords, lead and how the band accompanies it."""
    tempo: float
    beats: int
    chords: list
    lead: list
    counter: list = None
    bass: str = 'bounce'
    arpeggio: tuple = None
    pad: bool = True
    drums: dict = field(default_factory=dict)
    loops: bool = True
    # The fraction of each written note the lead holds before letting go: under 1 detaches the notes.
    legato: float = 0.92
    duty: float = 0.25
    levels: dict = field(default_factory=dict)


def midi(name):
    """The MIDI number of a pitch such as `C#5` or `Bb3`."""
    letter, rest = name[0], name[1:]
    accidental = 0
    while rest and rest[0] in '#b':
        accidental += 1 if rest[0] == '#' else -1
        rest = rest[1:]
    return 12 * (int(rest) + 1) + NOTE_NAMES[letter] + accidental


def frequency(number):
    """The pitch in hertz of a MIDI number, A4 being 440."""
    return 440 * 2 ** ((number - 69) / 12)


def parse_bar(text, beats, where):
    """The (pitch or None, beats) of a written bar, checked to fill it."""
    notes = []
    for token in text.split():
        pitch, length = token.split(':')
        notes.append((None if pitch == 'r' else midi(pitch), float(length)))
    total = sum(length for _, length in notes)
    if abs(total - beats) > 1e-6:
        raise ValueError(f'{where}: {total} beats written in a bar of {beats}: {text}')
    return notes


def parse_chord(symbol):
    """The root's pitch class and the chord's intervals, from a symbol such as `F#m7`."""
    length = 2 if len(symbol) > 1 and symbol[1] in '#b' else 1
    root = NOTE_NAMES[symbol[0]] + (0 if length == 1 else 1 if symbol[1] == '#' else -1)
    return root % 12, CHORD_SHAPES[symbol[length:]]


def chord_spans(tune):
    """Every chord with its start and length in beats, a bar's chords sharing it evenly."""
    spans = []
    for bar, text in enumerate(tune.chords):
        symbols = text.split()
        share = tune.beats / len(symbols)
        spans.extend((bar * tune.beats + index * share, share, parse_chord(symbol)) for index, symbol in enumerate(symbols))
    return spans


def adsr(count, attack, decay, sustain, release):
    """An envelope over `count` samples: up in `attack` seconds, down to `sustain` in `decay`, out in the last `release`."""
    time = numpy.arange(count) / RATE
    level = numpy.where(time < attack, time / attack, sustain + (1 - sustain) * numpy.exp(-(time - attack) / decay))
    fade = min(count, int(release * RATE))
    if fade:
        level[-fade:] *= numpy.linspace(1, 0, fade)
    return level


def harmonics(pitch_hz, duration, weights, vibrato=0.0, brightness=6000.0):
    """
    A band-limited wave from its harmonics' weights (a function of the harmonic's number), softened above `brightness`
    hertz; `vibrato` is the depth in semitones of a 5.5 hertz wobble that sets in after the note's first moment.
    """
    time = seconds(duration)
    wobble = vibrato * numpy.clip((time - 0.18) / 0.25, 0, 1) * numpy.sin(2 * numpy.pi * 5.5 * time)
    phase = 2 * numpy.pi * numpy.cumsum(pitch_hz * 2 ** (wobble / 12)) / RATE
    out = numpy.zeros(len(time))
    for number in range(1, int(16000 / (pitch_hz * 1.02)) + 1):
        weight = weights(number)
        if weight:
            out += weight / (1 + (number * pitch_hz / brightness) ** 2) * numpy.sin(number * phase)
    return out


def pulse_weights(duty):
    """A pulse wave's harmonics, high for `duty` of each cycle: 0.5 a square, smaller ones thinner and nasal."""
    return lambda number: 2 * numpy.sin(numpy.pi * number * duty) / (numpy.pi * number)


def triangle_weights(number):
    """A triangle wave's harmonics: odd ones only, falling fast, a round and hollow tone."""
    return 0 if number % 2 == 0 else (-1) ** ((number - 1) // 2) / number ** 2


def saw_weights(number):
    """A sawtooth's harmonics: every one, the brightest of the waves before softening."""
    return 1 / number


def note_samples(voice, pitch, duration, duty=0.25):
    """One note of a voice, `duration` seconds long, its release inside."""
    hertz = frequency(pitch)
    count = len(seconds(duration))
    if voice == 'lead':
        return harmonics(hertz, duration, pulse_weights(duty), vibrato=0.18, brightness=5000) * adsr(count, 0.01, 0.25, 0.65, 0.05)
    if voice == 'counter':
        return harmonics(hertz, duration, pulse_weights(0.125), vibrato=0.1, brightness=3500) * adsr(count, 0.015, 0.3, 0.5, 0.06)
    if voice == 'arpeggio':
        return harmonics(hertz, duration, pulse_weights(0.5), brightness=2500) * adsr(count, 0.004, 0.08, 0.15, 0.02)
    if voice == 'bass':
        return harmonics(hertz, duration, triangle_weights, brightness=3000) * adsr(count, 0.005, 0.3, 0.7, 0.04)
    # The pad: two saws a few cents apart, swelling in and out slowly.
    detuned = harmonics(hertz * 1.004, duration, saw_weights, brightness=1400) + harmonics(hertz / 1.004, duration, saw_weights, brightness=1400)
    return detuned * adsr(count, min(0.25, duration / 3), 1.0, 0.8, min(0.3, duration / 3))


def bass_line(tune):
    """The bass's (start beat, pitch, beats) from the chords, in the style the tune names."""
    spans = chord_spans(tune)
    notes = []
    for index, (start, length, (root, shape)) in enumerate(spans):
        # From E2 up to D#3: low enough to carry the tune, high enough for small speakers.
        low = 36 + root if root >= 4 else 48 + root
        third, fifth = shape[1], shape[2]
        next_root = spans[(index + 1) % len(spans)][2][0]
        if tune.bass == 'whole':
            notes.append((start, low, length))
        elif tune.bass == 'waltz':
            notes.extend([(start, low, 1), (start + 1, low + fifth, 1), (start + 2, low + 12, 1)][:int(length)])
        elif tune.bass == 'walk':
            # Root, third and fifth, then a step from a semitone below into the next chord's root.
            approach = low + (next_root - root) % 12 - 1
            steps = [low, low + third, low + fifth]
            last = int(length) - 1
            notes.extend((start + beat, approach if beat == last else steps[beat], 1) for beat in range(last + 1))
        else:
            pattern = {'bounce': (0, None, 12, 0, fifth, None, 12, fifth), 'drive': (0, 12) * 4, 'pulse': (0,) * 8}[tune.bass]
            for step in range(int(length * 2)):
                interval = pattern[step % len(pattern)]
                if interval is not None:
                    held = 1.0 if step + 1 < length * 2 and pattern[(step + 1) % len(pattern)] is None else 0.5
                    notes.append((start + step / 2, low + interval, held))
    return notes


def arpeggio_line(tune):
    """The arpeggio's (start beat, pitch, beats): the chord's tones in the tune's order, at the step it gives."""
    if tune.arpeggio is None:
        return []
    order, step = tune.arpeggio
    notes = []
    for start, length, (root, shape) in chord_spans(tune):
        tones = [60 + root + interval for interval in shape[:3]] + [72 + root]
        for index in range(int(round(length / step))):
            notes.append((start + index * step, tones[order[index % len(order)]], step))
    return notes


def pad_chords(tune):
    """The pad's (start beat, pitches, beats): each chord voiced around middle C."""
    if not tune.pad:
        return []
    voiced = []
    for start, length, (root, shape) in chord_spans(tune):
        voiced.append((start, [55 + (root + interval - 55) % 12 for interval in shape], length))
    return voiced


def written_line(tune, bars, name):
    """The (start beat, pitch, beats) of a written part, its rests left out."""
    notes = []
    for bar, text in enumerate(bars):
        beat = bar * tune.beats
        for pitch, length in parse_bar(text, tune.beats, f'{name} bar {bar + 1}'):
            if pitch is not None:
                notes.append((beat, pitch, length))
            beat += length
    return notes


def drum_kit(generator):
    """A kick, a snare and a closed hat, each made once and struck as often as the pattern asks."""
    kick = sequence([(0, 1.2 * glide(130, 42, 0.3, 0.09)), (0, 0.3 * noise(0.02, 1000, 5000, 0.004, generator))])
    snare = sequence([(0, noise(0.22, 1200, 8000, 0.06, generator)), (0, 0.5 * glide(220, 170, 0.12, 0.04))])
    hat = noise(0.06, 7000, 15000, 0.014, generator)
    return {'kick': kick, 'snare': snare, 'hat': hat}


def place(out, start_seconds, samples, level):
    """Adds `samples` at `level` into `out` from a time in seconds, cut at its end."""
    offset = int(round(start_seconds * RATE))
    end = min(len(out), offset + len(samples))
    out[offset:end] += level * samples[:end - offset]


def echo(signal, delay_seconds, feedback, mix):
    """Repeats of the signal, each `feedback` softer than the last."""
    out = signal.copy()
    delay = int(delay_seconds * RATE)
    for repeat in range(1, 5):
        shift = delay * repeat
        if shift >= len(signal):
            break
        out[shift:] += mix * feedback ** (repeat - 1) * signal[:-shift]
    return out


def reverb(signal, generator, mix=0.14, length=1.1):
    """A small room: the signal convolved with a fading burst of soft noise."""
    impulse = noise(length, 200, 5000, length / 5, generator, attack=0.01)
    impulse /= numpy.sqrt(numpy.sum(impulse ** 2))
    size = 1 << int(numpy.ceil(numpy.log2(len(signal) + len(impulse))))
    wet = numpy.fft.irfft(numpy.fft.rfft(signal, size) * numpy.fft.rfft(impulse, size), size)[:len(signal)]
    return signal + mix * wet


DEFAULT_LEVELS = {'lead': 0.30, 'counter': 0.16, 'arpeggio': 0.08, 'pad': 0.05, 'bass': 0.34, 'kick': 0.45, 'snare': 0.2, 'hat': 0.06}


def render(tune, seed=1):
    """The tune's samples: its bars played once, with the tail that rings on past their end."""
    beat_seconds = 60 / tune.tempo
    bars = len(tune.chords)
    if len(tune.lead) != bars or (tune.counter is not None and len(tune.counter) != bars):
        raise ValueError(f'{bars} bars of chords, {len(tune.lead)} of lead')
    length = bars * tune.beats * beat_seconds
    out = numpy.zeros(int((length + TAIL) * RATE))
    melodic = numpy.zeros(len(out))
    levels = {**DEFAULT_LEVELS, **tune.levels}
    generator = numpy.random.default_rng(seed)
    for start, pitch, beats in written_line(tune, tune.lead, 'lead'):
        place(melodic, start * beat_seconds, note_samples('lead', pitch, beats * beat_seconds * tune.legato, tune.duty), levels['lead'])
    if tune.counter is not None:
        for start, pitch, beats in written_line(tune, tune.counter, 'counter'):
            place(melodic, start * beat_seconds, note_samples('counter', pitch, beats * beat_seconds * 0.95), levels['counter'])
    for start, pitch, beats in arpeggio_line(tune):
        place(melodic, start * beat_seconds, note_samples('arpeggio', pitch, beats * beat_seconds), levels['arpeggio'])
    out += echo(melodic, beat_seconds * 0.75, 0.45, 0.28)
    for start, pitches, beats in pad_chords(tune):
        for pitch in pitches:
            place(out, start * beat_seconds, note_samples('pad', pitch, beats * beat_seconds), levels['pad'])
    for start, pitch, beats in bass_line(tune):
        place(out, start * beat_seconds, note_samples('bass', pitch, beats * beat_seconds * 0.9), levels['bass'])
    kit = drum_kit(generator)
    steps = tune.beats * 4
    for bar in range(bars):
        for instrument, pattern in tune.drums.items():
            for step, mark in enumerate(pattern[bar % len(pattern)] if isinstance(pattern, list) else pattern):
                if mark != '.':
                    hit = (1.0 if mark == 'X' else 0.6) * levels[instrument]
                    place(out, (bar * steps + step) * beat_seconds / 4, kit[instrument], hit)
    return reverb(out, generator)


def tune_bytes(name, tune, loudness=0.35, seed=1):
    """The Ogg bytes of a tune: a loop folded to join without a gap, or a piece that rings out and ends."""
    return ogg_bytes(name, render(tune, seed), loudness, loop_length=tune_seconds(tune) if tune.loops else None, quality=1)


def tune_seconds(tune):
    """How long the tune's bars last, once through."""
    return len(tune.chords) * tune.beats * 60 / tune.tempo
