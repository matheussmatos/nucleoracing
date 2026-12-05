# Nucleo Racing

Site institucional e loja da **Nucleo Racing**, que desenvolve no Brasil mostradores digitais OBD2 para carros de rua, projetos turbo e track day. O produto principal é o **Mostrador R128T**.

É um site estático em HTML, CSS e JavaScript puro, sem framework, build ou dependências para instalar.

> **Status:** o fluxo de compra vai até a confirmação do pedido, mas **o pagamento ainda não está integrado**. Preços, frete e alguns textos são provisórios (veja [Antes de publicar](#antes-de-publicar)).

## Funcionalidades

- **Catálogo** com filtro por categoria e ordenação, além de páginas próprias para mostradores e acessórios.
- **Página de produto** com galeria, ficha técnica, cálculo de frete por CEP, bloco "Compre junto" e barra de compra fixa no celular.
- **Carrinho** em gaveta lateral, com:
  - barra de progresso para o frete grátis;
  - remoção com "desfazer";
  - sincronização entre abas (`localStorage`).
- **Checkout em etapas** (dados → entrega → pagamento → revisão → confirmação), com:
  - validação de CPF;
  - máscaras de campo;
  - preenchimento do endereço pelo CEP (ViaCEP);
  - Pix com desconto, cartão parcelado e boleto;
  - cupons de desconto.
- **Verificador de compatibilidade** por marca, modelo e ano.
- **Blog** com guias sobre OBD2, shift light e gravação de dados.
- **Contato:** o formulário abre o WhatsApp ou o app de e-mail com a mensagem pronta.
- **Downloads** do app NucleoConnect, do firmware e dos manuais.
- **Responsivo**, do celular de 360 px ao desktop.
- **Animações leves:**
  - só `transform`, `opacity` e traço de SVG;
  - respeitam `prefers-reduced-motion`;
  - transição entre páginas com View Transitions, onde o navegador suporta.
- **Acessibilidade:** link "pular para o conteúdo", foco visível, rótulos ARIA, gaveta e menu acessíveis pelo teclado.

## Como rodar

Não precisa instalar nada.

```bash
git clone https://github.com/matheussmatos/nucleoracing.git
cd nucleoracing
```

Abra o `index.html` direto no navegador ou sirva a pasta com qualquer servidor estático, por exemplo:

```bash
npx serve .
# ou
python -m http.server 8000
```

Para publicar, basta enviar os arquivos para qualquer hospedagem estática (GitHub Pages, Netlify, Vercel, etc.).

> O preenchimento do endereço pelo CEP no checkout usa a API pública do [ViaCEP](https://viacep.com.br) e precisa de internet. As fontes (Google Fonts) e os ícones (Font Awesome) também vêm de CDN.

## Estrutura

```
├── index.html            Página inicial
├── produtos.html         Catálogo completo
├── mostradores.html      Categoria: mostradores
├── acessorios.html       Categoria: acessórios
├── produto.html          Página de produto (produto.html?id=r128t)
├── checkout.html         Checkout
├── compatibilidade.html  Verificador de compatibilidade e FAQ
├── download.html         App, firmware e manuais
├── blog.html             Guias
├── contato.html          Formulário e canais
├── quem-somos.html       Sobre a empresa
├── data.js               Todos os dados editáveis (produtos, preços, frete...)
├── script.js             Header, footer, carrinho, catálogo, produto, animações
├── checkout.js           Lógica do checkout
├── style.css             Estilos (tokens no :root)
├── DESIGN.md             Design system: cores, tipografia, movimento, componentes
└── img/
    ├── logo.svg / logo.jpg
    └── fotos/            Fotos de ambiente (créditos em CREDITOS.md)
```

Header e footer são gerados pelo `script.js`, então um item de menu é alterado em um só lugar. O `checkout.js` usa as funções que o `script.js` expõe em `window.NR`.

## Editando o conteúdo

Quase tudo que muda com frequência fica em **`data.js`**. Não é preciso mexer no HTML.

| Objeto | O que controla |
|---|---|
| `SITE` | Nome, Instagram, WhatsApp, e-mail. Campos vazios somem do site. |
| `STORE` | Desconto no Pix, parcelas sem juros, parcela mínima, frete grátis acima de, limite por item. |
| `SHIPPING` | Tabela de frete estimado por região (primeiro dígito do CEP). |
| `COUPONS` | Cupons de desconto. O campo de cupom só aparece se houver algum. |
| `PRODUCTS` | Catálogo: preço, preço anterior, fotos, descrição, ficha técnica, itens da caixa, "Compre junto". |
| `CATEGORIES` | Categorias do catálogo. |
| `DOWNLOADS` | Lista da página de downloads. |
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
    imagens: ['img/produtos/meu-produto.jpg'],  // vazio = usa a ilustração
    ilustracao: 'sensor',
    resumo: 'Uma linha para o card.',
    descricao: 'Texto completo da página do produto.',
    destaques: ['Item 1', 'Item 2'],
    especificacoes: [['Rótulo', 'Valor']],
    inclui: ['O que vem na caixa'],
    compreJunto: ['r128t']
}
```

## Antes de publicar

Os pontos pendentes estão marcados com `TODO` no código:

- [ ] **Pagamento:** integrar o gateway em `finalizarPedido(order)` no `checkout.js`. Hoje o pedido é só simulado. Os dados do cartão nunca devem passar pelo site; use o checkout ou os campos seguros do gateway.
- [ ] **Frete:** trocar a tabela estimada por cotação real (Correios, Melhor Envio) feita no servidor.
- [ ] **Preços e regras da loja** em `data.js` (`PRODUCTS`, `STORE`).
- [ ] **WhatsApp** e **e-mail** oficiais em `SITE`.
- [ ] Conteúdo da caixa do R128T e dados técnicos completos (tela, dimensões, alimentação, garantia).
- [ ] Texto e foto reais da página "Quem somos".
- [ ] Passos de instalação do NucleoConnect na página de download.
- [ ] Fotos reais dos produtos em `img/produtos/` e posts do Instagram em `img/instagram/`.

## Design

As decisões visuais estão em [`DESIGN.md`](DESIGN.md): paleta (grafite, fundos claros e vermelho usado com moderação), tipografia (Archivo), espaçamento, regras de movimento e componentes.

## Créditos

- Fotos de ambiente: [Unsplash](https://unsplash.com/license). Fotógrafos listados em [`img/fotos/CREDITOS.md`](img/fotos/CREDITOS.md).
- Ícones: [Font Awesome](https://fontawesome.com) 6.
- Fonte: [Archivo](https://fonts.google.com/specimen/Archivo), Google Fonts.
- CEP: [ViaCEP](https://viacep.com.br).

---

© Nucleo Racing. Todos os direitos reservados.
