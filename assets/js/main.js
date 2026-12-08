/* =========================================================================
   Nucleo Racing — comportamento do site
   Depende de data.js e consent.js (carregados antes).
   Expõe window.NR para o checkout.js.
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
    const icon = (name, cls = '') => `<i class="i i-${name}${cls ? ' ' + cls : ''}" aria-hidden="true"></i>`;
    const consentHas = (cat) => !!(window.NRConsent && window.NRConsent.has(cat));

    const instagramUrl = `https://www.instagram.com/${SITE.instagram}/`;
    const whatsappUrl = (text) => SITE.whatsapp
        ? `https://wa.me/${SITE.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ''}`
        : '';
    const privacyEmail = () => SITE.emailPrivacidade || SITE.email;
    const DATE = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
    const fmtDate = (iso) => (iso ? DATE.format(new Date(`${iso}T12:00:00`)) : '');

    /* ---------- Preço, parcelas e frete ---------- */
    const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    const money = (v) => BRL.format(Math.round(v * 100) / 100);
    const moneyShort = (v) => money(v).replace(',00', '');
    const findProduct = (id) => PRODUCTS.find((p) => p.id === id);
    const productUrl = (p) => `produto.html?id=${encodeURIComponent(p.id)}`;
    const catName = (k) => (CATEGORIES[k] ? CATEGORIES[k].nome : '');
    const catUrl = (k) => (CATEGORIES[k] ? CATEGORIES[k].pagina : 'produtos.html');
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

    /* ---------- Variações de produto (visuais) ---------- */
    const groupsOf = (p) => (p && p.opcoes) || [];
    const hasOptions = (p) => groupsOf(p).length > 0;
    const optValue = (p, gid, vid) => {
        const g = groupsOf(p).find((x) => x.id === gid);
        return g ? g.valores.find((v) => v.id === vid) : null;
    };
    function normOpts(p, opts) {
        const out = {};
        groupsOf(p).forEach((g) => {
            const v = opts && g.valores.find((x) => x.id === opts[g.id]);
            out[g.id] = (v || g.valores[0]).id;
        });
        return out;
    }
    const unitPrice = (p, opts) => p.preco + groupsOf(p).reduce((s, g) => {
        const v = g.valores.find((x) => x.id === (opts || {})[g.id]);
        return s + ((v && v.acrescimo) || 0);
    }, 0);
    const optsLabel = (p, opts) => groupsOf(p).map((g) => {
        const v = optValue(p, g.id, (opts || {})[g.id]);
        return v ? `${g.nome}: ${v.nome}` : '';
    }).filter(Boolean).join(' · ');
    const itemKey = (id, opts) => {
        const keys = Object.keys(opts || {}).sort();
        return keys.length ? `${id}|${keys.map((k) => `${k}=${opts[k]}`).join('&')}` : id;
    };
    const hasExtras = (p) => groupsOf(p).some((g) => g.valores.some((v) => v.acrescimo > 0));
    const frameOf = (p, opts) => { const v = optValue(p, 'moldura', opts && opts.moldura); return v && v.cor; };

    /* ---------- Carrinho (localStorage, sincroniza entre abas) ---------- */
    const CART_KEY = 'nr-cart-v2';
    const OLD_CART_KEY = 'nr-cart-v1';
    const MAX_QTY = STORE.qtdMaximaPorItem || 10;
    const clampQty = (n) => Math.max(0, Math.min(MAX_QTY, Math.floor(Number(n) || 0)));

    const cart = (() => {
        const subs = new Set();
        const sanitize = (list) => (Array.isArray(list) ? list : [])
            .filter((i) => i && findProduct(i.id) && clampQty(i.qty) > 0)
            .map((i) => {
                const p = findProduct(i.id);
                const opts = normOpts(p, i.opts);
                return { key: itemKey(i.id, opts), id: i.id, opts, qty: clampQty(i.qty) };
            })
            .filter((i, n, arr) => arr.findIndex((x) => x.key === i.key) === n);
        const read = () => {
            try {
                const raw = localStorage.getItem(CART_KEY);
                if (raw) return sanitize(JSON.parse(raw));
                // Migra o carrinho da versão anterior (sem variações)
                const old = localStorage.getItem(OLD_CART_KEY);
                if (old) {
                    const migrated = sanitize(JSON.parse(old));
                    localStorage.setItem(CART_KEY, JSON.stringify(migrated));
                    localStorage.removeItem(OLD_CART_KEY);
                    return migrated;
                }
            } catch (e) { /* modo privado ou dado corrompido */ }
            return [];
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
            get items() {
                return items.map((i) => {
                    const product = findProduct(i.id);
                    return { ...i, product, unit: unitPrice(product, i.opts), label: optsLabel(product, i.opts) };
                });
            },
            count: () => items.reduce((n, i) => n + i.qty, 0),
            subtotal: () => items.reduce((s, i) => s + unitPrice(findProduct(i.id), i.opts) * i.qty, 0),
            qtyOf: (key) => (items.find((i) => i.key === key) || {}).qty || 0,
            has: (id) => items.some((i) => i.id === id),
            /* Retorna quantas unidades foram de fato adicionadas (0 se bateu no limite). */
            add(id, qty = 1, opts) {
                const p = findProduct(id);
                if (!p) return 0;
                const o = normOpts(p, opts);
                const key = itemKey(id, o);
                const it = items.find((i) => i.key === key);
                const before = it ? it.qty : 0;
                const next = clampQty(before + qty);
                if (next === before) return 0;
                if (it) it.qty = next; else items.push({ key, id, opts: o, qty: next });
                save({ type: 'add', key });
                return next - before;
            },
            set(key, qty) {
                const it = items.find((i) => i.key === key);
                if (!it) return;
                const q = clampQty(qty);
                if (!q) { api.remove(key); return; }
                it.qty = q;
                save({ type: 'set', key });
            },
            remove(key) {
                const index = items.findIndex((i) => i.key === key);
                if (index < 0) return null;
                const [item] = items.splice(index, 1);
                save({ type: 'remove', key });
                return { item, index };
            },
            restore(snap) {
                if (!snap || items.some((i) => i.key === snap.item.key)) return;
                items.splice(Math.min(snap.index, items.length), 0, snap.item);
                save({ type: 'restore', key: snap.item.key });
            },
            clear() { items = []; save({ type: 'clear' }); },
            subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }
        };
        return api;
    })();

    /* ---------- Preferências do visitante (só com consentimento) ----------
       Sem a categoria "preferências", tudo fica só na memória desta página. */
    const PREFS_KEY = 'nr-prefs';
    const prefs = (() => {
        let mem = {};
        const allowed = () => consentHas('preferencias');
        const read = () => {
            if (!allowed()) return mem;
            try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch (e) { return {}; }
        };
        const write = (d) => {
            mem = d;
            if (!allowed()) return;
            try { localStorage.setItem(PREFS_KEY, JSON.stringify(d)); } catch (e) { /* ignore */ }
        };
        document.addEventListener('nr:consent', () => { if (allowed()) write({ ...mem, ...read() }); });
        return {
            get: (k) => read()[k],
            set: (k, v) => { const d = read(); d[k] = v; write(d); }
        };
    })();

    function rememberViewed(id) {
        const list = (prefs.get('vistos') || []).filter((x) => x !== id && findProduct(x));
        list.unshift(id);
        prefs.set('vistos', list.slice(0, 8));
    }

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
        if (input.type === 'checkbox') return input.required && !input.checked ? (input.dataset.msg || 'Marque esta opção para continuar.') : '';
        const v = input.value.trim();
        if (input.required && !v) return input.dataset.msg || 'Preencha este campo.';
        if (!v) return '';
        if (input.type === 'email' && !input.checkValidity()) return 'Digite um e-mail válido, como nome@email.com.';
        const rule = RULES[input.dataset.validate];
        if (rule && !rule[0](v)) return rule[1];
        return '';
    }
    function setFieldError(input, msg) {
        const field = input.closest('.field, .check');
        const err = field && $('.field-error', field);
        if (field) field.classList.toggle('has-error', !!msg);
        input.setAttribute('aria-invalid', msg ? 'true' : 'false');
        if (err) {
            err.textContent = msg;
            if (!err.id) err.id = `err-${Math.random().toString(36).slice(2, 9)}`;
            if (msg) input.setAttribute('aria-describedby', err.id); else input.removeAttribute('aria-describedby');
        }
    }
    function validate(form) {
        let firstBad = null;
        $$('input, select, textarea', form).forEach((input) => {
            if (input.type === 'radio' || (input.type === 'checkbox' && !input.required) || input.disabled || input.closest('[hidden]')) return;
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
                const f = el.closest('.field, .check');
                if (f && f.classList.contains('has-error') && !fieldMessage(el)) setFieldError(el, '');
            };
            el.addEventListener('input', check);
            el.addEventListener('change', check);
            el.addEventListener('blur', () => { if (el.value.trim() && el.type !== 'radio' && el.type !== 'checkbox') setFieldError(el, fieldMessage(el)); });
        });
    }

    /* ---------- Ilustrações de produto (sem foto real) ---------- */
    let svgUid = 0;
    const SHADOW = '<ellipse cx="120" cy="196" rx="92" ry="7" fill="#15181D" opacity="0.10"/>';
    function shade(hex, amt) {
        const n = parseInt(String(hex).replace('#', ''), 16);
        if (Number.isNaN(n)) return hex;
        const f = (c) => Math.max(0, Math.min(255, Math.round(c + (amt > 0 ? (255 - c) * amt : c * amt))));
        return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => f(c).toString(16).padStart(2, '0')).join('')}`;
    }
    const LED = (x, y, w, c) => `<rect x="${x}" y="${y}" width="${w}" height="4" rx="1" fill="${c}"/>`;
    function screenRpm(lit) {
        const colors = ['#3DDC84', '#3DDC84', '#3DDC84', '#FFB020', '#FFB020', '#FF2A30', '#FF2A30', '#FF2A30', '#FF2A30'];
        return colors.map((c, i) => LED(50 + i * 15, 74, 12, i < lit ? c : '#15181C')).join('');
    }
    const SCREENS = {
        display: () => `${screenRpm(5)}
            <text x="50" y="122" font-family="Archivo, sans-serif" font-stretch="112%" font-weight="700" font-size="36" fill="#fff" letter-spacing="-1">5420</text>
            <text x="182" y="122" text-anchor="end" font-family="Archivo, sans-serif" font-weight="700" font-size="30" fill="#fff">3</text>
            <rect x="50" y="132" width="132" height="3" rx="1.5" fill="#15181C"/><rect x="50" y="132" width="92" height="3" rx="1.5" fill="#fff"/>
            <g font-family="Archivo, sans-serif" font-size="9" fill="#7D8691"><text x="50" y="152">1.12 bar</text><text x="100" y="152">91 °C</text><text x="142" y="152">96 km/h</text></g>`,
        'display-boost': () => `<text x="50" y="80" font-family="Archivo, sans-serif" font-size="9" font-weight="600" fill="#7D8691" letter-spacing="1">BOOST</text>
            <text x="50" y="122" font-family="Archivo, sans-serif" font-stretch="112%" font-weight="700" font-size="38" fill="#FFB020" letter-spacing="-1">1.42</text>
            <text x="136" y="122" font-family="Archivo, sans-serif" font-size="11" fill="#7D8691">bar</text>
            <rect x="50" y="132" width="132" height="3" rx="1.5" fill="#15181C"/><rect x="50" y="132" width="62" height="3" rx="1.5" fill="#FFB020"/>
            <g font-family="Archivo, sans-serif" font-size="9" fill="#7D8691"><text x="50" y="152">Pico 1.51 bar</text><text x="128" y="152">5180 rpm</text></g>`,
        'display-shift': () => `${screenRpm(9)}
            <text x="50" y="122" font-family="Archivo, sans-serif" font-stretch="112%" font-weight="700" font-size="36" fill="#FF2A30" letter-spacing="-1">6800</text>
            <text x="182" y="122" text-anchor="end" font-family="Archivo, sans-serif" font-weight="700" font-size="30" fill="#fff">4</text>
            <rect x="50" y="132" width="132" height="3" rx="1.5" fill="#FF2A30"/>
            <text x="50" y="152" font-family="Archivo, sans-serif" font-size="9" font-weight="700" fill="#FF2A30" letter-spacing="1.5">TROQUE A MARCHA</text>`
    };
    function displaySvg(u, screen, frame) {
        const base = frame || '#23272D';
        return `<svg viewBox="0 0 240 210" aria-hidden="true" focusable="false">${SHADOW}
            <defs><linearGradient id="gD${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(base, 0.16)}"/><stop offset="1" stop-color="${shade(base, -0.38)}"/></linearGradient></defs>
            <rect x="28" y="52" width="184" height="124" rx="14" fill="url(#gD${u})"/>
            <rect x="38" y="62" width="164" height="104" rx="7" fill="#050607"/>
            ${(SCREENS[screen] || SCREENS.display)()}
            <rect x="104" y="176" width="32" height="14" fill="#1B1F24"/></svg>`;
    }
    const ILLUSTRATIONS = {
        display: (u, o) => displaySvg(u, 'display', o.frame),
        'display-boost': (u, o) => displaySvg(u, 'display-boost', o.frame),
        'display-shift': (u, o) => displaySvg(u, 'display-shift', o.frame),
        cabo: () => `<svg viewBox="0 0 240 210" aria-hidden="true" focusable="false">${SHADOW}
            <path d="M78 120 C 110 40, 150 190, 186 104" fill="none" stroke="#1B1F24" stroke-width="7" stroke-linecap="round"/>
            <path d="M24 98 h46 a8 8 0 0 1 8 8 v28 a8 8 0 0 1 -8 8 h-46 l-8 -22 z" fill="#2A2F36"/>
            <path d="M26 104 h40 a4 4 0 0 1 4 4 v24 a4 4 0 0 1 -4 4 h-40 l-6 -16 z" fill="#15181D"/>
            <g fill="#C9A227"><rect x="30" y="112" width="4" height="7" rx="1"/><rect x="38" y="112" width="4" height="7" rx="1"/><rect x="46" y="112" width="4" height="7" rx="1"/><rect x="54" y="112" width="4" height="7" rx="1"/><rect x="34" y="123" width="4" height="7" rx="1"/><rect x="42" y="123" width="4" height="7" rx="1"/><rect x="50" y="123" width="4" height="7" rx="1"/><rect x="58" y="123" width="4" height="7" rx="1"/></g>
            <rect x="180" y="92" width="38" height="24" rx="5" fill="#2A2F36"/><rect x="214" y="97" width="10" height="14" rx="2" fill="#8A929C"/></svg>`,
        sensor: () => `<svg viewBox="0 0 240 210" aria-hidden="true" focusable="false">${SHADOW}
            <rect x="84" y="54" width="72" height="62" rx="10" fill="#2A2F36"/><rect x="84" y="54" width="72" height="22" rx="10" fill="#363C45"/>
            <circle cx="120" cy="92" r="12" fill="#15181D"/><circle cx="120" cy="92" r="4" fill="#D7141A"/>
            <rect x="108" y="116" width="24" height="18" fill="#8A929C"/><rect x="112" y="134" width="16" height="30" rx="2" fill="#A8AFB8"/>
            <g stroke="#8A929C" stroke-width="2"><line x1="112" y1="142" x2="128" y2="142"/><line x1="112" y1="150" x2="128" y2="150"/><line x1="112" y1="158" x2="128" y2="158"/></g>
            <path d="M156 84 C 186 84, 186 132, 214 132" fill="none" stroke="#1B1F24" stroke-width="6" stroke-linecap="round"/></svg>`,
        kit: (u, o) => {
            const base = o.frame || '#23272D';
            return `<svg viewBox="0 0 240 210" aria-hidden="true" focusable="false">${SHADOW}
            <defs><linearGradient id="gK${u}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(base, 0.12)}"/><stop offset="1" stop-color="${shade(base, -0.3)}"/></linearGradient></defs>
            <path d="M150 150 C 170 110, 196 176, 212 120" fill="none" stroke="#1B1F24" stroke-width="6" stroke-linecap="round"/>
            <path d="M136 140 h34 a6 6 0 0 1 6 6 v20 a6 6 0 0 1 -6 6 h-34 l-6 -16 z" fill="#2A2F36"/>
            <rect x="18" y="40" width="150" height="100" rx="12" fill="url(#gK${u})"/><rect x="26" y="48" width="134" height="84" rx="6" fill="#050607"/>
            <g>${LED(36, 58, 10, '#3DDC84')}${LED(49, 58, 10, '#3DDC84')}${LED(62, 58, 10, '#3DDC84')}${LED(75, 58, 10, '#FFB020')}</g>
            <text x="36" y="100" font-family="Archivo, sans-serif" font-weight="700" font-size="30" fill="#fff" letter-spacing="-1">4180</text>
            <rect x="36" y="110" width="110" height="3" rx="1.5" fill="#15181C"/><rect x="36" y="110" width="62" height="3" rx="1.5" fill="#fff"/>
            <path d="M70 140 v26 h46 v-26" fill="none" stroke="#8A929C" stroke-width="5" stroke-linejoin="round"/></svg>`;
        }
    };
    const illustration = (name, o = {}) => (ILLUSTRATIONS[name] || ILLUSTRATIONS.display)(++svgUid, o);

    function productMedia(p, { eager = false, opts = null, screen = null } = {}) {
        const img = (p.imagens || [])[0];
        return img
            ? `<img src="${esc(img)}" alt="${esc(p.nome)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" width="800" height="800">`
            : illustration(screen || p.ilustracao, { frame: frameOf(p, opts) });
    }

    function priceBlock(p, { size = '', opts = null, from = false } = {}) {
        const now = unitPrice(p, opts || normOpts(p));
        const old = p.precoDe > now ? `<s class="price-old"><span class="visually-hidden">De </span>${money(p.precoDe)}</s>` : '';
        const terms = installmentText(now);
        return `<div class="price${size ? ` price--${size}` : ''}" data-price-block>
            ${from ? '<span class="price-from">A partir de</span>' : ''}
            ${old}<strong class="price-now" data-price-now>${old ? '<span class="visually-hidden">Por </span>' : ''}${money(now)}</strong>
            <span class="price-terms" data-price-terms>${terms}</span>
        </div>`;
    }

    /* ---------- Header ---------- */
    const NAV = [
        { id: 'inicio', label: 'Início', href: 'index.html' },
        {
            id: 'produtos', label: 'Produtos', children: [
                { id: 'produtos', label: 'Todos os produtos', href: 'produtos.html', desc: 'Mostrador, kits e acessórios' },
                ...Object.entries(CATEGORIES).map(([k, c]) => ({ id: k, label: c.nome, href: c.pagina, desc: c.desc }))
            ]
        },
        { id: 'compatibilidade', label: 'Compatibilidade', href: 'compatibilidade.html' },
        { id: 'download', label: 'Download', href: 'download.html' },
        { id: 'blog', label: 'Blog', href: 'blog.html' },
        { id: 'quem-somos', label: 'Quem somos', href: 'quem-somos.html' },
        { id: 'contato', label: 'Contato', href: 'contato.html' }
    ];
    const activeId = page === 'produto' ? 'produtos' : page === 'artigo' ? 'blog' : page;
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
                <span class="header-secure">${icon('lock')}<span>Ambiente seguro</span></span>
                <a class="header-back" href="produtos.html">${icon('arrow-left')}<span>Continuar comprando</span></a>
            </div>`;
            return;
        }

        // Barra de avisos acima do header (rola junto com a página)
        const notes = [
            STORE.freteGratisAcima > 0 && ['truck-fast', `Frete grátis acima de ${moneyShort(STORE.freteGratisAcima)}`],
            STORE.descontoPix && ['bolt', `${STORE.descontoPix}% de desconto no Pix`],
            STORE.parcelasSemJuros > 1 && ['credit-card', `Até ${STORE.parcelasSemJuros}x sem juros no cartão`],
            STORE.diasArrependimento && ['rotate-left', `${STORE.diasArrependimento} dias para desistir da compra`]
        ].filter(Boolean);
        if (notes.length) {
            const bar = document.createElement('aside');
            bar.className = 'announce';
            bar.setAttribute('aria-label', 'Vantagens da loja');
            bar.innerHTML = `<div class="container"><ul>${notes.map(([ic, t], n) =>
                `<li class="${n === 0 ? 'is-on' : ''}">${icon(ic)}${esc(t)}</li>`).join('')}</ul></div>`;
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
        const featured = PRODUCTS.filter((p) => p.categoria === 'mostradores').slice(0, 2);
        const items = NAV.map((item) => {
            const n = i++;
            if (!item.children) return `<li style="--i:${n}"><a href="${item.href}"${current(item.id)}>${item.label}</a></li>`;
            const active = item.children.some((c) => c.id === activeId);
            return `<li class="nav-dropdown${active ? ' is-active' : ''}" style="--i:${n}">
                <button type="button" aria-expanded="false" aria-controls="menu-${item.id}">${item.label} ${icon('chevron-down')}</button>
                <div class="dropdown-panel" id="menu-${item.id}">
                    <ul class="mega-links">
                        ${item.children.map((c) => `<li><a href="${c.href}"${current(c.id)}><span>${c.label}</span><small>${c.desc}</small></a></li>`).join('')}
                    </ul>
                    <div class="mega-products" aria-label="Destaques">
                        ${featured.map((p) => `<a class="mega-product" href="${productUrl(p)}">
                            <span class="mega-product-media">${productMedia(p)}</span>
                            <span class="mega-product-info">${p.badge ? `<em>${esc(p.badge)}</em>` : ''}<strong>${esc(p.nome)}</strong><small>${hasExtras(p) ? 'A partir de ' : ''}${money(p.preco)}</small></span>
                        </a>`).join('')}
                    </div>
                </div>
            </li>`;
        }).join('');

        const wa = whatsappUrl();
        el.innerHTML = `
            <div class="container">
                ${BRAND}
                <nav class="site-nav" id="site-nav" aria-label="Principal">
                    <ul class="nav-list">${items}</ul>
                    <div class="nav-mobile-extra">
                        <a class="btn btn--block btn--lg" href="produto.html?id=r128t">Comprar o R128T ${icon('arrow-right')}</a>
                        <ul class="nav-contact">
                            ${wa ? `<li><a href="${wa}" target="_blank" rel="noopener">${icon('whatsapp')}WhatsApp</a></li>` : ''}
                            ${SITE.email ? `<li><a href="mailto:${esc(SITE.email)}">${icon('envelope')}${esc(SITE.email)}</a></li>` : ''}
                            <li><a href="${instagramUrl}" target="_blank" rel="noopener">${icon('instagram')}@${esc(SITE.instagram)}</a></li>
                        </ul>
                        <p class="nav-legal"><a href="politica-de-privacidade.html">Privacidade</a><a href="termos-de-uso.html">Termos de uso</a><a href="trocas-e-garantia.html">Trocas e garantia</a></p>
                    </div>
                </nav>
                <div class="header-actions">
                    <a class="icon-btn hide-md" href="${instagramUrl}" target="_blank" rel="noopener" aria-label="Instagram da Nucleo Racing (abre em nova aba)">${icon('instagram')}</a>
                    <button class="icon-btn cart-btn" type="button" data-cart-open aria-label="Abrir carrinho" aria-haspopup="dialog">
                        ${icon('bag-shopping')}<span class="cart-count" data-cart-count hidden>0</span>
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
        const mobile = window.matchMedia('(max-width: 960px)');

        const setMenu = (open) => {
            // O menu começa logo abaixo do header, onde quer que ele esteja (a barra de avisos pode estar visível)
            if (open) nav.style.setProperty('--nav-top', `${Math.max(0, header.getBoundingClientRect().bottom)}px`);
            nav.classList.toggle('is-open', open);
            document.documentElement.classList.toggle('nav-open', open);
            toggle.setAttribute('aria-expanded', String(open));
            toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
        };
        toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
        nav.addEventListener('click', (e) => { if (e.target.closest('a') && mobile.matches) setMenu(false); });

        // Mantém o foco dentro do menu aberto no celular
        document.addEventListener('keydown', (e) => {
            if (!nav.classList.contains('is-open')) return;
            if (e.key === 'Escape') { setMenu(false); toggle.focus(); return; }
            if (e.key !== 'Tab') return;
            const f = [toggle, ...$$('a[href], button:not([disabled])', nav).filter((x) => x.offsetParent !== null)];
            const first = f[0], last = f[f.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        });

        const desktopHover = window.matchMedia('(min-width: 961px) and (hover: hover)');
        $$('.nav-dropdown', header).forEach((dd) => {
            const btn = $('button', dd);
            const panel = $('.dropdown-panel', dd);
            let hoverTimer, byHover = false;
            const set = (open) => { btn.setAttribute('aria-expanded', String(open)); panel.classList.toggle('is-open', open); if (!open) byHover = false; };
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = btn.getAttribute('aria-expanded') === 'true';
                // Aberto pelo mouse: o clique mantém aberto (em vez de fechar logo após abrir)
                if (isOpen && byHover) { byHover = false; return; }
                set(!isOpen);
            });
            document.addEventListener('click', (e) => { if (!dd.contains(e.target)) set(false); });
            dd.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel.classList.contains('is-open')) { e.stopPropagation(); set(false); btn.focus(); } });
            dd.addEventListener('focusout', (e) => { if (!mobile.matches && !dd.contains(e.relatedTarget)) set(false); });
            dd.addEventListener('mouseenter', () => {
                if (!desktopHover.matches) return;
                clearTimeout(hoverTimer);
                if (btn.getAttribute('aria-expanded') !== 'true') { set(true); byHover = true; }
            });
            dd.addEventListener('mouseleave', () => { if (desktopHover.matches) hoverTimer = setTimeout(() => set(false), 160); });
        });

        mobile.addEventListener('change', () => { if (!mobile.matches) setMenu(false); });
    }

    /* ---------- Footer ---------- */
    function companyLine() {
        const e = SITE.empresa || {};
        return [e.razaoSocial, e.cnpj && `CNPJ ${e.cnpj}`, [e.endereco, e.cidadeUf, e.cep && `CEP ${e.cep}`].filter(Boolean).join(', ')]
            .filter(Boolean).map(esc).join(' · ');
    }

    function renderFooter() {
        const el = $('[data-component="footer"]');
        if (!el) return;
        el.className = 'site-footer';
        const year = new Date().getFullYear();
        const company = companyLine();

        if (isCheckout) {
            el.classList.add('site-footer--min');
            el.innerHTML = `<div class="container footer-bottom">
                <span>© ${year} Nucleo Racing${company ? ` · ${company}` : ''}</span>
                <nav class="footer-legal" aria-label="Políticas">
                    <a href="termos-de-uso.html" target="_blank" rel="noopener">Termos de uso</a>
                    <a href="politica-de-privacidade.html" target="_blank" rel="noopener">Privacidade</a>
                    <a href="trocas-e-garantia.html" target="_blank" rel="noopener">Trocas e garantia</a>
                    <a href="contato.html?assunto=${encodeURIComponent('Compra de produto')}">Ajuda com o pedido</a>
                </nav>
            </div>`;
            return;
        }

        const wa = whatsappUrl();
        const col = (title, links) => `<details class="footer-col" open>
            <summary><h2>${title}</h2>${icon('chevron-down')}</summary>
            <ul>${links.join('')}</ul>
        </details>`;
        el.innerHTML = `
            <div class="container">
                <div class="footer-grid">
                    <div class="footer-brand">
                        ${BRAND}
                        <p>Mostradores digitais OBD2 desenvolvidos no Brasil, para a rua e para a pista.</p>
                        <ul class="footer-social" aria-label="Redes e canais">
                            <li><a href="${instagramUrl}" target="_blank" rel="noopener" aria-label="Instagram">${icon('instagram')}</a></li>
                            ${wa ? `<li><a href="${wa}" target="_blank" rel="noopener" aria-label="WhatsApp">${icon('whatsapp')}</a></li>` : ''}
                            ${SITE.email ? `<li><a href="mailto:${esc(SITE.email)}" aria-label="E-mail">${icon('envelope')}</a></li>` : ''}
                        </ul>
                        ${SITE.atendimento ? `<p class="footer-hours">${icon('clock')}<span>Atendimento: ${esc(SITE.atendimento)}</span></p>` : ''}
                    </div>
                    ${col('Loja', [
                        '<li><a href="produtos.html">Todos os produtos</a></li>',
                        ...Object.values(CATEGORIES).map((c) => `<li><a href="${c.pagina}">${esc(c.nome)}</a></li>`),
                        '<li><a href="#" data-cart-open>Carrinho</a></li>'
                    ])}
                    ${col('Suporte', [
                        '<li><a href="compatibilidade.html">Compatibilidade</a></li>',
                        '<li><a href="download.html">Download e NucleoConnect</a></li>',
                        '<li><a href="blog.html">Guias</a></li>',
                        '<li><a href="trocas-e-garantia.html">Trocas e garantia</a></li>',
                        '<li><a href="contato.html">Contato</a></li>'
                    ])}
                    ${col('Institucional', [
                        '<li><a href="quem-somos.html">Quem somos</a></li>',
                        '<li><a href="politica-de-privacidade.html">Política de privacidade</a></li>',
                        '<li><a href="termos-de-uso.html">Termos de uso</a></li>',
                        '<li><a href="politica-de-cookies.html">Política de cookies</a></li>',
                        '<li><button type="button" class="footer-link-btn" data-cookie-prefs>Preferências de cookies</button></li>'
                    ])}
                </div>
                <div class="footer-meta">
                    <div class="pay-methods" role="list" aria-label="Formas de pagamento">
                        <span role="listitem">${icon('pix')}Pix</span>
                        <span role="listitem">${icon('credit-card')}Cartão de crédito</span>
                        <span role="listitem">${icon('barcode')}Boleto</span>
                    </div>
                    <p class="footer-secure">${icon('lock')}Navegação protegida por HTTPS. Nunca pedimos dados de cartão por e-mail ou WhatsApp.</p>
                </div>
                <div class="footer-bottom">
                    <span>© ${year} Nucleo Racing. Todos os direitos reservados.${company ? `<br>${company}` : ''}</span>
                    <span>Desenvolvido no Brasil</span>
                </div>
            </div>`;

        // Colunas viram acordeão no celular
        const mq = window.matchMedia('(max-width: 720px)');
        const sync = () => $$('.footer-col', el).forEach((d) => { d.open = !mq.matches; });
        sync();
        mq.addEventListener('change', sync);
        $$('.footer-col > summary', el).forEach((s) => s.addEventListener('click', (e) => { if (!mq.matches) e.preventDefault(); }));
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
        const ic = opts.icon || (opts.type === 'warn' ? 'triangle-exclamation' : opts.type === 'ok' ? 'circle-check' : 'circle-info');
        el.className = `toast${opts.type ? ` toast--${opts.type}` : ''}`;
        el.innerHTML = `${icon(ic)}<span>${esc(msg)}</span>${opts.action ? `<button type="button" class="toast-action">${esc(opts.action.label)}</button>` : ''}`;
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
    document.addEventListener('nr:consent', () => toast('Preferências de cookies salvas.', { type: 'ok', icon: 'cookie-bite', duration: 3000 }));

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

    /* ---------- Seletor de variações ---------- */
    let pickerUid = 0;
    function variantPicker(container, p, opts, onChange) {
        const uid = ++pickerUid;
        container.innerHTML = groupsOf(p).map((g) => {
            const cur = optValue(p, g.id, opts[g.id]);
            const isColor = g.tipo === 'cor';
            const values = g.valores.map((v) => {
                const extra = v.acrescimo > 0 ? `+ ${money(v.acrescimo)}` : '';
                const checked = v.id === opts[g.id] ? 'checked' : '';
                const name = `opt-${uid}-${g.id}`;
                return isColor
                    ? `<label class="swatch" title="${esc(v.nome)}${extra ? ` (${extra})` : ''}">
                        <input type="radio" name="${name}" value="${esc(v.id)}" ${checked}>
                        <span class="swatch-dot" style="--sw:${esc(v.cor)}" aria-hidden="true"></span>
                        <span class="visually-hidden">${esc(v.nome)}${extra ? `, ${extra}` : ''}</span>
                    </label>`
                    : `<label class="opt-btn">
                        <input type="radio" name="${name}" value="${esc(v.id)}" ${checked}>
                        <span class="opt-btn-body"><strong>${esc(v.nome)}</strong>${v.desc ? `<small>${esc(v.desc)}</small>` : ''}${extra ? `<em>${extra}</em>` : ''}</span>
                    </label>`;
            }).join('');
            return `<fieldset class="variant" data-group="${esc(g.id)}">
                <legend>${esc(g.nome)}: <strong data-variant-label>${esc(cur ? cur.nome : '')}</strong></legend>
                <div class="${isColor ? 'swatches' : 'opt-btns'}">${values}</div>
            </fieldset>`;
        }).join('');
        container.addEventListener('change', (e) => {
            const fs = e.target.closest('[data-group]');
            if (!fs || e.target.type !== 'radio') return;
            opts[fs.dataset.group] = e.target.value;
            const v = optValue(p, fs.dataset.group, e.target.value);
            $('[data-variant-label]', fs).textContent = v ? v.nome : '';
            onChange({ ...opts });
        });
    }

    /* ---------- Catálogo ---------- */
    function swatchPreview(p) {
        const g = groupsOf(p).find((x) => x.tipo === 'cor');
        if (!g) return '';
        return `<span class="card-swatches" aria-label="${g.valores.length} cores de moldura">${g.valores.map((v) =>
            `<span style="--sw:${esc(v.cor)}" title="${esc(v.nome)}"></span>`).join('')}</span>`;
    }

    function productCard(p, i = 0) {
        const url = productUrl(p);
        const action = hasOptions(p)
            ? `<button type="button" class="btn btn--sm btn--block add-btn" data-quick="${esc(p.id)}" aria-label="Escolher opções: ${esc(p.nome)}" aria-haspopup="dialog">
                ${icon('sliders')}<span>Escolher<span class="hide-sm"> opções</span></span></button>`
            : `<button type="button" class="btn btn--sm btn--block add-btn" data-add="${esc(p.id)}" aria-label="Adicionar ao carrinho: ${esc(p.nome)}">
                ${icon('plus')}<span>Adicionar<span class="hide-sm"> ao carrinho</span></span></button>`;
        return `<article class="product-card" style="--i:${i}">
            <a class="product-media" href="${url}" tabindex="-1" aria-hidden="true">
                ${productMedia(p)}${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ''}
                <span class="product-peek">Ver detalhes</span>
            </a>
            <div class="product-body">
                <div class="product-top">
                    <p class="product-cat">${esc(catName(p.categoria))}</p>
                    ${swatchPreview(p)}
                </div>
                <h3><a href="${url}">${esc(p.nome)}</a></h3>
                <p class="product-desc">${esc(p.resumo || p.descricao)}</p>
                <div class="product-buy">
                    ${priceBlock(p, { from: hasExtras(p) })}
                    ${action}
                </div>
            </div>
        </article>`;
    }

    const SORTS = {
        relevancia: ['Relevância', null],
        'menor-preco': ['Menor preço', (a, b) => a.preco - b.preco],
        'maior-preco': ['Maior preço', (a, b) => b.preco - a.preco],
        nome: ['Nome (A–Z)', (a, b) => a.nome.localeCompare(b.nome, 'pt-BR')]
    };

    function initCatalog() {
        $$('[data-products]').forEach((grid) => {
            const mode = grid.dataset.products; // all | mostradores | acessorios | featured | related | viewed
            const filters = mode === 'all' ? $('[data-filters]') : null;
            const sortSel = mode === 'all' ? $('[data-sort]') : null;
            const countEl = mode === 'all' ? $('[data-catalog-count]') : null;
            const params = new URLSearchParams(location.search);
            let cat = mode === 'all' ? (CATEGORIES[params.get('categoria')] ? params.get('categoria') : 'all') : mode;
            let sort = SORTS[params.get('ordem')] ? params.get('ordem') : 'relevancia';

            const list = () => {
                let out = PRODUCTS.slice();
                if (mode === 'featured') out = out.slice(0, 4);
                else if (mode === 'related') {
                    const ex = grid.dataset.exclude;
                    const self = findProduct(ex);
                    out = out.filter((p) => p.id !== ex)
                        .sort((a, b) => (self && b.categoria !== self.categoria) - (self && a.categoria !== self.categoria))
                        .slice(0, 3);
                } else if (mode === 'viewed') {
                    const ex = grid.dataset.exclude;
                    out = (prefs.get('vistos') || []).filter((id) => id !== ex).map(findProduct).filter(Boolean).slice(0, 4);
                } else if (cat !== 'all') out = out.filter((p) => p.categoria === cat);
                const fn = SORTS[sort][1];
                return fn ? out.sort(fn) : out;
            };

            // Nas páginas de categoria, um card de ajuda completa a grade
            const help = CATEGORIES[mode] ? `<article class="help-card" style="--i:${PRODUCTS.length}">
                <span class="help-icon">${icon('headset')}</span>
                <h3>Não sabe o que escolher?</h3>
                <p>Conte qual é o seu carro e o que você quer acompanhar. A equipe indica o setup certo.</p>
                <ul class="help-list">
                    <li>${icon('check')}Diga o carro, o ano e o motor</li>
                    <li>${icon('check')}Conte o que quer ver no painel</li>
                    <li>${icon('check')}Receba o setup indicado pela equipe</li>
                </ul>
                <div class="help-actions">
                    <a class="btn btn--sm" href="contato.html?assunto=${encodeURIComponent('Compra de produto')}">Falar com o suporte</a>
                    <a class="arrow-link" href="compatibilidade.html">Verificar compatibilidade ${icon('arrow-right')}</a>
                </div>
            </article>` : '';

            const draw = (animate) => {
                const items = list();
                if (mode === 'viewed') {
                    const section = grid.closest('[data-viewed-section]');
                    if (section) section.hidden = !items.length;
                }
                grid.innerHTML = items.length
                    ? items.map((p, i) => productCard(p, i)).join('') + help
                    : `<div class="empty-state"><p>Nenhum produto nesta categoria por enquanto.</p><a class="btn btn--outline btn--sm" href="produtos.html">Ver todos os produtos</a></div>`;
                if (countEl) countEl.textContent = plural(items.length, 'produto', 'produtos');
                if (animate && !reduceMotion) $$('.product-card', grid).forEach((c) => c.classList.add('anim-in'));
            };
            const syncUrl = () => {
                const url = new URL(location.href);
                if (cat === 'all') url.searchParams.delete('categoria'); else url.searchParams.set('categoria', cat);
                if (sort === 'relevancia') url.searchParams.delete('ordem'); else url.searchParams.set('ordem', sort);
                history.replaceState(null, '', url);
            };

            if (filters) {
                const opts = [['all', 'Todos'], ...Object.entries(CATEGORIES).map(([k, c]) => [k, c.nome])];
                filters.innerHTML = opts.map(([k, v]) => {
                    const n = k === 'all' ? PRODUCTS.length : PRODUCTS.filter((p) => p.categoria === k).length;
                    return `<button type="button" class="filter-btn" data-cat="${k}" aria-pressed="${k === cat}">${v}<span>${n}</span></button>`;
                }).join('');
                filters.addEventListener('click', (e) => {
                    const btn = e.target.closest('[data-cat]');
                    if (!btn || btn.dataset.cat === cat) return;
                    cat = btn.dataset.cat;
                    $$('[data-cat]', filters).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
                    syncUrl();
                    draw(true);
                });
            }
            if (sortSel) {
                sortSel.innerHTML = Object.entries(SORTS).map(([k, [label]]) => `<option value="${k}"${k === sort ? ' selected' : ''}>${label}</option>`).join('');
                sortSel.addEventListener('change', () => { sort = sortSel.value; syncUrl(); draw(true); });
            }
            draw(false);
        });
    }

    /* Ilustração de produto no HTML: <span data-illustration="display"></span> */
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
        $$('[data-pix-of]').forEach((el) => { const p = findProduct(el.dataset.pixOf); if (p) el.textContent = money(pixPrice(p.preco)); });
    }

    /* Valores da loja e da empresa no texto:
       <span data-store="descontoPix"></span>, <span data-store-money="freteGratisAcima"></span>,
       <span data-site="email"></span>, <span data-company="cnpj"></span>, <time data-legal-date></time> */
    function fillStore() {
        $$('[data-store]').forEach((el) => { if (STORE[el.dataset.store] != null) el.textContent = STORE[el.dataset.store]; });
        $$('[data-store-money]').forEach((el) => { if (STORE[el.dataset.storeMoney] != null) el.textContent = money(STORE[el.dataset.storeMoney]); });
        $$('[data-product-count]').forEach((el) => { el.textContent = PRODUCTS.length; });
        $$('[data-site]').forEach((el) => {
            const k = el.dataset.site;
            const v = k === 'emailPrivacidade' ? privacyEmail() : SITE[k];
            if (!v) { el.closest('[data-site-optional]')?.remove(); return; }
            if (el.tagName === 'A') el.href = k.startsWith('email') ? `mailto:${v}` : el.href;
            el.textContent = v;
        });
        const LABELS = { razaoSocial: 'razão social', cnpj: 'CNPJ', endereco: 'endereço', cidadeUf: 'cidade / UF', cep: 'CEP', encarregado: 'nome do encarregado' };
        $$('[data-company]').forEach((el) => {
            const k = el.dataset.company;
            const v = (SITE.empresa || {})[k];
            if (v) { el.textContent = v; el.classList.remove('placeholder'); }
            else { el.textContent = `[${LABELS[k] || k}]`; el.classList.add('placeholder'); el.title = 'Preencher em assets/js/data.js (SITE.empresa)'; }
        });
        $$('[data-legal-date]').forEach((el) => { el.textContent = fmtDate(LEGAL.atualizadoEm); el.setAttribute('datetime', LEGAL.atualizadoEm); });
        $$('[data-warranty]').forEach((el) => {
            el.textContent = STORE.garantiaMeses > 0
                ? `${STORE.garantiaMeses} meses de garantia (já incluídos os ${STORE.garantiaLegalDias} dias da garantia legal)`
                : `${STORE.garantiaLegalDias} dias de garantia legal`;
        });
        $$('[data-if-warranty]').forEach((el) => { el.hidden = !(STORE.garantiaMeses > 0); });
        $$('[data-if-demo]').forEach((el) => { el.hidden = !!STORE.vendasAtivas; });
    }

    /* Perguntas frequentes sobre a compra, a partir de FAQ_COMPRA */
    function initFaq() {
        const vars = {
            descontoPix: STORE.descontoPix,
            parcelasSemJuros: STORE.parcelasSemJuros,
            freteGratisAcima: money(STORE.freteGratisAcima),
            diasArrependimento: STORE.diasArrependimento
        };
        $$('[data-faq="compra"]').forEach((el) => {
            el.innerHTML = FAQ_COMPRA.map(([q, a]) => `<details>
                <summary>${esc(q)}</summary>
                <p>${a.replace(/\{(\w+)\}/g, (_, k) => esc(vars[k] ?? ''))}</p>
            </details>`).join('');
        });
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
        const items = [
            STORE.descontoPix && ['bolt', `${STORE.descontoPix}% de desconto no Pix`, 'Aprovação na hora'],
            STORE.parcelasSemJuros > 1 && ['credit-card', `Até ${STORE.parcelasSemJuros}x sem juros`, 'No cartão de crédito'],
            STORE.freteGratisAcima > 0 && ['truck-fast', `Frete grátis acima de ${moneyShort(STORE.freteGratisAcima)}`, 'Na entrega econômica'],
            ['screwdriver-wrench', 'Suporte de quem desenvolve', 'Hardware, firmware e app feitos aqui']
        ].filter(Boolean);
        $$('[data-trust]').forEach((el) => {
            el.innerHTML = `<div class="container"><ul>${items.map(([ic, t, s]) =>
                `<li>${icon(ic)}<span><strong>${esc(t)}</strong><small>${esc(s)}</small></span></li>`).join('')}</ul></div>`;
        });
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
        const target = $('.cart-btn') || $('[data-cart-open]');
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
        const ic = $('.i', btn);
        if (!label) return;
        btn.dataset.busy = '1';
        const prev = [label.innerHTML, ic && ic.className];
        btn.classList.add('is-added');
        label.textContent = 'Adicionado';
        if (ic) ic.className = 'i i-check';
        setTimeout(() => {
            btn.classList.remove('is-added');
            label.innerHTML = prev[0];
            if (ic) ic.className = prev[1];
            delete btn.dataset.busy;
        }, 1500);
    }

    const readOpts = (btn) => { try { return JSON.parse(btn.dataset.opts || 'null'); } catch (e) { return null; } };

    function initAddToCart() {
        document.addEventListener('click', (e) => {
            const quick = e.target.closest('[data-quick]');
            if (quick) { openQuickView(quick.dataset.quick); return; }

            const btn = e.target.closest('[data-add]');
            if (!btn) return;
            const id = btn.dataset.add;
            const p = findProduct(id);
            if (!p) return;
            const qty = Math.max(1, parseInt(btn.dataset.qty || '1', 10));
            const opts = readOpts(btn);
            const added = cart.add(id, qty, opts);
            const then = btn.dataset.then;

            if (then === 'checkout') { location.href = 'checkout.html'; return; }
            if (!added) {
                toast(`Você já tem ${MAX_QTY} unidades de ${p.nome} no carrinho, o limite por pedido.`, { type: 'warn' });
                return;
            }
            const scope = btn.closest('.product-card, .pdp, .buy-bar, .quick-view, .upsell');
            let src = null;
            if (scope) {
                src = scope.classList.contains('buy-bar')
                    ? $('.pdp-media svg, .pdp-media img')
                    : $('.product-media svg, .product-media img, .pdp-media svg, .pdp-media img, .qv-media svg, .qv-media img, .upsell-thumb svg', scope);
            }
            flyToCart(src && src.getBoundingClientRect().bottom > 0 ? src : null);
            if (btn.closest('.quick-view')) closeQuickView();
            buttonFeedback(btn);
            if (then === 'drawer') setTimeout(openDrawer, reduceMotion ? 0 : 650);
            else toast(`${p.nome} adicionado ao carrinho.`, { type: 'ok', action: { label: 'Ver carrinho', onClick: openDrawer } });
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
        el.innerHTML = `<button type="button" data-act="dec" aria-label="Diminuir ${esc(label)}">${icon('minus')}</button>
            <output aria-live="polite" aria-label="${esc(label)}">${value}</output>
            <button type="button" data-act="inc" aria-label="Aumentar ${esc(label)}">${icon('plus')}</button>`;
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

    /* ---------- Compra rápida (escolher opções sem sair da página) ---------- */
    let qv, qvFocus;
    function openQuickView(id) {
        const p = findProduct(id);
        if (!p) return;
        if (!qv) {
            qv = document.createElement('dialog');
            qv.className = 'modal quick-view';
            qv.setAttribute('aria-labelledby', 'qv-title');
            document.body.appendChild(qv);
            qv.addEventListener('cancel', (e) => { e.preventDefault(); closeQuickView(); });
            qv.addEventListener('click', (e) => { if (e.target === qv || e.target.closest('[data-qv-close]')) closeQuickView(); });
        }
        let opts = normOpts(p);
        qv.innerHTML = `
            <button type="button" class="icon-btn icon-btn--light qv-close" data-qv-close aria-label="Fechar">${icon('xmark')}</button>
            <div class="qv-grid">
                <div class="qv-media" data-qv-media>${productMedia(p, { opts })}</div>
                <div class="qv-info">
                    <p class="product-cat">${esc(catName(p.categoria))}</p>
                    <h2 id="qv-title">${esc(p.nome)}</h2>
                    <div data-qv-price>${priceBlock(p, { opts })}</div>
                    <div class="variants" data-qv-variants></div>
                    <div class="qv-actions">
                        <div data-qv-qty></div>
                        <button type="button" class="btn btn--lg add-btn" data-add="${esc(p.id)}" data-qty="1" data-then="drawer" data-opts='${esc(JSON.stringify(opts))}'>${icon('bag-shopping')}<span>Adicionar ao carrinho</span></button>
                    </div>
                    <a class="arrow-link qv-more" href="${productUrl(p)}">Ver todos os detalhes ${icon('arrow-right')}</a>
                </div>
            </div>`;
        const addBtn = $('[data-add]', qv);
        variantPicker($('[data-qv-variants]', qv), p, opts, (o) => {
            opts = o;
            addBtn.dataset.opts = JSON.stringify(o);
            $('[data-qv-price]', qv).innerHTML = priceBlock(p, { opts: o });
            $('[data-qv-media]', qv).innerHTML = productMedia(p, { opts: o });
        });
        qtyControl($('[data-qv-qty]', qv), { label: `quantidade de ${p.nome}`, onChange: (v) => { addBtn.dataset.qty = v; } });
        qvFocus = document.activeElement;
        qv.showModal();
        document.documentElement.classList.add('is-locked');
        requestAnimationFrame(() => qv.classList.add('is-open'));
    }
    function closeQuickView() {
        if (!qv || !qv.open) return;
        qv.classList.remove('is-open');
        qv.close();
        if (!(drawer && drawer.open)) document.documentElement.classList.remove('is-locked');
        if (qvFocus && document.contains(qvFocus)) qvFocus.focus();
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
                <button type="button" class="icon-btn icon-btn--light" data-drawer-close aria-label="Fechar carrinho">${icon('xmark')}</button>
            </div>
            ${STORE.vendasAtivas ? '' : `<p class="drawer-demo">${icon('circle-info')}<span><strong>Loja em pré-lançamento.</strong> Monte o pedido à vontade: o checkout é uma demonstração e nenhum valor é cobrado.</span></p>`}
            <div class="free-ship" data-free-ship hidden>
                <p data-free-ship-text></p>
                <div class="progress" aria-hidden="true"><span data-free-ship-bar></span></div>
            </div>
            <ul class="drawer-body" data-cart-list></ul>
            <div class="drawer-foot" data-cart-foot>
                <div class="sum-row sum-row--total"><span>Subtotal</span><strong data-cart-subtotal></strong></div>
                <p class="drawer-note" data-cart-note></p>
                <a class="btn btn--block btn--lg" href="checkout.html">Finalizar compra ${icon('arrow-right')}</a>
                <button type="button" class="btn btn--ghost btn--block" data-drawer-close>Continuar comprando</button>
                <p class="drawer-assure">${icon('lock')}Compra segura · ${STORE.diasArrependimento} dias para desistir</p>
            </div>`;
        document.body.appendChild(drawer);

        drawer.addEventListener('cancel', (e) => { e.preventDefault(); closeDrawer(); });
        drawer.addEventListener('click', (e) => {
            if (e.target === drawer || e.target.closest('[data-drawer-close]')) { closeDrawer(); return; }
            if (e.target.closest('[data-undo]')) {
                cart.restore(undoSnap);
                undoSnap = null;
                renderDrawer();
                return;
            }
            const row = e.target.closest('[data-key]');
            const act = e.target.closest('[data-act]');
            if (!row || !act || act.disabled) return;
            const key = row.dataset.key;
            const q = cart.qtyOf(key);
            if (act.dataset.act === 'inc') cart.set(key, q + 1);
            else if (act.dataset.act === 'dec') cart.set(key, q - 1);
            else if (act.dataset.act === 'remove') {
                row.classList.add('is-leaving');
                setTimeout(() => {
                    undoSnap = cart.remove(key);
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

    /* Sugestão no carrinho: um "compre junto" que ainda não está no carrinho */
    function upsellFor() {
        const ids = cart.items.flatMap((i) => i.product.compreJunto || []);
        const id = ids.find((x) => !cart.has(x) && findProduct(x));
        return id ? findProduct(id) : null;
    }

    function renderDrawer() {
        const count = cart.count();
        const sub = cart.subtotal();

        $$('[data-cart-count]').forEach((b) => { b.textContent = count > 99 ? '99+' : count; b.hidden = !count; });
        $$('.cart-btn').forEach((b) => b.setAttribute('aria-label', count ? `Abrir carrinho, ${plural(count, 'item', 'itens')}` : 'Abrir carrinho, vazio'));
        if (!drawer) return;

        // Mantém o foco no mesmo controle depois de redesenhar a lista
        const af = drawer.contains(document.activeElement) ? document.activeElement : null;
        const focusKey = af && af.closest('[data-key]') ? [af.closest('[data-key]').dataset.key, af.dataset.act] : null;

        $('[data-cart-title-count]', drawer).textContent = count ? `(${count})` : '';
        const list = $('[data-cart-list]', drawer);
        const foot = $('[data-cart-foot]', drawer);
        const ship = $('[data-free-ship]', drawer);
        const undoItem = undoSnap && findProduct(undoSnap.item.id);
        const undo = undoItem ? `<li class="cart-undo"><span>${esc(undoItem.nome)} foi removido.</span><button type="button" class="link-btn" data-undo>Desfazer</button></li>` : '';

        if (!count) {
            list.innerHTML = `${undo}<li class="cart-empty">
                <span class="cart-empty-icon">${icon('bag-shopping')}</span>
                <h3>Seu carrinho está vazio</h3>
                <p>Comece pelo R128T ou monte seu setup com os acessórios.</p>
                <div class="cart-empty-actions">
                    <a class="btn btn--sm" href="produto.html?id=r128t">Conhecer o R128T</a>
                    <a class="btn btn--sm btn--outline" href="produtos.html">Ver todos</a>
                </div>
            </li>`;
            foot.hidden = true;
            ship.hidden = true;
            return;
        }

        foot.hidden = false;
        const up = upsellFor();
        list.innerHTML = undo + cart.items.map(({ key, qty, product: p, unit, label, opts }) => `
            <li class="cart-item" data-key="${esc(key)}">
                <a class="cart-thumb" href="${productUrl(p)}" tabindex="-1" aria-hidden="true">${productMedia(p, { opts })}</a>
                <div class="cart-info">
                    <a class="cart-name" href="${productUrl(p)}">${esc(p.nome)}</a>
                    ${label ? `<span class="cart-variant">${esc(label)}</span>` : ''}
                    <span class="cart-unit">${money(unit)} cada</span>
                    <div class="qty qty--sm">
                        <button type="button" data-act="dec" aria-label="Diminuir quantidade de ${esc(p.nome)}" ${qty <= 1 ? 'disabled' : ''}>${icon('minus')}</button>
                        <output aria-label="Quantidade de ${esc(p.nome)}">${qty}</output>
                        <button type="button" data-act="inc" aria-label="Aumentar quantidade de ${esc(p.nome)}" ${qty >= MAX_QTY ? 'disabled' : ''}>${icon('plus')}</button>
                    </div>
                </div>
                <div class="cart-line">
                    <strong>${money(unit * qty)}</strong>
                    <button type="button" class="link-btn" data-act="remove" aria-label="Remover ${esc(p.nome)} do carrinho">${icon('trash-can')}<span>Remover</span></button>
                </div>
            </li>`).join('') + (up ? `<li class="upsell">
                <p class="upsell-title">Combina com o seu pedido</p>
                <div class="upsell-row">
                    <a class="upsell-thumb" href="${productUrl(up)}" tabindex="-1" aria-hidden="true">${productMedia(up)}</a>
                    <span class="upsell-info"><a href="${productUrl(up)}">${esc(up.nome)}</a><small>${money(up.preco)}</small></span>
                    ${hasOptions(up)
                        ? `<button type="button" class="btn btn--sm btn--outline" data-quick="${esc(up.id)}">Escolher</button>`
                        : `<button type="button" class="btn btn--sm btn--outline" data-add="${esc(up.id)}" aria-label="Adicionar: ${esc(up.nome)}">${icon('plus')}<span>Adicionar</span></button>`}
                </div>
            </li>` : '');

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
                : `${icon('circle-check')} Você ganhou <strong>frete grátis</strong> na entrega econômica.`;
            ship.classList.toggle('is-done', left <= 0);
            $('[data-free-ship-bar]', drawer).style.transform = `scaleX(${Math.min(1, sub / t)})`;
        }

        if (focusKey) {
            const sel = `[data-key="${CSS.escape(focusKey[0])}"]`;
            const el = $(`${sel} [data-act="${focusKey[1]}"]`, drawer);
            (el && !el.disabled ? el : $(`${sel} [data-act="remove"]`, drawer) || $('[data-drawer-close]', drawer)).focus();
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
                <span class="bundle-thumb" aria-hidden="true" ${main ? 'data-bundle-main-thumb' : ''}>${productMedia(x)}</span>
                <span class="bundle-name">${main ? '<em>Este produto</em>' : ''}${esc(x.nome)}<small ${main ? 'data-bundle-main-price' : ''}>${money(x.preco)}</small></span>
            </label>
        </li>`;
        return `<section class="bundle" data-bundle aria-labelledby="bundle-title">
            <h2 id="bundle-title" class="bundle-title">Compre junto</h2>
            <ul class="bundle-items">${item(p, true)}${extras.map((x) => item(x, false)).join('')}</ul>
            <div class="bundle-foot">
                <span class="bundle-total">Total <strong data-bundle-total></strong><small data-bundle-terms></small></span>
                <button type="button" class="btn btn--outline" data-bundle-add>${icon('bag-shopping')}<span>Adicionar <span data-bundle-count></span> ao carrinho</span></button>
            </div>
            <p class="bundle-note" data-bundle-note hidden>As opções dos acessórios usam o padrão. Dá para trocar depois na página de cada um.</p>
        </section>`;
    }
    function initBundle(root, p, getOpts) {
        const box = $('[data-bundle]', root);
        if (!box) return () => {};
        const checked = () => $$('input:checked', box).map((i) => i.value);
        const sync = () => {
            const ids = checked();
            const total = ids.reduce((s, id) => s + (id === p.id ? unitPrice(p, getOpts()) : findProduct(id).preco), 0);
            $('[data-bundle-total]', box).textContent = money(total);
            $('[data-bundle-terms]', box).textContent = STORE.descontoPix ? `${money(pixPrice(total))} no Pix` : installmentText(total);
            $('[data-bundle-count]', box).textContent = ids.length === 1 ? 'o item' : `os ${ids.length}`;
            $('[data-bundle-main-price]', box).textContent = money(unitPrice(p, getOpts()));
            $$('.bundle-item', box).forEach((l) => l.classList.toggle('is-off', !$('input', l).checked));
            $('[data-bundle-note]', box).hidden = !ids.some((id) => id !== p.id && hasOptions(findProduct(id)));
        };
        box.addEventListener('change', sync);
        $('[data-bundle-add]', box).addEventListener('click', (e) => {
            checked().forEach((id) => cart.add(id, 1, id === p.id ? getOpts() : null));
            buttonFeedback(e.currentTarget);
            flyToCart($('.pdp-media svg, .pdp-media img'));
            setTimeout(openDrawer, reduceMotion ? 0 : 650);
        });
        sync();
        return () => {
            sync();
            $('[data-bundle-main-thumb]', box).innerHTML = productMedia(p, { opts: getOpts() });
        };
    }

    function productJsonLd(p) {
        const data = {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: p.nome,
            description: p.descricao,
            sku: p.id,
            brand: { '@type': 'Brand', name: 'Nucleo Racing' },
            category: catName(p.categoria),
            offers: {
                '@type': 'Offer',
                url: `${SITE.url}/${productUrl(p)}`,
                priceCurrency: 'BRL',
                price: p.preco.toFixed(2),
                itemCondition: 'https://schema.org/NewCondition'
            }
        };
        if ((p.imagens || [])[0]) data.image = `${SITE.url}/${p.imagens[0]}`;
        const s = document.createElement('script');
        s.type = 'application/ld+json';
        s.textContent = JSON.stringify(data);
        document.head.appendChild(s);
    }

    function initProductPage() {
        const root = $('[data-pdp]');
        if (!root) return;
        const p = findProduct(new URLSearchParams(location.search).get('id'));
        const crumb = $('[data-crumb]');

        if (!p) {
            if (crumb) crumb.textContent = 'Produto não encontrado';
            document.title = 'Produto não encontrado | Nucleo Racing';
            root.innerHTML = `<div class="empty-state empty-state--page">
                <span class="cart-empty-icon">${icon('magnifying-glass')}</span>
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
        const ogt = $('meta[property="og:title"]');
        if (ogt) ogt.setAttribute('content', `${p.nome} | Nucleo Racing`);
        const canon = $('link[rel="canonical"]');
        if (canon) canon.href = `${SITE.url}/${productUrl(p)}`;
        if (crumb) crumb.textContent = p.nome;
        const catLink = $('[data-crumb-cat]');
        if (catLink) { catLink.href = catUrl(p.categoria); catLink.textContent = catName(p.categoria); }
        productJsonLd(p);
        rememberViewed(p.id);

        let opts = normOpts(p);
        const imgs = p.imagens || [];
        const screens = imgs.length ? [] : (p.telas || []);
        let screenIdx = 0;
        const thumbsHtml = imgs.length > 1
            ? imgs.map((src, i) => `<button type="button" data-thumb="${i}" aria-pressed="${i === 0}" aria-label="Foto ${i + 1}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join('')
            : screens.length > 1
                ? screens.map(([name, label], i) => `<button type="button" data-screen="${i}" aria-pressed="${i === 0}"><span class="visually-hidden">${esc(label)}</span><span class="thumb-art" aria-hidden="true">${illustration(name, { frame: frameOf(p, opts) })}</span></button>`).join('')
                : '';
        const mainMedia = () => (screens.length ? illustration(screens[screenIdx][0], { frame: frameOf(p, opts) }) : productMedia(p, { eager: true, opts }));
        const caption = () => (screens.length ? screens[screenIdx][1] : '');

        const assure = [
            ['rotate-left', `<strong>${STORE.diasArrependimento} dias para desistir</strong> da compra, com reembolso integral`, 'trocas-e-garantia.html'],
            ['shield-halved', `<strong data-warranty></strong> contra defeitos`, 'trocas-e-garantia.html#garantia'],
            ['car-side', '<strong>Funciona no seu carro?</strong> Verifique a compatibilidade', 'compatibilidade.html'],
            ['headset', `<strong>Dúvidas?</strong> Fale com quem desenvolve`, `contato.html?produto=${encodeURIComponent(p.id)}`]
        ];

        root.innerHTML = `
            <div class="pdp-gallery">
                <div class="pdp-media" data-pdp-media>${mainMedia()}${p.badge ? `<span class="badge">${esc(p.badge)}</span>` : ''}</div>
                ${thumbsHtml ? `<div class="pdp-thumbs" role="group" aria-label="${imgs.length ? 'Fotos do produto' : 'Telas do produto'}">${thumbsHtml}</div>` : ''}
                <p class="pdp-caption">${screens.length ? `<span data-pdp-caption>${esc(caption())}</span> · ` : ''}${imgs.length ? '' : 'Imagem ilustrativa'}</p>
            </div>
            <div class="pdp-info">
                <p class="product-cat"><a href="${catUrl(p.categoria)}">${esc(catName(p.categoria))}</a></p>
                <h1>${esc(p.nome)}</h1>
                <p class="lead">${esc(p.resumo)}</p>
                ${p.destaques && p.destaques.length ? `<ul class="chips" aria-label="Destaques">${p.destaques.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}
                <div class="pdp-buy">
                    <div data-pdp-price>${priceBlock(p, { size: 'lg', opts })}</div>
                    ${STORE.descontoPix ? `<p class="pix-line">${icon('pix')}<strong data-pdp-pix>${money(pixPrice(unitPrice(p, opts)))}</strong> no Pix <span class="tag tag--ok">${STORE.descontoPix}% off</span></p>` : ''}
                    ${hasOptions(p) ? '<div class="variants" data-pdp-variants></div>' : ''}
                    <div class="pdp-actions">
                        <div data-qty-control></div>
                        <button type="button" class="btn btn--lg add-btn" data-add="${esc(p.id)}" data-qty="1" data-then="drawer" data-main-add>
                            ${icon('bag-shopping')}<span>Adicionar ao carrinho</span>
                        </button>
                    </div>
                    <button type="button" class="btn btn--outline btn--block btn--lg" data-add="${esc(p.id)}" data-qty="1" data-then="checkout">Comprar agora</button>
                </div>
                <form class="ship-calc" data-ship-calc novalidate>
                    <div class="field">
                        <label for="pdp-cep">${icon('truck-fast')} Calcular frete e prazo</label>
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
                    ${assure.map(([ic, html, href]) => `<li><a href="${href}">${icon(ic)}<span>${html}</span>${icon('chevron-right', 'pdp-assure-go')}</a></li>`).join('')}
                </ul>
            </div>`;

        const media = $('[data-pdp-media]', root);
        const addBtns = () => $$('[data-add]', root).concat($$('.buy-bar [data-add]'));
        const shipForm = $('[data-ship-calc]', root);
        const shipOut = $('[data-ship-result]', root);
        let lastCep = '';
        let qtyNow = 1;
        const currentUnit = () => unitPrice(p, opts);
        const renderShip = () => {
            const q = quoteShipping(lastCep, currentUnit() * qtyNow);
            if (q) shipOut.innerHTML = `${shippingList(q)}<p class="ship-note">Estimativa para ${esc(q[0].regiao)}, ${plural(qtyNow, 'unidade', 'unidades')}. O valor final aparece no checkout.</p>`;
        };
        const redrawMedia = () => {
            const badge = $('.badge', media);
            media.innerHTML = mainMedia();
            if (badge) media.appendChild(badge);
            const cap = $('[data-pdp-caption]', root);
            if (cap) cap.textContent = caption();
        };

        const qc = qtyControl($('[data-qty-control]', root), {
            label: `quantidade de ${p.nome}`,
            onChange: (v) => { qtyNow = v; addBtns().forEach((b) => { b.dataset.qty = v; }); if (lastCep) renderShip(); }
        });

        let syncBundle = () => {};
        const applyOpts = () => {
            const o = JSON.stringify(opts);
            addBtns().forEach((b) => { b.dataset.opts = o; });
            $('[data-pdp-price]', root).innerHTML = priceBlock(p, { size: 'lg', opts });
            const pix = $('[data-pdp-pix]', root);
            if (pix) pix.textContent = money(pixPrice(currentUnit()));
            redrawMedia();
            $$('[data-screen] .thumb-art', root).forEach((b, i) => { b.innerHTML = illustration(screens[i][0], { frame: frameOf(p, opts) }); });
            const barPrice = $('.buy-bar [data-bar-price]');
            if (barPrice) barPrice.textContent = money(currentUnit());
            const barVar = $('.buy-bar [data-bar-variant]');
            if (barVar) barVar.textContent = optsLabel(p, opts);
            syncBundle();
            if (lastCep) renderShip();
        };
        if (hasOptions(p)) variantPicker($('[data-pdp-variants]', root), p, opts, (o) => { opts = o; applyOpts(); });

        initMasks(shipForm);
        liveValidation(shipForm);
        const savedCep = prefs.get('cep');
        if (savedCep) { $('#pdp-cep', shipForm).value = savedCep; lastCep = savedCep; renderShip(); }
        shipForm.addEventListener('submit', (e) => {
            e.preventDefault();
            if (!validate(shipForm)) return;
            lastCep = $('#pdp-cep', shipForm).value;
            prefs.set('cep', lastCep);
            renderShip();
        });

        const thumbs = $('.pdp-thumbs', root);
        if (thumbs) {
            thumbs.addEventListener('click', (e) => {
                const b = e.target.closest('[data-thumb], [data-screen]');
                if (!b) return;
                if (b.dataset.thumb != null) { const img = $('img', media); if (img) img.src = imgs[+b.dataset.thumb]; }
                else { screenIdx = +b.dataset.screen; redrawMedia(); }
                $$('button', thumbs).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
            });
        }

        syncBundle = initBundle(root, p, () => opts);

        // Detalhes e ficha técnica
        const details = $('[data-pdp-details]');
        if (details) {
            const specs = p.especificacoes || [];
            const checks = (list) => `<ul class="box-list mt-4">${list.map((x) => `<li>${icon('check')}${esc(x)}</li>`).join('')}</ul>`;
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
                        ${icon('arrow-right')}
                    </a>`;
            const optionsInfo = hasOptions(p) ? `<h3 class="mt-7">Opções disponíveis</h3><dl class="spec spec--compact mt-4">${groupsOf(p).map((g) =>
                `<div class="spec-row"><dt>${esc(g.nome)}</dt><dd>${g.valores.map((v) => esc(v.nome) + (v.acrescimo > 0 ? ` (+ ${money(v.acrescimo)})` : '')).join(', ')}</dd></div>`).join('')}</dl>` : '';
            details.innerHTML = `
                <div>
                    <h2>Sobre o produto</h2>
                    <p class="lead mt-5">${esc(p.descricao)}</p>
                    ${p.destaques && p.destaques.length ? `<h3 class="mt-7">Destaques</h3>${checks(p.destaques)}` : ''}
                    ${p.inclui && p.inclui.length ? `<h3 class="mt-7">Na caixa</h3>${checks(p.inclui)}` : ''}
                    ${extra}
                </div>
                <div>
                    ${specs.length ? `<h2 class="h3 mb-5">Ficha técnica</h2><dl class="spec">${specs.map(([k, v]) =>
                        `<div class="spec-row"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
                    ${optionsInfo}
                </div>`;
        }
        $$('[data-products="related"], [data-products="viewed"]').forEach((g) => { g.dataset.exclude = p.id; });

        // Barra de compra fixa no celular, quando o botão principal sai da tela
        const mainAdd = $('[data-main-add]', root);
        const bar = document.createElement('div');
        bar.className = 'buy-bar';
        bar.innerHTML = `<div class="buy-bar-info"><span>${esc(p.nome)}</span><small data-bar-variant>${esc(optsLabel(p, opts))}</small><strong data-bar-price>${money(currentUnit())}</strong></div>
            <button type="button" class="btn add-btn" data-add="${esc(p.id)}" data-qty="1" data-then="drawer" data-opts='${esc(JSON.stringify(opts))}'>${icon('bag-shopping')}<span>Adicionar</span></button>`;
        document.body.appendChild(bar);
        new IntersectionObserver(([entry]) => {
            const show = !entry.isIntersecting && entry.boundingClientRect.top < 0;
            bar.classList.toggle('is-visible', show);
            document.body.classList.toggle('has-buy-bar', show);
        }).observe(mainAdd);
        applyOpts();
        qc.set(1);
    }

    /* ---------- Animações de entrada (scroll) ---------- */
    function initReveal() {
        if (reduceMotion || !('IntersectionObserver' in window)) return;
        const groups = '.hero-stats, .about-facts, .quick-help ul, .cta-pair, .spec, .steps, .product-grid, .principles, .post-grid, .download-list, .faq, .ordered-steps, .channels, .trust-bar ul, .footer-grid, .hero-facts, .uses, .guide-grid, .stats, .build-list, .datalog-legend, .policy-cards';
        const singles = '.section > .container > .cta-band, .section .head, .section .closing, .split > .sticky, .prose, .about-visual, .checker, .contact-grid > form, .pdp-details > *, .insta-grid, .datalog, .media-split > *, .photo-band h2';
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
        btn.innerHTML = icon('arrow-up');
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
                ? `<a class="btn btn--sm" href="${esc(d.url)}" download>${icon('download')} Baixar</a>`
                : `<a class="btn btn--outline btn--sm" href="contato.html?assunto=${encodeURIComponent('Download: ' + d.nome)}">Solicitar ao suporte</a>`;
            return `<div class="download-item">
                <span class="download-icon">${icon(d.icone)}</span>
                <div>
                    <h3>${esc(d.nome)} ${tags}</h3>
                    <p class="muted">${esc(d.descricao)}</p>
                    ${d.url ? '' : `<span class="download-meta">${icon('clock')}Ainda sem link público. O suporte envia o arquivo por e-mail ou WhatsApp.</span>`}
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

            let kind, ic, title, text, cta = '';
            if (tested) {
                kind = 'ok'; ic = 'circle-check';
                title = 'Testado e compatível';
                text = `Nossa equipe já testou o ${esc(tested.marca)} ${esc(tested.modelo)} (${esc(tested.anos)}).${tested.obs ? ' ' + esc(tested.obs) : ''}`;
                cta = '<a class="btn btn--sm" href="produto.html?id=r128t">Ver o R128T</a>';
            } else if (ano >= 2011) {
                kind = 'ok'; ic = 'circle-check';
                title = 'Alta chance de compatibilidade';
                text = 'Carros vendidos no Brasil a partir de 2011 saem de fábrica com OBD2 (padrão OBDBr-2), a conexão que o R128T usa. O que cada carro disponibiliza varia, então confirme seu modelo com o suporte antes de comprar.';
                cta = '<a class="btn btn--outline btn--sm" href="produto.html?id=r128t">Ver o R128T</a>';
            } else if (ano >= 2007) {
                kind = 'warn'; ic = 'triangle-exclamation';
                title = 'Depende da versão';
                text = 'Entre 2007 e 2010 a adoção do OBD2 no Brasil foi gradual: parte dos modelos já tem, parte não. Envie seu carro para o suporte confirmar.';
            } else {
                kind = 'warn'; ic = 'triangle-exclamation';
                title = 'Provavelmente sem OBD2';
                text = 'A maioria dos carros nacionais dessa época não tem OBD2. Importados a partir de 1996 costumam ter. Fale com o suporte para avaliar seu projeto.';
            }
            out.className = `result result--${kind}`;
            out.innerHTML = `<p class="result-label">${icon(ic)} ${esc(carro)}</p>
                <h3>${title}</h3><p>${text}</p>
                <div class="result-actions"><a class="btn btn--sm" href="${contact}">Confirmar com o suporte</a>${cta}</div>`;
            requestAnimationFrame(() => out.classList.add('is-visible'));
            out.focus();
        });

        const table = $('[data-tested]');
        if (table && TESTED_VEHICLES.length) {
            table.hidden = false;
            $('tbody', table).innerHTML = TESTED_VEHICLES.map((v) =>
                `<tr><td>${esc(v.marca)}</td><td>${esc(v.modelo)}</td><td>${esc(v.anos)}</td><td>${esc(v.motor || '')}</td><td class="status-ok">${icon('check')} Testado</td></tr>`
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
            else { assunto.value = a.startsWith('Privacidade') ? 'Privacidade e dados pessoais' : 'Suporte técnico'; msg.value = `${a}. `; }
        }
        if (params.get('veiculo')) veiculo.value = params.get('veiculo');
        if (params.get('pedido')) msg.value = params.get('pedido');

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
                status.textContent = `Abrimos seu app de e-mail com a mensagem pronta. É só enviar. Se nada abriu, escreva para ${SITE.email}.`;
            }
            status.className = 'form-status form-status--ok is-visible';
        });
    }

    /* ---------- Blog ---------- */
    function postCard(post, big) {
        return `<a class="post-card${big ? ' post-card--big' : ''}" href="${esc(post.url)}">
            <span class="post-card-media"><img src="${esc(post.imagem)}" alt="" loading="lazy" decoding="async" width="1000" height="667" style="object-position:${esc(post.imagemPos || '50% 50%')}"></span>
            <span class="post-card-body">
                <span class="post-meta"><span class="post-tag">${esc(post.tema)}</span>${post.leitura} min de leitura</span>
                <h3>${esc(post.titulo)}</h3>
                <span class="post-card-text">${esc(post.resumo)}</span>
                <span class="arrow-link">Ler o guia ${icon('arrow-right')}</span>
            </span>
        </a>`;
    }
    function initBlog() {
        // Endereços antigos (blog.html#guia) levam à página nova de cada guia
        const OLD = { 'o-que-e-obd2': 'blog-o-que-e-obd2.html', 'shift-light': 'blog-shift-light.html', 'gravacao-de-dados': 'blog-gravacao-de-dados.html' };
        if (page === 'blog' && OLD[location.hash.slice(1)]) { location.replace(OLD[location.hash.slice(1)]); return; }
        const slug = (u) => String(u || '').split('/').pop().replace(/\.html$/, '');
        const here = slug(location.pathname);
        $$('[data-posts]').forEach((el) => {
            const mode = el.dataset.posts; // all | related
            const list = mode === 'related' ? POSTS.filter((p) => slug(p.url) !== here) : POSTS;
            el.innerHTML = list.map((p, i) => postCard(p, mode === 'all' && i === 0)).join('');
        });
        $$('[data-post-meta]').forEach((el) => {
            const post = POSTS.find((p) => slug(p.url) === here);
            if (post) el.innerHTML = `<span class="post-tag">${esc(post.tema)}</span>${post.leitura} min de leitura`;
        });
        // Compartilhar o guia
        $$('[data-share]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const url = location.href.split('#')[0];
                if (navigator.share) {
                    try { await navigator.share({ title: document.title, url }); } catch (e) { /* cancelado */ }
                    return;
                }
                try { await navigator.clipboard.writeText(url); toast('Link copiado.', { type: 'ok', icon: 'link' }); }
                catch (e) { toast('Não foi possível copiar. Copie o endereço na barra do navegador.', { type: 'warn' }); }
            });
        });
    }

    /* ---------- Páginas legais ---------- */
    function initLegal() {
        const body = $('[data-legal-body]');
        if (!body) return;
        // Índice lateral montado a partir dos títulos
        const toc = $('[data-toc]');
        const heads = $$('h2[id]', body);
        if (toc && heads.length) {
            toc.innerHTML = `<ol>${heads.map((h) => `<li><a href="#${h.id}">${esc(h.textContent.replace(/^\d+\.\s*/, ''))}</a></li>`).join('')}</ol>`;
            // Destaca no índice a seção que está sendo lida (a última cujo título já passou de 1/3 da tela)
            const links = $$('a', toc);
            let ticking = false;
            const spy = () => {
                ticking = false;
                const line = window.innerHeight * 0.33;
                let cur = heads[0];
                heads.forEach((h) => { if (h.getBoundingClientRect().top <= line) cur = h; });
                links.forEach((a) => a.classList.toggle('is-current', a.getAttribute('href') === `#${cur.id}`));
            };
            window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
            spy();
            const sel = $('[data-toc-select]');
            if (sel) {
                sel.innerHTML = `<option value="">Ir para a seção…</option>${heads.map((h) => `<option value="${h.id}">${esc(h.textContent)}</option>`).join('')}`;
                sel.addEventListener('change', () => { if (sel.value) { location.hash = sel.value; sel.value = ''; } });
            }
        }
        $$('[data-print]').forEach((b) => b.addEventListener('click', () => window.print()));

        // Tabela de cookies (Política de Cookies)
        $$('[data-cookie-table]').forEach((el) => {
            el.innerHTML = Object.entries(COOKIES).map(([id, c]) => `
                <h3 id="cookies-${id}">${esc(c.nome)}${id === 'necessarios' ? ' <span class="tag tag--ok">Sempre ativos</span>' : ''}</h3>
                <p>${esc(c.descricao)}</p>
                <div class="table-wrap"><table class="data-table">
                    <thead><tr><th scope="col">Nome</th><th scope="col">Tipo</th><th scope="col">Origem</th><th scope="col">Finalidade</th><th scope="col">Validade</th></tr></thead>
                    <tbody>${c.itens.map((it) => `<tr>
                        <td><code>${esc(it.nome)}</code>${it.ferramenta && !TRACKING[it.ferramenta] ? ' <span class="tag tag--muted">Não ativado</span>' : ''}</td>
                        <td>${esc(it.tipo)}</td><td>${esc(it.origem)}</td><td>${esc(it.finalidade)}</td><td>${esc(it.validade)}</td>
                    </tr>`).join('')}</tbody>
                </table></div>`).join('');
        });

        // Situação atual do consentimento
        const status = $('[data-consent-status]');
        if (status) {
            const render = () => {
                const rec = window.NRConsent && window.NRConsent.get();
                if (!rec) {
                    status.innerHTML = `<p><strong>Você ainda não escolheu.</strong> Enquanto isso, só usamos os itens necessários.</p>`;
                    return;
                }
                const on = Object.entries(rec.cats).filter(([, v]) => v).map(([k]) => COOKIES[k] ? COOKIES[k].nome : k);
                status.innerHTML = `<p><strong>Sua escolha:</strong> ${on.length ? `necessários + ${esc(on.join(', ').toLowerCase())}` : 'somente os necessários'}.</p>
                    <p class="small muted">Registrada em ${esc(new Date(rec.ts).toLocaleString('pt-BR'))} · Código ${esc(String(rec.id).slice(0, 8))}</p>`;
            };
            render();
            document.addEventListener('nr:consent', render);
        }
        $$('[data-consent-revoke]').forEach((b) => b.addEventListener('click', () => { if (window.NRConsent) window.NRConsent.rejectAll(); }));
    }

    /* ---------- API compartilhada (checkout.js) ---------- */
    window.NR = {
        $, $$, esc, icon, money, onlyDigits, plural, reduceMotion,
        cart, prefs, findProduct, productUrl, productMedia, pixPrice, installments, installmentText, quoteShipping,
        unitPrice, optsLabel, validate, liveValidation, setFieldError, initMasks, isCPF,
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
    initFaq();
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
    initBlog();
    initLegal();
    initMasks();
    initBackToTop();
    initReveal();
    document.documentElement.classList.add('js-ready');
})();
