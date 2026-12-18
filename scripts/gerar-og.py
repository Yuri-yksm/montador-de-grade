"""Gera assets/og.jpg, a imagem da prévia do link (WhatsApp, Instagram etc.).

Uso: python scripts/gerar-og.py   (precisa de: pip install pillow fonttools brotli)
"""

import math
import tempfile
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
W, H = 1200, 630


def fonte(nome, tamanho, tmp):
    f = TTFont(RAIZ / "assets" / "fonts" / f"{nome}.woff2")
    f.flavor = None
    ttf = Path(tmp) / f"{nome}.ttf"
    f.save(ttf)
    return ImageFont.truetype(str(ttf), tamanho)


def fundo():
    # mesmo gradiente radial do cabeçalho do site
    cx, cy = W * 0.82, H * 0.45
    raio = max(math.hypot(cx - x, cy - y) for x in (0, W) for y in (0, H))
    paradas = [(0, (0xA0, 0x3F, 0xA8)), (0.28, (0x6C, 0x1F, 0x74)), (0.78, (0x2B, 0x0A, 0x2D)), (1, (0x2B, 0x0A, 0x2D))]

    def cor(t):
        for (a, ca), (b, cb) in zip(paradas, paradas[1:]):
            if t <= b:
                k = (t - a) / (b - a)
                return tuple(int(ca[i] + (cb[i] - ca[i]) * k) for i in range(3))
        return paradas[-1][1]

    img = Image.new("RGB", (W, H))
    px = img.load()
    for y in range(H):
        for x in range(W):
            px[x, y] = cor(math.hypot(x - cx, y - cy) / raio)
    return img


def main():
    img = fundo()
    d = ImageDraw.Draw(img)
    with tempfile.TemporaryDirectory() as tmp:
        anton = fonte("anton-latin-400-normal", 118, tmp)
        b6 = fonte("barlow-latin-600-normal", 34, tmp)
        b7 = fonte("barlow-latin-700-normal", 30, tmp)
        logo = Image.open(RAIZ / "assets" / "logo.webp").convert("RGBA")
        logo = logo.resize((330, int(logo.height * 330 / logo.width)))
        img.paste(logo, (W - 330 - 60, (H - logo.height) // 2), logo)
        d.text((70, 80), "AAIFEC Biônicos", font=b7, fill=(255, 255, 255))
        d.text((66, 125), "MONTADOR", font=anton, fill=(255, 255, 255))
        d.text((66, 250), "DE GRADE", font=anton, fill=(255, 255, 255))
        linhas = ["Engenharia de Computação e", "Controle e Automação · IFC SBS", "Monte sua grade sem choque de horário"]
        for i, t in enumerate(linhas):
            d.text((70, 410 + i * 46), t, font=b6, fill=(0x8F, 0xD1, 0x4F) if i == 2 else (241, 234, 242))
    img.save(RAIZ / "assets" / "og.jpg", quality=80, optimize=True, progressive=True)


if __name__ == "__main__":
    main()
