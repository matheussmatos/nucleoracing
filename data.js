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

/* Fotos do Instagram para a vitrine da home.
   Salve as imagens em img/instagram/ e liste aqui com o link do post.
   Ex.: { src: 'img/instagram/post-1.jpg', link: 'https://www.instagram.com/p/XXXX/', alt: 'R128T instalado em um Golf GTI' } */
const INSTAGRAM_POSTS = [];

/* Catálogo. "resumo" aparece no card; "descricao" é o texto completo.
esumo\ aparece no card; \descricao\ é o texto completo.
   Para usar a foto real do produto, salve em img/produtos/<id>.jpg
   e preencha "imagem". Sem imagem, o card mostra a ilustração do produto. */
const PRODUCTS = [
    {
        id: 'r128t',
        nome: 'Mostrador R128T',
        categoria: 'mostradores',
        badge: 'Mais vendido',
        imagem: '',
        ilustracao: 'display',
        resumo: 'Mostrador digital OBD2 com shift light e gravação de dados.',
        descricao: 'Leitura ao vivo e sem atraso dos dados do motor via OBD2, com gravação de dados, aviso de troca de marcha e shift light.',
        destaques: ['OBD2', 'Shift light', 'Gravação de dados', 'NucleoConnect']
    },
    {
        id: 'cabo-obd2-r128s-flex',
        nome: 'Cabo OBD2 R128s Flex',
        categoria: 'acessorios',
        badge: '',
        imagem: '',
        ilustracao: 'cabo',
        resumo: 'Liga a porta OBD2 do carro ao mostrador.',
        descricao: 'Conexão estável entre a porta OBD2 do carro e o mostrador. Flexível para passar por baixo do painel sem esforço.',
        destaques: ['Plug and play', 'OBD2']
    },
    {
        id: 'sensor-boost',
        nome: 'Sensor de Boost',
        categoria: 'acessorios',
        badge: '',
        imagem: '',
        ilustracao: 'sensor',
        resumo: 'Leitura da pressão do turbo até 3 bar.',
        descricao: 'Leitura precisa da pressão do turbo até 3 bar, para acompanhar o boost em tempo real no mostrador.',
        destaques: ['Até 3 bar', 'Turbo']
    },
    {
        id: 'kit-performance-tsi',
        nome: 'Kit Performance TSI',
        categoria: 'mostradores',
        badge: 'Kit',
        imagem: '',
        ilustracao: 'kit',
        resumo: 'R128T, cabo OBD2 e suporte de painel.',
        descricao: 'R128T + Cabo OBD2 + suporte para painel. Tudo o que é preciso para instalar o mostrador no seu TSI.',
        destaques: ['R128T', 'Cabo OBD2', 'Suporte']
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
