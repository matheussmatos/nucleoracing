/* =========================================================================
   Nucleo Racing — comportamento do site
   Depende de data.js (carregado antes).
   ========================================================================= */
(function () {
    'use strict';

    const page = document.body.dataset.page || '';
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    const instagramUrl = `https://www.instagram.com/${SITE.instagram}/`;
    const whatsappUrl = (text) => SITE.whatsapp
        ? `https://wa.me/${SITE.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ''}`
        : '';

    /* ---------- Header ---------- */
    const NAV = [
        { id: 'inicio', label: 'Início', href: 'index.html' },
        { id: 'quem-somos', label: 'Quem somos', href: 'quem-somos.html' },
        {
            id: 'produtos', label: 'Produtos', children: [
                { id: 'produtos', label: 'Todos os produtos', href: 'produtos.html' },
                { id: 'mostradores', label: 'Mostradores', href: 'mostradores.html' },
                { id: 'acessorios', label: 'Acessórios', href: 'acessorios.html' }
            ]
        },
        { id: 'compatibilidade', label: 'Compatibilidade', href: 'compatibilidade.html' },
        { id: 'download', label: 'Download', href: 'download.html' },
        { id: 'blog', label: 'Blog', href: 'blog.html' },
        { id: 'contato', label: 'Contato', href: 'contato.html' }
    ];

    const current = (id) => (id === page ? ' aria-current="page"' : '');

    function renderHeader() {
        const el = $('[data-component="header"]');
        if (!el) return;
        const items = NAV.map((item) => {
            if (!item.children) return `<li><a href="${item.href}"${current(item.id)}>${item.label}</a></li>`;
            const active = item.children.some((c) => c.id === page);
            return `<li class="nav-dropdown${active ? ' is-active' : ''}">
                <button type="button" aria-expanded="false" aria-controls="menu-${item.id}">${item.label} <i class="fas fa-chevron-down" aria-hidden="true"></i></button>
                <ul class="dropdown-panel" id="menu-${item.id}">
                    ${item.children.map((c) => `<li><a href="${c.href}"${current(c.id)}>${c.label}</a></li>`).join('')}
                </ul>
            </li>`;
        }).join('');

        el.className = 'site-header';
        el.innerHTML = `
            <div class="container">
                <a class="brand" href="index.html" aria-label="Nucleo Racing, página inicial">
                    <img src="img/logo.svg" alt="" width="36" height="36"><span>Nucleo Racing</span>
                </a>
                <nav class="site-nav" id="site-nav" aria-label="Principal">
                    <ul class="nav-list">${items}</ul>
                </nav>
                <div class="header-actions">
                    <a class="icon-btn" href="${instagramUrl}" target="_blank" rel="noopener" aria-label="Instagram da Nucleo Racing"><i class="fab fa-instagram" aria-hidden="true"></i></a>
                    <button class="icon-btn" type="button" data-cart aria-label="Carrinho"><i class="fas fa-shopping-cart" aria-hidden="true"></i></button>
                    <button class="icon-btn menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Abrir menu"><i class="fas fa-bars" aria-hidden="true"></i></button>
                </div>
            </div>`;
    }

    function initNav() {
        const header = $('.site-header');
        if (!header) return;
        const nav = $('#site-nav');
        const toggle = $('.menu-toggle', header);

        const setMenu = (open) => {
            nav.classList.toggle('is-open', open);
            document.body.classList.toggle('nav-open', open);
            toggle.setAttribute('aria-expanded', String(open));
            toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
            $('i', toggle).className = open ? 'fas fa-times' : 'fas fa-bars';
        };
        toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));

        $$('.nav-dropdown', header).forEach((dd) => {
            const btn = $('button', dd);
            const panel = $('.dropdown-panel', dd);
            const set = (open) => { btn.setAttribute('aria-expanded', String(open)); panel.classList.toggle('is-open', open); };
            btn.addEventListener('click', (e) => { e.stopPropagation(); set(btn.getAttribute('aria-expanded') !== 'true'); });
            document.addEventListener('click', (e) => { if (!dd.contains(e.target)) set(false); });
            dd.addEventListener('keydown', (e) => { if (e.key === 'Escape') { set(false); btn.focus(); } });
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
        });
        window.addEventListener('resize', () => { if (window.innerWidth > 900) setMenu(false); });

        const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();

        $('[data-cart]', header).addEventListener('click', () => {
            toast('A loja online está chegando. Por enquanto, faça seu pedido pelo contato.');
        });
    }

    /* ---------- Footer ---------- */
    function renderFooter() {
        const el = $('[data-component="footer"]');
        if (!el) return;
        const wa = whatsappUrl();
        el.className = 'site-footer';
        el.innerHTML = `
            <div class="container">
                <div class="footer-grid">
                    <div class="footer-brand">
                        <a class="brand" href="index.html" aria-label="Nucleo Racing, página inicial">
                            <img src="img/logo.svg" alt="" width="36" height="36"><span>Nucleo Racing</span>
                        </a>
                        <p>Mostradores digitais OBD2 desenvolvidos no Brasil, para a rua e para a pista.</p>
                    </div>
                    <div>
                        <h2>Produtos</h2>
                        <ul>
                            <li><a href="produtos.html">Todos os produtos</a></li>
                            <li><a href="mostradores.html">Mostradores</a></li>
                            <li><a href="acessorios.html">Acessórios</a></li>
                        </ul>
                    </div>
                    <div>
                        <h2>Suporte</h2>
                        <ul>
                            <li><a href="compatibilidade.html">Compatibilidade</a></li>
                            <li><a href="download.html">Download e NucleoConnect</a></li>
                            <li><a href="blog.html">Blog</a></li>
                            <li><a href="contato.html">Contato</a></li>
                        </ul>
                    </div>
                    <div>
                        <h2>Siga</h2>
                        <ul>
                            <li><a href="${instagramUrl}" target="_blank" rel="noopener"><i class="fab fa-instagram" aria-hidden="true"></i> @${esc(SITE.instagram)}</a></li>
                            ${wa ? `<li><a href="${wa}" target="_blank" rel="noopener"><i class="fab fa-whatsapp" aria-hidden="true"></i> WhatsApp</a></li>` : ''}
                            ${SITE.email ? `<li><a href="mailto:${esc(SITE.email)}"><i class="fas fa-envelope" aria-hidden="true"></i> E-mail</a></li>` : ''}
                            <li><a href="quem-somos.html">Quem somos</a></li>
                        </ul>
                    </div>
                </div>
                <div class="footer-bottom">
                    <span>© ${new Date().getFullYear()} Nucleo Racing. Todos os direitos reservados.</span>
                    <span>Feito no Brasil</span>
                </div>
            </div>`;
    }

    /* ---------- Toast ---------- */
    let toastTimer;
    function toast(msg) {
        let el = $('.toast');
        if (!el) {
            el = document.createElement('div');
            el.className = 'toast';
            el.setAttribute('role', 'status');
            document.body.appendChild(el);
        }
        el.textContent = msg;
        requestAnimationFrame(() => el.classList.add('is-visible'));
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-visible'), 4200);
    }

    /* ---------- Mostrador animado (hero) ---------- */
    function initGauge() {
        const root = $('[data-gauge]');
        if (!root) return;
        const elRpm = $('[data-rpm]', root);
        const elGear = $('[data-gear]', root);
        const elBar = $('[data-bar]', root);
        const elBoost = $('[data-boost]', root);
        const elTemp = $('[data-temp]', root);
        const elSpeed = $('[data-speed]', root);
        const lights = $('.shift-lights', root);
        const leds = $$('span', lights);

        const MAX = 7500, SHIFT = 6800;
        const render = (s) => {
            elRpm.textContent = Math.round(s.rpm / 10) * 10;
            elGear.textContent = s.gear;
            elBar.style.width = `${Math.min(100, (s.rpm / MAX) * 100)}%`;
            elBar.style.backgroundColor = s.rpm >= SHIFT - 300 ? 'var(--g-red)' : '';
            elBoost.textContent = s.boost.toFixed(2);
            elTemp.textContent = Math.round(s.temp);
            elSpeed.textContent = Math.round(s.speed);
            const lit = Math.max(0, Math.min(10, Math.round(((s.rpm - 4500) / (SHIFT - 4500)) * 10)));
            const flash = s.rpm >= SHIFT && Math.floor(performance.now() / 90) % 2 === 0;
            lights.classList.toggle('is-flash', flash);
            leds.forEach((led, i) => {
                led.className = i < lit ? (i < 5 ? 'on-g' : i < 8 ? 'on-y' : 'on-r') : '';
            });
        };

        if (reduceMotion) {
            render({ rpm: 5200, gear: 3, boost: 1.18, temp: 92, speed: 98 });
            return;
        }

        // Simulação de uma arrancada: sobe giro, troca marcha, repete.
        const s = { rpm: 900, gear: 1, boost: 0, temp: 89, speed: 0 };
        let phase = 'idle', phaseT = 0, last = performance.now(), visible = true, raf;
        const ratios = [0, 1, 1.75, 2.45, 3.1, 3.7];

        function step(now) {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            phaseT += dt;

            if (phase === 'idle') {
                s.rpm += ((900 + Math.sin(now / 180) * 25) - s.rpm) * 0.2;
                s.boost += (0 - s.boost) * 0.1;
                s.speed += (0 - s.speed) * 0.05;
                if (phaseT > 1.6) { phase = 'pull'; phaseT = 0; s.gear = 1; }
            } else if (phase === 'pull') {
                const accel = 4200 / (0.8 + s.gear * 0.55);
                s.rpm = Math.min(SHIFT + 150, s.rpm + accel * dt);
                s.boost += ((s.rpm > 2800 ? 1.42 : 0.4) - s.boost) * 0.06;
                s.speed = (s.rpm / 1000) * 7.2 * ratios[s.gear];
                if (s.rpm >= SHIFT + 140) { phase = 'shift'; phaseT = 0; }
            } else if (phase === 'shift') {
                s.boost += (0.55 - s.boost) * 0.25;
                if (phaseT > 0.18) {
                    if (s.gear >= 5) { phase = 'coast'; phaseT = 0; }
                    else {
                        const nextRatio = ratios[s.gear] / ratios[s.gear + 1];
                        s.rpm = s.rpm * nextRatio;
                        s.gear += 1;
                        phase = 'pull'; phaseT = 0;
                    }
                }
            } else if (phase === 'coast') {
                s.rpm += (900 - s.rpm) * 0.025;
                s.boost += (-0.4 - s.boost) * 0.05;
                s.speed += (0 - s.speed) * 0.02;
                if (s.rpm < 1600 && s.gear > 1) s.gear -= 1;
                if (s.rpm < 1000) { phase = 'idle'; phaseT = 0; s.gear = 1; }
            }
            s.temp += ((phase === 'pull' ? 96 : 90) - s.temp) * 0.004;
            render(s);
            if (visible) raf = requestAnimationFrame(step);
        }

        const io = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting && !document.hidden;
            cancelAnimationFrame(raf);
            if (visible) { last = performance.now(); raf = requestAnimationFrame(step); }
        });
        io.observe(root);
        document.addEventListener('visibilitychange', () => {
            visible = !document.hidden;
            cancelAnimationFrame(raf);
            if (visible) { last = performance.now(); raf = requestAnimationFrame(step); }
        });
    }

    /* ---------- Ilustrações de produto (sem foto real) ---------- */
    const SHADOW = '<ellipse cx="120" cy="196" rx="92" ry="7" fill="#15181D" opacity="0.10"/>';
    const ILLUSTRATIONS = {
        display: `<svg viewBox="0 0 240 210" aria-hidden="true">${SHADOW}
            <rect x="28" y="52" width="184" height="124" rx="14" fill="#23272D"/><rect x="28" y="52" width="184" height="124" rx="14" fill="url(#gD)"/>
            <defs><linearGradient id="gD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A4049"/><stop offset="1" stop-color="#16191D"/></linearGradient></defs>
            <rect x="38" y="62" width="164" height="104" rx="7" fill="#050607"/>
            <g><rect x="50" y="74" width="12" height="4" rx="1" fill="#3DDC84"/><rect x="65" y="74" width="12" height="4" rx="1" fill="#3DDC84"/><rect x="80" y="74" width="12" height="4" rx="1" fill="#3DDC84"/><rect x="95" y="74" width="12" height="4" rx="1" fill="#FFB020"/><rect x="110" y="74" width="12" height="4" rx="1" fill="#FFB020"/><rect x="125" y="74" width="12" height="4" rx="1" fill="#15181C"/><rect x="140" y="74" width="12" height="4" rx="1" fill="#15181C"/><rect x="155" y="74" width="12" height="4" rx="1" fill="#15181C"/><rect x="170" y="74" width="12" height="4" rx="1" fill="#15181C"/></g>
            <text x="50" y="122" font-family="Archivo, sans-serif" font-stretch="112%" font-weight="700" font-size="36" fill="#fff" letter-spacing="-1">5420</text>
            <text x="182" y="122" text-anchor="end" font-family="Archivo, sans-serif" font-weight="700" font-size="30" fill="#fff">3</text>
            <rect x="50" y="132" width="132" height="3" rx="1.5" fill="#15181C"/><rect x="50" y="132" width="92" height="3" rx="1.5" fill="#fff"/>
            <g font-family="Archivo, sans-serif" font-size="9" fill="#7D8691"><text x="50" y="152">1.12 bar</text><text x="100" y="152">91 °C</text><text x="142" y="152">96 km/h</text></g>
            <rect x="104" y="176" width="32" height="14" fill="#1B1F24"/></svg>`,
        cabo: `<svg viewBox="0 0 240 210" aria-hidden="true">${SHADOW}
            <path d="M78 120 C 110 40, 150 190, 186 104" fill="none" stroke="#1B1F24" stroke-width="7" stroke-linecap="round"/>
            <path d="M24 98 h46 a8 8 0 0 1 8 8 v28 a8 8 0 0 1 -8 8 h-46 l-8 -22 z" fill="#2A2F36"/>
            <path d="M26 104 h40 a4 4 0 0 1 4 4 v24 a4 4 0 0 1 -4 4 h-40 l-6 -16 z" fill="#15181D"/>
            <g fill="#C9A227"><rect x="30" y="112" width="4" height="7" rx="1"/><rect x="38" y="112" width="4" height="7" rx="1"/><rect x="46" y="112" width="4" height="7" rx="1"/><rect x="54" y="112" width="4" height="7" rx="1"/><rect x="34" y="123" width="4" height="7" rx="1"/><rect x="42" y="123" width="4" height="7" rx="1"/><rect x="50" y="123" width="4" height="7" rx="1"/><rect x="58" y="123" width="4" height="7" rx="1"/></g>
            <rect x="180" y="92" width="38" height="24" rx="5" fill="#2A2F36"/><rect x="214" y="97" width="10" height="14" rx="2" fill="#8A929C"/></svg>`,
        sensor: `<svg viewBox="0 0 240 210" aria-hidden="true">${SHADOW}
            <rect x="84" y="54" width="72" height="62" rx="10" fill="#2A2F36"/><rect x="84" y="54" width="72" height="22" rx="10" fill="#363C45"/>
            <circle cx="120" cy="92" r="12" fill="#15181D"/><circle cx="120" cy="92" r="4" fill="#D7141A"/>
            <rect x="108" y="116" width="24" height="18" fill="#8A929C"/><rect x="112" y="134" width="16" height="30" rx="2" fill="#A8AFB8"/>
            <g stroke="#8A929C" stroke-width="2"><line x1="112" y1="142" x2="128" y2="142"/><line x1="112" y1="150" x2="128" y2="150"/><line x1="112" y1="158" x2="128" y2="158"/></g>
            <path d="M156 84 C 186 84, 186 132, 214 132" fill="none" stroke="#1B1F24" stroke-width="6" stroke-linecap="round"/></svg>`,
        kit: `<svg viewBox="0 0 240 210" aria-hidden="true">${SHADOW}
            <path d="M150 150 C 170 110, 196 176, 212 120" fill="none" stroke="#1B1F24" stroke-width="6" stroke-linecap="round"/>
            <path d="M136 140 h34 a6 6 0 0 1 6 6 v20 a6 6 0 0 1 -6 6 h-34 l-6 -16 z" fill="#2A2F36"/>
            <rect x="18" y="40" width="150" height="100" rx="12" fill="#23272D"/><rect x="26" y="48" width="134" height="84" rx="6" fill="#050607"/>
            <g><rect x="36" y="58" width="10" height="3" rx="1" fill="#3DDC84"/><rect x="49" y="58" width="10" height="3" rx="1" fill="#3DDC84"/><rect x="62" y="58" width="10" height="3" rx="1" fill="#3DDC84"/><rect x="75" y="58" width="10" height="3" rx="1" fill="#FFB020"/></g>
            <text x="36" y="100" font-family="Archivo, sans-serif" font-weight="700" font-size="30" fill="#fff" letter-spacing="-1">4180</text>
            <rect x="36" y="110" width="110" height="3" rx="1.5" fill="#15181C"/><rect x="36" y="110" width="62" height="3" rx="1.5" fill="#fff"/>
            <path d="M70 140 v26 h46 v-26" fill="none" stroke="#8A929C" stroke-width="5" stroke-linejoin="round"/></svg>`
    };

    /* ---------- Catálogo ---------- */
    function productCard(p) {
        const media = p.imagem
            ? `<img src="${esc(p.imagem)}" alt="${esc(p.nome)}" loading="lazy" width="400" height="300">`
            : (ILLUSTRATIONS[p.ilustracao] || ILLUSTRATIONS.display);
        return `<article class="product-card">
            <div class="product-media">${media}${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ''}</div>
            <h3>${esc(p.nome)}</h3>
            <p>${esc(p.resumo || p.descricao)}</p>
            <a class="arrow-link" href="contato.html?produto=${encodeURIComponent(p.id)}" aria-label="Consultar disponibilidade do ${esc(p.nome)}">Consultar disponibilidade <i class="fas fa-arrow-right" aria-hidden="true"></i></a>
        </article>`;
    }

    function initCatalog() {
        const grid = $('[data-products]');
        if (!grid) return;
        const fixed = grid.dataset.products; // "all", "mostradores", "acessorios" ou "featured"
        const filters = $('[data-filters]');

        const draw = (cat) => {
            let list = PRODUCTS;
            if (fixed === 'featured') list = PRODUCTS.slice(0, 4);
            else if (cat && cat !== 'all') list = PRODUCTS.filter((p) => p.categoria === cat);
            grid.innerHTML = list.length
                ? list.map(productCard).join('')
                : `<div class="empty-state"><p>Nenhum produto nesta categoria por enquanto.</p><a class="btn btn--outline btn--sm" href="produtos.html">Ver todos os produtos</a></div>`;
        };

        if (filters) {
            const opts = [['all', 'Todos'], ...Object.entries(CATEGORIES)];
            filters.innerHTML = opts.map(([k, v]) => {
                const n = k === 'all' ? PRODUCTS.length : PRODUCTS.filter((p) => p.categoria === k).length;
                return `<button type="button" class="filter-btn" data-cat="${k}" aria-pressed="${k === fixed}">${v}<span>${n}</span></button>`;
            }).join('');
            filters.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-cat]');
                if (!btn) return;
                $$('[data-cat]', filters).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
                draw(btn.dataset.cat);
            });
        }
        draw(fixed);
    }

    /* ---------- Instagram (home) ---------- */
    function initInstagram() {
        const el = $('[data-instagram]');
        if (!el || !INSTAGRAM_POSTS.length) return;
        el.innerHTML = `<div class="insta-grid">${INSTAGRAM_POSTS.slice(0, 8).map((p) =>
            `<a href="${esc(p.link || instagramUrl)}" target="_blank" rel="noopener"><img src="${esc(p.src)}" alt="${esc(p.alt || 'Post da Nucleo Racing no Instagram')}" loading="lazy"></a>`
        ).join('')}</div>`;
    }

    /* ---------- Downloads ---------- */
    function initDownloads() {
        const el = $('[data-downloads]');
        if (!el) return;
        el.innerHTML = DOWNLOADS.map((d) => {
            const tags = [d.versao && `v${d.versao}`, d.plataforma].filter(Boolean)
                .map((x) => `<span class="download-tag">${esc(x)}</span>`).join('');
            const action = d.url
                ? `<a class="btn btn--sm" href="${esc(d.url)}" download><i class="fas fa-download" aria-hidden="true"></i> Baixar</a>`
                : `<a class="btn btn--outline btn--sm" href="contato.html?assunto=${encodeURIComponent('Download: ' + d.nome)}">Solicitar ao suporte</a>`;
            return `<div class="download-item">
                <div>
                    <h3>${esc(d.nome)} ${tags}</h3>
                    <p class="muted">${esc(d.descricao)}</p>
                    ${d.url ? '' : '<span class="download-meta">Ainda sem link público. O suporte envia o arquivo por e-mail ou WhatsApp.</span>'}
                </div>
                ${action}
            </div>`;
        }).join('');
    }

    /* ---------- Compatibilidade ---------- */
    function initChecker() {
        const form = $('[data-checker]');
        if (!form) return;
        const yearSel = $('#ano', form);
        const thisYear = new Date().getFullYear();
        let opts = '<option value="">Selecione</option>';
        for (let y = thisYear + 1; y >= 1996; y--) opts += `<option value="${y}">${y}</option>`;
        opts += '<option value="1995">Antes de 1996</option>';
        yearSel.innerHTML = opts;

        const out = $('[data-result]');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            if (!validate(form)) return;
            const marca = $('#marca', form).value.trim();
            const modelo = $('#modelo', form).value.trim();
            const ano = parseInt(yearSel.value, 10);
            const carro = `${marca} ${modelo} ${ano < 1996 ? '(antes de 1996)' : ano}`.trim();
            const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
            const tested = TESTED_VEHICLES.find((v) => norm(v.marca) === norm(marca) && norm(modelo).includes(norm(v.modelo)));
            const contact = `contato.html?veiculo=${encodeURIComponent(carro)}`;

            let kind, icon, title, text;
            if (tested) {
                kind = 'ok'; icon = 'fa-circle-check';
                title = 'Testado e compatível';
                text = `Nossa equipe já testou o ${esc(tested.marca)} ${esc(tested.modelo)} (${esc(tested.anos)}).${tested.obs ? ' ' + esc(tested.obs) : ''}`;
            } else if (ano >= 2011) {
                kind = 'ok'; icon = 'fa-circle-check';
                title = 'Alta chance de compatibilidade';
                text = 'Carros vendidos no Brasil a partir de 2011 saem de fábrica com OBD2 (padrão OBDBr-2), a conexão que o R128T usa. O que cada carro disponibiliza varia, então confirme seu modelo com o suporte antes de comprar.';
            } else if (ano >= 2007) {
                kind = 'warn'; icon = 'fa-triangle-exclamation';
                title = 'Depende da versão';
                text = 'Entre 2007 e 2010 a adoção do OBD2 no Brasil foi gradual: parte dos modelos já tem, parte não. Envie seu carro para o suporte confirmar.';
            } else {
                kind = 'warn'; icon = 'fa-triangle-exclamation';
                title = 'Provavelmente sem OBD2';
                text = 'A maioria dos carros nacionais dessa época não tem OBD2. Importados a partir de 1996 costumam ter. Fale com o suporte para avaliar seu projeto.';
            }
            out.className = `result result--${kind} is-visible`;
            out.innerHTML = `<p class="result-label"><i class="fas ${icon}" aria-hidden="true"></i> ${esc(carro)}</p>
                <h3>${title}</h3><p>${text}</p>
                <a class="btn btn--sm" href="${contact}">Confirmar com o suporte</a>`;
            out.focus();
        });

        const table = $('[data-tested]');
        if (table && TESTED_VEHICLES.length) {
            table.hidden = false;
            $('tbody', table).innerHTML = TESTED_VEHICLES.map((v) =>
                `<tr><td>${esc(v.marca)}</td><td>${esc(v.modelo)}</td><td>${esc(v.anos)}</td><td>${esc(v.motor || '')}</td><td class="status-ok"><i class="fas fa-check" aria-hidden="true"></i> Testado</td></tr>`
            ).join('');
        }
    }

    /* ---------- Validação de formulários ---------- */
    function validate(form) {
        let firstBad = null;
        $$('[required]', form).forEach((input) => {
            const field = input.closest('.field');
            const err = field && $('.field-error', field);
            let msg = '';
            if (!input.value.trim()) msg = input.dataset.msg || 'Preencha este campo.';
            else if (input.type === 'email' && !input.checkValidity()) msg = 'Digite um e-mail válido, como nome@email.com.';
            if (field) field.classList.toggle('has-error', !!msg);
            input.setAttribute('aria-invalid', msg ? 'true' : 'false');
            if (err) err.textContent = msg;
            if (msg && !firstBad) firstBad = input;
        });
        if (firstBad) firstBad.focus();
        return !firstBad;
    }

    /* ---------- Contato ---------- */
    function initContact() {
        const form = $('[data-contact]');
        if (!form) return;
        const params = new URLSearchParams(location.search);
        const produto = PRODUCTS.find((p) => p.id === params.get('produto'));
        const assunto = $('#assunto', form);
        const veiculo = $('#veiculo', form);
        const msg = $('#mensagem', form);

        if (produto) {
            assunto.value = 'Compra de produto';
            msg.value = `Olá! Tenho interesse no ${produto.nome}. `;
        } else if (params.get('veiculo')) {
            assunto.value = 'Compatibilidade';
        } else if (params.get('assunto')) {
            const a = params.get('assunto');
            const match = $$('option', assunto).find((o) => o.value && o.value === a);
            if (match) assunto.value = a;
            else { assunto.value = 'Suporte técnico'; msg.value = `${a}. `; }
        }
        if (params.get('veiculo')) veiculo.value = params.get('veiculo');

        // Canais de contato visíveis só se configurados
        const wa = $('[data-channel="whatsapp"]');
        if (wa) { if (SITE.whatsapp) wa.href = whatsappUrl(); else wa.remove(); }
        const mail = $('[data-channel="email"]');
        if (mail) {
            if (SITE.email) { mail.href = `mailto:${SITE.email}`; $('small', mail).textContent = SITE.email; }
            else mail.remove();
        }

        $$('input, textarea, select', form).forEach((el) => el.addEventListener('input', () => {
            const f = el.closest('.field');
            if (f && f.classList.contains('has-error') && el.value.trim()) { f.classList.remove('has-error'); $('.field-error', f).textContent = ''; el.setAttribute('aria-invalid', 'false'); }
        }));

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            if (!validate(form)) return;
            const data = Object.fromEntries(new FormData(form));
            const body = [
                `Nome: ${data.nome}`,
                `E-mail: ${data.email}`,
                data.veiculo ? `Carro/projeto: ${data.veiculo}` : null,
                `Assunto: ${data.assunto}`,
                '',
                data.mensagem
            ].filter((l) => l !== null).join('\n');

            const status = $('[data-form-status]');
            if (SITE.whatsapp) {
                window.open(whatsappUrl(body), '_blank', 'noopener');
                status.textContent = 'Abrimos o WhatsApp com sua mensagem pronta. É só tocar em enviar.';
            } else {
                location.href = `mailto:${SITE.email}?subject=${encodeURIComponent(`[Site] ${data.assunto} — ${data.nome}`)}&body=${encodeURIComponent(body)}`;
                status.textContent = 'Abrimos seu app de e-mail com a mensagem pronta. É só enviar. Se nada abriu, escreva para ' + SITE.email + '.';
            }
            status.className = 'form-status form-status--ok is-visible';
        });
    }

    /* ---------- Início ---------- */
    renderHeader();
    renderFooter();
    initNav();
    initGauge();
    initCatalog();
    initInstagram();
    initDownloads();
    initChecker();
    initContact();
})();
