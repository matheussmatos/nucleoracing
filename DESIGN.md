# Nucleo Racing — Design System (v5)

Mostradores digitais OBD2 desenvolvidos no Brasil. Público: quem acerta o
próprio carro, na rua e em track day. O site deve parecer o de um fabricante
de equipamento automotivo: preciso, limpo, com cara de catálogo técnico, e
também uma loja: comprar tem que ser rápido, transparente e sem surpresa.

## Direção

- **Claro por padrão.** Conteúdo em fundos claros e frios. O grafite aparece
  só no hero (o "palco" do mostrador), no header, no rodapé e em faixas de destaque.
- **Ficha técnica, não ícones.** Recursos são apresentados como tabela de
  especificações (rótulo / valor), como no catálogo de um fabricante.
- **Vermelho com parcimônia.** Logo, botão principal de cada tela, contador do
  carrinho e o próprio mostrador. Nos cards de produto o botão é neutro.
- **Um elemento memorável:** o mostrador animado do hero. O resto é quieto.
- **Preço sempre completo:** valor, parcelas sem juros e preço no Pix. Com
  variações que mudam o preço, o card diz "A partir de".
- **Transparência:** modo vitrine, uso de cookies e dados da empresa ficam
  sempre visíveis. Nada de padrões enganosos: rejeitar cookies é tão fácil quanto aceitar.
- Evitar: listas com ícone + título + texto cinza, cards idênticos numerados,
  faixas de CTA repetidas em toda página, rótulos em caixa alta, frases de efeito.

Os tokens vivem em `assets/css/style.css` (`:root`). Páginas usam os nomes, nunca valores crus.
Regras da loja (Pix, parcelas, frete grátis, limites, arrependimento, garantia) vivem em `data.js` (`STORE`).

## Cor

| Token | Valor | Papel |
|---|---|---|
| `--c-paper` | `#FFFFFF` | Cards, campos, seções brancas |
| `--c-bg` | `#F3F4F6` | Fundo das seções claras, resumo do pedido, mídia de produto |
| `--c-bg-2` | `#EAECEF` | Hover da mídia do produto |
| `--c-line` | `#DDE0E5` | Bordas e linhas da ficha técnica |
| `--c-line-strong` | `#C5CAD1` | Borda de campos, seletores e opções |
| `--c-ink` | `#15181D` | Texto principal sobre claro (17:1) |
| `--c-ink-2` | `#2A2F36` | Hover do botão escuro, texto de avisos |
| `--c-muted` | `#5A626D` | Texto secundário sobre claro (5.6:1) |
| `--c-graphite` | `#1B1F24` | Hero, header, rodapé |
| `--c-graphite-2` | `#262B32` | Superfícies sobre grafite |
| `--c-graphite-line` | `#363C45` | Linhas sobre grafite |
| `--c-on-dark` | `#F1F2F4` | Texto sobre grafite |
| `--c-on-dark-muted` | `#A3ABB5` | Texto secundário sobre grafite (7:1) |
| `--c-red` | `#D7141A` | Marca e botão principal (branco sobre ele: 5.2:1) |
| `--c-red-dark` | `#B01015` | Hover do botão, links em textos longos (7.2:1) |
| `--c-ok` / `--c-ok-dark` / `--c-ok-bg` | `#1F9D55` / `#157A46` / `#E9F6EE` | Status positivo: etapa concluída, frete grátis, desconto, "Adicionado" |
| `--c-warn` / `--c-warn-dark` / `--c-warn-bg` | `#B7791F` / `#8A5A12` / `#FBF3E6` | Atenção (avisos de golpe, compatibilidade incerta) |
| `--c-info-bg` | `#EEF2F7` | Avisos neutros (modo vitrine) |

Todas as combinações de texto passam no contraste WCAG AA (verificado com axe-core).

## Tipografia

Uma família: **Archivo** (variável, eixos de peso e largura), hospedada em `assets/fonts/`.
- Títulos: largura 118, peso 700, tracking -0.015em, caixa normal.
- Texto e interface: largura 100, pesos 400/500/600.
- Números do mostrador e preços: largura 112, algarismos tabulares.
- Textos longos (artigos e políticas): 17–18px, entrelinha 1.7–1.75, até ~72 caracteres por linha.

Escala (rem): 0.8125 · 0.9375 · 1.0625 · 1.25 · 1.625 · 2.25 · 3.25 · 4.25.

## Espaçamento, grade e forma

Escala de 4px (`--s-1` 4 … `--s-10` 112). Seções: 112px desktop, 72px até 960px.
Largura do conteúdo: 1200px + margem lateral (`--gutter`: 32 / 24 / 16px).
Raio: 6px (botões, campos), 10px (cards, opções), 16px (mostrador, mídia do produto, painéis).
Sombras só em elementos que flutuam: mostrador, menus, gaveta, painéis, toast, banner de cookies.

**Pontos de quebra:** 1100 (notebook) · 960 (menu vira tela cheia, grades viram uma coluna) · 720 (celular grande: rodapé em acordeão, catálogo em 2 colunas) · 480 (celular).

## Movimento

Duração curta e uma curva só (`--ease`). Nada fica em loop, exceto o mostrador, o ponto
"ao vivo" do hero, a varredura do gráfico e a flutuação lenta das ilustrações nos heros internos.

| Uso | Como |
|---|---|
| Entrada de página | `rise` 0.6–0.8s, escalonado ~80ms |
| Conteúdo ao rolar | `.reveal` → `.is-in` via IntersectionObserver; sem JS tudo aparece |
| Troca de filtro / ordenação | `.anim-in` nos cards |
| Adicionar ao carrinho | miniatura "voa" até o carrinho, contador pulsa, botão fica verde por 1.5s |
| Gaveta e painéis | deslizam 0.25–0.3s, fundo escurece; no celular o painel sobe como uma folha |
| Variação escolhida | a ilustração troca a cor da moldura na hora |
| Etapas do checkout | linha do stepper preenche, etapa entra com `rise`, check animado na confirmação |
| Banner de cookies | sobe 24px com fade, uma vez |
| Navegação entre páginas | `@view-transition` (fade curto; header fica parado) |

Só animamos `transform` e `opacity`. `prefers-reduced-motion: reduce` desliga tudo.

## Componentes

- **Botões**: primário vermelho (`.btn`), escuro (`.btn--ink`, usado onde duas escolhas têm o mesmo peso, como "Rejeitar" e "Aceitar" cookies), contorno (`--outline`), sem borda (`--ghost`). Alturas 40 / 48 / 54px.
- **Ícones**: `<i class="i i-nome" aria-hidden="true">`, máscara CSS que herda a cor do texto.
- **Mega menu** (`.dropdown-panel`): links das categorias + dois produtos em destaque. Abre no hover e no clique.
- **Card de produto**: mídia, categoria, amostras de cor (quando há), nome, uma linha, preço e botão neutro alinhados na base do card. Com variações, o botão vira "Escolher opções" e abre a **compra rápida**.
- **Variações** (`.variants`): amostras de cor redondas (`.swatch`) ou botões com nome, descrição e acréscimo (`.opt-btn`). São rádios: funcionam com teclado.
- **Gaveta do carrinho**: aviso do modo vitrine, frete grátis, itens com variação, quantidade e remover (com desfazer), sugestão de complemento, subtotal e garantias.
- **Painel** (`.modal`): compra rápida e preferências de cookies. Centralizado no desktop, folha inferior no celular.
- **Banner de cookies**: cartão flutuante na base, três ações (Personalizar, Rejeitar opcionais, Aceitar todos), sem bloquear a navegação.
- **Interruptor** (`.switch`) e **caixa de seleção** (`.check`): preferências e aceite dos termos.
- **Páginas legais**: topo cinza com data e "Imprimir", índice lateral fixo com a seção atual destacada (seletor no celular), seções numeradas, cards de resumo (`.policy-cards`), destaques (`.callout`, `--warn`, `--ok`) e tabelas com borda.
- **Marcador** (`.placeholder`): amarelo tracejado, mostra dados da empresa ainda não preenchidos.
- **Ficha técnica** (`.spec`), **opção** (`.choice`), **stepper**, **toast**, **hero interno**, **faixa de CTA**, **card de ajuda**, **compre junto**, **mini produto**, **passos curtos** e **respostas rápidas**: como na v4.

## Loja e checkout

- Carrinho em `localStorage` (`nr-cart-v2`, migra o `nr-cart-v1` automaticamente), um item por combinação de variações, sincroniza entre abas.
- Checkout: dados → entrega (CEP via ViaCEP) → pagamento → revisão (aceite obrigatório) → confirmação.
- Dados do checkout em `sessionStorage` (`nr-checkout-v2`, somem ao fechar a aba). Nunca pedimos dados de cartão no site.
- **Modo vitrine** (`STORE.vendasAtivas = false`): avisos no carrinho e no checkout, botão "Simular pedido" e confirmação que explica que nada foi cobrado.

## Privacidade

- Nada opcional roda antes do consentimento. Categorias e cookies vêm de `COOKIES` em `data.js`.
- Preferências do visitante (`nr-prefs`: CEP e vistos recentemente) só são gravadas com a categoria "Preferências"; sem ela, ficam na memória da página.
- Fontes e ícones locais: abrir o site não envia dados a Google Fonts ou CDNs.

## Imagens

Fotos de ambiente em WebP em `img/fotos/` (Unsplash, créditos em `CREDITOS.md`). Critério: fotografia
real, sem cara de IA nem de banco de imagem genérico. Sempre com `loading="lazy"`, `decoding="async"`,
largura e altura. Produto sem foto mostra a ilustração SVG sobre `--c-bg`, com a legenda "Imagem ilustrativa".
