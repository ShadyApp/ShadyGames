"""Exporte charte.html en PDF, une page par section. pip install playwright pypdf"""
import io, os
from playwright.sync_api import sync_playwright
from pypdf import PdfWriter, PdfReader
C = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
exe = '/opt/pw-browsers/chromium'
with sync_playwright() as p:
    g = p.chromium.launch(**({'executable_path': exe} if os.path.exists(exe) else {})).new_page(viewport={'width': 1300, 'height': 900})
    g.goto(f'file://{C}/charte.html'); g.emulate_media(media='print'); g.wait_for_timeout(1500)
    sortie = PdfWriter()
    for i in range(g.evaluate("document.querySelectorAll('header,section').length")):
        h = g.evaluate("i=>{const e=[...document.querySelectorAll('header,section')];e.forEach((x,j)=>x.style.display=j==i?'':'none');return Math.ceil(e[i].getBoundingClientRect().height)}", i)
        r = PdfReader(io.BytesIO(g.pdf(width='1300px', height=f'{h + 2}px', print_background=True)))
        sortie.add_page(r.pages[0])
    sortie.compress_identical_objects()
    sortie.write(f'{C}/charte-graphique-shady.pdf')
