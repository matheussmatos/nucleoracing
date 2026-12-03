# Nucleo Racing — Design System (v2)

Mostradores digitais OBD2 desenvolvidos no Brasil. Público: quem acerta o
próprio carro, na rua e em track day. O site deve parecer o de um fabricante
de equipamento automotivo: preciso, limpo, com cara de catálogo técnico.

## Direção

- **Claro por padrão.** Conteúdo em fundos claros e frios. O grafite aparece
  só no hero (o "palco" do mostrador), no header e no rodapé.
- **Ficha técnica, não ícones.** Recursos são apresentados como tabela de
  especificações (rótulo / valor), como no catálogo de um fabricante.
- **Vermelho com parcimônia.** Logo, botão principal e o próprio mostrador.
  Nada de brilho, grade de fundo ou degradê decorativo.
- **Um elemento memorável:** o mostrador animado do hero. O resto é quieto.
- Evitar: listas com ícone + título + texto cinza, cards idênticos numerados,
  faixas de CTA repetidas em toda página, rótulos em caixa alta, frases de efeito.

Os tokens vivem em `style.css` (`:root`). Páginas usam os nomes, nunca valores crus.

## Cor

| Token | Valor | Papel |
|---|---|---|
| `--c-paper` | `#FFFFFF` | Cards, campos, seções brancas |
| `--c-bg` | `#F3F4F6` | Fundo padrão das seções claras |
| `--c-line` | `#DDE0E5` | Bordas e linhas da ficha técnica |
| `--c-ink` | `#15181D` | Texto principal sobre claro (17:1) |
| `--c-muted` | `#5A626D` | Texto secundário sobre claro (5.6:1) |
| `--c-graphite` | `#1B1F24` | Hero, header, rodapé |
| `--c-graphite-2` | `#262B32` | Superfícies sobre grafite |
| `--c-graphite-line` | `#363C45` | Linhas sobre grafite |
| `--c-on-dark` | `#F1F2F4` | Texto sobre grafite |
| `--c-on-dark-muted` | `#A3ABB5` | Texto secundário sobre grafite (7:1) |
| `--c-red` | `#D7141A` | Marca e botão principal (branco sobre ele: 5.2:1) |
| `--c-red-dark` | `#B01015` | Hover do botão, links sobre claro (6.9:1) |
| `--c-ok` / `--c-warn` | `#1F9D55` / `#B7791F` | Só status (compatível / atenção) e faixas do mostrador |

## Tipografia

Uma família: **Archivo** (variável, eixo de largura).
- Títulos: largura 118, peso 700, tracking -0.01em, caixa normal.
- Texto e interface: largura 100, pesos 400/500/600.
- Números do mostrador: largura 112, algarismos tabulares.

Escala (rem): 0.8125 · 0.9375 · 1.0625 · 1.25 · 1.625 · 2.25 · 3.25 · 4.25.
Corpo 1.0625rem/1.6. Linhas até ~68 caracteres.

## Espaçamento e forma

Escala de 4px (`--s-1` 4 … `--s-10` 128). Seções: 112px desktop, 72px mobile.
Largura do conteúdo: 1200px.
Raio: 6px (botões, campos), 10px (cards), 16px (mostrador). Sem sombras, exceto
o mostrador e menus flutuantes.

## Componentes

- **Botão primário**: vermelho, texto branco, 48px. **Secundário**: contorno da cor do texto.
- **Link**: sublinhado fino, cor do texto; vermelho escuro no hover.
- **Ficha técnica** (`.spec`): linhas rótulo/valor separadas por fio de 1px.
- **Card de produto**: área da imagem em `--c-bg`, nome, uma linha de descrição, ação.
- **Foco**: anel de 2px `--c-red`, deslocado 3px, em todo controle.

## Imagens

Fotos reais da marca (Instagram @nucleo_racing) em `img/`. Produto sem foto
mostra a ilustração SVG do produto sobre `--c-bg`, como foto de estúdio.
Ícones (Font Awesome) só onde ajudam a reconhecer algo: marcas sociais,
download, menu. Nunca como decoração de lista.
