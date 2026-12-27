#!/usr/bin/env python3
"""Gerador de arte (pixel art estilo GBA) — determinístico e 100% original.

Uso:  python3 tools/art/generate.py
Saída: public/assets/{tiles,ui,characters/*,title_logo}.png|json + manifest.json
       /tmp/art_contact.png (folha de contato) e /tmp/art_scene.png (cena de teste)

Tiles: qualquer `texture:` em src/world/tiles.js sem desenho próprio ganha placeholder colorido.
"""
import json
import re
import zlib
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'assets'
TILES_JS = ROOT / 'src' / 'world' / 'tiles.js'
T = 16
SEED = 20240607


def col(h):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


def rng(name):
    return random.Random(zlib.crc32(name.encode()) ^ SEED)


# ---------------------------------------------------------------- paleta GBA
class K:  # cores nomeadas (paleta limitada e coesa)
    OL = col('#1f2a2e')        # contorno universal escuro
    # grama
    G0 = col('#2b6a3c'); G1 = col('#4a9a4c'); G2 = col('#5cb054'); G3 = col('#88d068')
    # grama alta
    TG0 = col('#1f5a34'); TG1 = col('#2f7c40'); TG2 = col('#4eaa50'); TG3 = col('#8ce070')
    # folhagem árvore
    L0 = col('#1d5030'); L1 = col('#2c7a3c'); L2 = col('#46a048'); L3 = col('#7ccc5c')
    # madeira
    W0 = col('#5a3a2a'); W1 = col('#8a5c3a'); W2 = col('#b8844c'); W3 = col('#dcb070')
    # água
    A0 = col('#2a5fb8'); A1 = col('#3a80da'); A2 = col('#74b8f4'); A3 = col('#d6f0ff')
    # areia/caminho
    P0 = col('#a8805c'); P1 = col('#c8a070'); P2 = col('#dcbc88'); P3 = col('#eed8a8')
    # telhado
    R0 = col('#6a2438'); R1 = col('#a43640'); R2 = col('#d4503e'); R3 = col('#f08a60')
    # parede reboco
    M0 = col('#a8987c'); M1 = col('#d4c4a0'); M2 = col('#ece0c0'); M3 = col('#fbf4de')
    # pedra
    S0 = col('#4e5468'); S1 = col('#7a8298'); S2 = col('#a4acc0'); S3 = col('#d4dae8')
    # penhasco
    C0 = col('#5a3c34'); C1 = col('#845a48'); C2 = col('#aa7c5c'); C3 = col('#cca47c')
    # interior
    F0 = col('#a06c3c'); F1 = col('#c48c50'); F2 = col('#dca868'); F3 = col('#ecc888')
    IW0 = col('#6a88b8'); IW1 = col('#88a8d4'); IW2 = col('#a8c4e8'); IW3 = col('#e8f0fa')
    # caverna
    V0 = col('#2a2638'); V1 = col('#443e58'); V2 = col('#645c7c'); V3 = col('#8a82a0')
    WHITE = col('#fcfcfc')
    TRANSP = (0, 0, 0, 0)


class Px:
    def __init__(self, w=T, h=T):
        self.w, self.h = w, h
        self.a = np.zeros((h, w, 4), np.uint8)

    def set(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h and c is not None:
            self.a[y, x] = c

    def get(self, x, y):
        return tuple(self.a[y, x])

    def rect(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.set(x, y, c)

    def hline(self, x0, x1, y, c):
        self.rect(x0, y, x1, y, c)

    def vline(self, x, y0, y1, c):
        self.rect(x, y0, x, y1, c)

    def fill(self, c):
        self.rect(0, 0, self.w - 1, self.h - 1, c)

    def blit(self, other, ox=0, oy=0):
        for y in range(other.h):
            for x in range(other.w):
                if other.a[y, x, 3]:
                    self.set(ox + x, oy + y, other.a[y, x])

    def art(self, rows, legend, ox=0, oy=0):
        for y, r in enumerate(rows):
            for x, ch in enumerate(r):
                if ch in legend and legend[ch] is not None:
                    self.set(ox + x, oy + y, legend[ch])

    def copy(self):
        p = Px(self.w, self.h)
        p.a = self.a.copy()
        return p

    def flip(self):
        p = Px(self.w, self.h)
        p.a = self.a[:, ::-1].copy()
        return p

    def image(self):
        return Image.fromarray(self.a, 'RGBA')


def outline_shape(p, mask, c=K.OL):
    """Pinta contorno (4-vizinhança) em pixels de `mask` (bool HxW) que tocam fora dele."""
    h, w = mask.shape
    for y in range(h):
        for x in range(w):
            if not mask[y, x]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if nx < 0 or ny < 0 or nx >= w or ny >= h or not mask[ny, nx]:
                    p.set(x, y, c)
                    break


# ---------------------------------------------------------------- tiles
def grass(name, variant_seed=None):
    r = rng(name if variant_seed is None else variant_seed)
    p = Px()
    p.fill(K.G2)
    # manchas de tom sutis (dither leve)
    for _ in range(7):
        x, y = r.randrange(0, 15), r.randrange(0, 16)
        p.set(x, y, K.G1); p.set(x + 1, y, K.G1)
    for _ in range(4):
        x, y = r.randrange(0, 16), r.randrange(0, 16)
        if (x + y) % 2 == 0:
            p.set(x, y, K.G3)
    # tufos
    for _ in range(3):
        x, y = r.randrange(1, 13), r.randrange(1, 13)
        p.set(x, y, K.G3); p.set(x + 2, y, K.G3)
        p.set(x + 1, y + 1, K.G1); p.set(x + 1, y, K.G2)
    return p


def t_floor():
    return grass('floor')


def t_tall(frame):
    p = Px()
    p.fill(K.TG1)
    r = rng('tall')
    for _ in range(18):
        p.set(r.randrange(16), r.randrange(16), K.TG0)
    sh = frame  # balanço de 1px
    for (y0, xs) in ((1, (1, 6, 11)), (8, (3, 8, 13))):
        for bx in xs:
            for i, x in enumerate((bx, )):
                xx = (x + (sh if y0 == 1 else -sh)) % 16
                # lâmina em Y: ponta clara, corpo médio, base escura
                p.set((xx - 1) % 16, y0 + 1, K.TG3); p.set((xx + 1) % 16, y0, K.TG3)
                p.set(xx, y0 + 1, K.TG2); p.set((xx - 1) % 16, y0 + 2, K.TG2)
                p.set((xx + 1) % 16, y0 + 1, K.TG2); p.set(xx, y0 + 2, K.TG2)
                p.set((xx + 1) % 16, y0 + 2, K.TG2)
                p.set(xx, y0 + 3, K.TG0); p.set((xx - 1) % 16, y0 + 3, K.TG0); p.set((xx + 1) % 16, y0 + 3, K.TG0)
                p.set(xx, y0 + 4, K.TG0)
    # faixa clara no topo de cada fileira para volume
    for y in (0, 7):
        for x in range(16):
            if (x + y) % 3 == 0:
                p.set(x, y, K.TG2)
    return p


def t_tree():
    p = grass('tree_base')
    # sombra no chão
    for x in range(3, 14):
        if (x % 2) == 0:
            p.set(x, 15, K.G1)
    # tronco
    p.rect(6, 11, 9, 15, K.W1)
    p.vline(6, 11, 15, K.W2); p.vline(9, 11, 15, K.W0)
    p.vline(5, 12, 15, K.OL); p.vline(10, 12, 15, K.OL)
    p.set(7, 14, K.W0); p.set(8, 13, K.W0)
    # copa
    mask = np.zeros((16, 16), bool)
    cx, cy, rx, ry = 7.5, 6.5, 7.9, 7.1
    for y in range(16):
        for x in range(16):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                mask[y, x] = True
    r = rng('tree')
    for y in range(16):
        for x in range(16):
            if not mask[y, x]:
                continue
            v = (x - cx) * 0.55 + (y - cy) * 0.95
            tone = 3 if v < -4.2 else 2 if v < 0.8 else 1 if v < 4.6 else 0
            # dither entre tons
            for edge, t_hi, t_lo in ((-4.2, 3, 2), (0.8, 2, 1), (4.6, 1, 0)):
                if abs(v - edge) < 1.2 and (x + y) % 2 == 0:
                    tone = t_lo if tone == t_hi else t_hi
            p.set(x, y, (K.L0, K.L1, K.L2, K.L3)[tone])
    # folhas: clusters claros e frestas escuras desenhados à mão
    for (x, y) in ((4, 3), (5, 3), (9, 2), (10, 3), (7, 5), (3, 7), (11, 6)):
        p.set(x, y, K.L3)
    for (x, y) in ((6, 4), (8, 6), (9, 6), (5, 8), (6, 9), (10, 9), (11, 9), (8, 10), (4, 10)):
        p.set(x, y, K.L0 if y > 6 else K.L1)
    for (x, y) in ((6, 6), (10, 5), (3, 5), (8, 3)):
        p.set(x, y, K.L2)
    outline_shape(p, mask, K.OL)
    return p


def t_water(frame):
    p = Px()
    p.fill(K.A1)
    r = rng('water')
    for _ in range(14):
        x, y = r.randrange(16), r.randrange(16)
        if (x + y) % 2 == 0:
            p.set(x, y, K.A0)
    shift = 4 * frame
    for (x, y, ln, c) in ((1, 2, 4, K.A2), (9, 6, 5, K.A2), (3, 10, 4, K.A2), (11, 13, 4, K.A2)):
        for i in range(ln):
            p.set((x + i + shift) % 16, y, c)
        p.set((x + shift - 1) % 16, y + 1 if y < 15 else y, K.A1)
    for (x, y) in ((2, 2), (10, 6), (12, 13), (4, 10)):
        p.set((x + 1 + shift) % 16, y, K.A3)
    return p


def t_path():
    p = Px()
    p.fill(K.P2)
    r = rng('path')
    for _ in range(26):
        x, y = r.randrange(16), r.randrange(16)
        p.set(x, y, K.P1 if (x + y) % 2 else K.P3)
    for _ in range(5):
        x, y = r.randrange(1, 14), r.randrange(1, 14)
        p.set(x, y, K.P0); p.set(x + 1, y, K.P1); p.set(x, y - 1, K.P3)
    return p


def shingles(p, y0, y1, name='roof'):
    p.rect(0, y0, 15, y1, K.R2)
    rows = list(range(y0, y1 + 1, 4))
    for i, ry in enumerate(rows):
        off = 0 if i % 2 == 0 else 4
        for x in range(16):
            p.set(x, ry, K.R3 if (x + off) % 8 not in (0,) else K.R2)
            if ry + 3 <= y1:
                p.set(x, ry + 3, K.R1)
            if ry + 2 <= y1 and (x + off) % 4 == 2:
                p.set(x, ry + 2, K.R1)
        for dy in range(1, 4):
            if ry + dy <= y1:
                p.set((off) % 16, ry + dy, K.R1); p.set((off + 8) % 16, ry + dy, K.R1)
                p.set((off + 1) % 16, ry + dy, K.R3 if dy == 1 else K.R2)
                p.set((off + 9) % 16, ry + dy, K.R3 if dy == 1 else K.R2)


def t_roof():
    p = Px()
    shingles(p, 0, 15)
    p.hline(0, 15, 15, K.R0)
    return p


def wall_base(p, y0=0, y1=15, foundation=True):
    p.rect(0, y0, 15, y1, K.M2)
    r = rng('wall')
    for x in range(16):
        p.set(x, y0, K.M0); p.set(x, y0 + 1, K.M1)
    for y in (y0 + 6, y0 + 11):
        for x in range(16):
            if y <= y1:
                p.set(x, y, K.M1)
    for _ in range(14):
        x, y = r.randrange(16), r.randrange(y0 + 2, y1)
        p.set(x, y, K.M3 if (x + y) % 2 else K.M1)
    if foundation:
        p.rect(0, 13, 15, 15, K.S1)
        p.hline(0, 15, 13, K.S2); p.hline(0, 15, 15, K.S0)
        for x in (3, 10):
            p.vline(x, 14, 14, K.S0)
        p.vline(7, 14, 14, K.S0); p.vline(14, 14, 14, K.S0)


def t_wall():
    p = Px()
    wall_base(p)
    return p


def window(p, x0, y0):
    p.rect(x0, y0, x0 + 5, y0 + 5, K.OL)
    p.rect(x0 + 1, y0 + 1, x0 + 4, y0 + 4, K.A2)
    p.set(x0 + 1, y0 + 1, K.A3); p.set(x0 + 2, y0 + 1, K.A3); p.set(x0 + 1, y0 + 2, K.A3)
    p.set(x0 + 4, y0 + 4, K.A1); p.set(x0 + 3, y0 + 4, K.A1)
    p.vline(x0 + 2, y0 + 1, y0 + 4, K.W3) if False else None
    p.hline(x0 - 1, x0 + 6, y0 + 6, K.W1)
    p.hline(x0 - 1, x0 + 6, y0 + 7, K.W0)


def t_house():
    p = Px()
    wall_base(p, 0, 15)
    shingles(p, 0, 6)
    p.hline(0, 15, 7, K.R0); p.hline(0, 15, 8, K.M0)
    p.hline(0, 15, 9, K.M1)
    window(p, 2, 8) if False else None
    # janelas
    window(p, 1, 9)
    window(p, 9, 9)
    return p


def t_door():
    p = Px()
    wall_base(p)
    p.rect(3, 1, 12, 15, K.OL)
    p.rect(4, 2, 11, 15, K.W2)
    for x in (4, 7, 8, 11):
        p.vline(x, 2, 15, K.W1 if x in (7, 8) else K.W2)
    p.vline(4, 2, 15, K.W3)
    p.vline(11, 2, 15, K.W1)
    # arco / janelinha
    p.rect(5, 3, 10, 6, K.OL)
    p.rect(6, 4, 9, 5, K.A2)
    p.set(6, 4, K.A3)
    p.hline(5, 10, 8, K.W1)
    p.hline(5, 10, 12, K.W1)
    # maçaneta
    p.set(9, 10, K.P3); p.set(9, 11, K.P0)
    # degrau
    p.hline(2, 13, 15, K.S2)
    p.hline(3, 12, 14, K.S1) if False else None
    p.hline(2, 13, 15, K.S1)
    return p


def t_fence():
    p = grass('fence_base')
    # sombra
    p.hline(0, 15, 14, K.G1)
    p.hline(0, 15, 15, K.G1)
    for y0 in (4, 9):
        p.hline(0, 15, y0, K.W3)
        p.hline(0, 15, y0 + 1, K.W2)
        p.hline(0, 15, y0 + 2, K.W1)
        p.hline(0, 15, y0 - 1 if False else y0 + 3, K.W0)
    # poste
    p.rect(6, 2, 9, 14, K.W2)
    p.vline(6, 2, 14, K.W3); p.vline(9, 2, 14, K.W0); p.vline(8, 2, 14, K.W1)
    p.vline(5, 3, 14, K.OL); p.vline(10, 3, 14, K.OL)
    p.hline(6, 9, 1, K.OL); p.hline(6, 9, 2, K.W3)
    p.set(5, 2, K.OL); p.set(10, 2, K.OL)
    p.hline(5, 10, 15, K.OL)
    # contorno das ripas
    for y0 in (4, 9):
        p.hline(0, 4, y0 - 1, K.OL); p.hline(11, 15, y0 - 1, K.OL)
        p.hline(0, 4, y0 + 4, K.OL); p.hline(11, 15, y0 + 4, K.OL)
    return p


def t_flowers(frame):
    p = grass('flowers_base')
    spots = [(3, 3, 'p'), (10, 4, 'w'), (6, 9, 'y'), (12, 11, 'p'), (2, 12, 'w')]
    cols = {'p': (col('#f06898'), col('#ffb0cc')), 'w': (col('#e8e8f8'), col('#ffffff')),
            'y': (col('#f4c820'), col('#fff088'))}
    for i, (x, y, k) in enumerate(spots):
        petal, hi = cols[k]
        dy = frame if i % 2 == 0 else 0
        dx = frame if i % 2 == 1 else 0
        # haste
        p.set(x + 1, y + 2 + 1, K.G0); p.set(x + 1, y + 3 + 1, K.G0)
        p.set(x, y + 3, K.G1) if False else None
        # pétalas em cruz + centro
        yy = y + dy
        xx = x + dx
        for (ox, oy) in ((1, 0), (0, 1), (2, 1), (1, 2)):
            p.set(xx + ox, yy + oy, petal)
        p.set(xx + 1, yy + 1, col('#f8e060') if k != 'y' else col('#d88820'))
        p.set(xx + 1, yy, hi)
    return p


def t_sign():
    p = grass('sign_base')
    p.hline(4, 12, 15, K.G1)
    # poste
    p.rect(7, 9, 8, 14, K.W1)
    p.vline(7, 9, 14, K.W2); p.vline(6, 9, 14, K.OL); p.vline(9, 9, 14, K.OL)
    p.hline(6, 9, 15, K.OL)
    # placa
    p.rect(2, 2, 13, 9, K.OL)
    p.rect(3, 3, 12, 8, K.W3)
    p.hline(3, 12, 3, col('#f4dca0'))
    p.hline(3, 12, 8, K.W2)
    p.hline(4, 11, 5, K.W0); p.hline(4, 9, 7, K.W0)
    p.set(11, 7, K.W0)
    p.set(3, 3, K.W2); p.set(12, 3, K.W2)
    return p


def t_cliff():
    p = Px()
    # topo (platô gramado)
    p.fill(K.G2)
    r = rng('cliff')
    for x in range(16):
        p.set(x, 0, K.G3 if x % 3 == 0 else K.G2)
        p.set(x, 3, K.G1)
    for x in range(16):
        p.set(x, 4, K.G0 if x % 4 else K.G1)
    # face de rocha
    p.rect(0, 5, 15, 15, K.C2)
    p.hline(0, 15, 5, K.OL)
    for x in range(16):
        p.set(x, 6, K.C3)
    for y in range(7, 16):
        for x in range(16):
            tone = K.C2
            if y > 11:
                tone = K.C1
            if y > 14:
                tone = K.C0
            p.set(x, y, tone)
    for x, ys in ((2, (7, 11)), (7, (8, 13)), (12, (7, 12)), (5, (13, 15))):
        for y in range(ys[0], ys[1] + 1):
            p.set(x, y, K.C1 if y < 12 else K.C0)
            p.set(x + 1, y, K.C3 if y < 11 else K.C1)
    for _ in range(10):
        x, y = r.randrange(16), r.randrange(8, 15)
        p.set(x, y, K.C1)
    p.hline(0, 15, 15, K.C0)
    return p


def t_rock():
    p = grass('rock_base')
    for x in range(2, 14):
        p.set(x, 14, K.G1); p.set(x, 15, K.G1)
    mask = np.zeros((16, 16), bool)
    cx, cy, rx, ry = 7.5, 8.6, 6.6, 5.6
    for y in range(16):
        for x in range(16):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0 and y <= 13:
                mask[y, x] = True
    for y in range(16):
        for x in range(16):
            if mask[y, x]:
                v = (x - cx) * 0.6 + (y - cy) * 0.9
                p.set(x, y, K.S3 if v < -4.5 else K.S2 if v < -0.5 else K.S1 if v < 3.0 else K.S0)
                if abs(v + 0.5) < 0.8 and (x + y) % 2 == 0:
                    p.set(x, y, K.S1)
    for (x, y) in ((5, 6), (6, 6), (5, 7)):
        p.set(x, y, K.WHITE)
    for (x, y) in ((8, 8), (9, 9), (10, 10), (6, 10), (7, 11)):
        p.set(x, y, K.S0)
    outline_shape(p, mask)
    return p


# ---- interior
def floor_indoor(p=None):
    p = p or Px()
    p.fill(K.F2)
    for y in (0, 8):
        p.hline(0, 15, y + 7, K.F1)
        p.hline(0, 15, y + 0, K.F3)
    # emendas de tábua alternadas
    for (x, y0) in ((5, 1), (13, 9), (1, 9) if False else (1, 9), (9, 1)):
        p.vline(x, y0, y0 + 5, K.F1)
    for y in range(16):
        if y % 8 == 7:
            for x in range(16):
                p.set(x, y, K.F0 if x % 2 == 0 else K.F1)
    r = rng('indoor')
    for _ in range(8):
        p.set(r.randrange(16), r.choice((2, 3, 4, 5, 10, 11, 12, 13)), K.F3)
    return p


def t_indoor():
    return floor_indoor()


def t_indoor_wall():
    p = Px()
    p.fill(K.IW2)
    for x in range(16):
        if x % 4 in (0,):
            p.vline(x, 4, 12, K.IW1)
    # moldura superior
    p.hline(0, 15, 0, K.IW3); p.hline(0, 15, 1, K.IW3); p.hline(0, 15, 2, K.IW1)
    p.hline(0, 15, 3, K.IW0)
    # rodapé
    p.hline(0, 15, 12, K.F3)
    p.rect(0, 13, 15, 14, K.F1)
    p.hline(0, 15, 15, K.OL)
    p.hline(0, 15, 13, K.F2)
    for x in range(16):
        if x % 4 == 2:
            p.set(x, 7, K.IW3); p.set(x, 8, K.IW3)
    return p


def t_counter():
    p = Px()
    p.fill(K.F3)
    # tampo
    p.rect(0, 0, 15, 6, K.M3)
    p.hline(0, 15, 0, K.M1)
    p.hline(0, 15, 6, K.M1)
    for x in range(0, 16, 2):
        p.set(x, 3, K.M2)
    p.hline(0, 15, 7, K.OL)
    # frente
    p.rect(0, 8, 15, 14, K.F1)
    p.hline(0, 15, 8, K.F2)
    p.hline(0, 15, 9, K.F2)
    for x in (0, 7, 8, 15):
        p.vline(x, 8, 14, K.F0)
    p.rect(2, 10, 5, 13, K.F0)
    p.rect(3, 11, 4, 12, K.F1)
    p.rect(10, 10, 13, 13, K.F0)
    p.rect(11, 11, 12, 12, K.F1)
    p.hline(0, 15, 15, K.OL)
    p.hline(0, 15, 14, K.F0)
    return p


def t_mat():
    p = Px()
    p.fill(K.R2)
    p.hline(0, 15, 0, K.R0); p.hline(0, 15, 1, K.R1)
    p.hline(0, 15, 15, K.R0); p.hline(0, 15, 14, K.R1)
    for x in range(16):
        if x % 4 in (0, 1):
            for y in range(3, 13):
                if (x // 4 + y // 2) % 2 == 0:
                    p.set(x, y, K.R3 if x % 4 == 0 else K.R2)
                else:
                    p.set(x, y, K.R1 if x % 4 == 1 else K.R2)
    for x in range(0, 16, 2):
        p.set(x, 2, col('#f4d890')); p.set(x, 13, col('#f4d890'))
    return p


def t_table():
    p = floor_indoor()
    for x in range(2, 15):
        p.set(x, 15, K.F0)
    p.rect(2, 12, 3, 14, K.W1); p.rect(12, 12, 13, 14, K.W1)
    p.vline(1, 12, 14, K.OL); p.vline(4, 12, 14, K.OL); p.vline(11, 12, 14, K.OL); p.vline(14, 12, 14, K.OL)
    p.hline(1, 4, 15, K.OL); p.hline(11, 14, 15, K.OL)
    p.rect(0, 3, 15, 11, K.OL)
    p.rect(1, 4, 14, 9, K.W3)
    p.hline(1, 14, 4, col('#f4d8a0'))
    p.hline(1, 14, 9, K.W2)
    for x in range(1, 15):
        if x % 3 == 0:
            p.set(x, 6, K.W2)
    p.hline(1, 14, 10, K.W1)
    return p


def t_bed():
    p = floor_indoor()
    p.rect(2, 0, 13, 15, K.OL)
    p.rect(3, 1, 12, 14, K.W2)
    p.hline(3, 12, 1, K.W1)
    # travesseiro
    p.rect(4, 2, 11, 5, K.OL)
    p.rect(5, 3, 10, 4, K.WHITE)
    p.hline(5, 10, 4, col('#d4dcf0'))
    # cobertor
    p.rect(3, 7, 12, 14, K.OL)
    p.rect(4, 8, 11, 13, col('#4a78d0'))
    p.hline(4, 11, 8, col('#a8c4f8'))
    p.hline(4, 11, 9, col('#7aa0ec'))
    p.hline(4, 11, 13, col('#3058a8'))
    for x in range(4, 12):
        if x % 2 == 0:
            p.set(x, 11, col('#3a68c0'))
    p.hline(3, 12, 6, K.W1)
    return p


def t_bookshelf():
    p = Px()
    p.fill(K.OL)
    p.rect(1, 1, 14, 14, K.W1)
    p.rect(2, 2, 13, 13, col('#3c2820'))
    r = rng('books')
    palette = [col('#d85050'), col('#4a78d0'), col('#58b058'), col('#f0c040'), col('#a060c8'), col('#e8e0d0')]
    for (y0, y1) in ((2, 6), (8, 12)):
        x = 2
        while x <= 13:
            w = r.choice((1, 2, 2))
            h = r.choice((3, 4, 4, 5)) if y1 - y0 == 4 else r.choice((3, 4))
            c = r.choice(palette)
            for xx in range(x, min(x + w, 14)):
                for yy in range(y1 - h + 1, y1 + 1):
                    p.set(xx, yy, c)
                p.set(xx, y1 - h + 1, K.WHITE if c != K.WHITE else c)
            x += w
            if r.random() < 0.15:
                x += 1
        p.hline(2, 13, y1 + 1, K.W2)
    p.hline(1, 14, 7, K.W2)
    p.hline(1, 14, 14, K.W0)
    p.hline(1, 14, 1, K.W2)
    p.hline(0, 15, 15, K.OL)
    return p


def t_plant():
    p = floor_indoor()
    for x in range(3, 13):
        if x % 2:
            p.set(x, 15, K.F0)
    # vaso
    p.art([
        '.OOOOOOOOO..',
        'OrRRRRRRRdO.',
        '.OrrrrrrdO..',
        '..OrrrrdO...',
        '..OrrrddO...',
        '...OOOOO....',
    ], {'O': K.OL, 'r': col('#d8683c'), 'R': col('#f09060'), 'd': col('#a04428')}, 2, 10)
    # folhas
    leaf = np.zeros((16, 16), bool)
    for (cx, cy, rx, ry) in ((8, 4, 4.2, 3.4), (4.5, 7, 3.2, 3.0), (11.5, 7, 3.2, 3.0), (8, 8, 3, 2.4)):
        for y in range(16):
            for x in range(16):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 and y < 11:
                    leaf[y, x] = True
    for y in range(16):
        for x in range(16):
            if leaf[y, x]:
                v = (x - 8) * 0.4 + (y - 5) * 0.9
                p.set(x, y, K.L3 if v < -3 else K.L2 if v < 0.5 else K.L1)
    for (x, y) in ((8, 3), (8, 4), (8, 5), (5, 7), (6, 7), (10, 7), (11, 7)):
        p.set(x, y, K.L0)
    outline_shape(p, leaf)
    return p


def t_healer():
    p = floor_indoor()
    p.rect(0, 2, 15, 15, K.OL)
    p.rect(1, 3, 14, 14, col('#d8dcec'))
    p.hline(1, 14, 3, K.WHITE)
    # placa superior com encaixes (3x2)
    p.rect(2, 4, 13, 8, col('#6a6a88'))
    p.rect(3, 5, 12, 7, col('#3c3c58'))
    for i, x in enumerate((4, 7, 10)):
        p.rect(x, 5, x + 1, 6, K.WHITE)
        p.set(x, 5, col('#e86060')) ; p.set(x + 1, 5, col('#e86060'))
    p.hline(3, 12, 7, col('#54547a'))
    # painel frontal
    p.rect(2, 10, 13, 13, col('#aab0cc'))
    p.hline(2, 13, 10, col('#c4cadc'))
    p.rect(3, 11, 6, 12, K.OL); p.hline(4, 5, 11, col('#58d878'))
    p.set(9, 11, col('#f05050')); p.set(11, 11, col('#f8e048'))
    p.set(9, 12, col('#50a0f0')); p.set(11, 12, col('#58d878'))
    p.hline(1, 14, 14, col('#8a90b0'))
    p.hline(0, 15, 15, K.OL)
    return p


def t_cave():
    p = Px()
    p.fill(K.V2)
    r = rng('cave')
    for _ in range(26):
        x, y = r.randrange(16), r.randrange(16)
        p.set(x, y, K.V1 if (x * 3 + y) % 2 else K.V3)
    for _ in range(4):
        x, y = r.randrange(1, 13), r.randrange(1, 14)
        p.set(x, y, K.V3); p.set(x + 1, y, K.V3); p.set(x, y + 1, K.V1); p.set(x + 1, y + 1, K.V1)
    return p


def t_cave_dust():
    p = t_cave()
    r = rng('cave_dust')
    for _ in range(18):  # cascalho solto mais claro (indica encontros)
        x, y = r.randrange(1, 15), r.randrange(1, 15)
        p.set(x, y, K.V3); p.set(x + 1, y, K.V3)
        p.set(x, y + 1, K.V1)
    return p


def t_cave_wall():
    p = Px()
    p.fill(K.V1)
    r = rng('cave_wall')
    blobs = [(3.5, 3.5, 4.2, 3.6), (11, 2.5, 4, 3), (7.5, 8.5, 5, 3.8), (2, 12, 3.5, 3.3), (13, 12, 3.8, 3.4), (8, 14.5, 3, 2)]
    for (cx, cy, rx, ry) in blobs:
        m = np.zeros((16, 16), bool)
        for y in range(16):
            for x in range(16):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1:
                    m[y, x] = True
                    v = (x - cx) * 0.5 + (y - cy) * 0.9
                    p.set(x, y, K.V3 if v < -2.2 else K.V2 if v < 1.2 else K.V1)
        outline_shape(p, m, K.V0)
    for _ in range(10):
        p.set(r.randrange(16), r.randrange(16), K.V0)
    p.hline(0, 15, 15, K.V0)
    return p


def placeholder(name):
    r = rng('ph_' + name)
    base = (r.randrange(60, 220), r.randrange(60, 220), r.randrange(60, 220), 255)
    dark = tuple(int(v * 0.55) for v in base[:3]) + (255,)
    p = Px()
    p.fill(base)
    for y in range(16):
        for x in range(16):
            if (x + y) % 6 == 0:
                p.set(x, y, dark)
    p.rect(0, 0, 15, 0, K.OL); p.rect(0, 15, 15, 15, K.OL); p.vline(0, 0, 15, K.OL); p.vline(15, 0, 15, K.OL)
    # "?" simples
    p.art(['.OOOO.', 'O....O', '....O.', '...O..', '..O...', '......', '..O...'], {'O': K.WHITE}, 5, 3)
    return p


DRAWN_TILES = {
    'tile_floor': t_floor,
    'tile_tall': lambda: t_tall(0), 'tile_tall_1': lambda: t_tall(1),
    'tile_tree': t_tree,
    'tile_water': lambda: t_water(0), 'tile_water_1': lambda: t_water(1),
    'tile_path': t_path,
    'tile_house': t_house, 'tile_door': t_door, 'tile_fence': t_fence,
    'tile_flowers': lambda: t_flowers(0), 'tile_flowers_1': lambda: t_flowers(1),
    'tile_roof': t_roof, 'tile_wall': t_wall, 'tile_sign': t_sign,
    'tile_cliff': t_cliff, 'tile_rock': t_rock,
    'tile_indoor': t_indoor, 'tile_indoor_wall': t_indoor_wall, 'tile_counter': t_counter,
    'tile_mat': t_mat, 'tile_table': t_table, 'tile_bed': t_bed,
    'tile_bookshelf': t_bookshelf, 'tile_plant': t_plant, 'tile_healer': t_healer,
    'tile_cave': t_cave, 'tile_cave_dust': t_cave_dust, 'tile_cave_wall': t_cave_wall,
}


def required_textures():
    names = []
    if TILES_JS.exists():
        names = re.findall(r"texture:\s*'([^']+)'", TILES_JS.read_text(encoding='utf-8'))
    return names


# ---------------------------------------------------------------- personagens
# chaves: O contorno, C topo do boné/cabelo, c brilho, b aba/franja, H cabelo lateral, S pele, s pele sombra,
# E olho, T roupa, t roupa sombra, W branco/detalhe, P cintura, L pernas, B sapato
DOWN_BODY = [
    '................',
    '.....OOOOOO.....',
    '....OCCCCCCO....',
    '...OCCcccCCCO...',
    '...OCCCCCCCCO...',
    '..ObbbbbbbbbbO..',
    '...OHSSSSSSHO...',
    '...OSESSSSESO...',
    '...OsSSSSSSsO...',
    '....OTTTTTTO....',
    '...OTTTTTTTTO...',
    '..OSOTTWWTTOSO..',
    '...OOPPPPPPOO...',
]
DOWN_LEGS = {
    0: ['....OLLOOLLO....', '....OLLOOLLO....', '...OBBBOOBBBO...'],
    1: ['....OLLOOLLO....', '....OLLO.OLLO...', '...OBBBO..OBBO..'],
    2: ['....OLLOOLLO....', '...OLLO.OLLO....', '..OBBO..OBBBO...'],
}
UP_BODY = [
    '................',
    '.....OOOOOO.....',
    '....OCCCCCCO....',
    '...OCCcccCCCO...',
    '...OCCCCCCCCO...',
    '...OCCCCCCCCO...',
    '...OHHHHHHHHO...',
    '...OHHHHHHHHO...',
    '...OHHHSSHHHO...',
    '....OTTTTTTO....',
    '...OTTTTTTTTO...',
    '..OSOTTttTTOSO..',
    '...OOPPPPPPOO...',
]
UP_LEGS = DOWN_LEGS
RIGHT_BODY = [
    '................',
    '....OOOOOO......',
    '...OCCCCCCO.....',
    '..OCCcccCCCO....',
    '..OCCCCCCCCCO...',
    '..OHCCCCCbbbbO..',
    '..OHHSSSSSSSO...',
    '..OHHSSSSESSO...',
    '...OHsSSSSsSO...',
    '....OTTTTTO.....',
    '...OTTTTTTTO....',
    '...OTTTTTTSO....',
    '....OPPPPPO.....',
]
RIGHT_LEGS = {
    0: ['.....OLLLO......', '.....OLLLO......', '....OBBBBBO.....'],
    1: ['....OLLLLO......', '...OLLO.OLLO....', '..OBBO...OBBO...'],
    2: ['.....OLLO.......', '....OLLLLO......', '....OBBBBBO.....'],
}
# no passo "2" da lateral, a perna de trás cruza
RIGHT_LEGS[2] = ['.....OLLLO......', '....OLLOLLO.....', '...OBBO.OBBO....']


def build_frame(body, legs, bob):
    rows = list(body)
    if bob:
        rows = rows[1:] + ['................']
        rows[-1] = body[-1] if False else rows[-1]
    full = rows + legs
    # com bob, o corpo sobe 1px e cobre a linha 12 -> insere cintura na linha 12
    if bob:
        full = rows[:12] + [body[12]] + legs
        full = full[:16]
        # reconstrói: corpo(0..11 shiftado) + cintura (11) ... simplificação
        shifted = body[1:13]
        full = shifted + [body[12]] + legs[:3]
        full = full[:16]
    assert len(full) == 16, len(full)
    return full


def paint(rows, pal):
    p = Px()
    for y, r in enumerate(rows):
        assert len(r) == 16, (y, r, len(r))
        for x, ch in enumerate(r):
            if ch == '.':
                continue
            c = pal.get(ch)
            if c is not None:
                p.set(x, y, c)
    return p


def sub_legs(legs, pal):
    return [r.replace('L', 'L') for r in legs]


def make_char(spec):
    pal = {k: (col(v) if isinstance(v, str) else v) for k, v in spec['pal'].items()}
    pal.setdefault('P', pal.get('L'))
    out = {}
    for d, (body, legs) in {'down': (DOWN_BODY, DOWN_LEGS), 'up': (UP_BODY, UP_LEGS),
                            'right': (RIGHT_BODY, RIGHT_LEGS)}.items():
        for n in (0, 1, 2):
            rows = build_frame(body, legs[n], bob=(n != 0))
            p = paint(rows, pal)
            # braços balançando: nas laterais alterna a mão
            if d in ('down', 'up') and n:
                # mão levanta 1px no lado do passo
                hx = 3 if n == 1 else 12
                p.set(hx, 10 if True else 11, pal['S'] if d == 'down' else pal['S'])
            for (x, y, ch) in spec.get('deco', {}).get(d, []):
                c = pal.get(ch) if ch != '.' else K.TRANSP
                if c is not None:
                    if n and y > 0:
                        y2 = y - 1 if y < 13 else y
                    else:
                        y2 = y
                    p.set(x, y2, c)
            out[(d, n)] = p
    for n in (0, 1, 2):
        out[('left', n)] = out[('right', n)].flip()
    # bonecos laterais: sombra sutil sob os pés
    return out


SKIN = {'S': '#f8d0a8', 's': '#d89c78', 'E': '#1f2a2e', 'W': '#fcfcfc', 'O': '#1f2a2e'}


def pal(**kw):
    d = dict(SKIN)
    d.update(kw)
    return d


CHARS = {
    'player': dict(pal=pal(C='#e03c44', c='#ff8a80', b='#a02838', H='#6a4430', T='#3f6cd0', t='#2c4a9c',
                           W='#fcfcfc', L='#38487c', P='#2c3860', B='#3a2c3a'),
                   deco={'down': [(7, 3, 'W'), (8, 3, 'W'), (7, 4, 'W')], 'up': [], 'right': [(5, 3, 'c')]}),
    'player_girl': dict(pal=pal(C='#f6e4ec', c='#ffffff', b='#e0588c', H='#a8503c', T='#f07aa4', t='#cc4c7c',
                                W='#fcfcfc', L='#4c5aa8', P='#2f3878', B='#4a2c3a'),
                        deco={'down': [(3, 7, 'H'), (3, 8, 'H'), (12, 7, 'H'), (12, 8, 'H'), (3, 9, 'H'), (12, 9, 'H')],
                              'up': [(7, 9, 'H'), (8, 9, 'H'), (7, 10, 'H'), (8, 10, 'H'), (7, 11, 'H'), (8, 11, 'H'),
                                     (7, 12, 'H'), (8, 12, 'H')],
                              'right': [(3, 9, 'H'), (3, 10, 'H'), (4, 11, 'H'), (3, 11, 'H')]}),
    'npc_boy': dict(pal=pal(C='#f0a038', c='#ffd070', b='#c06c20', H='#c06c20', T='#48b068', t='#2c8048',
                            W='#fcfcfc', L='#b89058', P='#8c6c3c', B='#5a3a2a'),
                    deco={'down': [(5, 6, 'b'), (10, 6, 'b'), (4, 5, 'C'), (11, 5, 'C'), (7, 1, 'C'), (9, 1, 'C')],
                          'up': [], 'right': []}),
    'npc_girl': dict(pal=pal(C='#f0d058', c='#fff4a8', b='#d09c30', H='#d09c30', T='#f08c3c', t='#c8601c',
                             W='#fcfcfc', L='#f8d0a8', P='#e07030', B='#7a3a3a'),
                     deco={'down': [(3, 7, 'H'), (3, 8, 'H'), (12, 7, 'H'), (12, 8, 'H'), (3, 9, 'H'), (12, 9, 'H'),
                                    (4, 5, 'C'), (11, 5, 'C'), (5, 12, 'T'), (10, 12, 'T')],
                           'up': [(4, 9, 'H'), (11, 9, 'H'), (4, 10, 'H'), (11, 10, 'H'), (5, 9, 'H'), (10, 9, 'H')],
                           'right': [(3, 9, 'H'), (3, 10, 'H'), (3, 11, 'H'), (4, 11, 'H')]}),
    'npc_oldman': dict(pal=pal(C='#dcdce8', c='#ffffff', b='#a8a8bc', H='#dcdce8', T='#8a5a3c', t='#684028',
                               W='#fcfcfc', L='#6c6c84', P='#4c4c64', B='#3a2c2a'),
                       deco={'down': [(4, 5, 'C'), (11, 5, 'C'), (4, 6, 'W'), (11, 6, 'W'), (5, 8, 'W'), (6, 8, 'W'),
                                      (7, 8, 'W'), (8, 8, 'W'), (9, 8, 'W'), (10, 8, 'W'), (6, 7, 'W'), (9, 7, 'W')],
                             'up': [],
                             'right': [(9, 7, 'W'), (10, 7, 'W'), (8, 8, 'W'), (9, 8, 'W'), (10, 8, 'W'), (7, 8, 'W')]}),
    'npc_nurse': dict(pal=pal(C='#fcfcfc', c='#ffffff', b='#f090b0', H='#f090b0', T='#fcecf4', t='#e8b4cc',
                              W='#e04058', L='#f8d0a8', P='#f0a0c0', B='#d46c8c'),
                      deco={'down': [(3, 6, 'H'), (3, 7, 'H'), (12, 6, 'H'), (12, 7, 'H'), (3, 8, 'H'), (12, 8, 'H'),
                                     (7, 2, 'W'), (8, 2, 'W'), (6, 3, 'W'), (7, 3, 'W'), (8, 3, 'W'), (9, 3, 'W'),
                                     (7, 4, 'W'), (8, 4, 'W'), (7, 11, 't'), (8, 11, 't')],
                            'up': [(3, 8, 'H'), (12, 8, 'H')],
                            'right': [(7, 3, 'W'), (8, 3, 'W'), (6, 3, 'W'), (7, 2, 'W'), (7, 4, 'W'), (3, 8, 'H')]}),
    'npc_trainer': dict(pal=pal(C='#3c4ca8', c='#7c8cf0', b='#242c70', H='#2c2230', T='#484860', t='#30303c',
                                W='#f8d838', L='#383848', P='#222230', B='#222230'),
                        deco={'down': [(5, 7, 'O'), (6, 7, 'O'), (9, 7, 'O'), (10, 7, 'O'), (7, 7, 'O'), (8, 7, 'O'),
                                       (5, 7, 'O'), (6, 7, 'c'), (9, 7, 'c'), (7, 11, 'W'), (8, 11, 'W'),
                                       (7, 10, 'W'), (8, 10, 'W')],
                              'up': [], 'right': [(10, 7, 'O'), (11, 7, 'O'), (11, 7, 'c')]}),
}
CHAR_ORDER = ['player', 'player_girl', 'npc_boy', 'npc_girl', 'npc_oldman', 'npc_nurse', 'npc_trainer']
DIRS = ['down', 'up', 'left', 'right']


# ---------------------------------------------------------------- UI
def ui_arrow():
    p = Px(8, 8)
    p.art([
        '........',
        '.OOOOOO.',
        '.ORRRRO.',
        '..ORRO..',
        '...OO...',
        '........',
    ], {'O': K.OL, 'R': col('#e84848')}, 0, 1)
    p.set(2, 3, col('#ff9a8c'))
    return p


def ui_cursor():
    p = Px(8, 8)
    p.art([
        'O.......',
        'OOO.....',
        'ORROO...',
        'ORRRROO.',
        'ORRRROO.',
        'ORROO...',
        'OOO.....',
        'O.......',
    ], {'O': K.OL, 'R': col('#e84848')})
    p.set(1, 2, col('#ff9a8c'))
    return p


def ui_ball():
    p = Px(8, 8)
    p.art([
        '..OOOO..',
        '.ORRRRO.',
        'ORhRRRRO',
        'OOOOOOOO',
        'OWWOOWWO',
        'OWWWWWDO',
        '.ODDDDO.',
        '..OOOO..',
    ], {'O': K.OL, 'R': col('#e83c48'), 'h': col('#ff9a9a'), 'W': K.WHITE, 'D': col('#b8bccc')})
    p.set(3, 4, K.WHITE); p.set(4, 4, K.WHITE)
    p.set(3, 3, K.OL); p.set(4, 3, K.OL)
    p.set(3, 4, K.OL); p.set(4, 4, K.OL)
    p.set(3, 4, K.WHITE) if False else None
    return p


def ui_panel():
    p = Px(24, 24)
    p.fill(K.WHITE)
    n = 24
    rings = [K.OL, col('#6c84c8'), col('#b4c4ec')]
    for i, c in enumerate(rings):
        for x in range(i, n - i):
            p.set(x, i, c); p.set(x, n - 1 - i, c)
        for y in range(i, n - i):
            p.set(i, y, c); p.set(n - 1 - i, y, c)
    # cantos arredondados
    for (cx, cy) in ((0, 0), (n - 1, 0), (0, n - 1), (n - 1, n - 1)):
        p.set(cx, cy, K.TRANSP)
    for (x, y) in ((1, 0), (0, 1), (n - 2, 0), (n - 1, 1), (1, n - 1), (0, n - 2), (n - 2, n - 1), (n - 1, n - 2)):
        p.set(x, y, K.OL)
    for (x, y) in ((1, 1), (n - 2, 1), (1, n - 2), (n - 2, n - 2)):
        p.set(x, y, K.OL)
    return p


GLYPHS = {
    'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    'N': ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
    'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    'U': ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    'G': ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
    'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
}


def text_mask(text, scale, gap, w, h, x0, y0):
    m = np.zeros((h, w), bool)
    x = x0
    for ch in text:
        g = GLYPHS[ch]
        for gy, row in enumerate(g):
            for gx, c in enumerate(row):
                if c == '#':
                    m[y0 + gy * scale:y0 + gy * scale + scale, x + gx * scale:x + gx * scale + scale] = True
        x += 5 * scale + gap
    return m


def dilate(m, r=1, diag=True):
    out = m.copy()
    h, w = m.shape
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if not diag and dx != 0 and dy != 0:
                continue
            sh = np.zeros_like(m)
            ys, ye = max(0, dy), h + min(0, dy)
            xs, xe = max(0, dx), w + min(0, dx)
            sh[ys:ye, xs:xe] = m[ys - dy:ye - dy, xs - dx:xe - dx]
            out |= sh
    return out


def lerp(c1, c2, t):
    return tuple(int(int(c1[i]) + (int(c2[i]) - int(c1[i])) * t) for i in range(3)) + (255,)


def title_logo():
    W, H = 160, 48
    p = Px(W, H)
    m1 = text_mask('AVENTURA', 3, 3, W, H, 10, 3)
    m2 = text_mask('GBA', 2, 2, W, H, (W - 34) // 2, 31)
    both = m1 | m2
    # sombra projetada
    shadow = np.zeros_like(both)
    shadow[2:, 1:] = dilate(both, 1)[:-2, :-1]
    for y in range(H):
        for x in range(W):
            if shadow[y, x]:
                p.set(x, y, col('#1a1838'))
    o2 = dilate(both, 2)
    o1 = dilate(both, 1)
    for y in range(H):
        for x in range(W):
            if o2[y, x] and not o1[y, x]:
                p.set(x, y, col('#1c2a6c'))
            elif o1[y, x] and not both[y, x]:
                p.set(x, y, col('#4a1830'))
    # preenchimento com gradiente + realce
    for (m, c_top, c_bot, y0, y1) in ((m1, '#fff4a0', '#f07820', 3, 24), (m2, '#e8fbff', '#58a8f0', 31, 45)):
        for y in range(H):
            for x in range(W):
                if m[y, x]:
                    t = (y - y0) / max(1, (y1 - y0))
                    c = lerp(col(c_top), col(c_bot), t)
                    # leve dither no meio
                    if 0.45 < t < 0.55 and (x + y) % 2 == 0:
                        c = lerp(col(c_top), col(c_bot), 0.75)
                    p.set(x, y, c)
    # realce 1px no topo e sombra inferior de cada letra
    for m in (m1, m2):
        for y in range(1, H - 1):
            for x in range(1, W - 1):
                if m[y, x] and not m[y - 1, x]:
                    p.set(x, y, col('#ffffff'))
                if m[y, x] and not m[y + 1, x]:
                    p.set(x, y, lerp(p.get(x, y)[:3], (90, 30, 40), 0.45))
    # ornamento: linhas e bolinhas ao lado de "GBA"
    ball = ui_ball()
    p.blit(ball, 24, 36)
    p.blit(ball, W - 24 - 8, 36)
    for (xa, xb) in ((36, 58), (W - 58, W - 36)):
        p.hline(xa, xb, 39, col('#1c2a6c'))
        p.hline(xa, xb, 40, col('#58a8f0'))
        p.hline(xa, xb, 41, col('#1c2a6c'))
    return p


# ---------------------------------------------------------------- empacotamento
def atlas(frames, cols, name, image_name):
    """frames: [(nome, Px)] -> (Image, json_dict)"""
    n = len(frames)
    rows = (n + cols - 1) // cols
    w, h = cols * T, rows * T
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    fr = {}
    for i, (nm, px) in enumerate(frames):
        x, y = (i % cols) * T, (i // cols) * T
        img.alpha_composite(px.image(), (x, y))
        fr[nm] = {'frame': {'x': x, 'y': y, 'w': px.w, 'h': px.h}, 'rotated': False, 'trimmed': False,
                  'spriteSourceSize': {'x': 0, 'y': 0, 'w': px.w, 'h': px.h},
                  'sourceSize': {'w': px.w, 'h': px.h}}
    meta = {'app': 'tools/art/generate.py', 'image': image_name, 'format': 'RGBA8888',
            'size': {'w': w, 'h': h}, 'scale': '1'}
    return img, {'frames': fr, 'meta': meta}


def write_json(path, obj):
    path.write_text(json.dumps(obj, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'characters').mkdir(exist_ok=True)

    # tiles
    needed = required_textures()
    names = list(DRAWN_TILES.keys())
    placeholders = []
    for n in needed:
        if n not in DRAWN_TILES:
            DRAWN_TILES[n] = (lambda nn=n: placeholder(nn))
            placeholders.append(n)
            names.append(n)
    tile_px = [(n, DRAWN_TILES[n]()) for n in names]
    img, js = atlas(tile_px, 16, 'tiles', 'tiles.png')
    img.save(OUT / 'tiles.png'); write_json(OUT / 'tiles.json', js)

    # personagens
    char_px = {}
    for key in CHAR_ORDER:
        fr = make_char(CHARS[key])
        char_px[key] = fr
        frames = [(f'{d}_{n}', fr[(d, n)]) for d in DIRS for n in (0, 1, 2)]
        img, js = atlas(frames, 3, key, f'{key}.png')
        img.save(OUT / 'characters' / f'{key}.png'); write_json(OUT / 'characters' / f'{key}.json', js)

    # UI
    ui = [('ui_arrow', ui_arrow()), ('ui_cursor', ui_cursor()), ('ui_ball', ui_ball()), ('ui_panel', ui_panel())]
    # empacota com larguras diferentes: lado a lado em linha única
    wtot = sum(p.w for _, p in ui)
    uimg = Image.new('RGBA', (wtot, 24), (0, 0, 0, 0))
    ufr = {}
    x = 0
    for nm, px in ui:
        uimg.alpha_composite(px.image(), (x, 0))
        ufr[nm] = {'frame': {'x': x, 'y': 0, 'w': px.w, 'h': px.h}, 'rotated': False, 'trimmed': False,
                   'spriteSourceSize': {'x': 0, 'y': 0, 'w': px.w, 'h': px.h}, 'sourceSize': {'w': px.w, 'h': px.h}}
        x += px.w
    uimg.save(OUT / 'ui.png')
    write_json(OUT / 'ui.json', {'frames': ufr, 'meta': {'image': 'ui.png', 'size': {'w': wtot, 'h': 24}, 'scale': '1'}})
    logo = title_logo()
    logo.image().save(OUT / 'title_logo.png')

    manifest = {
        'version': 1,
        'tile': T,
        'atlases': [
            {'key': 'atlas_tiles', 'png': 'tiles.png', 'json': 'tiles.json', 'explode': True},
            {'key': 'atlas_ui', 'png': 'ui.png', 'json': 'ui.json', 'explode': True},
        ] + [{'key': k, 'png': f'characters/{k}.png', 'json': f'characters/{k}.json', 'character': True}
             for k in CHAR_ORDER],
        'images': [{'key': 'title_logo', 'png': 'title_logo.png'}],
        'tiles': names,
        'tileAnims': {'tile_tall': ['tile_tall', 'tile_tall_1'], 'tile_water': ['tile_water', 'tile_water_1'],
                      'tile_flowers': ['tile_flowers', 'tile_flowers_1']},
        'placeholders': placeholders,
        'legacyPlayerTextures': {'player_down': 'player:down_0', 'player_up': 'player:up_0',
                                 'player_left': 'player:left_0', 'player_right': 'player:right_0'},
    }
    write_json(OUT / 'manifest.json', manifest)

    contact_sheet(tile_px, char_px, ui, logo)
    print(f'ok: {len(tile_px)} tiles ({len(placeholders)} placeholders {placeholders}), {len(CHAR_ORDER)} personagens')


def contact_sheet(tile_px, char_px, ui, logo):
    S = 4
    font = ImageFont.load_default()
    cols = 8
    rows = (len(tile_px) + cols - 1) // cols
    cw, ch = T * S + 8, T * S + 14
    W = max(cols * cw + 8, 7 * (T * S * 2 + 10) + 8)
    char_h = len(CHAR_ORDER) * (T * S + 8)
    H = rows * ch + 8 + char_h + 24 + 24 * 4 + 8 + 200 + 120
    sheet = Image.new('RGBA', (W, H), col('#303848'))
    d = ImageDraw.Draw(sheet)
    for i, (nm, px) in enumerate(tile_px):
        x, y = 8 + (i % cols) * cw, 8 + (i // cols) * ch
        sheet.alpha_composite(px.image().resize((T * S, T * S), Image.NEAREST), (x, y))
        d.text((x, y + T * S + 1), nm.replace('tile_', ''), fill=(240, 240, 240), font=font)
    y = 8 + rows * ch + 8
    for key in CHAR_ORDER:
        d.text((4, y), key, fill=(255, 255, 160), font=font)
        x = 90
        for dr in DIRS:
            for n in (1, 0, 2, 0):
                sheet.alpha_composite(char_px[key][(dr, n)].image().resize((T * S, T * S), Image.NEAREST), (x, y))
                x += T * S + 2
            x += 8
        y += T * S + 8
    # UI
    y += 4
    x = 8
    for nm, px in ui:
        im = px.image().resize((px.w * S, px.h * S), Image.NEAREST)
        sheet.alpha_composite(im, (x, y)); x += px.w * S + 12
    y += 24 * S + 8
    sheet.alpha_composite(logo.image().resize((logo.w * 2, logo.h * 2), Image.NEAREST), (8, y))
    sheet.alpha_composite(logo.image(), (360, y))
    sheet.convert('RGB').crop((0, 0, W, min(H, y + 100))).save('/tmp/art_contact.png')

    # cena de teste (composição de tiles)
    tm = {n: px for n, px in tile_px}
    scene = [
        'cccccccccccccccccc',
        'c##..gg....~~..###',
        'c#.RRRR..=.~~...##',
        'c..RRRR..=..~~..f.',
        'c..BHBB..=..~~.ff.',
        'c..BBDB..==.....f.',
        'c.......S=======..',
        'c..FFFFF.=.rr..gg.',
        'c..ff....=..r..ggg',
        'c###.....=...#.ggg',
    ]
    key = {'c': 'tile_cliff', '#': 'tile_tree', '.': 'tile_floor', 'g': 'tile_tall', '~': 'tile_water',
           '=': 'tile_path', 'R': 'tile_roof', 'B': 'tile_wall', 'H': 'tile_house', 'D': 'tile_door',
           'F': 'tile_fence', 'f': 'tile_flowers', 'S': 'tile_sign', 'r': 'tile_rock'}
    sc = Image.new('RGBA', (18 * T, 10 * T))
    for y, r in enumerate(scene):
        for x, ch in enumerate(r):
            sc.alpha_composite(tm[key[ch]].image(), (x * T, y * T))
    sc.alpha_composite(char_px['player'][('down', 0)].image(), (5 * T, 6 * T))
    sc.alpha_composite(char_px['npc_girl'][('left', 0)].image(), (10 * T, 6 * T))
    sc.alpha_composite(char_px['npc_oldman'][('up', 0)].image(), (7 * T, 8 * T))
    sc.resize((18 * T * 3, 10 * T * 3), Image.NEAREST).convert('RGB').save('/tmp/art_scene.png')
    inter = [
        'wwwwwwwwwwww',
        'wkkkwwwwwwpw',
        'iiiiiiiiiiii',
        'iccccchiiiTi',
        'iiiiiiiiibbi',
        'iiiiiiiiiiii',
        'xxxXXXxxxxii',
        'iiiiiimmiiii',
    ]
    key2 = {'w': 'tile_indoor_wall', 'k': 'tile_bookshelf', 'p': 'tile_plant', 'i': 'tile_indoor', 'c': 'tile_counter',
            'h': 'tile_healer', 'T': 'tile_table', 'b': 'tile_bed', 'x': 'tile_cave', 'X': 'tile_cave_wall',
            'm': 'tile_mat'}
    sc2 = Image.new('RGBA', (12 * T, 8 * T))
    for y, r in enumerate(inter):
        for x, ch in enumerate(r):
            sc2.alpha_composite(tm[key2[ch]].image(), (x * T, y * T))
    sc2.alpha_composite(char_px['npc_nurse'][('down', 0)].image(), (3 * T, 2 * T))
    sc2.resize((12 * T * 3, 8 * T * 3), Image.NEAREST).convert('RGB').save('/tmp/art_scene2.png')


if __name__ == '__main__':
    main()
