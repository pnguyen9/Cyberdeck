"""Makes the sounds of the rock, paper, scissors sample, from code alone: python3 rock_paper_scissors_sounds.py <folder>."""
import sys
from pathlib import Path

import numpy

from sample_sounds import envelope, noise, seconds, sequence, write_sound


def note(frequency, duration, decay=0.15, brightness=0.35):
    """A soft mallet-like tone: a sine with a few quieter harmonics."""
    time = seconds(duration)
    tone = numpy.sin(2 * numpy.pi * frequency * time)
    tone += brightness * numpy.sin(2 * numpy.pi * 2 * frequency * time)
    tone += brightness * 0.4 * numpy.sin(2 * numpy.pi * 3 * frequency * time)
    return tone * envelope(time, 0.004, decay)


def main():
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    generator = numpy.random.default_rng(7)
    C5, E5, G5, C6, A4, F4, D4 = 523.25, 659.25, 783.99, 1046.5, 440.0, 349.23, 293.66

    # A hand shaken: two soft swishes, then the hand landing.
    write_sound(folder, 'pick', sequence([
        (0.00, noise(0.12, 1500, 6000, 0.03, generator, attack=0.002) * 0.5),
        (0.13, noise(0.12, 1500, 6000, 0.03, generator, attack=0.002) * 0.5),
        (0.26, noise(0.08, 200, 1500, 0.015, generator, attack=0.002)),
    ]), loudness=0.5)
    # Hands shown: a quick rising flourish.
    write_sound(folder, 'reveal', sequence([(index * 0.05, note(frequency, 0.3, 0.08)) for index, frequency in enumerate([C5, E5, G5, C6])]), loudness=0.45)
    # A win: a bright arpeggio ending on a held chord.
    write_sound(folder, 'win', sequence([
        (0.00, note(C5, 0.3, 0.1)), (0.09, note(E5, 0.3, 0.1)), (0.18, note(G5, 0.3, 0.1)),
        (0.27, note(C6, 0.9, 0.35)), (0.27, note(G5, 0.9, 0.35) * 0.5), (0.27, note(E5, 0.9, 0.35) * 0.4),
    ]), loudness=0.55)
    # A loss: two notes falling, the second low and soft.
    write_sound(folder, 'lose', sequence([
        (0.00, note(A4, 0.4, 0.15, 0.2)), (0.22, note(F4, 0.5, 0.2, 0.2)), (0.44, note(D4, 0.9, 0.35, 0.15)),
    ]), loudness=0.5)
    # A draw: the same note twice, neither up nor down.
    write_sound(folder, 'draw', sequence([(0.00, note(G5, 0.3, 0.1, 0.2)), (0.18, note(G5, 0.6, 0.2, 0.2))]), loudness=0.45)


main()
