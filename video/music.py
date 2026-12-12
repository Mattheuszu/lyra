# Generates a soft ambient background track (43 s, stereo, 44.1 kHz) with the standard library only.
# Chords: Cmaj7 - Am7 - Fmaj7 - G6, a slow pad plus a light bell arpeggio and a gentle echo.
import math, random, struct, wave, os

SR = 44100
DUR = 82.7
N = int(SR * DUR)
random.seed(7)

def note(name, octave):
    base = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[name]
    midi = 12 * (octave + 1) + base
    return 440.0 * 2 ** ((midi - 69) / 12)

chords = [
    [note('C', 3), note('E', 3), note('G', 3), note('B', 3)],
    [note('A', 2), note('C', 3), note('E', 3), note('G', 3)],
    [note('F', 2), note('A', 2), note('C', 3), note('E', 3)],
    [note('G', 2), note('B', 2), note('D', 3), note('E', 3)],
]
CHORD_LEN = DUR / len(chords)

left = [0.0] * N
right = [0.0] * N

def add(i, l, r):
    if 0 <= i < N:
        left[i] += l
        right[i] += r

# Pad: each chord fades in and out over its span, with soft partials and slow vibrato.
for ci, freqs in enumerate(chords):
    start = ci * CHORD_LEN - (0.8 if ci else 0.0)
    end = (ci + 1) * CHORD_LEN + 0.8
    s0, s1 = int(start * SR), int(end * SR)
    for i in range(max(0, s0), min(N, s1)):
        t = i / SR
        x = (t - start) / (end - start)
        env = min(1.0, (t - start) / 1.5, (end - t) / 1.5) if end - start > 3 else 0.0
        env = max(0.0, min(1.0, env))
        vib = 1 + 0.002 * math.sin(2 * math.pi * 0.2 * t)
        v = 0.0
        for f in freqs:
            fv = f * vib
            v += math.sin(2 * math.pi * fv * t) * 0.55
            v += math.sin(2 * math.pi * 2 * fv * t) * 0.18
            v += math.sin(2 * math.pi * 3 * fv * t) * 0.06
        v *= env * 0.08
        add(i, v * 0.9, v * 1.1)

# Bell arpeggio: a soft tone every 0.75 s, cycling the chord tones an octave up.
t = 1.0
k = 0
while t < DUR - 1.5:
    ci = min(len(chords) - 1, int(t // CHORD_LEN))
    f = chords[ci][k % 4] * 2
    s0 = int(t * SR)
    length = int(1.6 * SR)
    pan = 0.6 if k % 2 == 0 else 0.4
    for j in range(length):
        i = s0 + j
        if i >= N:
            break
        tt = j / SR
        env = math.exp(-tt * 3.2)
        v = (math.sin(2 * math.pi * f * tt) + 0.35 * math.sin(2 * math.pi * 2 * f * tt)) * env * 0.05
        add(i, v * (1 - pan), v * pan)
    t += 0.75
    k += 1

# Gentle echo (feedback delay), then overall fade in/out and normalisation.
d = int(0.42 * SR)
for i in range(d, N):
    left[i] += left[i - d] * 0.28
    right[i] += right[i - d] * 0.28

for i in range(N):
    t = i / SR
    g = min(1.0, t / 2.0) * min(1.0, (DUR - t) / 3.0)
    left[i] *= g
    right[i] *= g

peak = max(max(abs(x) for x in left), max(abs(x) for x in right))
scale = 0.5 / peak if peak > 0 else 1.0

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'music.wav')
with wave.open(out, 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    frames = bytearray()
    for i in range(N):
        frames += struct.pack('<hh', int(max(-1, min(1, left[i] * scale)) * 32767), int(max(-1, min(1, right[i] * scale)) * 32767))
    w.writeframes(bytes(frames))
print('wrote', out, round(DUR, 1), 's')

