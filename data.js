/* =========================================================================
   Nucleo Racing — dados do site (edite aqui, não no HTML)
   ========================================================================= */

/* Configuração geral. Campos vazios ficam escondidos no site automaticamente. */
const SITE = {
    nome: 'Nucleo Racing',
    instagram: 'nucleo_racing',
    // TODO: preencher com o número real, só dígitos com DDI+DDD. Ex.: '5511912345678'
    whatsapp: '',
    // TODO: confirmar o e-mail oficial
    email: 'contato@nucleoracing.com.br',
    fundacao: 2020
};

/* Regras da loja.
   TODO: confirmar TODOS os valores com a Nucleo antes de publicar. */
const STORE = {
    descontoPix: 5,          // % de desconto pagando no Pix (0 = sem desconto)
    parcelasSemJuros: 10,    // máximo de parcelas sem juros no cartão
    parcelaMinima: 50,       // valor mínimo de cada parcela, em R$
    freteGratisAcima: 1000,  // subtotal (R$) que libera o frete econômico grátis (0 = desligado)
    qtdMaximaPorItem: 10     // limite de unidades de um mesmo produto no carrinho
};

/* Frete ESTIMADO por região, pelo primeiro dígito do CEP.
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

/* Cupons de desconto. O campo de cupom só aparece no checkout se houver algum.
   tipo: 'percentual' (valor em %) ou 'fixo' (valor em R$).
   Ex.: BEMVINDO5: { tipo: 'percentual', valor: 5, descricao: '5% na primeira compra' } */
const COUPONS = {};

/* Fotos do Instagram para a vitrine da home.
   Salve as imagens em img/instagram/ e liste aqui com o link do post.
   Ex.: { src: 'img/instagram/post-1.jpg', link: 'https://www.instagram.com/p/XXXX/', alt: 'R128T instalado em um Golf GTI' } */
const INSTAGRAM_POSTS = [];

/* Catálogo.
   - "resumo" aparece no card; "descricao" é o texto completo da página do produto.
   - "preco" em R$. "precoDe" (opcional) aparece riscado, como preço anterior.
   - "compreJunto": ids sugeridos no bloco "Compre junto" da página do produto.
   - Para usar fotos reais, salve em img/produtos/ e liste em "imagens".
     Sem imagem, o site mostra a ilustração do produto.
   TODO: todos os preços abaixo são provisórios. Confirmar antes de publicar. */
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
        resumo: 'Mostrador digital OBD2 com shift light e gravação de dados.',
        descricao: 'Leitura ao vivo e sem atraso dos dados do motor via OBD2, com gravação de dados, aviso de troca de marcha e shift light. Configure telas, alertas e o ponto de troca pelo app NucleoConnect.',
        destaques: ['OBD2', 'Shift light', 'Gravação de dados', 'NucleoConnect'],
        especificacoes: [
            ['Conexão', 'Porta OBD2, com o cabo R128s Flex'],
            ['Leitura', 'Tempo real, direto da central do motor. Parâmetros variam por veículo.'],
            ['Shift light', 'Barra de LEDs em sequência, com ponto de troca configurável'],
            ['Aviso de troca', 'Indicação na tela no giro definido'],
            ['Gravação de dados', 'Registro das passadas para análise no NucleoConnect'],
            ['Pressão do turbo', 'Até 3 bar, com o Sensor de Boost (vendido à parte)'],
            ['Software', 'NucleoConnect: telas, alertas e atualização de firmware']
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
    mostradores: 'Mostradores',
    acessorios: 'Acessórios'
};

/* Downloads. Deixe "url" vazio enquanto o arquivo não estiver publicado. */
const DOWNLOADS = [
    {
        icone: 'fa-desktop',
        nome: 'NucleoConnect',
        descricao: 'App para configurar o R128T: telas, alertas, ponto do shift light e leitura dos dados gravados.',
        versao: '',
        plataforma: '',
        url: ''
    },
    {
        icone: 'fa-microchip',
        nome: 'Firmware R128T',
        descricao: 'Última versão do firmware do mostrador, instalada pelo NucleoConnect.',
        versao: '',
        plataforma: '',
        url: ''
    },
    {
        icone: 'fa-file-pdf',
        nome: 'Manual de instalação',
        descricao: 'Passo a passo de instalação do R128T, do cabo OBD2 e do sensor de boost.',
        versao: '',
        plataforma: 'PDF',
        url: ''
    }
];

/* Veículos testados pela equipe. Preencha conforme os testes forem confirmados.
   Ex.: { marca: 'Volkswagen', modelo: 'Golf GTI', anos: '2014–2020', motor: '2.0 TSI', obs: '' } */
const TESTED_VEHICLES = [];
