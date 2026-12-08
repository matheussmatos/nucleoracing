# Changelog

## v5 — dezembro de 2026

Revisão completa de UI/UX, responsividade, privacidade e estrutura.

### Novo
- **Consentimento de cookies (LGPD)**: banner, painel de preferências por categoria, registro da escolha, revogação com limpeza de cookies, Consent Mode v2 e carregamento condicional de Google Analytics 4 e Pixel da Meta (`assets/js/consent.js`).
- **Páginas legais**: Política de Privacidade, Termos de Uso, Política de Cookies e Trocas, Devoluções e Garantia, com índice lateral, versão para impressão e dados da empresa vindos de `data.js`.
- **Variações de produto** (cor, fixação, comprimento, motor) com preço e ilustração que acompanham a escolha.
- **Compra rápida** nos cards, **vistos recentemente**, galeria de telas na página do produto, perguntas frequentes no produto e sugestão de complemento no carrinho.
- **Modo vitrine** (`STORE.vendasAtivas`): fluxo de compra completo e honesto, sem cobrança, com confirmação simulada e atalho para enviar o pedido à equipe.
- Aceite obrigatório dos Termos e da Política de Privacidade no checkout.
- Mega menu de produtos, menu mobile com atalhos e contatos, rodapé completo com políticas, horário, formas de pagamento e acordeão no celular.
- Blog com uma página por guia, compartilhamento e "Leia também".
- Página 404, `sitemap.xml`, `robots.txt`, `site.webmanifest`, ícones do app, imagem de compartilhamento e dados estruturados.

### Melhorado
- Fontes (Archivo) e ícones agora locais: sem Google Fonts nem CDN do Font Awesome.
- Fotos convertidas para WebP (cerca de 60% mais leves).
- Cards de produto com preço e botão sempre alinhados, inclusive no celular.
- Faixa de vantagens em 2×2 no celular, carrosséis corrigidos, filtros com rolagem lateral, nada vazando para os lados.
- Acessibilidade: auditoria axe-core (WCAG 2.1 AA) sem pendências, foco preso no menu e nos painéis, rótulos alinhados ao texto visível.
- CSS reorganizado por componente, com o responsivo junto de cada um.
- Estrutura de pastas: `assets/css`, `assets/js`, `assets/fonts`.

### Migração
- O carrinho antigo (`nr-cart-v1`) é convertido automaticamente para `nr-cart-v2`.
- `CATEGORIES` agora é `{ nome, desc, pagina }`; `DOWNLOADS[].icone` usa o nome do ícone sem `fa-` (ex.: `'desktop'`).
- Links antigos `blog.html#gravacao-de-dados` etc. redirecionam sozinhos para `blog-gravacao-de-dados.html` e equivalentes.
