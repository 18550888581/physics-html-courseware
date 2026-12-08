# -*- coding: utf-8 -*-
"""Background music for the promo video, synthesized from scratch with numpy (no samples, no third-party music).
This script and the audio it generates are original works released under the MIT License together with this repository.

Usage:  python make_bgm.py out.wav
Style:  105 BPM, C - G - Am - F, soft electric-piano arpeggio + bass + light kick/hat, 15 s, 44.1 kHz stereo,
        0.5 s fade-in, 1.5 s fade-out, mastered to about -16 LUFS with a soft limiter (no clipping).
"""
import sys
import wave
import numpy as np

SR = 44100
BPM = 105
DUR = 15.0
BEAT = 60.0 / BPM
N = int(SR * DUR)
rng = np.random.default_rng(7)


def midi(n):
    return 440.0 * 2 ** ((n - 69) / 12)


def epiano(f, dur, vel=1.0):
    t = np.arange(int(SR * dur)) / SR
    env = np.exp(-t * 3.2) * (1 - np.exp(-t * 400))
    tone = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 6) + 0.12 * np.sin(2 * np.pi * 3 * f * t) * np.exp(-t * 9)
    tone *= 1 + 0.04 * np.sin(2 * np.pi * 5 * t)
    return tone * env * vel


def bass(f, dur, vel=1.0):
    t = np.arange(int(SR * dur)) / SR
    env = np.exp(-t * 2.2) * (1 - np.exp(-t * 300))
    return (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)) * env * vel


def kick(vel=1.0):
    t = np.arange(int(SR * 0.28)) / SR
    f = 120 * np.exp(-t * 22) + 45
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14) * vel


def hat(vel=1.0):
    t = np.arange(int(SR * 0.07)) / SR
    x = rng.standard_normal(len(t))
    x = np.diff(x, prepend=0)          # crude high-pass
    return x * np.exp(-t * 70) * vel


def clap(vel=1.0):
    t = np.arange(int(SR * 0.16)) / SR
    x = rng.standard_normal(len(t))
    return np.convolve(x, np.ones(6) / 6, mode='same') * np.exp(-t * 28) * vel


L = np.zeros(N)
R = np.zeros(N)


def put(sig, t0, pan=0.0):
    i = int(t0 * SR)
    if i >= N:
        return
    sig = sig[:N - i]
    L[i:i + len(sig)] += sig * (1 - pan) / 2 * 1.0
    R[i:i + len(sig)] += sig * (1 + pan) / 2 * 1.0


chords = [  # (bass root, arpeggio notes)
    (36, [60, 64, 67, 72]),   # C
    (43, [59, 62, 67, 71]),   # G
    (45, [60, 64, 69, 72]),   # Am
    (41, [60, 65, 69, 72]),   # F
]
bars = int(np.ceil(DUR / (4 * BEAT)))
pattern = [0, 1, 2, 3, 2, 1, 2, 3]   # 8th-note arpeggio order
for b in range(bars):
    root, notes = chords[b % 4]
    t_bar = b * 4 * BEAT
    put(bass(midi(root), 2 * BEAT, 0.9), t_bar)
    put(bass(midi(root), 1.6 * BEAT, 0.7), t_bar + 2 * BEAT)
    for k in range(8):
        n = notes[pattern[k]]
        put(epiano(midi(n), 1.2 * BEAT, 0.55 if k % 2 else 0.7), t_bar + k * BEAT / 2, pan=(-0.25 + 0.5 * (k % 4) / 3))
    put(epiano(midi(notes[0] + 12), 3.5 * BEAT, 0.18), t_bar, pan=0.3)       # soft pad-like upper note
    for beat in (0, 2):
        put(kick(0.55), t_bar + beat * BEAT)
    for k in range(8):
        put(hat(0.10 if k % 2 == 0 else 0.20), t_bar + k * BEAT / 2, pan=0.2)
    put(clap(0.10), t_bar + BEAT, pan=-0.1)
    put(clap(0.10), t_bar + 3 * BEAT, pan=-0.1)

# simple stereo reverb-ish: two short feedback delays
for sig, d1, d2 in ((L, 0.083, 0.157), (R, 0.097, 0.171)):
    out = sig.copy()
    for d, g in ((d1, 0.28), (d2, 0.18)):
        k = int(d * SR)
        out[k:] += sig[:-k] * g
    sig[:] = out

x = np.stack([L, R], 1)
fade_in, fade_out = int(0.5 * SR), int(1.5 * SR)
env = np.ones(N)
env[:fade_in] = np.linspace(0, 1, fade_in) ** 2
env[-fade_out:] = np.linspace(1, 0, fade_out) ** 2
x *= env[:, None]

# loudness: target about -16 LUFS ~ RMS -18 dBFS for this material, soft limiter, peak <= -1 dBFS
rms = np.sqrt(np.mean(x ** 2))
x *= 10 ** (-18.1 / 20) / rms
x = np.tanh(x * 1.1) / 1.1
peak = np.abs(x).max()
if peak > 10 ** (-1 / 20):
    x *= 10 ** (-1 / 20) / peak

pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
with wave.open(sys.argv[1] if len(sys.argv) > 1 else 'bgm.wav', 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print('done', 'peak dBFS %.1f' % (20 * np.log10(np.abs(x).max())), 'rms dBFS %.1f' % (20 * np.log10(np.sqrt(np.mean(x ** 2)))))
