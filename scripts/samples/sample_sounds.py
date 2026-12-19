"""The sound making the sample generators share: signals shaped by hand, written as Ogg Vorbis through ffmpeg.

A generator imports it by name, its own folder being on the module path when it runs as a script.
"""
import subprocess
import tempfile
import wave
from pathlib import Path

import numpy

RATE = 44100


def seconds(duration):
    """The time of every sample in `duration` seconds."""
    return numpy.arange(int(RATE * duration)) / RATE


def envelope(time, attack, decay):
    """Rises in `attack` seconds, then fades exponentially, `decay` being the time to fall to a third."""
    return numpy.clip(time / attack, 0, 1) * numpy.exp(-numpy.maximum(time - attack, 0) / decay)


def tone(frequency, duration, decay, harmonics=(1, 0.3, 0.12), attack=0.005):
    """A struck tone: the weights in `harmonics` are those of the frequency and its multiples."""
    time = seconds(duration)
    wave_ = sum(weight * numpy.sin(2 * numpy.pi * frequency * (index + 1) * time) for index, weight in enumerate(harmonics))
    return wave_ * envelope(time, attack, decay)


def glide(start, end, duration, decay):
    """A tone sliding from one pitch to another."""
    time = seconds(duration)
    frequency = numpy.linspace(start, end, len(time))
    phase = 2 * numpy.pi * numpy.cumsum(frequency) / RATE
    return (numpy.sin(phase) + 0.3 * numpy.sin(2 * phase)) * envelope(time, 0.005, decay)


def noise(duration, low, high, decay, generator, attack=0.003):
    """White noise kept between the `low` and `high` frequencies: a click, a swish, a rumble."""
    time = seconds(duration)
    spectrum = numpy.fft.rfft(generator.standard_normal(len(time)))
    frequencies = numpy.fft.rfftfreq(len(time), 1 / RATE)
    spectrum[(frequencies < low) | (frequencies > high)] = 0
    return numpy.fft.irfft(spectrum, len(time)) * envelope(time, attack, decay)


def sequence(pieces, length=None):
    """Sounds placed at their start times, from (start in seconds, samples); cut or padded to `length` samples if given."""
    end = max(int(start * RATE) + len(samples) for start, samples in pieces)
    out = numpy.zeros(max(end, length or 0))
    for start, samples in pieces:
        offset = int(start * RATE)
        out[offset:offset + len(samples)] += samples
    return out[:length] if length else out


def write_sound(folder, name, samples, loudness=0.5, loop_length=None, quality=4):
    """
    Writes `name`.ogg in `folder`, the same bytes on every run, its loudest sample at `loudness`. A sound ends on a short fade; a loop of
    `loop_length` seconds folds what rings past its end back onto its start, so that it joins without a gap. `quality` is
    the Vorbis encoder's, from 0 to 10: long music takes a lower one, to keep the samples small.
    """
    if loop_length is not None:
        frames = int(loop_length * RATE)
        folded = samples[:frames].copy()
        tail = samples[frames:]
        folded[:len(tail)] += tail[:frames]
        samples = folded
    samples = samples / numpy.max(numpy.abs(samples)) * loudness
    if loop_length is None:
        fade = min(len(samples), int(0.01 * RATE))
        samples[-fade:] *= numpy.linspace(1, 0, fade)
    path = folder / f'{name}.wav'
    with wave.open(str(path), 'wb') as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes((samples * 32767).astype(numpy.int16).tobytes())
    # Bit-exact output leaves out the random stream serial number and the encoder's version, so each run writes the same bytes.
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(path), '-c:a', 'libvorbis', '-q:a', str(quality),
                    '-fflags', '+bitexact', '-flags:a', '+bitexact', str(folder / f'{name}.ogg')], check=True)
    path.unlink()


def ogg_bytes(name, samples, loudness=0.5, loop_length=None, quality=4):
    """The bytes `write_sound` writes, for a generator that puts its files straight into a zip."""
    with tempfile.TemporaryDirectory() as work:
        write_sound(Path(work), name, samples, loudness, loop_length, quality)
        return (Path(work) / f'{name}.ogg').read_bytes()
