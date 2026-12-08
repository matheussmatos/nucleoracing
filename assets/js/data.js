/* =========================================================================
   Nucleo Racing — dados do site
   Edite aqui, não no HTML. Campos vazios ('') somem do site automaticamente.
   Os itens marcados com TODO precisam ser confirmados antes de publicar.
   ========================================================================= */

/* ---------- Empresa e canais ---------- */
const SITE = {
    nome: 'Nucleo Racing',
    // TODO: confirmar o domínio. Usado em links canônicos, compartilhamento e dados estruturados.
    url: 'https://www.nucleoracing.com.br',
    instagram: 'nucleo_racing',
    // TODO: número real, só dígitos com DDI + DDD. Ex.: '5511912345678'
    whatsapp: '',
    // TODO: confirmar o e-mail oficial
    email: 'contato@nucleoracing.com.br',
    // E-mail para pedidos de privacidade (LGPD). Vazio = usa o e-mail principal.
    emailPrivacidade: '',
    // Ex.: 'Segunda a sexta, das 9h às 18h'
    atendimento: 'Segunda a sexta, das 9h às 18h',
    fundacao: 2020,

    /* Identificação obrigatória em lojas online (Decreto 7.962/2013) e nas políticas.
       TODO: preencher TODOS antes de publicar. Enquanto vazios, as páginas legais
       mostram um marcador amarelo no lugar do dado. */
    empresa: {
        razaoSocial: '',          // Ex.: 'Nucleo Racing Tecnologia Automotiva Ltda.'
        cnpj: '',                 // Ex.: '00.000.000/0001-00'
        endereco: '',             // Ex.: 'Rua Exemplo, 123, Sala 4 — Bairro'
        cidadeUf: '',             // Ex.: 'São Paulo / SP'
        cep: '',                  // Ex.: '00000-000'
        encarregado: ''           // Encarregado de dados (DPO). Ex.: 'Maria Souza'
    }
};

/* ---------- Regras da loja ----------
   TODO: confirmar TODOS os valores com a Nucleo antes de publicar. */
const STORE = {
    /* false = modo vitrine: o carrinho e o checkout funcionam visualmente, mas nenhum
       pedido é enviado nem cobrado. Um aviso aparece no carrinho e no checkout.
       Mude para true só depois de integrar o pagamento (veja checkout.js). */
    vendasAtivas: false,

    descontoPix: 5,          // % de desconto pagando no Pix (0 = sem desconto)
    parcelasSemJuros: 10,    // máximo de parcelas sem juros no cartão
    parcelaMinima: 50,       // valor mínimo de cada parcela, em R$
    freteGratisAcima: 1000,  // subtotal (R$) que libera o frete econômico grátis (0 = desligado)
    qtdMaximaPorItem: 10,    // limite de unidades de uma mesma variação no carrinho

    diasArrependimento: 7,   // direito de arrependimento (CDC, art. 49). Não reduza.
    garantiaLegalDias: 90,   // garantia legal para produtos duráveis (CDC, art. 26)
    // TODO: garantia contratual oferecida pela Nucleo, em meses (0 = só a garantia legal)
    garantiaMeses: 0
};

/* ---------- Frete ESTIMADO por região, pelo primeiro dígito do CEP ----------
   [preço em R$, prazo mínimo, prazo máximo em dias úteis]
   TODO: trocar por cotação real (Correios / Melhor Envio) feita no servidor. */
const SHIPPING = {
    opcoes: {
        economico: 'Econômico',
        expresso: 'Expresso'
    },
    regioes: {
        0: { nome: 'Grande São Paulo', economico: [19.9, 2, 4], expresso: [32.9, 1, 2] },
        1: { nome: 'Interior de SP', economico: [24.9, 3, 5], expresso: [38.9, 1, 3] },
        2: { nome: 'RJ e ES', economico: [29.9, 4, 7], expresso: [46.9, 2, 3] },
        3: { nome: 'MG', economico: [29.9, 4, 7], expresso: [46.9, 2, 3] },
        4: { nome: 'BA e SE', economico: [39.9, 6, 10], expresso: [64.9, 3, 5] },
        5: { nome: 'PE, AL, PB e RN', economico: [42.9, 7, 11], expresso: [69.9, 3, 5] },
        6: { nome: 'Norte, CE, PI e MA', economico: [49.9, 8, 14], expresso: [84.9, 4, 7] },
        7: { nome: 'Centro-Oeste e TO', economico: [36.9, 5, 9], expresso: [59.9, 2, 4] },
        8: { nome: 'PR e SC', economico: [29.9, 4, 7], expresso: [44.9, 2, 3] },
        9: { nome: 'RS', economico: [34.9, 5, 8], expresso: [52.9, 2, 4] }
    }
};

/* ---------- Cupons ----------
   O campo de cupom só aparece no checkout se houver algum.
   tipo: 'percentual' (valor em %) ou 'fixo' (valor em R$).
   Ex.: BEMVINDO5: { tipo: 'percentual', valor: 5, descricao: '5% na primeira compra' } */
const COUPONS = {};

/* ---------- Ferramentas de medição e marketing ----------
   Só são carregadas DEPOIS que o visitante aceita a categoria correspondente
   no banner de cookies (LGPD). Vazio = ferramenta desligada.
   - googleAnalytics: ID do GA4, ex.: 'G-XXXXXXXXXX'   → categoria "Estatísticas"
   - metaPixel: ID do Pixel da Meta, ex.: '123456789012345' → categoria "Marketing" */
const TRACKING = {
    googleAnalytics: '',
    metaPixel: ''
};

/* ---------- Políticas ----------
   Ao mudar o uso de cookies, troque "versaoCookies": o banner volta a aparecer
   para todos e o consentimento é pedido de novo. */
const LEGAL = {
    atualizadoEm: '2026-12-08',
    versaoCookies: '2026-12',
    validadeConsentimentoDias: 365
};

/* Cookies e armazenamento local usados pelo site, por categoria.
   Alimenta o painel de preferências e a tabela da Política de Cookies.
   "ferramenta": chave de TRACKING. Se ela estiver vazia, a linha aparece como "não ativada". */
const COOKIES = {
    necessarios: {
        nome: 'Necessários',
        descricao: 'Fazem o site funcionar: guardam o carrinho, as etapas do checkout e a sua escolha sobre cookies. Não podem ser desligados.',
        itens: [
            { nome: 'nr_consent', tipo: 'Cookie', origem: 'Nucleo Racing', finalidade: 'Guarda as suas preferências de cookies.', validade: '12 meses' },
            { nome: 'nr-cart-v2', tipo: 'Armazenamento local', origem: 'Nucleo Racing', finalidade: 'Guarda os produtos do carrinho neste navegador.', validade: 'Até você esvaziar o carrinho' },
            { nome: 'nr-checkout-v2', tipo: 'Armazenamento de sessão', origem: 'Nucleo Racing', finalidade: 'Guarda os dados preenchidos no checkout enquanto a aba está aberta.', validade: 'Até fechar a aba' }
        ]
    },
    preferencias: {
        nome: 'Preferências',
        descricao: 'Lembram escolhas que facilitam a sua próxima visita, como o CEP usado no cálculo do frete e os produtos vistos recentemente.',
        itens: [
            { nome: 'nr-prefs', tipo: 'Armazenamento local', origem: 'Nucleo Racing', finalidade: 'Lembra o último CEP consultado e os produtos vistos recentemente.', validade: '12 meses' }
        ]
    },
    estatisticas: {
        nome: 'Estatísticas',
        descricao: 'Ajudam a entender, de forma agregada, quais páginas são mais visitadas e onde o site pode melhorar.',
        itens: [
            { nome: '_ga', tipo: 'Cookie', origem: 'Google Analytics', finalidade: 'Diferencia visitantes de forma anônima.', validade: '2 anos', ferramenta: 'googleAnalytics' },
            { nome: '_ga_*', tipo: 'Cookie', origem: 'Google Analytics', finalidade: 'Mantém o estado da sessão de navegação.', validade: '2 anos', ferramenta: 'googleAnalytics' }
        ]
    },
    marketing: {
        nome: 'Marketing',
        descricao: 'Permitem medir campanhas e mostrar anúncios mais relevantes em outras plataformas, como Instagram e Facebook.',
        itens: [
            { nome: '_fbp', tipo: 'Cookie', origem: 'Meta (Facebook/Instagram)', finalidade: 'Mede o resultado de anúncios e cria públicos.', validade: '90 dias', ferramenta: 'metaPixel' }
        ]
    }
};

/* ---------- Instagram (vitrine da home) ----------
   Salve as imagens em img/instagram/ e liste aqui com o link do post.
   Ex.: { src: 'img/instagram/post-1.webp', link: 'https://www.instagram.com/p/XXXX/', alt: 'R128T instalado em um Golf GTI' } */
const INSTAGRAM_POSTS = [];

/* ---------- Catálogo ----------
   - "resumo" aparece no card; "descricao" é o texto completo da página do produto.
   - "preco" em R$. "precoDe" (opcional) aparece riscado, como preço anterior.
   - "imagens": fotos reais em img/produtos/. Vazio = usa as ilustrações ("telas").
   - "telas": ilustrações da galeria quando não há foto (display, display-boost, display-shift…).
   - "opcoes": variações escolhidas pelo cliente (cor, comprimento…).
       tipo 'cor' mostra amostras de cor; sem tipo, mostra botões.
       "acrescimo" (R$) soma ao preço. O primeiro valor é o padrão.
       TODO: as variações abaixo são EXEMPLOS VISUAIS. Confirme ou remova antes de publicar.
   - "compreJunto": ids sugeridos no bloco "Compre junto" da página do produto.
   TODO: todos os preços são provisórios. */
const PRODUCTS = [
    {
        id: 'r128t',
        nome: 'Mostrador R128T',
        categoria: 'mostradores',
        badge: 'Mais vendido',
        preco: 1290,
        precoDe: 0,
        imagens: [],
        ilustracao: 'display',
        telas: [
            ['display', 'Tela principal: rotação e marcha'],
            ['display-boost', 'Tela de boost'],
            ['display-shift', 'Shift light no ponto de troca']
        ],
        resumo: 'Mostrador digital OBD2 com shift light e gravação de dados.',
        descricao: 'Leitura ao vivo e sem atraso dos dados do motor via OBD2, com gravação de dados, aviso de troca de marcha e shift light. Configure telas, alertas e o ponto de troca pelo app NucleoConnect.',
        destaques: ['OBD2', 'Shift light', 'Gravação de dados', 'NucleoConnect'],
        opcoes: [
            {
                id: 'moldura', nome: 'Cor da moldura', tipo: 'cor',
                valores: [
                    { id: 'preto', nome: 'Preto fosco', cor: '#23272D' },
                    { id: 'grafite', nome: 'Grafite', cor: '#5B636E' },
                    { id: 'vermelho', nome: 'Vermelho Nucleo', cor: '#B3161B', acrescimo: 30 }
                ]
            },
            {
                id: 'fixacao', nome: 'Fixação',
                valores: [
                    { id: 'painel', nome: 'Suporte de painel', desc: 'Sobre o painel, com base adesiva' },
                    { id: 'coluna', nome: 'Suporte de coluna', desc: 'Na coluna do para-brisa', acrescimo: 49 }
                ]
            }
        ],
        especificacoes: [
            ['Conexão', 'Porta OBD2, com o cabo R128s Flex'],
            ['Leitura', 'Tempo real, direto da central do motor. Parâmetros variam por veículo.'],
            ['Shift light', 'Barra de LEDs em sequência, com ponto de troca configurável'],
            ['Aviso de troca', 'Indicação na tela no giro definido'],
            ['Gravação de dados', 'Registro das passadas para análise no NucleoConnect'],
            ['Pressão do turbo', 'Até 3 bar, com o Sensor de Boost (vendido à parte)'],
            ['Software', 'NucleoConnect: telas, alertas e atualização de firmware']
            // TODO: tamanho da tela, dimensões, alimentação e garantia
        ],
        // TODO: confirmar o que vem na caixa do R128T
        inclui: [],
        compreJunto: ['cabo-obd2-r128s-flex', 'sensor-boost']
    },
    {
        id: 'cabo-obd2-r128s-flex',
        nome: 'Cabo OBD2 R128s Flex',
        categoria: 'acessorios',
        badge: '',
        preco: 149,
        precoDe: 0,
        imagens: [],
        ilustracao: 'cabo',
        resumo: 'Liga a porta OBD2 do carro ao mostrador.',
        descricao: 'Conexão estável entre a porta OBD2 do carro e o mostrador. Flexível para passar por baixo do painel sem esforço.',
        destaques: ['Plug and play', 'OBD2'],
        opcoes: [
            {
                id: 'comprimento', nome: 'Comprimento',
                valores: [
                    { id: '1-5m', nome: '1,5 m', desc: 'Painel e console' },
                    { id: '3m', nome: '3 m', desc: 'Coluna e teto', acrescimo: 30 }
                ]
            }
        ],
        especificacoes: [
            ['Conector', 'OBD2 de 16 pinos'],
            ['Uso', 'Liga a porta OBD2 do carro ao R128T'],
            ['Instalação', 'Encaixe direto, sem cortar ou emendar fios']
        ],
        inclui: ['Cabo OBD2 R128s Flex'],
        compreJunto: ['r128t']
    },
    {
        id: 'sensor-boost',
        nome: 'Sensor de Boost',
        categoria: 'acessorios',
        badge: '',
        preco: 390,
        precoDe: 0,
        imagens: [],
        ilustracao: 'sensor',
        resumo: 'Leitura da pressão do turbo até 3 bar.',
        descricao: 'Leitura precisa da pressão do turbo até 3 bar, para acompanhar o boost em tempo real no mostrador, mesmo em carros cuja central não envia esse dado pela OBD2.',
        destaques: ['Até 3 bar', 'Turbo'],
        especificacoes: [
            ['Faixa de leitura', 'Até 3 bar'],
            ['Compatível com', 'Mostrador R128T'],
            ['Uso', 'Carros turbo, independente do que a central envia pela OBD2']
        ],
        inclui: ['Sensor de Boost'],
        compreJunto: ['r128t']
    },
    {
        id: 'kit-performance-tsi',
        nome: 'Kit Performance TSI',
        categoria: 'mostradores',
        badge: 'Kit',
        preco: 1490,
        precoDe: 0,
        imagens: [],
        ilustracao: 'kit',
        resumo: 'R128T, cabo OBD2 e suporte de painel.',
        descricao: 'R128T + Cabo OBD2 + suporte para painel. Tudo o que é preciso para instalar o mostrador no seu TSI.',
        destaques: ['R128T', 'Cabo OBD2', 'Suporte'],
        opcoes: [
            {
                id: 'moldura', nome: 'Cor da moldura', tipo: 'cor',
                valores: [
                    { id: 'preto', nome: 'Preto fosco', cor: '#23272D' },
                    { id: 'grafite', nome: 'Grafite', cor: '#5B636E' },
                    { id: 'vermelho', nome: 'Vermelho Nucleo', cor: '#B3161B', acrescimo: 30 }
                ]
            },
            {
                id: 'motor', nome: 'Motor',
                valores: [
                    { id: '1-0-tsi', nome: '1.0 TSI' },
                    { id: '1-4-tsi', nome: '1.4 TSI' },
                    { id: '2-0-tsi', nome: '2.0 TSI' }
                ]
            }
        ],
        especificacoes: [
            ['Mostrador', 'R128T, com shift light e gravação de dados'],
            ['Conexão', 'Cabo OBD2 R128s Flex incluso'],
            ['Fixação', 'Suporte de painel incluso'],
            ['Indicado para', 'Motores TSI']
        ],
        inclui: ['Mostrador R128T', 'Cabo OBD2 R128s Flex', 'Suporte de painel'],
        compreJunto: ['sensor-boost']
    }
];

const CATEGORIES = {
    mostradores: { nome: 'Mostradores', desc: 'R128T sozinho ou em kit', pagina: 'mostradores.html' },
    acessorios: { nome: 'Acessórios', desc: 'Cabo OBD2 e sensor de boost', pagina: 'acessorios.html' }
};

/* ---------- Perguntas frequentes sobre a compra (home e página de produto) ---------- */
const FAQ_COMPRA = [
    ['Quais as formas de pagamento?', 'Pix, com {descontoPix}% de desconto, cartão de crédito em até {parcelasSemJuros}x sem juros e boleto bancário.'],
    ['Como é calculado o frete?', 'Pelo CEP de entrega, na página do produto ou no checkout, com as opções econômica e expressa. Acima de {freteGratisAcima} a entrega econômica é grátis.'],
    ['Como sei se funciona no meu carro?', 'Carros vendidos no Brasil a partir de 2011 saem de fábrica com OBD2. Para conferir o seu modelo, use a <a href="compatibilidade.html">verificação de compatibilidade</a> ou pergunte ao suporte antes de comprar.'],
    ['Preciso levar a uma oficina para instalar?', 'Não. O R128T encaixa na porta OBD2, sem cortar ou emendar fios, e pode ser removido quando quiser. Na dúvida sobre algum acessório, o suporte orienta a instalação.'],
    ['Posso devolver se não gostar?', 'Sim. Você tem {diasArrependimento} dias a partir do recebimento para desistir da compra, com reembolso integral. Veja a <a href="trocas-e-garantia.html">política de trocas e garantia</a>.'],
    ['Quem responde se eu tiver dúvida depois da compra?', 'A própria equipe que desenvolve o hardware, o firmware e o app NucleoConnect. <a href="contato.html">Fale com o suporte</a>.']
];

/* ---------- Downloads ----------
   Deixe "url" vazio enquanto o arquivo não estiver publicado. */
const DOWNLOADS = [
    {
        icone: 'desktop',
        nome: 'NucleoConnect',
        descricao: 'App para configurar o R128T: telas, alertas, ponto do shift light e leitura dos dados gravados.',
        versao: '',
        plataforma: '',
        url: ''
    },
    {
        icone: 'microchip',
        nome: 'Firmware R128T',
        descricao: 'Última versão do firmware do mostrador, instalada pelo NucleoConnect.',
        versao: '',
        plataforma: '',
        url: ''
    },
    {
        icone: 'file-pdf',
        nome: 'Manual de instalação',
        descricao: 'Passo a passo de instalação do R128T, do cabo OBD2 e do sensor de boost.',
        versao: '',
        plataforma: 'PDF',
        url: ''
    }
];

/* ---------- Blog ----------
   O texto de cada guia fica na própria página (blog-*.html). Aqui ficam os dados da listagem. */
const POSTS = [
    {
        url: 'blog-o-que-e-obd2.html',
        titulo: 'O que é OBD2 e o que dá para ler por ela',
        resumo: 'A porta embaixo do painel e por que ela é a forma mais simples de ver os dados do motor.',
        tema: 'OBD2',
        leitura: 3,
        imagem: 'img/fotos/painel-escuro.webp',
        imagemPos: '50% 50%'
    },
    {
        url: 'blog-shift-light.html',
        titulo: 'Como escolher o giro do shift light',
        resumo: 'Trocar no limitador nem sempre é o mais rápido. Como achar o ponto de troca do seu motor.',
        tema: 'Shift light',
        leitura: 3,
        imagem: 'img/fotos/conta-giros.webp',
        imagemPos: '50% 50%'
    },
    {
        url: 'blog-gravacao-de-dados.html',
        titulo: 'Gravação de dados: o que olhar depois da passada',
        resumo: 'Três leituras que mostram o que aconteceu com o carro.',
        tema: 'Gravação de dados',
        leitura: 4,
        imagem: 'img/fotos/drift.webp',
        imagemPos: '50% 72%'
    }
];

/* ---------- Veículos testados pela equipe ----------
   Preencha conforme os testes forem confirmados.
   Ex.: { marca: 'Volkswagen', modelo: 'Golf GTI', anos: '2014–2020', motor: '2.0 TSI', obs: '' } */
const TESTED_VEHICLES = [];
