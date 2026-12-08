"""
Gera assets/css/icons.css a partir dos SVGs do Font Awesome Free.

Como usar:
  1. Instale o pacote (só para gerar; o site não depende dele):
       npm install --no-save @fortawesome/fontawesome-free
  2. Adicione o nome do ícone em SOLID ou BRANDS abaixo
     (nomes em https://fontawesome.com/search?ic=free).
  3. Rode, na raiz do projeto:
       python tools/gerar-icones.py
  4. Use no HTML: <i class="i i-nome-do-icone" aria-hidden="true"></i>

Licença dos ícones: CC BY 4.0 (https://fontawesome.com/license/free).
"""
import os
import re
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FA = os.path.join(ROOT, 'node_modules', '@fortawesome', 'fontawesome-free', 'svgs')
OUT = os.path.join(ROOT, 'assets', 'css', 'icons.css')

SOLID = """arrow-right arrow-left arrow-down arrow-up arrow-up-right-from-square check bag-shopping headset circle-check
triangle-exclamation plus minus credit-card bolt truck-fast microchip envelope download desktop circle-info chevron-down
chevron-right xmark tag screwdriver-wrench rotate plug lock location-dot lightbulb file-pdf circle-question car-side car
book-open barcode cookie-bite shield-halved file-contract print trash-can pen-to-square sliders user-shield scale-balanced
list house circle-xmark copy rotate-left box-open clock share-nodes gauge-high flag-checkered wrench mobile-screen
laptop store star filter magnifying-glass bars gear building receipt fire route link calendar-days award""".split()
BRANDS = "instagram whatsapp pix youtube".split()

HEAD = """/* Ícones: Font Awesome Free 7 (CC BY 4.0, https://fontawesome.com/license/free),
   convertidos em máscara CSS. Uso: <i class="i i-check" aria-hidden="true"></i>
   Gerado por tools/gerar-icones.py — para incluir um ícone, adicione o nome na lista e rode o script. */
.i{display:inline-block;flex:none;width:1em;height:1em;vertical-align:-0.125em;background-color:currentColor;-webkit-mask:var(--icon) center/contain no-repeat;mask:var(--icon) center/contain no-repeat}
"""


def rule(kind, name):
    path = os.path.join(FA, kind, f'{name}.svg')
    svg = open(path, encoding='utf-8').read()
    svg = re.sub(r'<!--.*?-->', '', svg, flags=re.S).replace('fill="currentColor"', '')
    svg = re.sub(r'\s+', ' ', svg).strip().replace('"', "'")
    return f'.i-{name}{{--icon:url("data:image/svg+xml,{urllib.parse.quote(svg, safe=" \'/:=.,-")}")}}'


if __name__ == '__main__':
    if not os.path.isdir(FA):
        raise SystemExit('Instale antes: npm install --no-save @fortawesome/fontawesome-free')
    rules = [rule('solid', n) for n in SOLID] + [rule('brands', n) for n in BRANDS]
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(HEAD + '\n'.join(rules) + '\n')
    print(f'{len(rules)} ícones gravados em {OUT}')
