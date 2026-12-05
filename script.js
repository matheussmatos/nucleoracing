/* =========================================================================
   Nucleo Racing — comportamento do site
   Depende de data.js (carregado antes). Expõe window.NR para checkout.js.
   ========================================================================= */
(function () {
    'use strict';

    const page = document.body.dataset.page || '';
    const isCheckout = page === 'checkout';
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const $ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const onlyDigits = (s) => String(s || '').replace(/\D/g, '');
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

    const instagramUrl = `https://www.instagram.com/${SITE.instagram}/`;
    const whatsappUrl = (text) => SITE.whatsapp
        ? `https://wa.me/${SITE.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ''}`
        : '';

    /* ---------- Preço, parcelas e frete ---------- */
    const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    const money = (v) => BRL.format(Math.round(v * 100) / 100);
    const findProduct = (id) => PRODUCTS.find((p) => p.id === id);
    const productUrl = (p) => `produto.html?id=${encodeURIComponent(p.id)}`;
    const pixPrice = (v) => v * (1 - (STORE.descontoPix || 0) / 100);

    function installments(v) {
        const max = Math.max(1, STORE.parcelasSemJuros || 1);
        const n = Math.max(1, Math.min(max, Math.floor(v / (STORE.parcelaMinima || 1))));
        return { n, value: v / n };
    }
    const installmentText = (v) => {
        const { n, value } = installments(v);
        return n > 1 ? `ou ${n}x de ${money(value)} sem juros` : '';
    };

    /* Frete estimado pela tabela de data.js. Retorna null para CEP inválido. */
    function quoteShipping(cep, subtotal) {
        const d = onlyDigits(cep);
        if (d.length !== 8) return null;
        const region = SHIPPING.regioes[d[0]];
        if (!region) return null;
        const free = STORE.freteGratisAcima > 0 && subtotal >= STORE.freteGratisAcima;
        return Object.entries(SHIPPING.opcoes).filter(([k]) => region[k]).map(([k, nome]) => {
            const [preco, min, max] = region[k];
            return { id: k, nome, preco: k === 'economico' && free ? 0 : preco, prazo: `${min} a ${max} dias úteis`, regiao: region.nome };
        });
    }

    /* ---------- Carrinho (localStorage, sincroniza entre abas) ---------- */
    const CART_KEY = 'nr-cart-v1';
    const MAX_QTY = STORE.qtdMaximaPorItem || 10;
    const clampQty = (n) => Math.max(0, Math.min(MAX_QTY, Math.floor(Number(n) || 0)));

    const cart = (() => {
        const subs = new Set();
        const read = () => {
            try {
                const raw = JSON.parse(localStorage.getItem(CART_KEY)) || [];
                return raw.filter((i) => i && findProduct(i.id) && clampQty(i.qty) > 0)
                    .map((i) => ({ id: i.id, qty: clampQty(i.qty) }));
            } catch (e) { return []; }
        };
        let items = read();
        const emit = (meta = {}) => subs.forEach((fn) => fn(meta));
        const save = (meta) => {
            try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch (e) { /* modo privado */ }
            emit(meta);
        };
        window.addEventListener('storage', (e) => {
            if (e.key === CART_KEY) { items = read(); emit({ external: true }); }
        });

        const api = {
            get items() { return items.map((i) => ({ ...i, product: findProduct(i.id) })); },
            count: () => items.reduce((n, i) => n + i.qty, 0),
            subtotal: () => items.reduce((s, i) => s + findProduct(i.id).preco * i.qty, 0),
            qtyOf: (id) => (items.find((i) => i.id === id) || {}).qty || 0,
            /* Retorna quantas unidades foram de fato adicionadas (0 se bateu no limite). */
            add(id, qty = 1) {
                if (!findProduct(id)) return 0;
                const it = items.find((i) => i.id === id);
                const before = it ? it.qty : 0;
                const next = clampQty(before + qty);
                if (next === before) return 0;
                if (it) it.qty = next; else items.push({ id, qty: next });
                save({ type: 'add', id });
                return next - before;
            },
            set(id, qty) {
                const it = items.find((i) => i.id === id);
                if (!it) return;
                const q = clampQty(qty);
                if (!q) { api.remove(id); return; }
                it.qty = q;
                save({ type: 'set', id });
            },
            remove(id) {
                const index = items.findIndex((i) => i.id === id);
                if (index < 0) return null;
                const [item] = items.splice(index, 1);
                save({ type: 'remove', id });
                return { item, index };
            },
            restore(snap) {
                if (!snap || items.some((i) => i.id === snap.item.id)) return;
                items.splice(Math.min(snap.index, items.length), 0, snap.item);
                save({ type: 'restore', id: snap.item.id });
            },
            clear() { items = []; save({ type: 'clear' }); },
            subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }
        };
        return api;
    })();

    /* ---------- Máscaras e validação ---------- */
    const MASKS = {
        cep: () => '00000-000',
        cpf: () => '000.000.000-00',
        phone: (d) => (d.length > 10 ? '(00) 00000-0000' : '(00) 0000-0000')
    };
    function formatPattern(digits, pattern) {
        let out = '', i = 0;
        for (const ch of pattern) {
            if (i >= digits.length) break;
            out += ch === '0' ? digits[i++] : ch;
        }
        return out;
    }
    function initMasks(ctx = document) {
        $$('[data-mask]', ctx).forEach((input) => {
            if (input.dataset.masked) return;
            input.dataset.masked = '1';
            const fmt = () => {
                const d = onlyDigits(input.value);
                input.value = formatPattern(d, MASKS[input.dataset.mask](d));
            };
            input.addEventListener('input', fmt);
            if (input.value) fmt();
        });
    }

    function isCPF(v) {
        const d = onlyDigits(v);
        if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
        const dv = (len) => {
            let s = 0;
            for (let i = 0; i < len; i++) s += Number(d[i]) * (len + 1 - i);
            const r = (s * 10) % 11;
            return r === 10 ? 0 : r;
        };
        return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
    }

    const RULES = {
        cpf: [isCPF, 'CPF inválido. Confira os 11 números.'],
        phone: [(v) => onlyDigits(v).length >= 10, 'Digite o telefone com DDD.'],
        cep: [(v) => onlyDigits(v).length === 8, 'O CEP tem 8 números.']
    };

    function fieldMessage(input) {
        const v = input.value.trim();
        if (input.required && !v) return input.dataset.msg || 'Preencha este campo.';
        if (!v) return '';
        if (input.type === 'email' && !input.checkValidity()) return 'Digite um e-mail válido, como nome@email.com.';
        const rule = RULES[input.dataset.validate];
        if (rule && !rule[0](v)) return rule[1];
        return '';
    }
    function setFieldError(input, msg) {
        const field = input.closest('.field');
        const err = field && $('.field-error', field);
        if (field) field.classList.toggle('has-error', !!msg);
        input.setAttribute('aria-invalid', msg ? 'true' : 'false');
        if (err) err.textContent = msg;
    }
    function validate(form) {
        let firstBad = null;
        $$('input, select, textarea', form).forEach((input) => {
            if (input.type === 'radio' || input.type === 'checkbox' || input.disabled || input.closest('[hidden]')) return;
            const msg = fieldMessage(input);
            setFieldError(input, msg);
            if (msg && !firstBad) firstBad = input;
        });
        if (firstBad) firstBad.focus();
        return !firstBad;
    }
    /* Limpa o erro assim que o campo fica válido; valida ao sair do campo já tocado. */
    function liveValidation(form) {
        $$('input, textarea, select', form).forEach((el) => {
            const check = () => {
                const f = el.closest('.field');
                if (f && f.classList.contains('has-error') && !fieldMessage(el)) setFieldError(el, '');
            };
            el.addEventListener('input', check);
            el.addEventListener('change', check);
            el.addEventListener('blur', () => { if (el.value.trim() && el.type !== 'radio') setFieldError(el, fieldMessage(el)); });
        });
    }

    /* ---------- Header ---------- */
    const NAV = [
        { id: 'inicio', label: 'Início', href: 'index.html' },
        { id: 'quem-somos', label: 'Quem somos', href: 'quem-somos.html' },
        {
            id: 'produtos', label: 'Produtos', children: [
                { id: 'produtos', label: 'Todos os produtos', href: 'produtos.html', desc: 'Mostrador, kits e acessórios' },
                { id: 'mostradores', label: 'Mostradores', href: 'mostradores.html', desc: 'R128T sozinho ou em kit' },
                { id: 'acessorios', label: 'Acessórios', href: 'acessorios.html', desc: 'Cabo OBD2 e sensor de boost' }
            ]
        },
        { id: 'compatibilidade', label: 'Compatibilidade', href: 'compatibilidade.html' },
        { id: 'download', label: 'Download', href: 'download.html' },
        { id: 'blog', label: 'Blog', href: 'blog.html' },
        { id: 'contato', label: 'Contato', href: 'contato.html' }
    ];
    const activeId = page === 'produto' ? 'produtos' : page;
    const current = (id) => (id === activeId ? ' aria-current="page"' : '');
    const BRAND = `<a class="brand" href="index.html" aria-label="Nucleo Racing, página inicial">
        <img src="img/logo.svg" alt="" width="30" height="30"><span>Nucleo Racing</span></a>`;

    function renderHeader() {
        const el = $('[data-component="header"]');
        if (!el) return;
        el.className = 'site-header';

        if (isCheckout) {
            el.classList.add('site-header--min');
            el.innerHTML = `<div class="container">${BRAND}
                <a class="header-back" href="produtos.html" aria-label="Continuar comprando"><i class="fas fa-arrow-left" aria-hidden="true"></i><span>Continuar comprando</span></a>
            </div>`;
            return;
        }

        // Barra de avisos acima do header (rola junto com a página)
        const notes = [
            STORE.freteGratisAcima > 0 && ['fa-truck-fast', `Frete grátis acima de ${money(STORE.freteGratisAcima).replace(',00', '')}`],
            STORE.descontoPix && ['fa-bolt', `${STORE.descontoPix}% de desconto no Pix`],
            STORE.parcelasSemJuros > 1 && ['fa-credit-card', `Até ${STORE.parcelasSemJuros}x sem juros no cartão`]
        ].filter(Boolean);
        if (notes.length) {
            const bar = document.createElement('div');
            bar.className = 'announce';
            bar.innerHTML = `<div class="container"><ul>${notes.map(([icon, t], n) =>
                `<li class="${n === 0 ? 'is-on' : ''}"><i class="fas ${icon}" aria-hidden="true"></i>${esc(t)}</li>`).join('')}</ul></div>`;
            el.before(bar);
            if (!reduceMotion && notes.length > 1) {
                const lis = $$('li', bar);
                let k = 0;
                setInterval(() => {
                    if (document.hidden) return;
                    lis[k].classList.remove('is-on');
                    k = (k + 1) % lis.length;
                    lis[k].classList.add('is-on');
                }, 3800);
            }
        }

        let i = 0;
        const items = NAV.map((item) => {
            const n = i++;
            if (!item.children) return `<li style="--i:${n}"><a href="${item.href}"${current(item.id)}>${item.label}</a></li>`;
            const active = item.children.some((c) => c.id === activeId);
            return `<li class="nav-dropdown${active ? ' is-active' : ''}" style="--i:${n}">
                <button type="button" aria-expanded="false" aria-controls="menu-${item.id}">${item.label} <i class="fas fa-chevron-down" aria-hidden="true"></i></button>
                <ul class="dropdown-panel" id="menu-${item.id}">
                    ${item.children.map((c) => `<li><a href="${c.href}"${current(c.id)}><span>${c.label}</span><small>${c.desc}</small></a></li>`).join('')}
                </ul>
            </li>`;
        }).join('');

        el.innerHTML = `
            <div class="container">
                ${BRAND}
                <nav class="site-nav" id="site-nav" aria-label="Principal">
                    <ul class="nav-list">${items}
                        <li class="nav-extra" style="--i:${i}"><a href="${instagramUrl}" target="_blank" rel="noopener"><span><i class="fab fa-instagram" aria-hidden="true"></i> @${esc(SITE.instagram)}</span></a></li>
                    </ul>
                </nav>
                <div class="header-actions">
                    <a class="icon-btn hide-sm" href="${instagramUrl}" target="_blank" rel="noopener" aria-label="Instagram da Nucleo Racing"><i class="fab fa-instagram" aria-hidden="true"></i></a>
                    <button class="icon-btn cart-btn" type="button" data-cart-open aria-label="Abrir carrinho" aria-haspopup="dialog">
                        <i class="fas fa-bag-shopping" aria-hidden="true"></i><span class="cart-count" data-cart-count hidden>0</span>
                    </button>
                    <button class="icon-btn menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Abrir menu">
                        <span class="burger" aria-hidden="true"><span></span><span></span><span></span></span>
                    </button>
                </div>
            </div>`;
    }

    function initNav() {
        const header = $('.site-header');
        if (!header) return;

        const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();

        const nav = $('#site-nav');
        const toggle = $('.menu-toggle', header);
        if (!nav || !toggle) return;

        const setMenu = (open) => {
            // O menu começa logo abaixo do header, onde quer que ele esteja (a barra de avisos pode estar visível)
            if (open) nav.style.top = `${Math.max(0, header.getBoundingClientRect().bottom)}px`;
            nav.classList.toggle('is-open', open);
            document.body.classList.toggle('nav-open', open);
            toggle.setAttribute('aria-expanded', String(open));
            toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
        };
        toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));

        const desktop = window.matchMedia('(min-width: 901px) and (hover: hover)');
        $$('.nav-dropdown', header).forEach((dd) => {
            const btn = $('button', dd);
            const panel = $('.dropdown-panel', dd);
            let hoverTimer;
            const set = (open) => { btn.setAttribute('aria-expanded', String(open)); panel.classList.toggle('is-open', open); };
            btn.addEventListener('click', (e) => { e.stopPropagation(); set(btn.getAttribute('aria-expanded') !== 'true'); });
            document.addEventListener('click', (e) => { if (!dd.contains(e.target)) set(false); });
            dd.addEventListener('keydown', (e) => { if (e.key === 'Escape') { set(false); btn.focus(); } });
            dd.addEventListener('focusout', (e) => { if (desktop.matches && !dd.contains(e.relatedTarget)) set(false); });
            dd.addEventListener('mouseenter', () => { if (desktop.matches) { clearTimeout(hoverTimer); set(true); } });
            dd.addEventListener('mouseleave', () => { if (desktop.matches) hoverTimer = setTimeout(() => set(false), 160); });
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
        });
        window.addEventListener('resize', () => { if (window.innerWidth > 900) setMenu(false); });
    }

    /* ---------- Footer ---------- */
    function renderFooter() {
        const el = $('[data-component="footer"]');
        if (!el) return;
        el.className = 'site-footer';
        const year = new Date().getFullYear();

        if (isCheckout) {
            el.classList.add('site-footer--min');
            el.innerHTML = `<div class="container footer-bottom">
                <span>© ${year} Nucleo Racing</span>
                <span><a href="contato.html?assunto=${encodeURIComponent('Compra de produto')}">Dúvidas sobre o pedido? Fale com a gente</a></span>
            </div>`;
            return;
        }

        const wa = whatsappUrl();
        el.innerHTML = `
            <div class="container">
                <div class="footer-grid">
                    <div class="footer-brand">
                        ${BRAND}
                        <p>Mostradores digitais OBD2 desenvolvidos no Brasil, para a rua e para a pista.</p>
                        <div class="pay-methods" aria-label="Formas de pagamento">
                            <span>Pix</span><span>Cartão de crédito</span><span>Boleto</span>
                        </div>
                    </div>
                    <div>
                        <h2>Produtos</h2>
                        <ul>
                            <li><a href="produtos.html">Todos os produtos</a></li>
                            <li><a href="mostradores.html">Mostradores</a></li>
                            <li><a href="acessorios.html">Acessórios</a></li>
                            <li><a href="#" data-cart-open>Carrinho</a></li>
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
                    <span>© ${year} Nucleo Racing. Todos os direitos reservados.</span>
                    <span>Feito no Brasil</span>
                </div>
            </div>`;
    }

    /* ---------- Toast ---------- */
    let toastTimer;
    function toast(msg, opts = {}) {
        let el = $('.toast');
        if (!el) {
            el = document.createElement('div');
            el.className = 'toast';
            el.setAttribute('role', 'status');
            el.addEventListener('mouseenter', () => clearTimeout(toastTimer));
            el.addEventListener('mouseleave', () => { toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2500); });
            document.body.appendChild(el);
        }
        const icon = opts.icon || (opts.type === 'warn' ? 'fa-triangle-exclamation' : 'fa-circle-info');
        el.className = `toast${opts.type ? ` toast--${opts.type}` : ''}`;
        el.innerHTML = `<i class="fas ${icon}" aria-hidden="true"></i><span>${esc(msg)}</span>${opts.action ? `<button type="button" class="toast-action">${esc(opts.action.label)}</button>` : ''}`;
        if (opts.action) {
            $('.toast-action', el).addEventListener('click', () => {
                el.classList.remove('is-visible');
                opts.action.onClick();
            });
        }
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-visible')));
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-visible'), opts.duration || 4500);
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
            elBar.style.transform = `scaleX(${Math.min(1, s.rpm / MAX)})`;
            elBar.classList.toggle('is-red', s.rpm >= SHIFT - 300);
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

        // Liga o mostrador com uma varredura de ponteiro (como no painel do carro) e então
        // simula uma arrancada: sobe giro, troca marcha, repete.
        const s = { rpm: 0, gear: 'N', boost: 0, temp: 89, speed: 0 };
        let phase = 'boot', phaseT = 0, last = performance.now(), visible = true, raf;
        const ratios = [0, 1, 1.75, 2.45, 3.1, 3.7];
        const easeOut = (t) => 1 - Math.pow(1 - t, 3);
        const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

        function step(now) {
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            phaseT += dt;

            if (phase === 'boot') {
                if (phaseT < 0.9) s.rpm = 0;
                else if (phaseT < 1.6) s.rpm = MAX * easeOut((phaseT - 0.9) / 0.7);
                else if (phaseT < 2.4) s.rpm = MAX - (MAX - 900) * easeInOut((phaseT - 1.6) / 0.8);
                else { phase = 'idle'; phaseT = 0; s.rpm = 900; s.gear = 1; }
            } else if (phase === 'idle') {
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
                        s.rpm = s.rpm * (ratios[s.gear] / ratios[s.gear + 1]);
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

        const resume = () => {
            cancelAnimationFrame(raf);
            if (visible) { last = performance.now(); raf = requestAnimationFrame(step); }
        };
        new IntersectionObserver(([entry]) => { visible = entry.isIntersecting && !document.hidden; resume(); }).observe(root);
        document.addEventListener('visibilitychange', () => { visible = !document.hidden; resume(); });
    }

    /* ---------- Ilustrações de produto (sem foto real) ---------- */
    let svgUid = 0;
    const SHADOW = '<ellipse cx="120" cy="196" rx="92" ry="7" fill="#15181D" opacity="0.10"/>';
    const ILLUSTRATIONS = {
        display: (u) => `<svg viewBox="0 0 240 210" aria-hidden="true">${SHADOW}
            <defs><linearGradient id="gD${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A4049"/><stop offset="1" stop-color="#16191D"/></linearGradient></defs>
            <rect x="28" y="52" width="184" height="124" rx="14" fill="url(#gD${u})"/>
            <rect x="38" y="62" width="164" height="104" rx="7" fill="#050607"/>
            <g><rect x="50" y="74" width="12" height="4" rx="1" fill="#3DDC84"/><rect x="65" y="74" width="12" height="4" rx="1" fill="#3DDC84"/><rect x="80" y="74" width="12" height="4" rx="1" fill="#3DDC84"/><rect x="95" y="74" width="12" height="4" rx="1" fill="#FFB020"/><rect x="110" y="74" width="12" height="4" rx="1" fill="#FFB020"/><rect x="125" y="74" width="12" height="4" rx="1" fill="#15181C"/><rect x="140" y="74" width="12" height="4" rx="1" fill="#15181C"/><rect x="155" y="74" width="12" height="4" rx="1" fill="#15181C"/><rect x="170" y="74" width="12" height="4" rx="1" fill="#15181C"/></g>
            <text x="50" y="122" font-family="Archivo, sans-serif" font-stretch="112%" font-weight="700" font-size="36" fill="#fff" letter-spacing="-1">5420</text>
            <text x="182" y="122" text-anchor="end" font-family="Archivo, sans-serif" font-weight="700" font-size="30" fill="#fff">3</text>
            <rect x="50" y="132" width="132" height="3" rx="1.5" fill="#15181C"/><rect x="50" y="132" width="92" height="3" rx="1.5" fill="#fff"/>
            <g font-family="Archivo, sans-serif" font-size="9" fill="#7D8691"><text x="50" y="152">1.12 bar</text><text x="100" y="152">91 °C</text><text x="142" y="152">96 km/h</text></g>
            <rect x="104" y="176" width="32" height="14" fill="#1B1F24"/></svg>`,
        cabo: () => `<svg viewBox="0 0 240 210" aria-hidden="true">${SHADOW}
            <path d="M78 120 C 110 40, 150 190, 186 104" fill="none" stroke="#1B1F24" stroke-width="7" stroke-linecap="round"/>
            <path d="M24 98 h46 a8 8 0 0 1 8 8 v28 a8 8 0 0 1 -8 8 h-46 l-8 -22 z" fill="#2A2F36"/>
            <path d="M26 104 h40 a4 4 0 0 1 4 4 v24 a4 4 0 0 1 -4 4 h-40 l-6 -16 z" fill="#15181D"/>
            <g fill="#C9A227"><rect x="30" y="112" width="4" height="7" rx="1"/><rect x="38" y="112" width="4" height="7" rx="1"/><rect x="46" y="112" width="4" height="7" rx="1"/><rect x="54" y="112" width="4" height="7" rx="1"/><rect x="34" y="123" width="4" height="7" rx="1"/><rect x="42" y="123" width="4" height="7" rx="1"/><rect x="50" y="123" width="4" height="7" rx="1"/><rect x="58" y="123" width="4" height="7" rx="1"/></g>
            <rect x="180" y="92" width="38" height="24" rx="5" fill="#2A2F36"/><rect x="214" y="97" width="10" height="14" rx="2" fill="#8A929C"/></svg>`,
        sensor: () => `<svg viewBox="0 0 240 210" aria-hidden="true">${SHADOW}
            <rect x="84" y="54" width="72" height="62" rx="10" fill="#2A2F36"/><rect x="84" y="54" width="72" height="22" rx="10" fill="#363C45"/>
            <circle cx="120" cy="92" r="12" fill="#15181D"/><circle cx="120" cy="92" r="4" fill="#D7141A"/>
            <rect x="108" y="116" width="24" height="18" fill="#8A929C"/><rect x="112" y="134" width="16" height="30" rx="2" fill="#A8AFB8"/>
            <g stroke="#8A929C" stroke-width="2"><line x1="112" y1="142" x2="128" y2="142"/><line x1="112" y1="150" x2="128" y2="150"/><line x1="112" y1="158" x2="128" y2="158"/></g>
            <path d="M156 84 C 186 84, 186 132, 214 132" fill="none" stroke="#1B1F24" stroke-width="6" stroke-linecap="round"/></svg>`,
        kit: () => `<svg viewBox="0 0 240 210" aria-hidden="true">${SHADOW}
            <path d="M150 150 C 170 110, 196 176, 212 120" fill="none" stroke="#1B1F24" stroke-width="6" stroke-linecap="round"/>
            <path d="M136 140 h34 a6 6 0 0 1 6 6 v20 a6 6 0 0 1 -6 6 h-34 l-6 -16 z" fill="#2A2F36"/>
            <rect x="18" y="40" width="150" height="100" rx="12" fill="#23272D"/><rect x="26" y="48" width="134" height="84" rx="6" fill="#050607"/>
            <g><rect x="36" y="58" width="10" height="3" rx="1" fill="#3DDC84"/><rect x="49" y="58" width="10" height="3" rx="1" fill="#3DDC84"/><rect x="62" y="58" width="10" height="3" rx="1" fill="#3DDC84"/><rect x="75" y="58" width="10" height="3" rx="1" fill="#FFB020"/></g>
            <text x="36" y="100" font-family="Archivo, sans-serif" font-weight="700" font-size="30" fill="#fff" letter-spacing="-1">4180</text>
            <rect x="36" y="110" width="110" height="3" rx="1.5" fill="#15181C"/><rect x="36" y="110" width="62" height="3" rx="1.5" fill="#fff"/>
            <path d="M70 140 v26 h46 v-26" fill="none" stroke="#8A929C" stroke-width="5" stroke-linejoin="round"/></svg>`
    };
    const illustration = (name) => (ILLUSTRATIONS[name] || ILLUSTRATIONS.display)(++svgUid);

    function productMedia(p, eager) {
        const img = (p.imagens || [])[0];
        return img
            ? `<img src="${esc(img)}" alt="${esc(p.nome)}" ${eager ? '' : 'loading="lazy"'} width="800" height="800">`
            : illustration(p.ilustracao);
    }

    function priceBlock(p, size) {
        const old = p.precoDe > p.preco ? `<s class="price-old"><span class="visually-hidden">De </span>${money(p.precoDe)}</s>` : '';
        const terms = installmentText(p.preco);
        return `<div class="price${size ? ` price--${size}` : ''}">
            ${old}<strong class="price-now">${old ? '<span class="visually-hidden">Por </span>' : ''}${money(p.preco)}</strong>
            ${terms ? `<span class="price-terms">${terms}</span>` : ''}
        </div>`;
    }

    /* ---------- Catálogo ---------- */
    function productCard(p, i = 0) {
        const url = productUrl(p);
        return `<article class="product-card" style="--i:${i}">
            <a class="product-media" href="${url}" tabindex="-1" aria-hidden="true">
                ${productMedia(p)}${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ''}
                <span class="product-peek">Ver detalhes</span>
            </a>
            <div class="product-body">
                <p class="product-cat">${esc(CATEGORIES[p.categoria] || '')}</p>
                <h3><a href="${url}">${esc(p.nome)}</a></h3>
                <p class="product-desc">${esc(p.resumo || p.descricao)}</p>
                ${priceBlock(p)}
                <button type="button" class="btn btn--sm btn--block add-btn" data-add="${esc(p.id)}" aria-label="Adicionar ${esc(p.nome)} ao carrinho">
                    <i class="fas fa-plus" aria-hidden="true"></i><span>Adicionar<span class="hide-sm"> ao carrinho</span></span>
                </button>
            </div>
        </article>`;
    }

    const SORTS = {
        relevancia: ['Relevância', null],
        'menor-preco': ['Menor preço', (a, b) => a.preco - b.preco],
        'maior-preco': ['Maior preço', (a, b) => b.preco - a.preco],
        nome: ['Nome', (a, b) => a.nome.localeCompare(b.nome, 'pt-BR')]
    };

    function initCatalog() {
        $$('[data-products]').forEach((grid) => {
            const mode = grid.dataset.products; // all | mostradores | acessorios | featured | related
            const filters = mode === 'all' ? $('[data-filters]') : null;
            const sortSel = mode === 'all' ? $('[data-sort]') : null;
            const countEl = mode === 'all' ? $('[data-catalog-count]') : null;
            const params = new URLSearchParams(location.search);
            let cat = mode === 'all' ? (CATEGORIES[params.get('categoria')] ? params.get('categoria') : 'all') : mode;
            let sort = 'relevancia';

            const list = () => {
                let out = PRODUCTS.slice();
                if (mode === 'featured') out = out.slice(0, 4);
                else if (mode === 'related') {
                    const ex = grid.dataset.exclude;
                    const self = findProduct(ex);
                    out = out.filter((p) => p.id !== ex)
                        .sort((a, b) => (self && b.categoria !== self.categoria) - (self && a.categoria !== self.categoria))
                        .slice(0, 3);
                } else if (cat !== 'all') out = out.filter((p) => p.categoria === cat);
                const fn = SORTS[sort][1];
                return fn ? out.sort(fn) : out;
            };

            // Nas páginas de categoria, um card de ajuda completa a grade
            const help = CATEGORIES[mode] ? `<article class="help-card" style="--i:${PRODUCTS.length}">
                <span class="help-icon"><i class="fas fa-headset" aria-hidden="true"></i></span>
                <h3>Não sabe o que escolher?</h3>
                <p>Conte qual é o seu carro e o que você quer acompanhar. A equipe indica o setup certo.</p>
                <ul class="help-list">
                    <li><i class="fas fa-check" aria-hidden="true"></i>Diga o carro, o ano e o motor</li>
                    <li><i class="fas fa-check" aria-hidden="true"></i>Conte o que quer ver no painel</li>
                    <li><i class="fas fa-check" aria-hidden="true"></i>Receba o setup indicado pela equipe</li>
                </ul>
                <div class="help-actions">
                    <a class="btn btn--sm" href="contato.html?assunto=${encodeURIComponent('Compra de produto')}">Falar com o suporte</a>
                    <a class="arrow-link" href="compatibilidade.html">Verificar compatibilidade <i class="fas fa-arrow-right" aria-hidden="true"></i></a>
                </div>
            </article>` : '';

            const draw = (animate) => {
                const items = list();
                grid.innerHTML = items.length
                    ? items.map((p, i) => productCard(p, i)).join('') + help
                    : `<div class="empty-state"><p>Nenhum produto nesta categoria por enquanto.</p><a class="btn btn--outline btn--sm" href="produtos.html">Ver todos os produtos</a></div>`;
                if (countEl) countEl.textContent = plural(items.length, 'produto', 'produtos');
                if (animate && !reduceMotion) $$('.product-card', grid).forEach((c) => c.classList.add('anim-in'));
            };

            if (filters) {
                const opts = [['all', 'Todos'], ...Object.entries(CATEGORIES)];
                filters.innerHTML = opts.map(([k, v]) => {
                    const n = k === 'all' ? PRODUCTS.length : PRODUCTS.filter((p) => p.categoria === k).length;
                    return `<button type="button" class="filter-btn" data-cat="${k}" aria-pressed="${k === cat}">${v}<span>${n}</span></button>`;
                }).join('');
                filters.addEventListener('click', (e) => {
                    const btn = e.target.closest('[data-cat]');
                    if (!btn || btn.dataset.cat === cat) return;
                    cat = btn.dataset.cat;
                    $$('[data-cat]', filters).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
                    const url = new URL(location.href);
                    if (cat === 'all') url.searchParams.delete('categoria'); else url.searchParams.set('categoria', cat);
                    history.replaceState(null, '', url);
                    draw(true);
                });
            }
            if (sortSel) {
                sortSel.innerHTML = Object.entries(SORTS).map(([k, [label]]) => `<option value="${k}">${label}</option>`).join('');
                sortSel.addEventListener('change', () => { sort = sortSel.value; draw(true); });
            }
            draw(false);
        });
    }

    /* Ilustração de produto no HTML: <div data-illustration="display"></div> */
    function fillIllustrations() {
        $$('[data-illustration]').forEach((el) => { el.innerHTML = illustration(el.dataset.illustration); });
    }

    /* Seção do Instagram só aparece quando há posts cadastrados */
    function toggleInstagram() {
        $$('[data-instagram-section]').forEach((el) => { el.hidden = !INSTAGRAM_POSTS.length; });
    }

    /* Preços avulsos no HTML: <span data-price-of="r128t"></span> */
    function fillPrices() {
        $$('[data-price-of]').forEach((el) => { const p = findProduct(el.dataset.priceOf); if (p) el.textContent = money(p.preco); });
        $$('[data-terms-of]').forEach((el) => { const p = findProduct(el.dataset.termsOf); if (p) el.textContent = installmentText(p.preco); });
    }

    /* Valores da loja no texto: <span data-store="descontoPix"></span>, <span data-store-money="freteGratisAcima"></span> */
    function fillStore() {
        $$('[data-store]').forEach((el) => { if (STORE[el.dataset.store] != null) el.textContent = STORE[el.dataset.store]; });
        $$('[data-store-money]').forEach((el) => { if (STORE[el.dataset.storeMoney] != null) el.textContent = money(STORE[el.dataset.storeMoney]); });
        $$('[data-product-count]').forEach((el) => { el.textContent = PRODUCTS.length; });
    }

    /* Dispara uma vez quando o elemento entra na tela */
    function onceVisible(el, fn, margin = '0px 0px -15% 0px') {
        if (!('IntersectionObserver' in window)) { fn(); return; }
        const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); fn(); } }, { rootMargin: margin });
        io.observe(el);
    }

    /* Desenhos que animam uma vez ao entrar na tela (passos da instalação, LEDs do CTA) */
    function initLive() {
        $$('.steps, .cta-band').forEach((el) => onceVisible(el, () => el.classList.add('is-live'), '0px 0px -10% 0px'));
    }

    /* Números que contam até o valor final */
    function initCounters() {
        if (reduceMotion) return;
        $$('[data-count]').forEach((el) => {
            const to = Number(el.dataset.count);
            const from = Number(el.dataset.from || 0);
            el.textContent = from;
            onceVisible(el, () => {
                const dur = 1400, t0 = performance.now();
                const tick = (now) => {
                    const t = Math.min(1, (now - t0) / dur);
                    const k = 1 - Math.pow(1 - t, 4);
                    el.textContent = Math.round(from + (to - from) * k);
                    if (t < 1) requestAnimationFrame(tick);
                };
                requestAnimationFrame(tick);
            });
        });
    }

    /* Gráfico de gravação: as linhas se desenham quando ele aparece */
    function initDatalog() {
        const el = $('[data-datalog]');
        if (!el) return;
        if (reduceMotion) { el.classList.add('is-drawn'); return; }
        onceVisible(el, () => el.classList.add('is-drawn'));
    }

    /* Inclinação sutil do mostrador acompanhando o mouse (só com mouse, um rAF por quadro) */
    function initTilt() {
        const dev = $('.gauge-device');
        if (!dev || reduceMotion || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
        const area = dev.closest('.hero') || dev;
        let raf = 0, rx = 0, ry = 0;
        const apply = () => { raf = 0; dev.style.transform = `perspective(1200px) rotateX(${rx}deg) rotateY(${ry}deg)`; };
        area.addEventListener('pointermove', (e) => {
            const r = dev.getBoundingClientRect();
            const x = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
            const y = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
            ry = Math.max(-1, Math.min(1, x)) * 7;
            rx = Math.max(-1, Math.min(1, y)) * -5;
            if (!raf) raf = requestAnimationFrame(apply);
        });
        area.addEventListener('pointerleave', () => { rx = 0; ry = 0; if (!raf) raf = requestAnimationFrame(apply); });
        dev.addEventListener('animationend', () => dev.classList.add('is-tilt'), { once: true });
    }

    /* Faixa de vantagens da loja, montada a partir de STORE */
    function initTrust() {
        const el = $('[data-trust]');
        if (!el) return;
        const items = [
            STORE.descontoPix && ['fa-bolt', `${STORE.descontoPix}% de desconto no Pix`, 'Aprovação na hora'],
            STORE.parcelasSemJuros > 1 && ['fa-credit-card', `Até ${STORE.parcelasSemJuros}x sem juros`, 'No cartão de crédito'],
            STORE.freteGratisAcima > 0 && ['fa-truck-fast', `Frete grátis acima de ${money(STORE.freteGratisAcima).replace(',00', '')}`, 'Na entrega econômica'],
            ['fa-screwdriver-wrench', 'Suporte de quem desenvolve', 'Hardware, firmware e app feitos aqui']
        ].filter(Boolean);
        el.innerHTML = `<div class="container"><ul>${items.map(([icon, t, s]) =>
            `<li><i class="fas ${icon}" aria-hidden="true"></i><span><strong>${esc(t)}</strong><small>${esc(s)}</small></span></li>`).join('')}</ul></div>`;
    }

    /* ---------- Adicionar ao carrinho ---------- */
    function bumpBadge() {
        $$('[data-cart-count]').forEach((b) => {
            b.classList.remove('is-bump');
            void b.offsetWidth;
            b.classList.add('is-bump');
        });
    }

    function flyToCart(src) {
        const target = $('[data-cart-open]');
        if (!src || !target || reduceMotion || !src.animate) { bumpBadge(); return; }
        const a = src.getBoundingClientRect();
        const b = target.getBoundingClientRect();
        if (!a.width || !b.width) { bumpBadge(); return; }
        const ghost = src.cloneNode(true);
        ghost.classList.add('fly-ghost');
        Object.assign(ghost.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
        document.body.appendChild(ghost);
        const dx = b.left + b.width / 2 - (a.left + a.width / 2);
        const dy = b.top + b.height / 2 - (a.top + a.height / 2);
        const sc = Math.max(0.06, 30 / a.width);
        const anim = ghost.animate([
            { transform: 'translate(0, 0) scale(1)', opacity: 1 },
            { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 60}px) scale(${0.55})`, opacity: 0.95, offset: 0.45 },
            { transform: `translate(${dx}px, ${dy}px) scale(${sc})`, opacity: 0.3 }
        ], { duration: 720, easing: 'cubic-bezier(0.45, 0, 0.25, 1)' });
        anim.onfinish = () => { ghost.remove(); bumpBadge(); };
    }

    function buttonFeedback(btn) {
        if (btn.dataset.busy) return;
        const label = $('span', btn);
        const icon = $('i', btn);
        if (!label) return;
        btn.dataset.busy = '1';
        const prev = [label.innerHTML, icon && icon.className];
        btn.classList.add('is-added');
        label.textContent = 'Adicionado';
        if (icon) icon.className = 'fas fa-check';
        setTimeout(() => {
            btn.classList.remove('is-added');
            label.innerHTML = prev[0];
            if (icon) icon.className = prev[1];
            delete btn.dataset.busy;
        }, 1500);
    }

    function initAddToCart() {
        document.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-add]');
            if (!btn) return;
            const id = btn.dataset.add;
            const p = findProduct(id);
            if (!p) return;
            const qty = Math.max(1, parseInt(btn.dataset.qty || '1', 10));
            const added = cart.add(id, qty);
            const then = btn.dataset.then;

            if (then === 'checkout') { location.href = 'checkout.html'; return; }
            if (!added) {
                toast(`Você já tem ${MAX_QTY} unidades de ${p.nome} no carrinho, o limite por pedido.`, { type: 'warn' });
                return;
            }
            const scope = btn.closest('.product-card, .pdp, .buy-bar');
            const src = scope && (scope.classList.contains('buy-bar')
                ? $('.pdp-media svg, .pdp-media img')
                : $('.product-media svg, .product-media img, .pdp-media svg, .pdp-media img', scope));
            flyToCart(src && src.getBoundingClientRect().bottom > 0 ? src : null);
            buttonFeedback(btn);
            if (then === 'drawer') setTimeout(openDrawer, reduceMotion ? 0 : 650);
            else toast(`${p.nome} adicionado ao carrinho.`, { icon: 'fa-circle-check', type: 'ok', action: { label: 'Ver carrinho', onClick: openDrawer } });
        });

        document.addEventListener('click', (e) => {
            const opener = e.target.closest('[data-cart-open]');
            if (!opener) return;
            e.preventDefault();
            openDrawer();
        });
    }

    /* Seletor de quantidade reutilizável. Retorna { get, set }. */
    function qtyControl(el, { value = 1, min = 1, max = MAX_QTY, label = 'Quantidade', onChange } = {}) {
        el.classList.add('qty');
        el.innerHTML = `<button type="button" data-act="dec" aria-label="Diminuir ${esc(label)}"><i class="fas fa-minus" aria-hidden="true"></i></button>
            <output aria-live="polite" aria-label="${esc(label)}">${value}</output>
            <button type="button" data-act="inc" aria-label="Aumentar ${esc(label)}"><i class="fas fa-plus" aria-hidden="true"></i></button>`;
        const out = $('output', el);
        let v = value;
        const sync = () => {
            out.textContent = v;
            $('[data-act="dec"]', el).disabled = v <= min;
            $('[data-act="inc"]', el).disabled = v >= max;
        };
        el.addEventListener('click', (e) => {
            const b = e.target.closest('[data-act]');
            if (!b || b.disabled) return;
            v = Math.max(min, Math.min(max, v + (b.dataset.act === 'inc' ? 1 : -1)));
            sync();
            out.classList.remove('is-tick'); void out.offsetWidth; out.classList.add('is-tick');
            if (onChange) onChange(v);
        });
        sync();
        return { get: () => v, set: (n) => { v = n; sync(); } };
    }

    /* ---------- Drawer do carrinho ---------- */
    let drawer, lastFocus, undoSnap, undoTimer;

    function buildDrawer() {
        drawer = document.createElement('dialog');
        drawer.className = 'drawer';
        drawer.id = 'cart-drawer';
        drawer.setAttribute('aria-labelledby', 'cart-title');
        drawer.innerHTML = `
            <div class="drawer-head">
                <h2 id="cart-title">Carrinho <span data-cart-title-count></span></h2>
                <button type="button" class="icon-btn" data-drawer-close aria-label="Fechar carrinho"><i class="fas fa-xmark" aria-hidden="true"></i></button>
            </div>
            <div class="free-ship" data-free-ship hidden>
                <p data-free-ship-text></p>
                <div class="progress" aria-hidden="true"><span data-free-ship-bar></span></div>
            </div>
            <ul class="drawer-body" data-cart-list></ul>
            <div class="drawer-foot" data-cart-foot>
                <div class="sum-row sum-row--total"><span>Subtotal</span><strong data-cart-subtotal></strong></div>
                <p class="drawer-note" data-cart-note></p>
                <a class="btn btn--block btn--lg" href="checkout.html">Finalizar compra <i class="fas fa-arrow-right" aria-hidden="true"></i></a>
                <button type="button" class="btn btn--ghost btn--block" data-drawer-close>Continuar comprando</button>
            </div>`;
        document.body.appendChild(drawer);

        drawer.addEventListener('cancel', (e) => { e.preventDefault(); closeDrawer(); });
        drawer.addEventListener('click', (e) => {
            if (e.target === drawer || e.target.closest('[data-drawer-close]')) { closeDrawer(); return; }
            const row = e.target.closest('[data-id]');
            const act = e.target.closest('[data-act]');
            if (e.target.closest('[data-undo]')) {
                cart.restore(undoSnap);
                undoSnap = null;
                renderDrawer();
                return;
            }
            if (!row || !act || act.disabled) return;
            const id = row.dataset.id;
            const q = cart.qtyOf(id);
            if (act.dataset.act === 'inc') cart.set(id, q + 1);
            else if (act.dataset.act === 'dec') cart.set(id, q - 1);
            else if (act.dataset.act === 'remove') {
                row.classList.add('is-leaving');
                setTimeout(() => {
                    undoSnap = cart.remove(id);
                    clearTimeout(undoTimer);
                    undoTimer = setTimeout(() => { undoSnap = null; renderDrawer(); }, 6000);
                    renderDrawer();
                    const next = $('[data-undo]', drawer) || $('[data-drawer-close]', drawer);
                    next.focus();
                }, reduceMotion ? 0 : 220);
            }
        });
        cart.subscribe(renderDrawer);
        renderDrawer();
    }

    function renderDrawer() {
        const count = cart.count();
        const sub = cart.subtotal();

        $$('[data-cart-count]').forEach((b) => { b.textContent = count > 99 ? '99+' : count; b.hidden = !count; });
        $$('.cart-btn').forEach((b) => b.setAttribute('aria-label', count ? `Abrir carrinho, ${plural(count, 'item', 'itens')}` : 'Abrir carrinho, vazio'));
        if (!drawer) return;

        // Mantém o foco no mesmo controle depois de redesenhar a lista
        const af = drawer.contains(document.activeElement) ? document.activeElement : null;
        const focusKey = af && af.closest('[data-id]') ? [af.closest('[data-id]').dataset.id, af.dataset.act] : null;

        $('[data-cart-title-count]', drawer).textContent = count ? `(${count})` : '';
        const list = $('[data-cart-list]', drawer);
        const foot = $('[data-cart-foot]', drawer);
        const ship = $('[data-free-ship]', drawer);
        const undo = undoSnap ? `<li class="cart-undo"><span>${esc(findProduct(undoSnap.item.id).nome)} foi removido.</span><button type="button" class="link-btn" data-undo>Desfazer</button></li>` : '';

        if (!count) {
            list.innerHTML = `${undo}<li class="cart-empty">
                <span class="cart-empty-icon"><i class="fas fa-bag-shopping" aria-hidden="true"></i></span>
                <h3>Seu carrinho está vazio</h3>
                <p>Comece pelo R128T ou monte seu setup com os acessórios.</p>
                <a class="btn btn--sm" href="produtos.html">Ver produtos</a>
            </li>`;
            foot.hidden = true;
            ship.hidden = true;
            return;
        }

        foot.hidden = false;
        list.innerHTML = undo + cart.items.map(({ id, qty, product: p }) => `
            <li class="cart-item" data-id="${esc(id)}">
                <a class="cart-thumb" href="${productUrl(p)}" tabindex="-1" aria-hidden="true">${productMedia(p)}</a>
                <div class="cart-info">
                    <a class="cart-name" href="${productUrl(p)}">${esc(p.nome)}</a>
                    <span class="cart-unit">${money(p.preco)} cada</span>
                    <div class="qty qty--sm">
                        <button type="button" data-act="dec" aria-label="Diminuir quantidade de ${esc(p.nome)}" ${qty <= 1 ? 'disabled' : ''}><i class="fas fa-minus" aria-hidden="true"></i></button>
                        <output aria-label="Quantidade de ${esc(p.nome)}">${qty}</output>
                        <button type="button" data-act="inc" aria-label="Aumentar quantidade de ${esc(p.nome)}" ${qty >= MAX_QTY ? 'disabled' : ''}><i class="fas fa-plus" aria-hidden="true"></i></button>
                    </div>
                </div>
                <div class="cart-line">
                    <strong>${money(p.preco * qty)}</strong>
                    <button type="button" class="link-btn" data-act="remove" aria-label="Remover ${esc(p.nome)} do carrinho">Remover</button>
                </div>
            </li>`).join('');

        $('[data-cart-subtotal]', drawer).textContent = money(sub);
        const parts = [];
        if (STORE.descontoPix) parts.push(`${money(pixPrice(sub))} no Pix`);
        const inst = installmentText(sub);
        if (inst) parts.push(inst.replace(/^ou /, ''));
        $('[data-cart-note]', drawer).textContent = `${parts.join(' · ')}${parts.length ? '. ' : ''}Frete calculado no checkout.`;

        const t = STORE.freteGratisAcima;
        ship.hidden = !(t > 0);
        if (t > 0) {
            const left = t - sub;
            $('[data-free-ship-text]', drawer).innerHTML = left > 0
                ? `Faltam <strong>${money(left)}</strong> para o frete grátis.`
                : '<i class="fas fa-circle-check" aria-hidden="true"></i> Você ganhou <strong>frete grátis</strong> na entrega econômica.';
            ship.classList.toggle('is-done', left <= 0);
            $('[data-free-ship-bar]', drawer).style.transform = `scaleX(${Math.min(1, sub / t)})`;
        }

        if (focusKey) {
            const el = $(`[data-id="${CSS.escape(focusKey[0])}"] [data-act="${focusKey[1]}"]`, drawer);
            (el && !el.disabled ? el : $(`[data-id="${CSS.escape(focusKey[0])}"] [data-act="remove"]`, drawer) || $('[data-drawer-close]', drawer)).focus();
        }
    }

    function openDrawer() {
        if (!drawer) buildDrawer();
        if (drawer.open) return;
        lastFocus = document.activeElement;
        renderDrawer();
        drawer.showModal();
        document.documentElement.classList.add('is-locked');
        requestAnimationFrame(() => requestAnimationFrame(() => drawer.classList.add('is-open')));
    }

    function closeDrawer() {
        if (!drawer || !drawer.open) return;
        drawer.classList.remove('is-open');
        const done = () => {
            drawer.close();
            document.documentElement.classList.remove('is-locked');
            if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
        };
        if (reduceMotion) done(); else setTimeout(done, 300);
    }

    /* ---------- Página de produto ---------- */
    function shippingList(opts) {
        return `<ul class="ship-options">${opts.map((o) => `<li>
            <span><strong>${esc(o.nome)}</strong><small>${esc(o.prazo)}</small></span>
            <b class="${o.preco === 0 ? 'is-free' : ''}">${o.preco === 0 ? 'Grátis' : money(o.preco)}</b>
        </li>`).join('')}</ul>`;
    }

    /* "Compre junto": o produto da página + sugestões de data.js (compreJunto) */
    function bundleBlock(p) {
        const extras = (p.compreJunto || []).map(findProduct).filter(Boolean);
        if (!extras.length) return '';
        const item = (x, main) => `<li>
            <label class="bundle-item${main ? ' is-main' : ''}">
                <input type="checkbox" value="${esc(x.id)}" checked ${main ? 'disabled' : ''} aria-label="${main ? 'Este produto' : 'Incluir'} ${esc(x.nome)}">
                <span class="bundle-thumb" aria-hidden="true">${productMedia(x)}</span>
                <span class="bundle-name">${main ? '<em>Este produto</em>' : ''}${esc(x.nome)}<small>${money(x.preco)}</small></span>
            </label>
        </li>`;
        return `<section class="bundle" data-bundle aria-labelledby="bundle-title">
            <h2 id="bundle-title" class="bundle-title">Compre junto</h2>
            <ul class="bundle-items">${item(p, true)}${extras.map((x) => item(x, false)).join('')}</ul>
            <div class="bundle-foot">
                <span class="bundle-total">Total <strong data-bundle-total></strong><small data-bundle-terms></small></span>
                <button type="button" class="btn btn--outline" data-bundle-add><i class="fas fa-bag-shopping" aria-hidden="true"></i><span>Adicionar <span data-bundle-count></span> ao carrinho</span></button>
            </div>
        </section>`;
    }
    function initBundle(root) {
        const box = $('[data-bundle]', root);
        if (!box) return;
        const checked = () => $$('input:checked', box).map((i) => i.value);
        const sync = () => {
            const ids = checked();
            const total = ids.reduce((s, id) => s + findProduct(id).preco, 0);
            $('[data-bundle-total]', box).textContent = money(total);
            $('[data-bundle-terms]', box).textContent = STORE.descontoPix ? `${money(pixPrice(total))} no Pix` : installmentText(total);
            $('[data-bundle-count]', box).textContent = ids.length === 1 ? 'o item' : `os ${ids.length}`;
            $$('.bundle-item', box).forEach((l) => l.classList.toggle('is-off', !$('input', l).checked));
        };
        box.addEventListener('change', sync);
        $('[data-bundle-add]', box).addEventListener('click', (e) => {
            const ids = checked();
            ids.forEach((id) => cart.add(id, 1));
            buttonFeedback(e.currentTarget);
            flyToCart($('.pdp-media svg, .pdp-media img'));
            setTimeout(openDrawer, reduceMotion ? 0 : 650);
        });
        sync();
    }

    function initProductPage() {
        const root = $('[data-pdp]');
        if (!root) return;
        const p = findProduct(new URLSearchParams(location.search).get('id'));
        const crumb = $('[data-crumb]');

        if (!p) {
            if (crumb) crumb.textContent = 'Produto não encontrado';
            root.innerHTML = `<div class="empty-state empty-state--page">
                <h1 class="h2">Produto não encontrado</h1>
                <p>O link pode estar incompleto ou o produto saiu do catálogo.</p>
                <a class="btn" href="produtos.html">Ver todos os produtos</a>
            </div>`;
            $$('[data-pdp-hide]').forEach((el) => el.remove());
            return;
        }

        document.title = `${p.nome} | Nucleo Racing`;
        const meta = $('meta[name="description"]');
        if (meta) meta.setAttribute('content', p.descricao);
        if (crumb) crumb.textContent = p.nome;
        const catLink = $('[data-crumb-cat]');
        if (catLink) { catLink.href = `${p.categoria}.html`; catLink.textContent = CATEGORIES[p.categoria]; }

        const imgs = p.imagens || [];
        const thumbs = imgs.length > 1
            ? `<div class="pdp-thumbs" role="group" aria-label="Fotos do produto">${imgs.map((src, i) =>
                `<button type="button" data-thumb="${i}" aria-pressed="${i === 0}" aria-label="Foto ${i + 1}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join('')}</div>`
            : '';

        root.innerHTML = `
            <div class="pdp-gallery">
                <div class="pdp-media">${productMedia(p, true)}${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ''}</div>
                ${thumbs}
            </div>
            <div class="pdp-info">
                <p class="product-cat"><a href="${p.categoria}.html">${esc(CATEGORIES[p.categoria])}</a></p>
                <h1>${esc(p.nome)}</h1>
                <p class="lead">${esc(p.resumo)}</p>
                ${p.destaques && p.destaques.length ? `<ul class="chips" aria-label="Destaques">${p.destaques.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
                <div class="pdp-buy">
                    ${priceBlock(p, 'lg')}
                    ${STORE.descontoPix ? `<p class="pix-line"><strong>${money(pixPrice(p.preco))}</strong> no Pix <span class="tag tag--ok">${STORE.descontoPix}% off</span></p>` : ''}
                    <div class="pdp-actions">
                        <div data-qty-control></div>
                        <button type="button" class="btn btn--lg add-btn" data-add="${esc(p.id)}" data-qty="1" data-then="drawer" data-main-add>
                            <i class="fas fa-bag-shopping" aria-hidden="true"></i><span>Adicionar ao carrinho</span>
                        </button>
                    </div>
                    <button type="button" class="btn btn--outline btn--block btn--lg" data-add="${esc(p.id)}" data-qty="1" data-then="checkout">Comprar agora</button>
                </div>
                <form class="ship-calc" data-ship-calc novalidate>
                    <div class="field">
                        <label for="pdp-cep">Calcular frete e prazo</label>
                        <div class="input-group">
                            <input id="pdp-cep" name="cep" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000" data-mask="cep" data-validate="cep" required data-msg="Digite o CEP de entrega.">
                            <button class="btn btn--outline" type="submit">Calcular</button>
                        </div>
                        <span class="field-error" aria-live="polite"></span>
                        <a class="small-link" href="https://buscacepinter.correios.com.br/app/endereco/index.php" target="_blank" rel="noopener">Não sei meu CEP</a>
                    </div>
                    <div data-ship-result aria-live="polite"></div>
                </form>
                ${bundleBlock(p)}
                <ul class="pdp-assure">
                    <li><i class="fas fa-car-side" aria-hidden="true"></i><span>Funciona no seu carro? <a href="compatibilidade.html">Verifique a compatibilidade</a></span></li>
                    <li><i class="fas fa-headset" aria-hidden="true"></i><span>Dúvidas? <a href="contato.html?produto=${encodeURIComponent(p.id)}">Fale com o suporte</a> antes de comprar</span></li>
                </ul>
            </div>`;

        const mainAdd = $('[data-main-add]', root);
        const qtyBtns = $$('[data-add]', root);
        const shipForm = $('[data-ship-calc]', root);
        const shipOut = $('[data-ship-result]', root);
        let lastCep = '';
        const renderShip = (q) => {
            const opts = quoteShipping(lastCep, p.preco * q);
            if (opts) shipOut.innerHTML = `${shippingList(opts)}<p class="ship-note">Estimativa para ${esc(opts[0].regiao)}, ${plural(q, 'unidade', 'unidades')}. O valor final aparece no checkout.</p>`;
        };
        const qc = qtyControl($('[data-qty-control]', root), {
            label: `quantidade de ${p.nome}`,
            onChange: (v) => { qtyBtns.forEach((b) => { b.dataset.qty = v; }); if (lastCep) renderShip(v); }
        });

        initMasks(shipForm);
        liveValidation(shipForm);
        shipForm.addEventListener('submit', (e) => {
            e.preventDefault();
            if (!validate(shipForm)) return;
            lastCep = $('#pdp-cep', shipForm).value;
            renderShip(qc.get());
        });

        if (thumbs) {
            const media = $('.pdp-media img', root);
            $('.pdp-thumbs', root).addEventListener('click', (e) => {
                const b = e.target.closest('[data-thumb]');
                if (!b) return;
                media.src = imgs[+b.dataset.thumb];
                $$('[data-thumb]', root).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            });
        }

        initBundle(root);

        // Detalhes e ficha técnica
        const details = $('[data-pdp-details]');
        if (details) {
            const specs = p.especificacoes || [];
            const checks = (list) => `<ul class="box-list mt-4">${list.map((x) => `<li><i class="fas fa-check" aria-hidden="true"></i>${esc(x)}</li>`).join('')}</ul>`;
            const isDisplay = p.categoria === 'mostradores';
            const extra = isDisplay
                ? `<div class="mini-steps mt-7">
                        <h3>Instalação em 3 passos</h3>
                        <ol>
                            <li><strong>Conecte na porta OBD2</strong><span>Embaixo do painel, do lado do motorista, na maioria dos carros.</span></li>
                            <li><strong>Posicione o mostrador</strong><span>No suporte, no seu campo de visão.</span></li>
                            <li><strong>Configure no NucleoConnect</strong><span>Telas, alertas e o giro do shift light.</span></li>
                        </ol>
                    </div>`
                : `<a class="note-card mt-7" href="produto.html?id=r128t">
                        <span class="note-media" aria-hidden="true">${illustration('display')}</span>
                        <span><strong>Feito para o Mostrador R128T</strong><small>Veja o mostrador que lê e exibe esses dados.</small></span>
                        <i class="fas fa-arrow-right" aria-hidden="true"></i>
                    </a>`;
            details.innerHTML = `
                <div>
                    <h2>Sobre o produto</h2>
                    <p class="lead mt-5">${esc(p.descricao)}</p>
                    ${p.destaques && p.destaques.length ? `<h3 class="mt-7">Destaques</h3>${checks(p.destaques)}` : ''}
                    ${p.inclui && p.inclui.length ? `<h3 class="mt-7">Na caixa</h3>${checks(p.inclui)}` : ''}
                    ${extra}
                </div>
                ${specs.length ? `<div><h2 class="h3 mb-5">Ficha técnica</h2><dl class="spec">${specs.map(([k, v]) =>
                    `<div class="spec-row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>` : ''}`;
        }
        const related = $('[data-products="related"]');
        if (related) related.dataset.exclude = p.id;

        // Barra de compra fixa no celular, quando o botão principal sai da tela
        const bar = document.createElement('div');
        bar.className = 'buy-bar';
        bar.innerHTML = `<div class="buy-bar-info"><span>${esc(p.nome)}</span><strong>${money(p.preco)}</strong></div>
            <button type="button" class="btn add-btn" data-add="${esc(p.id)}" data-qty="1" data-then="drawer"><i class="fas fa-bag-shopping" aria-hidden="true"></i><span>Adicionar</span></button>`;
        document.body.appendChild(bar);
        qtyBtns.push($('[data-add]', bar));
        new IntersectionObserver(([entry]) => {
            const show = !entry.isIntersecting && entry.boundingClientRect.top < 0;
            bar.classList.toggle('is-visible', show);
            document.body.classList.toggle('has-buy-bar', show);
        }).observe(mainAdd);
    }

    /* ---------- Animações de entrada (scroll) ---------- */
    function initReveal() {
        if (reduceMotion || !('IntersectionObserver' in window)) return;
        const groups = '.hero-stats, .about-facts, .quick-help ul, .cta-pair, .spec, .steps, .product-grid, .principles, .post-list, .download-list, .faq, .ordered-steps, .channels, .trust-bar ul, .footer-grid, .hero-facts, .uses, .guide-grid, .stats, .build-list, .datalog-legend';
        const singles = '.section > .container > .cta-band, .section .head, .section .closing, .split > .sticky, .prose, .about-visual, .checker, .article-cover, .contact-grid > form, .pdp-details > *, .insta-grid, .datalog, .media-split > *, .photo-band h2';
        const targets = [];
        $$(groups).forEach((g) => Array.from(g.children).forEach((c, i) => { c.style.setProperty('--i', Math.min(i, 8)); targets.push(c); }));
        $$(singles).forEach((el) => targets.push(el));

        const vh = window.innerHeight;
        const io = new IntersectionObserver((entries) => {
            entries.forEach((en) => {
                if (!en.isIntersecting) return;
                en.target.classList.add('is-in');
                io.unobserve(en.target);
            });
        }, { rootMargin: '0px 0px -8% 0px' });

        targets.forEach((el) => {
            if (el.closest('.hero') || el.getBoundingClientRect().top < vh * 0.92) return; // já visível: sem salto
            el.classList.add('reveal');
            io.observe(el);
        });
    }

    /* ---------- Voltar ao topo ---------- */
    function initBackToTop() {
        if (isCheckout) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'to-top';
        btn.setAttribute('aria-label', 'Voltar ao topo');
        btn.innerHTML = '<i class="fas fa-arrow-up" aria-hidden="true"></i>';
        document.body.appendChild(btn);
        btn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
            const skip = $('#conteudo');
            if (skip) { skip.setAttribute('tabindex', '-1'); skip.focus({ preventScroll: true }); }
        });
        const onScroll = () => btn.classList.toggle('is-visible', window.scrollY > window.innerHeight * 1.4);
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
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
                <span class="download-icon"><i class="fas ${esc(d.icone)}" aria-hidden="true"></i></span>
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
        liveValidation(form);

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

            let kind, icon, title, text, cta = '';
            if (tested) {
                kind = 'ok'; icon = 'fa-circle-check';
                title = 'Testado e compatível';
                text = `Nossa equipe já testou o ${esc(tested.marca)} ${esc(tested.modelo)} (${esc(tested.anos)}).${tested.obs ? ' ' + esc(tested.obs) : ''}`;
                cta = '<a class="btn btn--sm" href="produto.html?id=r128t">Ver o R128T</a>';
            } else if (ano >= 2011) {
                kind = 'ok'; icon = 'fa-circle-check';
                title = 'Alta chance de compatibilidade';
                text = 'Carros vendidos no Brasil a partir de 2011 saem de fábrica com OBD2 (padrão OBDBr-2), a conexão que o R128T usa. O que cada carro disponibiliza varia, então confirme seu modelo com o suporte antes de comprar.';
                cta = '<a class="btn btn--outline btn--sm" href="produto.html?id=r128t">Ver o R128T</a>';
            } else if (ano >= 2007) {
                kind = 'warn'; icon = 'fa-triangle-exclamation';
                title = 'Depende da versão';
                text = 'Entre 2007 e 2010 a adoção do OBD2 no Brasil foi gradual: parte dos modelos já tem, parte não. Envie seu carro para o suporte confirmar.';
            } else {
                kind = 'warn'; icon = 'fa-triangle-exclamation';
                title = 'Provavelmente sem OBD2';
                text = 'A maioria dos carros nacionais dessa época não tem OBD2. Importados a partir de 1996 costumam ter. Fale com o suporte para avaliar seu projeto.';
            }
            out.className = `result result--${kind}`;
            out.innerHTML = `<p class="result-label"><i class="fas ${icon}" aria-hidden="true"></i> ${esc(carro)}</p>
                <h3>${title}</h3><p>${text}</p>
                <div class="result-actions"><a class="btn btn--sm" href="${contact}">Confirmar com o suporte</a>${cta}</div>`;
            requestAnimationFrame(() => out.classList.add('is-visible'));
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

    /* ---------- Contato ---------- */
    function initContact() {
        const form = $('[data-contact]');
        if (!form) return;
        const params = new URLSearchParams(location.search);
        const produto = findProduct(params.get('produto'));
        const assunto = $('#assunto', form);
        const veiculo = $('#veiculo', form);
        const msg = $('#mensagem', form);

        if (produto) {
            assunto.value = 'Compra de produto';
            msg.value = `Olá! Tenho uma dúvida sobre o ${produto.nome}. `;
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

        liveValidation(form);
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

    /* ---------- API compartilhada (checkout.js) ---------- */
    window.NR = {
        $, $$, esc, money, onlyDigits, plural, reduceMotion,
        cart, findProduct, productUrl, productMedia, pixPrice, installments, installmentText, quoteShipping,
        validate, liveValidation, setFieldError, initMasks, isCPF,
        toast, openDrawer, closeDrawer, qtyControl
    };

    /* ---------- Início ---------- */
    renderHeader();
    renderFooter();
    initNav();
    initAddToCart();
    buildDrawer();
    initGauge();
    initTrust();
    initProductPage();
    initCatalog();
    fillPrices();
    fillStore();
    fillIllustrations();
    toggleInstagram();
    initCounters();
    initDatalog();
    initLive();
    initTilt();
    initInstagram();
    initDownloads();
    initChecker();
    initContact();
    initMasks();
    initBackToTop();
    initReveal();
    document.documentElement.classList.add('js-ready');
})();
