"""Gera os ícones do PWA "Aventura GBA" (originais, pixel art simples). Uso: python3 tools/mobile/make_icons.py"""
from PIL import Image, ImageDraw
import os

OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'icons')
G = 32  # grade lógica 32x32, ampliada sem suavização

def art(maskable):
    im = Image.new('RGB', (G, G), (0, 0, 0))
    d = ImageDraw.Draw(im)
    # céu em degradê por faixas
    sky = [(36, 28, 92), (52, 40, 128), (84, 62, 168), (140, 96, 188), (232, 128, 140), (255, 184, 120)]
    for i, c in enumerate(sky):
        d.rectangle([0, i * 5, G, i * 5 + 4], fill=c)
    # sol
    cx, cy = 16, 17
    d.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], fill=(255, 226, 138))
    d.ellipse([cx - 3, cy - 3, cx + 3, cy + 3], fill=(255, 244, 196))
    # montanhas
    d.polygon([(0, 26), (0, 20), (6, 13), (12, 21), (17, 16), (24, 22), (31, 14), (32, 14), (32, 26)], fill=(58, 46, 112))
    d.polygon([(0, 32), (0, 24), (8, 20), (16, 25), (24, 21), (32, 25), (32, 32)], fill=(38, 120, 84))
    d.rectangle([0, 28, G, G], fill=(28, 88, 64))
    # trilha
    for y, x in [(27, 15), (28, 14), (29, 14), (30, 13), (31, 12)]:
        d.rectangle([x, y, x + 3, y], fill=(224, 196, 128))
    # estrelas
    for p in [(4, 3), (26, 5), (20, 2), (9, 8), (29, 10)]:
        d.point(p, fill=(255, 255, 255))
    # miolo seguro p/ maskable: nada importante fora de 80% central (já é o caso)
    return im

def save(im, size, name):
    im.resize((size, size), Image.NEAREST).save(os.path.join(OUT, name))

def rounded(im, size, r):
    big = im.resize((size, size), Image.NEAREST).convert('RGBA')
    m = Image.new('L', (size, size), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=255)
    big.putalpha(m)
    return big

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    a = art(False)
    rounded(a, 192, 34).save(os.path.join(OUT, 'icon-192.png'))
    rounded(a, 512, 90).save(os.path.join(OUT, 'icon-512.png'))
    save(a, 512, 'icon-maskable-512.png')   # sangra total (a plataforma aplica a máscara)
    save(a, 180, 'apple-touch-icon.png')    # iOS aplica o arredondamento
    save(a.resize((32, 32)), 32, 'favicon-32.png')
    print('ok')
