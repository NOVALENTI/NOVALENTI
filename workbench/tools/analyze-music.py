"""Measures each track for the player: 16 frequency bands, 30 times a second, plus the moments where notes and kicks begin.
Usage: python3 tools/analyze-music.py   (needs ffmpeg, numpy, scipy)"""
import json, pathlib, struct, subprocess
import numpy as np
M = pathlib.Path(__file__).resolve().parent.parent / 'music'; R, FPS, N = 44100, 30, 4096
edges = np.geomspace(35, 14000, 17); over = {}
for f in sorted(M.glob('*.mp3')):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
    n = int(len(x) / R * FPS); pad = np.pad(x, N); win = np.hanning(N); fr = np.fft.rfftfreq(N, 1 / R); S = np.empty((n, 16))
    for i in range(n):
        c = int(i * R / FPS) + N; P = np.abs(np.fft.rfft(pad[c - N // 2:c + N // 2] * win)) ** 2
        for b in range(16): S[i, b] = P[(fr >= edges[b]) & (fr < max(edges[b + 1], edges[b] + 12))].sum()
    dB = 10 * np.log10(S + 1e-9); top = np.percentile(dB, 99.3, axis=0); V = np.clip((dB - (top - 30)) / 30, 0, 1) ** 1.5
    band = [0, 1, 2, 3] if 'padrino' in f.name or 'descend' in f.name else list(range(1, 11)); g = V[:, band].mean(1); flux = np.maximum(0, np.r_[0, 0, g[2:] - g[:-2]]); thr = max(.06, np.percentile(flux, 90)); on, last = [], -99
    for i in range(1, n - 1):
        if flux[i] >= thr and flux[i] >= flux[i - 1] and flux[i] > flux[i + 1] and i - last > (8 if len(band) == 4 else 24): on.append(i - 1); last = i
    (M / (f.stem + '.bin')).write_bytes(struct.pack('<HH', n, len(on)) + np.array(on, '<u2').tobytes() + np.round(V * 255).astype(np.uint8).tobytes())
    amp = np.sqrt(S); w = n // 240 or 1; cols = [amp[i * n // 240:(i + 1) * n // 240] for i in range(240)]
    tri = np.array([[np.sqrt((c[:, a:b] ** 2).sum(1)).mean() for a, b in ((0, 5), (5, 11), (11, 16))] for c in cols]); tri = (tri / np.percentile(tri, 99, axis=0)).clip(0, 1) ** .8
    peak = int(np.argmax(np.convolve(V.mean(1), np.ones(9) / 9, 'same')))
    over[f.stem] = {'sec': round(len(x) / R), 'peak': round(peak / FPS, 2), 'rest': ''.join('%02x' % round(v * 255) for v in V[peak]), 'tri': [''.join('%02x' % round(v * 255) for v in tri[:, k]) for k in range(3)]}
    print(f.stem, n, 'frames', len(on), 'onsets', 'per s %.2f' % (len(on) / n * FPS), 'peak', peak / FPS)
(M / 'index.js').write_text('// Written by tools/analyze-music.py\nexport default ' + json.dumps(over, separators=(',', ':')) + ';\n')
