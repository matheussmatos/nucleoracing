# Nucleo Racing

Site institucional e loja da **Nucleo Racing**, que desenvolve no Brasil mostradores digitais OBD2 para carros de rua, projetos turbo e track day. O produto principal é o **Mostrador R128T**.

É um site estático em HTML, CSS e JavaScript puro: sem framework, sem build e sem dependências para instalar. Fontes e ícones ficam no próprio projeto (nenhuma CDN), o que deixa o site mais rápido e evita enviar dados do visitante a terceiros sem consentimento.

> **Status: modo vitrine.** Carrinho, variações e checkout funcionam de ponta a ponta, mas **nenhum pedido é enviado nem cobrado** (`STORE.vendasAtivas = false` em `assets/js/data.js`). Avisos claros aparecem no carrinho, no checkout e nos Termos de Uso. Veja [Antes de publicar](#antes-de-publicar).

## Funcionalidades

**Loja (visual)**
- Catálogo com filtro por categoria, ordenação e endereço compartilhável (`produtos.html?categoria=acessorios&ordem=menor-preco`).
- **Variações de produto** (cor da moldura, fixação, comprimento, motor) com amostras de cor e botões. O preço, a ilustração e o carrinho acompanham a escolha.
- **Compra rápida**: nos cards, produtos com opções abrem um painel para escolher sem sair da página.
- Página de produto com galeria de telas, preço com Pix e parcelas, cálculo de frete por CEP, "Compre junto", garantias, perguntas frequentes, relacionados, **vistos recentemente** e barra de compra fixa no celular.
- Carrinho em gaveta lateral: variações por item, barra de frete grátis, remover com "desfazer", sugestão de complemento e sincronização entre abas.
- Checkout em etapas (dados → entrega → pagamento → revisão), com validação de CPF, máscaras, endereço pelo CEP (ViaCEP), Pix com desconto, cartão parcelado, boleto, cupons e **aceite obrigatório dos Termos e da Política de Privacidade**. Em modo vitrine, termina numa confirmação simulada com número do pedido e atalho para enviar o pedido à equipe.

**Privacidade e conformidade (LGPD / CDC)**
- **Banner e painel de cookies funcionais**, com quatro categorias (necessários, preferências, estatísticas, marketing), opção de rejeitar tão visível quanto a de aceitar, registro da escolha com data e código, validade de 12 meses e novo pedido quando a política muda.
- Google Analytics 4 e Pixel da Meta **só carregam depois do consentimento** (e com o Consent Mode v2 do Google). Ao revogar, os cookies da categoria são apagados.
- Páginas novas: **Política de Privacidade**, **Termos de Uso**, **Política de Cookies** (com a lista de cookies gerada a partir de `data.js` e a escolha atual do visitante) e **Trocas, Devoluções e Garantia**. Todas com índice lateral, data de atualização e versão para impressão/PDF.
- Dados da empresa (razão social, CNPJ, endereço, encarregado) vêm de `data.js`. Enquanto vazios, aparecem com um **marcador amarelo** nas páginas legais.

**Conteúdo e experiência**
- Verificador de compatibilidade por marca, modelo e ano (roda só no navegador).
- Blog com listagem e **uma página por guia**, barra de leitura, "Leia também" e botão de compartilhar.
- Mega menu de produtos no desktop e menu de tela cheia no celular, rodapé completo (em acordeão no celular), página 404.
- SEO: títulos e descrições por página, link canônico, Open Graph com imagem própria, dados estruturados (Organization, WebSite, Product, BlogPosting), `sitemap.xml`, `robots.txt` e `site.webmanifest`.
- Acessibilidade: auditado com axe-core (WCAG 2.1 AA) sem pendências, foco visível, navegação por teclado em menus, gaveta e painéis, rótulos ARIA e `prefers-reduced-motion`.
- Responsivo do celular de 360 px ao desktop largo. Fotos em WebP (cerca de 60% mais leves).

## Como rodar

```bash
cd nucleoracing
npx serve .
# ou
python -m http.server 8000
```

Abra `http://localhost:8000`. Também dá para abrir o `index.html` direto do disco, mas aí o Chrome bloqueia a fonte local e usa a fonte do sistema; com um servidor, tudo aparece como no site publicado.

Para publicar, envie a pasta para qualquer hospedagem estática (Netlify, Vercel, Cloudflare Pages, GitHub Pages, hospedagem comum). Configure a hospedagem para usar o `404.html` como página de erro. Se o site ficar numa subpasta (ex.: GitHub Pages de projeto, `usuario.github.io/nucleoracing/`), troque `<base href="/">` no `404.html` pelo caminho da subpasta.

> O CEP no checkout é consultado na API pública do [ViaCEP](https://viacep.com.br) e precisa de internet.

## Estrutura

```
├── index.html                     Página inicial
├── produtos.html                  Catálogo completo
├── mostradores.html               Categoria: mostradores
├── acessorios.html                Categoria: acessórios
├── produto.html                   Página de produto (produto.html?id=r128t)
├── checkout.html                  Checkout
├── compatibilidade.html           Verificador de compatibilidade e FAQ
├── download.html                  App, firmware e manuais
├── blog.html                      Lista de guias
├── blog-*.html                    Um arquivo por guia
├── contato.html                   Formulário e canais
├── quem-somos.html                Sobre a empresa
├── politica-de-privacidade.html   LGPD
├── termos-de-uso.html             Uso do site e condições de compra
├── politica-de-cookies.html       Cookies, lista e escolha atual
├── trocas-e-garantia.html         Arrependimento, garantia e devoluções
├── 404.html                       Página não encontrada
├── assets/
│   ├── css/style.css              Estilos (tokens no :root)
│   ├── css/icons.css              Ícones em máscara CSS (gerado)
│   ├── js/data.js                 TODOS os dados editáveis
│   ├── js/consent.js              Consentimento de cookies (LGPD)
│   ├── js/main.js                 Header, footer, carrinho, catálogo, produto, páginas
│   ├── js/checkout.js             Checkout
│   └── fonts/                     Archivo (variável, licença OFL)
├── img/
│   ├── logo.svg, og-image.jpg     Logo e imagem de compartilhamento
│   ├── icons/                     Favicon e ícones do app
│   └── fotos/                     Fotos de ambiente em WebP (créditos em CREDITOS.md)
├── tools/gerar-icones.py          Gera o icons.css a partir do Font Awesome
├── sitemap.xml, robots.txt, site.webmanifest
├── DESIGN.md                      Design system
└── CHANGELOG.md                   O que mudou nesta versão
```

Header e footer são gerados pelo `main.js`: um item de menu ou link do rodapé muda em um só lugar. A ordem dos scripts importa: `data.js` → `consent.js` → `main.js` → `checkout.js`.

## Editando o conteúdo

Quase tudo fica em **`assets/js/data.js`**. Não é preciso mexer no HTML.

| Objeto | O que controla |
|---|---|
| `SITE` | Nome, domínio, Instagram, WhatsApp, e-mails, horário de atendimento e **dados da empresa** (razão social, CNPJ, endereço, encarregado de dados). |
| `STORE` | `vendasAtivas`, desconto no Pix, parcelas, frete grátis, limite por item, prazo de arrependimento e garantia. |
| `SHIPPING` | Tabela de frete estimado por região (primeiro dígito do CEP). |
| `COUPONS` | Cupons. O campo de cupom só aparece se houver algum. |
| `TRACKING` | IDs do Google Analytics 4 e do Pixel da Meta. Vazio = desligado. Só carregam com consentimento. |
| `LEGAL` | Data de atualização das políticas, versão da política de cookies e validade do consentimento. |
| `COOKIES` | Lista de cookies por categoria. Alimenta o painel de preferências e a tabela da Política de Cookies. |
| `PRODUCTS` | Catálogo: preço, fotos, telas, **variações (`opcoes`)**, ficha técnica, itens da caixa, "Compre junto". |
| `CATEGORIES` | Categorias do catálogo (nome, descrição, página). |
| `FAQ_COMPRA` | Perguntas sobre a compra (home e página de produto). |
| `DOWNLOADS` | Lista da página de downloads. |
| `POSTS` | Listagem do blog (o texto de cada guia fica no próprio `blog-*.html`). |
| `TESTED_VEHICLES` | Veículos testados, usados no verificador de compatibilidade. |
| `INSTAGRAM_POSTS` | Vitrine do Instagram na home (a seção só aparece se houver posts). |

### Adicionar um produto

```js
{
    id: 'meu-produto',                 // usado na URL: produto.html?id=meu-produto
    nome: 'Meu Produto',
    categoria: 'acessorios',           // uma chave de CATEGORIES
    badge: '',                         // opcional, ex.: 'Novo'
    preco: 199,
    precoDe: 0,                        // > preco para mostrar o valor riscado
    imagens: ['img/produtos/meu-produto.webp'],  // vazio = usa a ilustração
    ilustracao: 'sensor',
    resumo: 'Uma linha para o card.',
    descricao: 'Texto completo da página do produto.',
    destaques: ['Item 1', 'Item 2'],
    opcoes: [                          // opcional
        { id: 'cor', nome: 'Cor', tipo: 'cor', valores: [
            { id: 'preto', nome: 'Preto', cor: '#23272D' },
            { id: 'vermelho', nome: 'Vermelho', cor: '#B3161B', acrescimo: 30 }
        ] },
        { id: 'tamanho', nome: 'Tamanho', valores: [
            { id: 'p', nome: 'Pequeno', desc: 'Para painel' },
            { id: 'g', nome: 'Grande', acrescimo: 20 }
        ] }
    ],
    especificacoes: [['Rótulo', 'Valor']],
    inclui: ['O que vem na caixa'],
    compreJunto: ['r128t']
}
```

O primeiro valor de cada opção é o padrão. Cada combinação vira um item separado no carrinho.

### Ativar Google Analytics ou Pixel da Meta

Preencha `TRACKING.googleAnalytics` (ex.: `'G-XXXXXXXXXX'`) ou `TRACKING.metaPixel`. Não cole o código das ferramentas no HTML: o `consent.js` carrega cada uma só depois do "sim" do visitante. Para outro script de terceiros, use:

```html
<script type="text/plain" data-consent="marketing" data-src="https://exemplo.com/script.js"></script>
```

Ao adicionar uma ferramenta nova, inclua os cookies dela em `COOKIES` e troque `LEGAL.versaoCookies` para pedir o consentimento de novo.

### Ícones

Os ícones são do Font Awesome Free 7, convertidos em máscaras CSS: `<i class="i i-check" aria-hidden="true"></i>`. Para incluir um ícone novo, veja as instruções em `tools/gerar-icones.py`.

## Antes de publicar

Os pontos pendentes também estão marcados com `TODO` no código.

- [ ] **Dados da empresa** em `SITE.empresa`: razão social, CNPJ, endereço, cidade/UF, CEP e encarregado de dados. São obrigatórios em loja online (Decreto nº 7.962/2013) e aparecem nas políticas.
- [ ] **Revisão jurídica** das políticas e dos termos por um advogado. Os textos seguem a LGPD, o CDC e o Decreto do e-commerce, mas precisam refletir a operação real (prazos de reembolso, garantia contratual, transportadoras, fornecedores).
- [ ] **Domínio**: confirmar `SITE.url` e trocar `https://www.nucleoracing.com.br` nos `<link rel="canonical">`, `og:url`, `og:image`, `sitemap.xml` e `robots.txt` se for outro.
- [ ] **Variações de produto**: as opções em `PRODUCTS[].opcoes` (cores de moldura, fixação, comprimento do cabo, motor) são **exemplos visuais**. Confirme, ajuste ou remova.
- [ ] **Pagamento**: integrar o gateway em `finalizarPedido(order)` no `checkout.js` (recalculando preços e frete no servidor) e então mudar `STORE.vendasAtivas` para `true`.
- [ ] **Frete**: trocar a tabela estimada por cotação real (Correios, Melhor Envio) feita no servidor.
- [ ] **Preços e regras da loja** em `data.js` (`PRODUCTS`, `STORE`), incluindo a garantia contratual (`garantiaMeses`).
- [ ] **WhatsApp** e **e-mails** oficiais em `SITE`.
- [ ] Conteúdo da caixa do R128T e dados técnicos completos (tela, dimensões, alimentação).
- [ ] Texto e foto reais da página "Quem somos".
- [ ] Passos reais de atualização de firmware na página de download.
- [ ] Fotos reais dos produtos em `img/produtos/` e posts do Instagram em `img/instagram/`.
- [ ] Na hospedagem: HTTPS obrigatório e `404.html` como página de erro.

## Design

As decisões visuais estão em [`DESIGN.md`](DESIGN.md): paleta, tipografia (Archivo), espaçamento, pontos de quebra, regras de movimento e componentes.

## Créditos

- Fotos de ambiente: [Unsplash](https://unsplash.com/license). Fotógrafos em [`img/fotos/CREDITOS.md`](img/fotos/CREDITOS.md).
- Ícones: [Font Awesome Free](https://fontawesome.com/license/free) 7, licença CC BY 4.0.
- Fonte: [Archivo](https://fonts.google.com/specimen/Archivo), licença SIL OFL 1.1 (`assets/fonts/OFL-Archivo.txt`).
- CEP: [ViaCEP](https://viacep.com.br).

---

© Nucleo Racing. Todos os direitos reservados.
