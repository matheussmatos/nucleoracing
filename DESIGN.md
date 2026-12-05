# Nucleo Racing — Design System (v4)

Mostradores digitais OBD2 desenvolvidos no Brasil. Público: quem acerta o
próprio carro, na rua e em track day. O site deve parecer o de um fabricante
de equipamento automotivo: preciso, limpo, com cara de catálogo técnico, e
agora também uma loja: comprar tem que ser rápido e sem surpresa.

## Direção

- **Claro por padrão.** Conteúdo em fundos claros e frios. O grafite aparece
  só no hero (o "palco" do mostrador), no header e no rodapé.
- **Ficha técnica, não ícones.** Recursos são apresentados como tabela de
  especificações (rótulo / valor), como no catálogo de um fabricante.
- **Vermelho com parcimônia.** Logo, botão principal de cada tela, contador do
  carrinho e o próprio mostrador. Nos cards de produto o botão é neutro.
- **Um elemento memorável:** o mostrador animado do hero (liga com uma
  varredura de ponteiro e depois simula uma arrancada). O resto é quieto.
- **Preço sempre completo:** valor, parcelas sem juros e preço no Pix.
- Evitar: listas com ícone + título + texto cinza, cards idênticos numerados,
  faixas de CTA repetidas em toda página, rótulos em caixa alta, frases de efeito.

Os tokens vivem em `style.css` (`:root`). Páginas usam os nomes, nunca valores crus.
Regras da loja (Pix, parcelas, frete grátis, limites) vivem em `data.js` (`STORE`).

## Cor

| Token | Valor | Papel |
|---|---|---|
| `--c-paper` | `#FFFFFF` | Cards, campos, seções brancas |
| `--c-bg` | `#F3F4F6` | Fundo padrão das seções claras, resumo do pedido |
| `--c-bg-2` | `#EAECEF` | Hover da mídia do produto |
| `--c-line` | `#DDE0E5` | Bordas e linhas da ficha técnica |
| `--c-line-strong` | `#C5CAD1` | Borda de campos, seletores e opções |
| `--c-ink` | `#15181D` | Texto principal sobre claro (17:1) |
| `--c-muted` | `#5A626D` | Texto secundário sobre claro (5.6:1) |
| `--c-graphite` | `#1B1F24` | Hero, header, rodapé |
| `--c-graphite-2` | `#262B32` | Superfícies sobre grafite |
| `--c-graphite-line` | `#363C45` | Linhas sobre grafite |
| `--c-on-dark` | `#F1F2F4` | Texto sobre grafite |
| `--c-on-dark-muted` | `#A3ABB5` | Texto secundário sobre grafite (7:1) |
| `--c-red` | `#D7141A` | Marca e botão principal (branco sobre ele: 5.2:1) |
| `--c-red-dark` | `#B01015` | Hover do botão, links sobre claro (6.9:1) |
| `--c-ok` / `--c-ok-dark` / `--c-ok-bg` | `#1F9D55` / `#17804A` / `#E9F6EE` | Status positivo: etapa concluída, frete grátis, desconto, "Adicionado" |
| `--c-warn` / `--c-warn-bg` | `#B7791F` / `#FBF3E6` | Atenção |

## Tipografia

Uma família: **Archivo** (variável, eixo de largura).
- Títulos: largura 118, peso 700, tracking -0.01em, caixa normal.
- Texto e interface: largura 100, pesos 400/500/600.
- Números do mostrador e preços: largura 112, algarismos tabulares.

Escala (rem): 0.8125 · 0.9375 · 1.0625 · 1.25 · 1.625 · 2.25 · 3.25 · 4.25.
Corpo 1.0625rem/1.6. Linhas até ~68 caracteres.

## Espaçamento e forma

Escala de 4px (`--s-1` 4 … `--s-10` 112). Seções: 112px desktop, 72px mobile.
Largura do conteúdo: 1200px.
Raio: 6px (botões, campos), 10px (cards, opções), 16px (mostrador, mídia do produto, resumo).
Sombras só em elementos que flutuam: mostrador, menus, drawer, toast, botão
"voltar ao topo" e a mídia do card em hover (`--shadow-lift`).

## Movimento

Duração curta e uma curva só (`--ease`). Nada fica em loop, exceto o mostrador, o ponto verde "ao vivo" do hero e a
flutuação lenta da ilustração nos heros internos.

| Uso | Como |
|---|---|
| Entrada de página (hero, título interno, PDP, checkout) | `rise` 0.6–0.8s, escalonado ~80ms |
| Conteúdo ao rolar | `.reveal` → `.is-in` via IntersectionObserver, escalonado por `--i`. O script só marca o que está abaixo da dobra; sem JS tudo aparece |
| Troca de filtro / ordenação | `.anim-in` nos cards |
| Adicionar ao carrinho | miniatura "voa" até o ícone do carrinho, contador pulsa (`pop`), botão vira "Adicionado" em verde por 1.5s |
| Drawer | desliza da direita 0.3s, fundo escurece |
| Etapas do checkout | linha do stepper preenche, etapa entra com `rise`, check animado (`draw`) na confirmação |
| Fotos (cards de uso, Quem somos) | entram com a foto saindo de `scale(1.12)`; zoom leve no hover |
| Gráfico de gravação | linhas se desenham (`stroke-dashoffset`) ao entrar na tela; linha de varredura em loop |
| Números (`data-count`) | contam até o valor uma vez, quando aparecem |
| Mostrador do hero | inclina até 7° seguindo o mouse (só com mouse) |
| Faixa de foto | parallax por `animation-timeline: view()`, só CSS; estática onde não há suporte |
| Blog | barra de leitura por `animation-timeline: scroll()` |
| Navegação entre páginas | `@view-transition` (fade curto; header fica parado) |
| Barra de avisos | no mobile mostra um aviso por vez, troca a cada 3.8s (opacity + translateY); para com a aba oculta |
| Passos da instalação (home) | desenho de linha se traça (`stroke-dashoffset`) e o ponto vermelho aparece, uma vez, ao entrar na tela (`.is-live`) |
| Faixa de CTA | os 10 LEDs acendem em sequência verde → âmbar → vermelho e os vermelhos piscam 3 vezes, uma vez só |
| Ilustração no hero interno | flutua 8px em loop lento (6s) |

**Performance:** só animamos `transform` e `opacity`. Nada de animar sombra, largura
ou posição. Loops infinitos (mostrador, REC, ponto "ao vivo", varredura) param ou
saem da tela sem custo de layout; o mostrador pausa o rAF fora da tela.

`prefers-reduced-motion: reduce` desliga tudo isso (o mostrador mostra um quadro fixo).

## Componentes

- **Botão primário**: vermelho, texto branco, 48px (`--lg` 54px). **Secundário**: contorno da cor do texto. **Ghost**: sem borda, para "Voltar"/"Continuar comprando".
- **Link**: sublinhado fino, cor do texto; vermelho escuro no hover.
- **Ficha técnica** (`.spec`): linhas rótulo/valor separadas por fio de 1px.
- **Card de produto**: mídia em `--c-bg`, categoria, nome, uma linha de descrição, preço com parcelas, botão neutro "Adicionar ao carrinho".
- **Preço** (`.price`): valor em largura 112, parcelas abaixo; `precoDe` riscado quando houver.
- **Quantidade** (`.qty`): − valor +, desabilita nos limites.
- **Drawer do carrinho**: barra de frete grátis, itens com quantidade e remover (com desfazer), subtotal, preço no Pix e parcelas.
- **Opção** (`.choice`): card de rádio para frete e pagamento; selecionado ganha borda de 2px `--c-ink`.
- **Stepper**: 4 etapas; atual em tinta, concluídas em verde com check, só volta para etapas já feitas.
- **Toast**: grafite, ícone de status e uma ação opcional ("Ver carrinho").
- **Foco**: anel de 2px `--c-red`, deslocado 3px, em todo controle.
- **Hero interno** (`.page-hero-grid`): texto à esquerda e uma coluna lateral com conteúdo da página: `.hero-stats` (3 números), `.hero-visual` (ilustração do produto), `.hero-card` (claro ou `--dark`) ou `.hero-topics` (índice do blog). Vira uma coluna em ≤900px.
- **Barra de avisos** (`.announce`): acima do header, gerada pelo script a partir de `STORE` (frete grátis, Pix, parcelas). Não aparece no checkout.
- **Faixa de CTA** (`.cta-band`): grafite, com os LEDs do shift light no topo, título, texto e dois botões. Em `.cta-pair` divide a linha com o `.ig-card` (Instagram).
- **Card de ajuda** (`.help-card`): grafite, fecha a grade nas páginas de categoria com o caminho para o suporte.
- **Compre junto** (`.bundle`): na PDP, a partir de `compreJunto` em `data.js`. Produto atual fixo, extras marcáveis, total com preço no Pix e um botão que adiciona todos.
- **Mini card de produto** (`.mini-product`) e **nota** (`.note-card`): atalho compacto para o R128T (ilustração, nome, preço, link).
- **Passos curtos** (`.mini-steps`): lista numerada com linha vertical, usada nos detalhes do mostrador.
- **Respostas rápidas** (`.quick-help`): links em linhas brancas sobre `--c-bg`, no contato.

## Loja e checkout

- Carrinho em `localStorage` (`nr-cart-v1`), sincroniza entre abas.
- Checkout em `checkout.html` + `checkout.js`: dados → entrega (CEP via ViaCEP) → pagamento → revisão → confirmar.
- Dados do checkout em `sessionStorage` (somem ao fechar a aba). Nunca pedimos dados de cartão no site.
- **Pagamento ainda não integrado**: `finalizarPedido(order)` em `checkout.js` é o ponto de integração com o gateway.
- Frete é uma tabela estimada por região em `data.js` (`SHIPPING`); trocar por cotação real no servidor.

## Imagens

Fotos de ambiente (rua à noite, pista, turbo, painel, box) em `img/fotos/`, do
Unsplash, com créditos em `img/fotos/CREDITOS.md`. Critério: fotografia real,
sem cara de IA nem de banco de imagem genérico, sem exagero (nada de neon e
fumaça). Sempre com `loading="lazy"`, `decoding="async"`, largura e altura.
Substituir aos poucos por fotos próprias de clientes e track days.

Fotos reais da marca (Instagram @nucleo_racing) em `img/`. Produto sem foto
mostra a ilustração SVG do produto sobre `--c-bg`, como foto de estúdio.
Ícones (Font Awesome) só onde ajudam a reconhecer algo: marcas sociais,
download, menu, carrinho, formas de pagamento, as quatro vantagens da loja e
os atalhos com destino claro (respostas rápidas, fatos do Quem somos).
Nunca como enfeite de parágrafo.
